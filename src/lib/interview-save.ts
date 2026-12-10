import "server-only";
import { prisma } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth";
import { canAttend, listAttendees } from "@/lib/attendees";
import { cleanJobUrl, jobUrlKey } from "@/lib/job-url";
import { INTERVIEW_TYPES, type InterviewTypeKey } from "@/lib/interview-types";
import { interviewLink } from "@/lib/reminders";
import { emptyToNull, type ParsedInterview } from "@/lib/interview-schema";

type Prepared =
  | { error: string }
  | {
      data: {
        type: InterviewTypeKey;
        linkType: "MEETING" | "CALENDAR";
        bookingUrl: string | null;
        scheduledAt: Date | null;
        durationMinutes: number;
        companyName: string;
        recruiterName: string | null;
        recruiterEmail: string | null;
        meetingUrl: string | null;
        receivedMail: string | null;
        notes: string | null;
        ownerId: string | null;
      };
      job: { jobUrl: string | null; jobUrlKey: string | null; profileId: string | null } | null;
    };

/** Checks links, the caller and the bid's job info, and turns the form into database fields. */
export async function prepareInterview(user: CurrentUser, d: ParsedInterview, currentOwnerId?: string | null): Promise<Prepared> {
  const admin = user.permissions.has("interviews.assign");
  if (d.ownerId === null && !admin && currentOwnerId !== null) {
    return { error: "You can't leave an interview open for callers" };
  }
  if (d.ownerId && d.ownerId !== currentOwnerId && !(await canAttend(d.ownerId))) {
    return { error: "Only callers can be assigned to an interview" };
  }

  const link = (v: string | undefined, what: string) => {
    if (!v) return { url: null };
    const url = cleanJobUrl(v);
    return url ? { url } : { error: `Invalid ${what}` };
  };
  const meeting = link(d.meetingUrl, "meeting link");
  if ("error" in meeting) return { error: meeting.error! };
  const booking = link(d.linkType === "CALENDAR" ? d.bookingUrl : undefined, "calendar link");
  if ("error" in booking) return { error: booking.error! };

  let job: { jobUrl: string | null; jobUrlKey: string | null; profileId: string | null } | null = null;
  if (d.job && admin) {
    const jobUrl = d.job.jobUrl?.trim() ? cleanJobUrl(d.job.jobUrl) : null;
    if (d.job.jobUrl?.trim() && !jobUrl) return { error: "Invalid job link" };
    if (d.job.profileId && !(await prisma.profile.count({ where: { id: d.job.profileId } }))) return { error: "That profile no longer exists" };
    job = { jobUrl, jobUrlKey: jobUrlKey(jobUrl), profileId: d.job.profileId };
  }

  return {
    data: {
      type: d.type,
      linkType: d.linkType,
      bookingUrl: booking.url,
      scheduledAt: d.scheduledAt,
      durationMinutes: d.durationMinutes,
      companyName: d.companyName,
      recruiterName: emptyToNull(d.recruiterName),
      recruiterEmail: emptyToNull(d.recruiterEmail),
      meetingUrl: meeting.url,
      receivedMail: emptyToNull(d.receivedMail),
      notes: emptyToNull(d.notes),
      ownerId: d.ownerId,
    },
    job,
  };
}

/** Saves the job link and profile on the bid (one place for every round). */
export async function applyJob(bidId: string | null, job: { jobUrl: string | null; jobUrlKey: string | null; profileId: string | null } | null) {
  if (!bidId || !job) return;
  await prisma.bid.update({ where: { id: bidId }, data: job });
}

/** Tells every caller there's an open interview they can take. */
export async function notifyOpenInterview(iv: { id: string; companyName: string; type: InterviewTypeKey; bidId: string | null }, exceptUserId?: string) {
  const [callers, bid] = await Promise.all([
    listAttendees(),
    iv.bidId ? prisma.bid.findUnique({ where: { id: iv.bidId }, select: { profile: { select: { name: true, stack: true } } } }) : null,
  ]);
  const profile = bid?.profile ? ` · ${bid.profile.name}${bid.profile.stack ? ` (${bid.profile.stack})` : ""}` : "";
  const to = callers.filter((c) => c.id !== exceptUserId);
  if (!to.length) return;
  await prisma.notification.createMany({
    data: to.map((c) => ({
      userId: c.id,
      title: `Open interview: ${iv.companyName}`,
      body: `${INTERVIEW_TYPES[iv.type].label}${profile} · take it if it's for you`,
      link: interviewLink(iv.id),
    })),
  });
}
