import "server-only";
import { prisma } from "@/lib/db";
import { effectivePermissions } from "@/lib/auth";

const include = {
  employeeTypes: { include: { permissions: true }, orderBy: { name: "asc" } },
  permissionOverrides: true,
} as const;

/** Bidders = active employees who can add bids (Bidder, or Bidder & Caller). Plans are for them. */
export async function listBidders() {
  const users = await prisma.user.findMany({ where: { isActive: true, role: "EMPLOYEE" }, orderBy: { nickname: "asc" }, include });
  return users.filter((u) => effectivePermissions(u).has("bids.create"));
}

export async function isBidder(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, include });
  return !!user && user.role === "EMPLOYEE" && effectivePermissions(user).has("bids.create");
}
