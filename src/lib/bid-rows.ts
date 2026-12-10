import "server-only";
import { prisma } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth";
import { bidStatusAccess, canDeleteBid, canEditBid } from "@/lib/bid-access";
import { toDateInput } from "@/lib/dates";
import type { BidRow } from "@/app/(app)/bids/types";

export const bidRowInclude = {
  bidder: { select: { nickname: true } },
  _count: { select: { interviews: true } },
} as const;

type BidWithRelations = {
  id: string;
  date: Date;
  companyName: string;
  jobUrl: string | null;
  jobUrlKey: string | null;
  status: BidRow["status"];
  notes: string | null;
  profileId: string | null;
  bidderId: string;
  bidder: { nickname: string };
  _count: { interviews: number };
};

/** Converts DB bids into sheet rows, including duplicate info for their job links. */
export async function toBidRows(user: CurrentUser, bids: BidWithRelations[]): Promise<BidRow[]> {
  const keys = [...new Set(bids.map((b) => b.jobUrlKey).filter((k): k is string => !!k))];
  const others = keys.length
    ? await prisma.bid.findMany({
        where: { jobUrlKey: { in: keys } },
        select: { id: true, jobUrlKey: true, date: true, bidder: { select: { nickname: true } } },
        orderBy: { date: "asc" },
      })
    : [];

  return bids.map((b) => ({
    id: b.id,
    date: toDateInput(b.date),
    companyName: b.companyName,
    jobUrl: b.jobUrl,
    status: b.status,
    notes: b.notes,
    profileId: b.profileId,
    bidderId: b.bidderId,
    bidderName: b.bidder.nickname,
    interviewCount: b._count.interviews,
    duplicates: b.jobUrlKey
      ? others
          .filter((o) => o.jobUrlKey === b.jobUrlKey && o.id !== b.id)
          .map((o) => ({ date: toDateInput(o.date), bidderName: o.bidder.nickname }))
      : [],
    canEdit: canEditBid(user, b),
    canDelete: canDeleteBid(user, b),
    statusAccess: bidStatusAccess(user, b),
  }));
}
