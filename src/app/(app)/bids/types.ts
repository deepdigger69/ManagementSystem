import type { BidStatusKey, InterviewTypeKey } from "@/lib/interview-types";

/** One row of the bid sheet, as sent to the browser. */
export type BidRow = {
  id: string;
  date: string; // YYYY-MM-DD
  companyName: string;
  jobUrl: string | null;
  status: BidStatusKey;
  notes: string | null;
  profileId: string | null;
  bidderId: string;
  bidderName: string;
  interviewCount: number;
  /** Other bids (by anyone) on the same job link. */
  duplicates: { date: string; bidderName: string }[];
  canEdit: boolean;
  canDelete: boolean;
  /** Who may change the status by hand: see bidStatusAccess. */
  statusAccess: "all" | "none";
};

/** Values sent from the interview dialog. */
export type InterviewInput = {
  type: InterviewTypeKey;
  /** MEETING: fixed date and time. CALENDAR: booking link, the caller picks the time. */
  linkType: "MEETING" | "CALENDAR";
  bookingUrl?: string;
  /** ISO string (converted from the user's local time in the browser); null = not booked yet. */
  scheduledAt: string | null;
  durationMinutes: number;
  companyName: string;
  recruiterName?: string;
  recruiterEmail?: string;
  meetingUrl?: string;
  receivedMail?: string;
  notes?: string;
  /** null = open: any caller can take it (administrators only). */
  ownerId: string | null;
  /** Job link and profile of the bid, so the caller can prepare (administrators only). */
  job?: { jobUrl: string | null; profileId: string | null };
};

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

export type Option = { id: string; label: string; hint?: string; stack?: string | null };
