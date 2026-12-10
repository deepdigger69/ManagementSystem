import "server-only";
import { prisma } from "@/lib/db";
import { teamDate, teamToday } from "@/lib/team-time";
import { ROUNDS, ROUND_KEYS, roundOf, roundRank, type InterviewTypeKey, type RoundKey } from "@/lib/interview-types";

/* ---------- Periods ---------- */

export const RANGES = {
  today: "Today",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  month: "This month",
  lastMonth: "Last month",
  year: "This year",
  all: "All time",
} as const;
export type RangeKey = keyof typeof RANGES;
export const RANGE_KEYS = Object.keys(RANGES) as RangeKey[];

export type Bucket = "day" | "week" | "month";
export type Period = { key: RangeKey; from: string; to: string; bucket: Bucket };

const ymdUTC = (d: Date) => d.toISOString().slice(0, 10);
const parse = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
const shift = (ymd: string, days: number) => {
  const d = parse(ymd);
  d.setUTCDate(d.getUTCDate() + days);
  return ymdUTC(d);
};
const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000) + 1;

/** Turns a range key into inclusive team-time dates. "All time" starts at the first bid or interview. */
export async function resolvePeriod(key: RangeKey): Promise<Period> {
  const today = teamToday();
  const [y, m] = today.split("-").map(Number);
  let from: string;
  let to = today;
  switch (key) {
    case "today":
      from = today;
      break;
    case "7d":
      from = shift(today, -6);
      break;
    case "30d":
      from = shift(today, -29);
      break;
    case "90d":
      from = shift(today, -89);
      break;
    case "month":
      from = `${today.slice(0, 7)}-01`;
      break;
    case "lastMonth": {
      const first = new Date(Date.UTC(y, m - 2, 1));
      from = ymdUTC(first);
      to = ymdUTC(new Date(Date.UTC(y, m - 1, 0)));
      break;
    }
    case "year":
      from = `${y}-01-01`;
      break;
    case "all": {
      const [bid, iv] = await Promise.all([
        prisma.bid.findFirst({ orderBy: { date: "asc" }, select: { date: true } }),
        prisma.interview.findFirst({ where: { scheduledAt: { not: null } }, orderBy: { scheduledAt: "asc" }, select: { scheduledAt: true } }),
      ]);
      const firsts = [bid && ymdUTC(bid.date), iv?.scheduledAt && teamDate(iv.scheduledAt)].filter(Boolean) as string[];
      from = firsts.length ? firsts.sort()[0] : shift(today, -29);
      if (from > today) from = today;
      break;
    }
  }
  const span = daysBetween(from, to);
  return { key, from, to, bucket: span <= 31 ? "day" : span <= 120 ? "week" : "month" };
}

/** Start of the bucket a day falls into (weeks start on Monday). */
function bucketOf(ymd: string, bucket: Bucket) {
  if (bucket === "day") return ymd;
  if (bucket === "month") return `${ymd.slice(0, 7)}-01`;
  const d = parse(ymd);
  return shift(ymd, -((d.getUTCDay() + 6) % 7));
}

/** Every bucket in the period, in order, so empty days still show. */
export function bucketsOf(p: Period) {
  const out: string[] = [];
  let cur = bucketOf(p.from, p.bucket);
  while (cur <= p.to) {
    out.push(cur);
    if (p.bucket === "day") cur = shift(cur, 1);
    else if (p.bucket === "week") cur = shift(cur, 7);
    else {
      const d = parse(cur);
      cur = ymdUTC(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)));
    }
  }
  return out;
}

/* ---------- Funnel ---------- */

export const STAGES = ["BIDS", ...ROUND_KEYS, "OFFER"] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_LABEL: Record<Stage, string> = {
  BIDS: "Bids",
  RECRUITER: "Recruiter",
  HR: "HR",
  TC: "Technical",
  FN: "Final",
  OFFER: "Offer",
};

const STATUS_RANK: Record<string, number> = { RA: 1, RP: 1, RV: 1, HR: 2, TC: 3, FN: 4, OFFER: 5 };
const FAILED_RESULTS = new Set(["CANCELLED"]);

type BidLite = {
  status: string;
  offer: { id: string } | null;
  interviews: { type: InterviewTypeKey; result: string }[];
};

/** How far a bid got: 0 = no interview yet, 1..4 = rounds, 5 = offer. */
export function bidReach(b: BidLite) {
  let rank = STATUS_RANK[b.status] ?? 0;
  if (b.offer) rank = 5;
  for (const iv of b.interviews) if (!FAILED_RESULTS.has(iv.result)) rank = Math.max(rank, roundRank(iv.type));
  return rank;
}

