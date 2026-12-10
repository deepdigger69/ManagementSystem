"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { canEditInterview } from "@/lib/bid-access";
import { firstIssue } from "@/lib/form";
import { INTERVIEW_RESULT_KEYS, INTERVIEW_TYPES, type InterviewResultKey } from "@/lib/interview-types";
import { InterviewSchema } from "@/lib/interview-schema";
import { applyJob, notifyOpenInterview, prepareInterview } from "@/lib/interview-save";
import { interviewLink, notifyCaller } from "@/lib/reminders";
import { syncBidStage } from "@/lib/bid-stage";
import type { InterviewInput } from "@/app/(app)/bids/types";

type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string) => ({ ok: false as const, error });

async function load(id: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not signed in");
  const iv = await prisma.interview.findUnique({ where: { id } });
  return { user, iv };
}

/** Administrators edit any interview (open ones too); callers edit the ones they take. */
function mayEdit(user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>, iv: { ownerId: string | null; createdById: string | null }) {
  return canEditInterview(user, iv);
}

function refresh() {
  revalidatePath("/interviews");
  revalidatePath("/bids");
  revalidatePath("/");
}

export async function updateInterview(id: string, input: InterviewInput): Promise<Result> {
  const { user, iv } = await load(id);
  if (!iv) return fail("This interview no longer exists");
  if (!mayEdit(user, iv)) return fail("You can't edit this interview");

  const parsed = InterviewSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const prepared = await prepareInterview(user, parsed.data, iv.ownerId);
  if ("error" in prepared) return fail(prepared.error);
  const d = prepared.data;

  const ownerChanged = d.ownerId !== iv.ownerId;
  const moved = (d.scheduledAt?.getTime() ?? null) !== (iv.scheduledAt?.getTime() ?? null);

  await applyJob(iv.bidId, prepared.job);
  const updated = await prisma.interview.update({
    where: { id },
    data: {
      ...d,
      // A new time (or a new caller) needs fresh reminders.
      ...(moved || ownerChanged ? { reminded1dAt: null, reminded1hAt: null } : {}),
      // Opened again: everyone may look at it again.
      ...(ownerChanged && d.ownerId === null ? { skippedBy: { set: [] } } : {}),
    },
  });
  await syncBidStage(iv.bidId);

  if (ownerChanged && d.ownerId === null) await notifyOpenInterview(updated, user.id);
  else if (d.ownerId && d.ownerId !== user.id) {
    if (ownerChanged) await notifyCaller(d.ownerId, "assigned", updated);
    else if (moved && d.scheduledAt) await notifyCaller(d.ownerId, "rescheduled", updated);
  }
  // The caller booked the time on the calendar link: let the person who scheduled it know.
  if (moved && !iv.scheduledAt && d.scheduledAt && iv.createdById && iv.createdById !== user.id) {
    await prisma.notification.create({
      data: {
        userId: iv.createdById,
        title: `Booked: ${iv.companyName}`,
        body: `${user.nickname} booked the ${INTERVIEW_TYPES[d.type].label.toLowerCase()}`,
        link: interviewLink(id),
      },
    });
  }
  refresh();
  return { ok: true };
}

export async function setInterviewResult(id: string, result: InterviewResultKey): Promise<Result> {
  if (!INTERVIEW_RESULT_KEYS.includes(result)) return fail("Unknown result");
  const { user, iv } = await load(id);
  if (!iv) return fail("This interview no longer exists");
  if (!mayEdit(user, iv)) return fail("You can't edit this interview");
  if (!iv.ownerId) return fail("A caller has to take this interview first");

  await prisma.interview.update({ where: { id }, data: { result } });
  await syncBidStage(iv.bidId);
  refresh();
  return { ok: true };
}

export async function deleteInterview(id: string): Promise<Result> {
  const { user, iv } = await load(id);
  if (!iv) return fail("This interview no longer exists");
  if (!mayEdit(user, iv)) return fail("You can't delete this interview");

  await prisma.interview.delete({ where: { id } });
  await syncBidStage(iv.bidId);
  refresh();
  return { ok: true };
}

/** Schedules the next round of the same application (same bid). Callers can do this for interviews they take. */
export async function scheduleNextRound(fromId: string, input: InterviewInput): Promise<Result> {
  const { user, iv } = await load(fromId);
  if (!iv) return fail("This interview no longer exists");
  if (!mayEdit(user, iv)) return fail("You can't schedule a round for this interview");

  const parsed = InterviewSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const prepared = await prepareInterview(user, parsed.data);
  if ("error" in prepared) return fail(prepared.error);

  await applyJob(iv.bidId, prepared.job);
  const created = await prisma.interview.create({
    data: { ...prepared.data, bidId: iv.bidId, createdById: user.id },
  });
  await syncBidStage(iv.bidId);
  if (created.ownerId === null) await notifyOpenInterview(created, user.id);
  else if (created.ownerId !== user.id) await notifyCaller(created.ownerId, "assigned", created);
  refresh();
  return { ok: true };
}

/** A caller takes an open interview. First come, first served. */
export async function takeInterview(id: string): Promise<Result> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not signed in");
  if (!user.permissions.has("interviews.attend")) return fail("Only callers can take interviews");

  const { count } = await prisma.interview.updateMany({ where: { id, ownerId: null }, data: { ownerId: user.id } });
  if (!count) {
    return fail((await prisma.interview.count({ where: { id } })) ? "Someone else already took this interview" : "This interview no longer exists");
  }
  const iv = await prisma.interview.update({ where: { id }, data: { skippedBy: { set: [] } } });
  if (iv.createdById && iv.createdById !== user.id) {
    await prisma.notification.create({
      data: {
        userId: iv.createdById,
        title: `${user.nickname} took ${iv.companyName}`,
        body: `${INTERVIEW_TYPES[iv.type].label}${iv.scheduledAt ? "" : " · they'll book the time with the calendar link"}`,
        link: interviewLink(id),
      },
    });
  }
  refresh();
  return { ok: true };
}

/** "Not for me": hides an open interview from this caller. */
export async function skipInterview(id: string): Promise<Result> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not signed in");
  if (!user.permissions.has("interviews.attend")) return fail("Only callers can do this");
  if (!(await prisma.interview.count({ where: { id, ownerId: null } }))) return fail("This interview isn't open any more");
  await prisma.interview.update({ where: { id }, data: { skippedBy: { connect: { id: user.id } } } });
  refresh();
  return { ok: true };
}
