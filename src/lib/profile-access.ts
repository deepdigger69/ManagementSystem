import "server-only";
import type { CurrentUser } from "@/lib/auth";
import type { Prisma } from "@/generated/prisma/client";

/** True if the user sees every profile (not only assigned ones). */
export function seesAllProfiles(user: CurrentUser) {
  return user.permissions.has("profiles.viewAll") || user.permissions.has("profiles.manage");
}

/** Prisma filter for the profiles this user may see / use. */
export function profileScope(user: CurrentUser): Prisma.ProfileWhereInput {
  if (seesAllProfiles(user)) return {};
  if (user.permissions.has("profiles.view")) return { assignments: { some: { userId: user.id } } };
  return { id: "__none__" };
}
