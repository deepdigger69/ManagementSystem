"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { firstIssue } from "@/lib/form";
import { parseDateOnly } from "@/lib/dates";
import { canManageOffer } from "@/lib/offer-access";
import { syncBidStage } from "@/lib/bid-stage";
import { interviewLink } from "@/lib/reminders";
import { OFFER_STATUS_KEYS, type OfferStatusKey } from "@/lib/offer-types";
import type { OfferInput } from "./types";

type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string) => ({ ok: false as const, error });

const date = (label: string) =>
  z.string().transform((v, ctx) => {
    const d = parseDateOnly(v);
    if (!d) {
      ctx.addIssue({ code: "custom", message: `${label} is required` });
      return z.NEVER;
    }
    return d;
  });
const optionalDate = z
  .string()
  .optional()
  .transform((v) => (v ? parseDateOnly(v) : null));
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null);

const OfferSchema = z.object({
  companyName: z.string().trim().min(1, "Company is required").max(200),
  position: optionalText(200),
  employmentType: z.enum(["FULL_TIME", "CONTRACT", "CONTRACT_TO_HIRE", "PART_TIME", "FREELANCE"], { message: "Choose the job type" }),
  workMode: z
    .enum(["REMOTE", "HYBRID", "ONSITE", ""])
    .optional()
    .transform((v) => v || null),
  location: optionalText(200),
  payAmount: z
    .string()
    .optional()
    .transform((v, ctx) => {
      const clean = (v ?? "").replace(/[,\s$€£]/g, "");
      if (!clean) return null;
      const n = Number(clean);
      if (!Number.isFinite(n) || n < 0) {
        ctx.addIssue({ code: "custom", message: "Pay must be a number" });
        return z.NEVER;
      }
      return n;
    }),
  payPeriod: z
    .enum(["YEAR", "MONTH", "HOUR", ""])
    .optional()
    .transform((v) => v || null),
  payCurrency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Currency must be a 3-letter code like USD"),
  offeredAt: date("Offer date"),
  deadline: optionalDate,
  startDate: optionalDate,
  status: z.enum(["PENDING", "NEGOTIATING", "ACCEPTED", "DECLINED", "WITHDRAWN"]),
  notes: optionalText(5000),
});

async function loadBid(bidId: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not signed in");
  const bid = await prisma.bid.findUnique({
    where: { id: bidId },
    include: { interviews: { select: { id: true, ownerId: true, createdById: true } }, offer: true },
  });
  return { user, bid };
}

function refresh() {
  revalidatePath("/offers");
  revalidatePath("/interviews");
  revalidatePath("/bids");
  revalidatePath("/");
}

/** Creates or updates the offer of a bid. Creating one moves the bid to OFFER. */
export async function saveOffer(input: OfferInput): Promise<Result> {
  const { user, bid } = await loadBid(input.bidId);
  if (!bid) return fail("This bid no longer exists");
  if (!canManageOffer(user, bid)) return fail("You can't record an offer for this application");

  const parsed = OfferSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const d = parsed.data;
  if (d.payAmount !== null && !d.payPeriod) return fail("Choose whether the pay is per year, month or hour");

  if (bid.offer) {
    await prisma.offer.update({ where: { id: bid.offer.id }, data: d });
  } else {
    const fromInterview = input.interviewId ? bid.interviews.find((i) => i.id === input.interviewId) : undefined;
    await prisma.$transaction([
      prisma.offer.create({ data: { ...d, bidId: bid.id, createdById: user.id } }),
      prisma.bid.update({ where: { id: bid.id }, data: { status: "OFFER" } }),
      ...(fromInterview ? [prisma.interview.update({ where: { id: fromInterview.id }, data: { result: "PASSED" } })] : []),
    ]);
    // Good news for the people running the team.
    const admins = await prisma.user.findMany({
      where: { role: { in: ["OWNER", "ADMIN"] }, isActive: true, id: { not: user.id } },
      select: { id: true },
    });
    await prisma.notification.createMany({
      data: admins.map((a) => ({
        userId: a.id,
        title: `🎉 Offer from ${d.companyName}`,
        body: `Recorded by ${user.nickname}${d.position ? ` · ${d.position}` : ""}`,
        link: fromInterview ? interviewLink(fromInterview.id) : "/offers",
      })),
    });
  }
  refresh();
  return { ok: true };
}

export async function setOfferStatus(offerId: string, status: OfferStatusKey): Promise<Result> {
  if (!OFFER_STATUS_KEYS.includes(status)) return fail("Unknown status");
  const offer = await prisma.offer.findUnique({ where: { id: offerId }, select: { bidId: true } });
  if (!offer) return fail("This offer no longer exists");
  const { user, bid } = await loadBid(offer.bidId);
  if (!bid || !canManageOffer(user, bid)) return fail("You can't edit this offer");
  await prisma.offer.update({ where: { id: offerId }, data: { status } });
  refresh();
  return { ok: true };
}

/** Removes the offer (e.g. recorded by mistake); the bid goes back to its furthest round. */
export async function deleteOffer(bidId: string): Promise<Result> {
  const { user, bid } = await loadBid(bidId);
  if (!bid) return fail("This bid no longer exists");
  if (!canManageOffer(user, bid)) return fail("You can't edit this offer");
  await prisma.offer.deleteMany({ where: { bidId } });
  await prisma.bid.update({ where: { id: bidId }, data: { status: "NA" } });
  await syncBidStage(bidId);
  refresh();
  return { ok: true };
}
