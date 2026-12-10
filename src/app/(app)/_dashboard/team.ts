import "server-only";
import { prisma } from "@/lib/db";
import { STAGES, funnelOf, interviewStats, loadBids, loadInterviews, rate, resolvePeriod, roundStats, type Stage } from "@/lib/analytics";
import { teamRanks } from "@/lib/team-ranks";
import { sortCallers } from "@/lib/ranking";
import { teamToday } from "@/lib/team-time";

export const TEAM_RANGES = { today: "Today", week: "This week", month: "This month", year: "This year" } as const;
export type TeamRange = keyof typeof TEAM_RANGES;
export const TEAM_RANGE_KEYS = Object.keys(TEAM_RANGES) as TeamRange[];

const EVERYONE = { bidderIds: null, callerIds: null };
const ymd = (d: Date) => d.toISOString().slice(0, 10);

/** The whole day / week (Mon–Sun) / month / year around today, in team time. */
export function teamPeriod(range: TeamRange) {
  const today = teamToday();
  const [y, m, d] = today.split("-").map(Number);
  switch (range) {
    case "today":
      return { from: today, to: today };
    case "week": {
      const t = new Date(Date.UTC(y, m - 1, d));
      const monday = new Date(Date.UTC(y, m - 1, d - ((t.getUTCDay() + 6) % 7)));
      return { from: ymd(monday), to: ymd(new Date(monday.getTime() + 6 * 86400000)) };
    }
    case "month":
      return { from: `${today.slice(0, 7)}-01`, to: ymd(new Date(Date.UTC(y, m, 0))) };
    case "year":
      return { from: `${y}-01-01`, to: `${y}-12-31` };
  }
}

/** Admin dashboard: the process for the whole team, and the team's results for one range. */
export async function loadTeamDashboard(range: TeamRange) {
  const now = new Date();
  const period = teamPeriod(range);
  const quarter = await resolvePeriod("90d");

  const [ranks, qBids, qIvs, offers] = await Promise.all([
    teamRanks(period, now),
    loadBids(quarter, EVERYONE),
    loadInterviews(quarter, EVERYONE),
    prisma.offer.count({ where: { offeredAt: { gte: new Date(`${period.from}T00:00:00Z`), lte: new Date(`${period.to}T00:00:00Z`) } } }),
  ]);

  /* The process (last 90 days) */
  const teamFunnel = funnelOf(qBids);
  const stageRate = Object.fromEntries(
    STAGES.map((s, i) => [s, i === 0 ? null : rate(teamFunnel[i].count, teamFunnel[i - 1].count)]),
  ) as Record<Stage, number | null>;

  /* Interview results in the range (future ones count as upcoming) */
  const stats = interviewStats(ranks.teamIvs, now);
  const rounds = roundStats(ranks.teamIvs, now);
  const callers = sortCallers(ranks.callerRanks, "passed").filter((c) => c.held + c.upcoming > 0);

  /* Bids against the plan in the range */
  const planned = ranks.planAll.filter((r) => r.hasPlan && r.target > 0);
  const plan = {
    bids: ranks.teamBids.length,
    target: planned.reduce((a, r) => a + r.target, 0),
    expected: planned.reduce((a, r) => a + r.expected, 0),
    done: planned.reduce((a, r) => a + r.done, 0),
    bidders: planned.length,
    /** Completed, ahead or on track. */
    onTrack: planned.filter((r) => ["completed", "ahead", "on-track"].includes(r.status)).length,
    gotInterview: funnelOf(ranks.teamBids)[1].count,
  };

  return {
    range,
    period,
    process: { teamFunnel, myFunnel: null, teamRounds: roundStats(qIvs, now), myRounds: null, stageRate, bids90: qBids.length },
    stats,
    rounds,
    callers,
    offers,
    plan,
  };
}

export type TeamDashboard = Awaited<ReturnType<typeof loadTeamDashboard>>;
