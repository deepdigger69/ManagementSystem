"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser, type CurrentUser } from "@/lib/auth";
import { bidStatusAccess, canDeleteBid, canEditBid, canSeeInterviewDetails, interviewScope } from "@/lib/bid-access";
import { bidRowInclude, toBidRows } from "@/lib/bid-rows";
import { notifyCaller } from "@/lib/reminders";
import { InterviewSchema } from "@/lib/interview-schema";
import { applyJob, notifyOpenInterview, prepareInterview } from "@/lib/interview-save";
import { syncBidStage } from "@/lib/bid-stage";
import type { InterviewTypeKey } from "@/lib/interview-types";
import { parseDateOnly } from "@/lib/dates";
import { firstIssue } from "@/lib/form";
import { cleanJobUrl, jobUrlKey } from "@/lib/job-url";
import { profileScope } from "@/lib/profile-access";
import type { ActionResult, BidRow, InterviewInput } from "./types";

const fail = (error: string) => ({ ok: false as const, error });
const ADMIN_ONLY = "You can't change the status: the people allowed to read the recruiter's email schedule the interview.";

async function actor() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not signed in");
  return user;
}

async function loadRow(user: CurrentUser, id: string): Promise<BidRow> {
  const bid = await prisma.bid.findUniqueOrThrow({
    where: { id },
    include: bidRowInclude,
  });
  return (await toBidRows(user, [bid]))[0];
}

/** Checks the profile exists and the user may use it. */
async function checkProfile(user: CurrentUser, profileId: string | null) {
  if (!profileId) return true;
  const found = await prisma.profile.count({
    where: { AND: [{ id: profileId }, profileScope(user)] },
  });
  return found > 0;
}

const dateField = z.string().transform((v, ctx) => {
  const d = parseDateOnly(v);
  if (!d) {
    ctx.addIssue({ code: "custom", message: "Invalid date" });
    return z.NEVER;
  }
  return d;
});
const companyField = z
  .string()
  .trim()
  .min(1, "Company name is required")
  .max(200);
const urlField = z
  .string()
  .nullable()
  .transform((v, ctx) => {
    if (!v?.trim()) return null;
    const url = cleanJobUrl(v);
    if (!url) {
      ctx.addIssue({ code: "custom", message: "Invalid job link" });
      return z.NEVER;
    }
    return url;
  });
const notesField = z
  .string()
  .nullable()
  .transform((v) => (v?.trim() ? v.trim().slice(0, 2000) : null));

const CreateSchema = z.object({
  date: dateField,
  companyName: companyField,
  jobUrl: urlField,
  profileId: z.string().nullable(),
  notes: notesField,
});

export async function createBid(
  input: z.input<typeof CreateSchema>,
): Promise<ActionResult<BidRow>> {
  const user = await actor();
  if (!user.permissions.has("bids.create"))
    return fail("You don't have permission to add bids");
  const parsed = CreateSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const data = parsed.data;
  if (!(await checkProfile(user, data.profileId)))
    return fail("You can't use this profile");

  const bid = await prisma.bid.create({
    data: { ...data, jobUrlKey: jobUrlKey(data.jobUrl), bidderId: user.id },
  });
  revalidatePath("/");
  return { ok: true, data: await loadRow(user, bid.id) };
}

const UpdateSchema = z
  .object({
    date: dateField,
    companyName: companyField,
    jobUrl: urlField,
    profileId: z.string().nullable(),
    notes: notesField,
  })
  .partial();

/** Saves one or more edited cells. */
export async function updateBid(
  id: string,
  patch: z.input<typeof UpdateSchema>,
): Promise<ActionResult<BidRow>> {
  const user = await actor();
  const bid = await prisma.bid.findUnique({ where: { id } });
  if (!bid) return fail("This bid no longer exists");
  if (!canEditBid(user, bid)) return fail("You can't edit this bid");

  const parsed = UpdateSchema.safeParse(patch);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const data = parsed.data;
  if (
    data.profileId !== undefined &&
    !(await checkProfile(user, data.profileId))
  )
    return fail("You can't use this profile");

  await prisma.bid.update({
    where: { id },
    data: {
      ...data,
      ...(data.jobUrl !== undefined
        ? { jobUrlKey: jobUrlKey(data.jobUrl) }
        : {}),
    },
  });
  revalidatePath("/");
  return { ok: true, data: await loadRow(user, id) };
}

