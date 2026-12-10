import "server-only";
import { listBidders } from "@/lib/bidders";
import { listAttendees } from "@/lib/attendees";
import { bidReach, interviewStats, loadBids, loadInterviews, type Period } from "@/lib/analytics";
import { periodPlan } from "@/lib/analytics-plan";
import type { BidderRank, CallerRank } from "@/lib/ranking";

const EVERYONE = { bidderIds: null, callerIds: null };

/**
 * Everyone's numbers for a period, and the bidder / caller rankings built from them.
 * Shared by Analytics and the dashboard so both show the same rank.
 */
export async function teamRanks(period: Pick<Period, "from" | "to">, now = new Date()) {
  const [bidders, callers, teamBids, teamIvs] = await Promise.all([
    listBidders(),
    listAttendees(),
    loadBids(period, EVERYONE),
    loadInterviews(period, EVERYONE),
  ]);

  const doneBy = new Map<string, number>();
  for (const b of teamBids) doneBy.set(b.bidderId, (doneBy.get(b.bidderId) ?? 0) + 1);
  const planAll = await periodPlan(
    period.from,
    period.to,
    bidders.map((b) => ({ id: b.id, name: b.nickname })),
    doneBy,
  );

  const bidderRanks: BidderRank[] = bidders.map((b) => {
    const plan = planAll.find((r) => r.id === b.id)!;
    const reach = teamBids.filter((x) => x.bidderId === b.id).map(bidReach);
    return {
      id: b.id,
      name: b.nickname,
      bids: reach.length,
      target: plan.hasPlan ? plan.target : null,
      planRate: plan.hasPlan && plan.target > 0 ? plan.done / plan.target : null,
      status: plan.status,
      got: reach.filter((r) => r >= 1).length,
      offers: reach.filter((r) => r >= 5).length,
    };
  });
  const callerRanks: CallerRank[] = callers.map((c) => {
    const s = interviewStats(
      teamIvs.filter((i) => i.ownerId === c.id),
      now,
    );
    return { id: c.id, name: c.nickname, held: s.held, passed: s.passed, failed: s.failed, passRate: s.passRate, offers: s.offers, upcoming: s.upcoming };
  });

  return {
    bidders,
    callers,
    teamBids,
    teamIvs,
    planAll,
    bidderRanks,
    callerRanks,
    /** Someone has a plan in this period: bidders are ranked by plan %, otherwise by bids. */
    anyPlan: planAll.some((r) => r.hasPlan),
  };
}
