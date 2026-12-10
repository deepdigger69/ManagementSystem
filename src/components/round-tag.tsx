import { INTERVIEW_TYPES, ROUNDS, type InterviewTypeKey, type RoundKey } from "@/lib/interview-types";

/**
 * Interview rounds are solid tags in hues the result statuses don't use
 * (statuses are pale pills), so a round is never mistaken for a status.
 */
export const ROUND_STYLE: Record<RoundKey, { solid: string; dot: string }> = {
  RECRUITER: { solid: "bg-indigo-600 text-white", dot: "bg-indigo-600" },
  HR: { solid: "bg-teal-700 text-white", dot: "bg-teal-700" },
  TC: { solid: "bg-orange-600 text-white", dot: "bg-orange-600" },
  FN: { solid: "bg-rose-600 text-white", dot: "bg-rose-600" },
};

/** "RV", or with `long` "Recruiter · Video". */
export function RoundTag({ type, long, className = "" }: { type: InterviewTypeKey; long?: boolean; className?: string }) {
  const t = INTERVIEW_TYPES[type];
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded px-1.5 text-[10.5px] leading-[18px] font-semibold tracking-wide ${ROUND_STYLE[t.round].solid} ${className}`}
      title={t.label}
      data-round={t.round}
    >
      {long ? t.label : t.short}
    </span>
  );
}

export function RoundDot({ round }: { round: RoundKey }) {
  return <span className={`size-2 shrink-0 rounded-full ${ROUND_STYLE[round].dot}`} aria-hidden title={ROUNDS[round].label} />;
}
