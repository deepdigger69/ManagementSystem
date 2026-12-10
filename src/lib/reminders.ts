import "server-only";
import { prisma } from "@/lib/db";
import { INTERVIEW_TYPES } from "@/lib/interview-types";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const SWEEP_EVERY = 30 * 1000;

const g = globalThis as unknown as { lastReminderSweep?: number };

export function interviewLink(id: string) {
  return `/interviews?open=${id}`;
}

function inWords(ms: number) {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return `in ${min} min`;
  const h = Math.round(min / 60);
  if (h >= 20) return "in 1 day";
  return `in ${h} hour${h === 1 ? "" : "s"}`;
}

/**
 * Creates the "1 day before" and "1 hour before" reminders that are due.
 * Idempotent (each interview's reminded1dAt / reminded1hAt is claimed atomically),
 * throttled, and safe to call on every notification poll.
 */
export async function runReminderSweep(force = false) {
  const now = Date.now();
  if (!force && g.lastReminderSweep && now - g.lastReminderSweep < SWEEP_EVERY) return;
  g.lastReminderSweep = now;

  const due = await prisma.interview.findMany({
    where: {
      result: "PENDING",
      ownerId: { not: null },
      scheduledAt: { gt: new Date(now), lte: new Date(now + DAY) },
      OR: [{ reminded1dAt: null }, { reminded1hAt: null, scheduledAt: { lte: new Date(now + HOUR) } }],
    },
    select: { id: true, type: true, companyName: true, scheduledAt: true, durationMinutes: true, ownerId: true, recruiterName: true, reminded1hAt: true },
  });

  for (const iv of due) {
    if (!iv.scheduledAt || !iv.ownerId) continue;
    const left = iv.scheduledAt.getTime() - now;
    const hourly = left <= HOUR;
    // Claim the reminder; if another request already did, skip. The 1-hour one also covers the 1-day one.
    const claimed = await prisma.interview.updateMany({
      where: hourly ? { id: iv.id, reminded1hAt: null } : { id: iv.id, reminded1dAt: null },
      data: hourly ? { reminded1hAt: new Date(now), reminded1dAt: new Date(now) } : { reminded1dAt: new Date(now) },
    });
    if (claimed.count === 0) continue;

    await prisma.notification.create({
      data: {
        userId: iv.ownerId,
        title: `Interview ${inWords(left)}: ${iv.companyName}`,
        body: `${INTERVIEW_TYPES[iv.type].label} · ${iv.durationMinutes} min${iv.recruiterName ? ` · ${iv.recruiterName}` : ""}`,
        link: interviewLink(iv.id),
      },
    });
  }
}

/** Tells a caller about an interview they were given or that moved. */
export async function notifyCaller(
  userId: string,
  kind: "assigned" | "rescheduled",
  iv: { id: string; companyName: string; type: keyof typeof INTERVIEW_TYPES; durationMinutes: number },
) {
  await prisma.notification.create({
    data: {
      userId,
      title: kind === "assigned" ? `New interview: ${iv.companyName}` : `Interview moved: ${iv.companyName}`,
      body: `${INTERVIEW_TYPES[iv.type].label} · ${iv.durationMinutes} min`,
      link: interviewLink(iv.id),
    },
  });
}
