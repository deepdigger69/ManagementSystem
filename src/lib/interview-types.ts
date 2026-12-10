
/**
 * Interview rounds. Only the recruiter round has a format (AI / phone / video),
 * so one key covers both: RA / RP / RV = recruiter round, HR, TC (technical), FN (final).
 */
export const INTERVIEW_TYPES = {
  RA: { label: "Recruiter · AI", short: "RA", round: "RECRUITER" },
  RP: { label: "Recruiter · Phone", short: "RP", round: "RECRUITER" },
  RV: { label: "Recruiter · Video", short: "RV", round: "RECRUITER" },
  HR: { label: "HR interview", short: "HR", round: "HR" },
  TC: { label: "Technical interview", short: "TC", round: "TC" },
  FN: { label: "Final interview", short: "FN", round: "FN" },
} as const;

export type InterviewTypeKey = keyof typeof INTERVIEW_TYPES;
export const INTERVIEW_TYPE_KEYS = Object.keys(INTERVIEW_TYPES) as InterviewTypeKey[];

export const ROUNDS = {
  RECRUITER: { label: "Recruiter", short: "Recruiter", rank: 1, types: ["RA", "RP", "RV"] as InterviewTypeKey[] },
  HR: { label: "HR interview", short: "HR", rank: 2, types: ["HR"] as InterviewTypeKey[] },
  TC: { label: "Technical interview", short: "TC", rank: 3, types: ["TC"] as InterviewTypeKey[] },
  FN: { label: "Final interview", short: "FN", rank: 4, types: ["FN"] as InterviewTypeKey[] },
} as const;

export type RoundKey = keyof typeof ROUNDS;
export const ROUND_KEYS = Object.keys(ROUNDS) as RoundKey[];

/** Recruiter round formats. */
export const RECRUITER_FORMATS = [
  { type: "RA" as const, label: "AI" },
  { type: "RP" as const, label: "Phone" },
  { type: "RV" as const, label: "Video" },
];

export function roundOf(type: InterviewTypeKey): RoundKey {
  return INTERVIEW_TYPES[type].round;
}

export function roundRank(type: InterviewTypeKey) {
  return ROUNDS[roundOf(type)].rank;
}

/** The usual next step after passing a round. */
export function nextStep(type: InterviewTypeKey): "HR" | "TC" | "FN" | "OFFER" {
  const order = { RECRUITER: "HR", HR: "TC", TC: "FN", FN: "OFFER" } as const;
  return order[roundOf(type)];
}

/** Bid status = how far the application got: bid only, a round, or the outcome. */
export const BID_STATUSES = {
  NA: { label: "N/A", long: "Bid only" },
  RA: { label: "RA", long: INTERVIEW_TYPES.RA.label },
  RP: { label: "RP", long: INTERVIEW_TYPES.RP.label },
  RV: { label: "RV", long: INTERVIEW_TYPES.RV.label },
  HR: { label: "HR", long: INTERVIEW_TYPES.HR.label },
  TC: { label: "TC", long: INTERVIEW_TYPES.TC.label },
  FN: { label: "FN", long: INTERVIEW_TYPES.FN.label },
  OFFER: { label: "Offer", long: "Offer received" },
  REJECTED: { label: "Rejected", long: "Rejected" },
} as const;

export type BidStatusKey = keyof typeof BID_STATUSES;
export const BID_STATUS_KEYS = Object.keys(BID_STATUSES) as BidStatusKey[];

export function isInterviewType(v: string): v is InterviewTypeKey {
  return v in INTERVIEW_TYPES;
}

export function isRound(v: string): v is RoundKey {
  return v in ROUNDS;
}

/** Outcome of an interview. PENDING = not happened yet / no result recorded. */
export const INTERVIEW_RESULTS = {
  PENDING: { label: "Scheduled" },
  PASSED: { label: "Passed" },
  FAILED: { label: "Failed" },
  NO_SHOW: { label: "No-show" },
  RESCHEDULED: { label: "Rescheduled" },
  CANCELLED: { label: "Cancelled" },
} as const;

export type InterviewResultKey = keyof typeof INTERVIEW_RESULTS;
export const INTERVIEW_RESULT_KEYS = Object.keys(INTERVIEW_RESULTS) as InterviewResultKey[];
