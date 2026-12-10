import "server-only";
import type { CurrentUser } from "@/lib/auth";
import type { Prisma } from "@/generated/prisma/client";
import { isAdminRole } from "@/lib/roles";

/** Applications (bids) whose offers the user may see: all, or their own bids and interviews. */
export function offerBidScope(user: CurrentUser): Prisma.BidWhereInput {
  if (user.permissions.has("offers.viewAll")) return {};
  if (user.permissions.has("offers.view")) {
    return { OR: [{ bidderId: user.id }, { interviews: { some: { OR: [{ ownerId: user.id }, { createdById: user.id }] } } }] };
  }
  return { id: "__none__" };
}

/** Offers the user may see. */
export function offerScope(user: CurrentUser): Prisma.OfferWhereInput {
  return { bid: offerBidScope(user) };
}

/**
 * Record / edit / remove the offer of a bid: administrators, or people with
 * "offers.manage" on applications whose interviews they took (or recorded).
 * Bidders and callers only see offers by default.
 */
export function canManageOffer(
  user: CurrentUser,
  bid: { bidderId: string; interviews: { ownerId: string | null; createdById: string | null }[] },
) {
  if (!user.permissions.has("offers.manage")) return false;
  // Administrators with "offers.manage": every offer. Employees: applications whose interviews they took.
  if (isAdminRole(user.role)) return true;
  return bid.interviews.some((i) => i.ownerId === user.id || i.createdById === user.id);
}
