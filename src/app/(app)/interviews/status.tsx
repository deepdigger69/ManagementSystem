import { Ban, CalendarClock, CircleCheck, CircleX, Hand, Hourglass, Repeat, UserX, type LucideIcon } from "lucide-react";
import type { CalendarItem } from "./types";

/**
 * What the calendar colors an interview by. "Scheduled" is split in two: still to
 * come, or over with no result yet (needs the caller's attention).
 */
export type CalStatus = "open" | "scheduled" | "awaiting" | "passed" | "failed" | "noShow" | "rescheduled" | "cancelled";

export const STATUS_STYLE: Record<CalStatus, { label: string; hint: string; icon: LucideIcon; chip: string; bar: string; pill: string }> = {
  open: {
    label: "Open",
    hint: "No caller yet: any caller can take it",
    icon: Hand,
    chip: "bg-cyan-50 text-cyan-900 hover:bg-cyan-100 border-l-[3px] border-cyan-500 outline-1 outline-dashed outline-cyan-500 -outline-offset-1",
    bar: "bg-cyan-500",
    pill: "bg-cyan-50 text-cyan-800 ring-cyan-600/25",
  },
  scheduled: {
    label: "Scheduled",
    hint: "Coming up",
    icon: CalendarClock,
    chip: "bg-blue-100 text-blue-900 hover:bg-blue-200 border-l-[3px] border-blue-600",
    bar: "bg-blue-500",
    pill: "bg-blue-50 text-blue-700 ring-blue-600/20",
  },
  awaiting: {
    label: "Awaiting result",
    hint: "It's over but no result was recorded",
    icon: Hourglass,
    chip: "bg-amber-100 text-amber-900 hover:bg-amber-200 border-l-[3px] border-amber-500",
    bar: "bg-amber-500",
    pill: "bg-amber-50 text-amber-800 ring-amber-600/25",
  },
  passed: {
    label: "Passed",
    hint: "Went to the next round",
    icon: CircleCheck,
    chip: "bg-emerald-100 text-emerald-900 hover:bg-emerald-200 border-l-[3px] border-emerald-600",
    bar: "bg-emerald-500",
    pill: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  },
  failed: {
    label: "Failed",
    hint: "Rejected after this round",
    icon: CircleX,
    chip: "bg-red-100 text-red-900 hover:bg-red-200 border-l-[3px] border-red-600",
    bar: "bg-red-500",
    pill: "bg-red-50 text-red-700 ring-red-600/20",
  },
  noShow: {
    label: "No-show",
    hint: "Someone didn't join",
    icon: UserX,
    chip: "bg-fuchsia-100 text-fuchsia-900 hover:bg-fuchsia-200 border-l-[3px] border-fuchsia-600",
    bar: "bg-fuchsia-600",
    pill: "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-600/20",
  },
  rescheduled: {
    label: "Rescheduled",
    hint: "Moved to another time",
    icon: Repeat,
    chip: "bg-violet-100 text-violet-900 hover:bg-violet-200 border-l-[3px] border-violet-600",
    bar: "bg-violet-500",
    pill: "bg-violet-50 text-violet-700 ring-violet-600/20",
  },
  cancelled: {
    label: "Cancelled",
    hint: "Won't happen",
    icon: Ban,
    chip: "bg-slate-100 text-slate-500 line-through hover:bg-slate-200 border-l-[3px] border-slate-400",
    bar: "bg-slate-400",
    pill: "bg-slate-100 text-slate-600 ring-slate-500/20",
  },
};

export const CAL_STATUSES = Object.keys(STATUS_STYLE) as CalStatus[];

export function statusOf(i: Pick<CalendarItem, "result" | "ownerId" | "scheduledAt" | "durationMinutes">, now: Date): CalStatus {
  switch (i.result) {
    case "PASSED":
      return "passed";
    case "FAILED":
      return "failed";
    case "NO_SHOW":
      return "noShow";
    case "RESCHEDULED":
      return "rescheduled";
    case "CANCELLED":
      return "cancelled";
  }
  if (i.ownerId === null) return "open";
  if (i.scheduledAt && new Date(i.scheduledAt).getTime() + i.durationMinutes * 60_000 < now.getTime()) return "awaiting";
  return "scheduled";
}

/** Status of a recorded result (PENDING: still to come, or over without a result). */
export function resultStatus(result: string, scheduledAt: string | Date | null, durationMinutes = 30, now = new Date()): CalStatus {
  return statusOf({ result: result as CalendarItem["result"], ownerId: "x", scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null, durationMinutes }, now);
}

/** Status with its icon and label (never color alone). */
export function StatusPill({ status }: { status: CalStatus }) {
  const s = STATUS_STYLE[status];
  const Icon = s.icon;
  return (
    <span className={`badge ${s.pill}`}>
      <Icon className="size-3" />
      {s.label}
    </span>
  );
}