/** Rejected by hand from the sheet (an offer, if any, is removed). */
export async function rejectBid(id: string): Promise<ActionResult<BidRow>> {
  const user = await actor();
  const bid = await prisma.bid.findUnique({ where: { id } });
  if (!bid) return fail("This bid no longer exists");
  if (bidStatusAccess(user, bid) !== "all") return fail(ADMIN_ONLY);
  await prisma.$transaction([
    prisma.offer.deleteMany({ where: { bidId: id } }),
    prisma.bid.update({ where: { id }, data: { status: "REJECTED" } }),
  ]);
  revalidatePath("/");
  return { ok: true, data: await loadRow(user, id) };
}

/** Back to N/A (bid only). Existing interviews are kept. */
export async function clearBidStatus(
  id: string,
): Promise<ActionResult<BidRow>> {
  const user = await actor();
  const bid = await prisma.bid.findUnique({ where: { id } });
  if (!bid) return fail("This bid no longer exists");
  if (bidStatusAccess(user, bid) !== "all") return fail(ADMIN_ONLY);
  await prisma.$transaction([
    prisma.offer.deleteMany({ where: { bidId: id } }),
    prisma.bid.update({ where: { id }, data: { status: "NA" } }),
  ]);
  revalidatePath("/");
  return { ok: true, data: await loadRow(user, id) };
}

/** An administrator records an interview for a bid (from the recruiter's email); the bid moves to that round. */
export async function scheduleInterview(
  bidId: string,
  input: InterviewInput,
): Promise<ActionResult<BidRow>> {
  const user = await actor();
  const bid = await prisma.bid.findUnique({ where: { id: bidId } });
  if (!bid) return fail("This bid no longer exists");
  if (bidStatusAccess(user, bid) !== "all") return fail(ADMIN_ONLY);

  const parsed = InterviewSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const prepared = await prepareInterview(user, parsed.data);
  if ("error" in prepared) return fail(prepared.error);

  await applyJob(bidId, prepared.job);
  const created = await prisma.interview.create({
    data: { ...prepared.data, bidId, createdById: user.id },
  });
  await syncBidStage(bidId);
  if (created.ownerId === null) await notifyOpenInterview(created, user.id);
  else if (created.ownerId !== user.id) await notifyCaller(created.ownerId, "assigned", created);
  revalidatePath("/");
  revalidatePath("/interviews");
  return { ok: true, data: await loadRow(user, bidId) };
}

/** Deletes the selected bids the user is allowed to delete. */
export async function deleteBids(
  ids: string[],
): Promise<ActionResult<{ deleted: string[]; skipped: number }>> {
  const user = await actor();
  const bids = await prisma.bid.findMany({
    where: { id: { in: ids.slice(0, 500) } },
    select: { id: true, bidderId: true },
  });
  const allowed = bids.filter((b) => canDeleteBid(user, b)).map((b) => b.id);
  if (allowed.length === 0) return fail("You can't delete the selected bids");

  await prisma.bid.deleteMany({ where: { id: { in: allowed } } });
  revalidatePath("/");
  return {
    ok: true,
    data: { deleted: allowed, skipped: ids.length - allowed.length },
  };
}

export type BidInterview = {
  id: string;
  type: InterviewTypeKey;
  /** null = calendar link, not booked yet. */
  scheduledAt: string | null;
  durationMinutes: number;
  recruiterName: string | null;
  meetingUrl: string | null;
  /** null = open, no caller yet. */
  ownerName: string | null;
  result: string;
};

/** Interviews of one bid that the user may see (for the bid's interview list). */
export async function getBidInterviews(
  bidId: string,
): Promise<ActionResult<BidInterview[]>> {
  const user = await actor();
  const list = await prisma.interview.findMany({
    where: { AND: [{ bidId }, interviewScope(user)] },
    orderBy: { createdAt: "asc" }, // rounds are added in order; a calendar-link round may have no time yet
    include: { owner: { select: { nickname: true } }, bid: { select: { bidderId: true } } },
  });
  return {
    ok: true,
    data: list.map((i) => ({
      id: i.id,
      type: i.type,
      scheduledAt: i.scheduledAt?.toISOString() ?? null,
      durationMinutes: i.durationMinutes,
      // Rounds taken by another caller: no recruiter or meeting link.
      recruiterName: canSeeInterviewDetails(user, i) ? i.recruiterName : null,
      meetingUrl: canSeeInterviewDetails(user, i) ? i.meetingUrl : null,
      ownerName: i.owner?.nickname ?? null,
      result: i.result,
    })),
  };
}
