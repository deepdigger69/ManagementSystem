import "server-only";
import type { CurrentUser } from "@/lib/auth";
import type { Prisma } from "@/generated/prisma/client";
import { isAdminRole } from "@/lib/roles";

/** Bids the user may see. */
export function bidScope(user: CurrentUser): Prisma.BidWhereInput {
  if (user.permissions.has("bids.viewAll")) return {};
  if (user.permissions.has("bids.view")) return { bidderId: user.id };
  return { id: "__none__" };
}

export function canEditBid(user: CurrentUser, bid: { bidderId: string }) {
  if (user.permissions.has("bids.editAll")) return true;
  return bid.bidderId === user.id && user.permissions.has("bids.edit");
}

export function canDeleteBid(user: CurrentUser, bid: { bidderId: string }) {
  if (user.permissions.has("bids.deleteAll")) return true;
  return bid.bidderId === user.id && user.permissions.has("bids.delete");
}

/**
 * Interviews the user may see: everything, or the ones they attend, recorded, or that belong to their bids.
 * Callers also see open interviews (no caller yet), so they can take one.
 */
export function interviewScope(user: CurrentUser): Prisma.InterviewWhereInput {
  if (user.permissions.has("interviews.viewAll")) return {};
  if (user.permissions.has("interviews.view")) {
    return {
      OR: [
        { ownerId: user.id },
        { createdById: user.id },
        { bid: { bidderId: user.id } }, // a bidder follows the interviews of their bids
        ...(user.permissions.has("interviews.attend") ? [{ ownerId: null }] : []),
      ],
    };
  }
  return { id: "__none__" };
}

/**
 * Callers (employees who attend interviews and don't assign them) see only the time, round,
 * status and caller of other callers' interviews: the details stay with that caller.
 */
export function limitedInterviewView(user: CurrentUser) {
  return user.role === "EMPLOYEE" && user.permissions.has("interviews.attend") && !user.permissions.has("interviews.assign");
}

/** Full details: always, except a caller looking at another caller's interview. Open ones stay visible so they can be taken. */
export function canSeeInterviewDetails(
  user: CurrentUser,
  iv: { ownerId: string | null; bid?: { bidderId: string } | null },
) {
  if (!limitedInterviewView(user)) return true;
  return iv.ownerId === null || iv.ownerId === user.id || iv.bid?.bidderId === user.id;
}

/**
 * Who may change a bid's status by hand: only the owner and administrators.
 * They read the recruiter's email and schedule the interview; after that the
 * caller's results move it forward. Bidders only bid.
 */
export type StatusAccess = "all" | "none";
export function bidStatusAccess(user: CurrentUser, bid: { bidderId: string; status: string }): StatusAccess {
  // Needs "bids.status" (administrators by default) and the right to edit that bid.
  if (!canEditBid(user, bid)) return "none";
  return user.permissions.has("bids.status") ? "all" : "none";
}

/**
 * Edit / delete an interview and record its result: administrators, and the caller who
 * takes it. Open interviews (no caller) are edited by administrators until someone takes them.
 */
export function canEditInterview(user: CurrentUser, iv: { ownerId: string | null; createdById: string | null }) {
  // Assigning interviews (administrators by default) covers every interview, open ones included.
  if (user.permissions.has("interviews.assign")) return true;
  if (!user.permissions.has("interviews.edit")) return false;
  // Employees edit only as callers; administrators don't attend.
  if (!isAdminRole(user.role) && !user.permissions.has("interviews.attend")) return false;
  if (iv.ownerId === null) return false;
  // Callers keep to their own interviews, whatever else they may do.
  if (limitedInterviewView(user)) return iv.ownerId === user.id;
  // Editing other callers' interviews needs its own permission (seeing them isn't enough).
  if (user.permissions.has("interviews.editAll")) return true;
  return iv.ownerId === user.id || iv.createdById === user.id;
}