export function funnelOf(bids: BidLite[]) {
  const counts = STAGES.map(() => 0);
  for (const b of bids) {
    const r = bidReach(b);
    for (let i = 0; i <= r; i++) counts[i]++;
  }
  return STAGES.map((stage, i) => ({ stage, label: STAGE_LABEL[stage], count: counts[i] }));
}

/* ---------- Loading ---------- */

export type Scope = {
  /** Bids of these bidders (null = everyone's). */
  bidderIds: string[] | null;
  /** Interviews these people attended (null = everyone's). */
  callerIds: string[] | null;
};

export async function loadBids(p: Pick<Period, "from" | "to">, scope: Scope) {
  if (scope.bidderIds?.length === 0) return [];
  return prisma.bid.findMany({
    where: {
      date: { gte: parse(p.from), lte: parse(p.to) },
      ...(scope.bidderIds ? { bidderId: { in: scope.bidderIds } } : {}),
    },
    select: {
      date: true,
      status: true,
      bidderId: true,
      profileId: true,
      offer: { select: { id: true } },
      interviews: { select: { type: true, result: true } },
    },
  });
}

export async function loadInterviews(p: Pick<Period, "from" | "to">, scope: Scope) {
  if (scope.callerIds?.length === 0) return [];
  // Query a little wider, then keep what falls in the period in team time.
  const rows = await prisma.interview.findMany({
    where: {
      scheduledAt: { gte: parse(shift(p.from, -1)), lt: parse(shift(p.to, 2)) },
      ...(scope.callerIds ? { ownerId: { in: scope.callerIds } } : {}),
    },
    select: { type: true, result: true, scheduledAt: true, ownerId: true, bidId: true, bid: { select: { status: true, offer: { select: { id: true } } } } },
  });
  return rows
    .flatMap((r) => (r.scheduledAt ? [{ ...r, scheduledAt: r.scheduledAt, day: teamDate(r.scheduledAt) }] : []))
    .filter((r) => r.day >= p.from && r.day <= p.to);
}

export type BidRow = Awaited<ReturnType<typeof loadBids>>[number];
export type InterviewRow = Awaited<ReturnType<typeof loadInterviews>>[number];

/* ---------- Interview numbers ---------- */

/** Took place (not cancelled / moved, and not in the future). */
export function isHeld(iv: { result: string; scheduledAt: Date }, now = new Date()) {
  return iv.result !== "CANCELLED" && iv.result !== "RESCHEDULED" && iv.scheduledAt <= now;
}

export function interviewStats(ivs: InterviewRow[], now = new Date()) {
  const held = ivs.filter((i) => isHeld(i, now));
  const passed = held.filter((i) => i.result === "PASSED").length;
  const failed = held.filter((i) => i.result === "FAILED").length;
  const noShow = held.filter((i) => i.result === "NO_SHOW").length;
  const upcoming = ivs.filter((i) => i.scheduledAt > now && i.result !== "CANCELLED" && i.result !== "RESCHEDULED").length;
  const offers = new Set(ivs.filter((i) => i.bidId && (i.bid?.offer || i.bid?.status === "OFFER")).map((i) => i.bidId)).size;
  return {
    held: held.length,
    passed,
    failed,
    noShow,
    awaiting: held.length - passed - failed - noShow,
    upcoming,
    offers,
    passRate: passed + failed ? passed / (passed + failed) : null,
  };
}

export function roundStats(ivs: InterviewRow[], now = new Date()) {
  return ROUND_KEYS.map((round) => {
    const s = interviewStats(
      ivs.filter((i) => roundOf(i.type) === round),
      now,
    );
    return { round, label: ROUNDS[round].label, ...s };
  });
}

/* ---------- Time series ---------- */

export function bidSeries(p: Period, bids: BidRow[]) {
  const keys = bucketsOf(p);
  const map = new Map(keys.map((k) => [k, 0]));
  for (const b of bids) {
    const k = bucketOf(ymdUTC(b.date), p.bucket);
    map.set(k, (map.get(k) ?? 0) + 1);
  }
  return keys.map((k) => ({ key: k, values: [map.get(k) ?? 0] }));
}

/** Interviews per bucket, split by round (cancelled and moved ones left out). */
export function interviewSeries(p: Period, ivs: InterviewRow[]) {
  const keys = bucketsOf(p);
  const map = new Map(keys.map((k) => [k, ROUND_KEYS.map(() => 0)]));
  for (const iv of ivs) {
    if (iv.result === "CANCELLED" || iv.result === "RESCHEDULED") continue;
    const row = map.get(bucketOf(iv.day, p.bucket));
    if (row) row[ROUND_KEYS.indexOf(roundOf(iv.type) as RoundKey)]++;
  }
  return keys.map((k) => ({ key: k, values: map.get(k)! }));
}

export const rate = (part: number, whole: number) => (whole ? part / whole : null);
