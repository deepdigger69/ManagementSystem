import "server-only";
import { prisma } from "@/lib/db";
import { roundRank, type BidStatusKey } from "@/lib/interview-types";

/**
 * Works out how far an application got from its interviews:
 *  - the furthest round reached (cancelled interviews don't count),
 *  - REJECTED when the latest interview failed,
 *  - N/A when no interview is left.
 * OFFER is set by hand and is kept.
 */
export async function syncBidStage(bidId: string | null | undefined) {
  if (!bidId) return;
  const bid = await prisma.bid.findUnique({ where: { id: bidId }, select: { status: true } });
  if (!bid || bid.status === "OFFER") return;

  const list = await prisma.interview.findMany({
    where: { bidId, result: { not: "CANCELLED" } },
    orderBy: { scheduledAt: "asc" },
    select: { type: true, result: true },
  });

  let status: BidStatusKey = "NA";
  if (list.length) {
    const furthest = list.reduce((best, i) => (roundRank(i.type) >= roundRank(best.type) ? i : best));
    status = list[list.length - 1].result === "FAILED" ? "REJECTED" : furthest.type;
  }
  if (status !== bid.status) await prisma.bid.update({ where: { id: bidId }, data: { status } });
}
