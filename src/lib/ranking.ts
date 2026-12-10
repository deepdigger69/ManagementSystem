/** Ranking rules, shared by the server (your rank) and the sortable tables. Pure functions. */

export type BidderRank = {
  id: string;
  name: string;
  bids: number;
  /** null = no plan for this period. */
  target: number | null;
  /** done / target, 0..n (1 = 100%). */
  planRate: number | null;
  status: string;
  /** Bids that reached the recruiter round. */
  got: number;
  offers: number;
};

export type CallerRank = {
  id: string;
  name: string;
  held: number;
  passed: number;
  failed: number;
  passRate: number | null;
  offers: number;
  upcoming: number;
};

export const BIDDER_SORTS = {
  plan: "Plan %",
  bids: "Bids",
  got: "Interviews",
  offers: "Offers",
} as const;
export type BidderSort = keyof typeof BIDDER_SORTS;

export const CALLER_SORTS = {
  passed: "Passed",
  held: "Held",
  passRate: "Pass rate",
  offers: "Offers",
} as const;
export type CallerSort = keyof typeof CALLER_SORTS;

const desc = (a: number | null, b: number | null) => (b ?? -1) - (a ?? -1);

export function sortBidders(rows: BidderRank[], by: BidderSort) {
  return [...rows].sort((a, b) => {
    const main =
      by === "plan" ? desc(a.planRate, b.planRate) : by === "bids" ? b.bids - a.bids : by === "got" ? b.got - a.got : b.offers - a.offers;
    return main || b.bids - a.bids || b.got - a.got || a.name.localeCompare(b.name);
  });
}

export function sortCallers(rows: CallerRank[], by: CallerSort) {
  return [...rows].sort((a, b) => {
    const main =
      by === "passed"
        ? b.passed - a.passed
        : by === "held"
          ? b.held - a.held
          : by === "passRate"
            ? desc(a.passRate, b.passRate)
            : b.offers - a.offers;
    return main || b.passed - a.passed || b.held - a.held || a.name.localeCompare(b.name);
  });
}

/** 1-based position, or null when the person isn't in the list. */
export function rankOf<T extends { id: string }>(sorted: T[], id: string) {
  const i = sorted.findIndex((r) => r.id === id);
  return i < 0 ? null : i + 1;
}
