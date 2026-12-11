import type { BidStatusKey, InterviewResultKey, InterviewTypeKey } from "@/lib/interview-types";

export type CalendarView = "month" | "week" | "list";

/** One interview as sent to the calendar. Times are ISO strings; the browser shows them in local time. */
export type CalendarItem = {
  id: string;
  type: InterviewTypeKey;
  /** null = calendar link, not booked yet. */
  scheduledAt: string | null;
  linkType: "MEETING" | "CALENDAR";
  bookingUrl: string | null;
  durationMinutes: number;
  companyName: string;
  recruiterName: string | null;
  recruiterEmail: string | null;
  meetingUrl: string | null;
  receivedMail: string | null;
  notes: string | null;
  result: InterviewResultKey;
  /** null = open: any caller can take it. */
  ownerId: string | null;
  ownerName: string | null;
  createdByName: string | null;
  bidId: string | null;
  bidDate: string | null;
  jobUrl: string | null;
  /** How far the whole application got (bid status). */
  bidStatus: BidStatusKey | null;
  profileId: string | null;
  profileName: string | null;
  profileStack: string | null;
  canEdit: boolean;
  /** Record / undo the offer of this application. */
  canOffer: boolean;
  /** The user can open the bid sheet. */
  canOpenBid: boolean;
  /** Another caller's interview: only time, round, status and caller are sent. */
  limited: boolean;
};

export type CalendarStats = { next24h: number; upcoming: number; awaiting: number; passRate: number | null };
