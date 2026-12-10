import "server-only";
import { prisma } from "@/lib/db";
import { effectivePermissions } from "@/lib/auth";
import type { Role } from "@/lib/roles";

const include = {
  employeeTypes: { include: { permissions: true }, orderBy: { name: "asc" } },
  permissionOverrides: true,
} as const;

/**
 * People who can be assigned to take an interview: active employees with
 * "interviews.attend" (callers). Admins and the owner manage, they don't attend.
 */
export async function listAttendees() {
  const users = await prisma.user.findMany({ where: { isActive: true, role: "EMPLOYEE" }, orderBy: { nickname: "asc" }, include });
  return users
    .filter((u) => effectivePermissions(u).has("interviews.attend"))
    .map((u) => ({ id: u.id, nickname: u.nickname, role: u.role as Role, typeNames: u.employeeTypes.map((t) => t.name) }));
}

export async function canAttend(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, include });
  return !!user?.isActive && effectivePermissions(user).has("interviews.attend");
}
