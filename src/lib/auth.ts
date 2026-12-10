import "server-only";
import { cache } from "react";
import { redirect, forbidden } from "next/navigation";
import { prisma } from "@/lib/db";
import { readSession } from "@/lib/session";
import { ALL_PERMISSIONS, WORK_PERMISSIONS, isPermission, type Permission } from "@/lib/permissions";
import { isAdminRole, type Role } from "@/lib/roles";

export type CurrentUser = {
  id: string;
  email: string;
  nickname: string;
  name: string | null;
  role: Role;
  /** Job title (owner / admins), e.g. "CEO". */
  title: string | null;
  /** Employee types, e.g. ["Bidder", "Caller"]; empty for admins. */
  typeNames: string[];
  permissions: Set<Permission>;
};

type PermissionSource = {
  role: string;
  /** For administrators: the permissions of the ADMIN role (set by the owner). */
  rolePermissions?: { permission: string }[];
  employeeTypes: { permissions: { permission: string }[] }[];
  permissionOverrides: { permission: string; granted: boolean }[];
};

/**
 * Owner: everything except the work permissions (they manage, they don't bid or interview).
 * Admin: the ADMIN role's permissions, set by the owner (never the work ones).
 * Employee: all permissions of all their types, then personal Allow/Deny overrides.
 */
export function effectivePermissions(user: PermissionSource): Set<Permission> {
  const permissions = new Set<Permission>();
  if (user.role === "OWNER") {
    ALL_PERMISSIONS.forEach((p) => !WORK_PERMISSIONS.includes(p) && permissions.add(p));
    return permissions;
  }
  if (user.role === "ADMIN") {
    for (const p of user.rolePermissions ?? []) {
      if (isPermission(p.permission) && !WORK_PERMISSIONS.includes(p.permission)) permissions.add(p.permission);
    }
    return permissions;
  }
  for (const t of user.employeeTypes) {
    for (const p of t.permissions) if (isPermission(p.permission)) permissions.add(p.permission);
  }
  for (const o of user.permissionOverrides) {
    if (!isPermission(o.permission)) continue;
    if (o.granted) permissions.add(o.permission);
    else permissions.delete(o.permission);
  }
  return permissions;
}

/** Loads the logged-in user once per request, with effective permissions. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await readSession();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    include: {
      employeeTypes: { include: { permissions: true }, orderBy: { name: "asc" } },
      permissionOverrides: true,
    },
  });
  if (!user || !user.isActive) return null;

  const rolePermissions = user.role === "ADMIN" ? await prisma.rolePermission.findMany({ where: { role: "ADMIN" } }) : [];
  const permissions = effectivePermissions({ ...user, rolePermissions });

  return {
    id: user.id,
    email: user.email,
    nickname: user.nickname,
    name: user.name,
    role: user.role as Role,
    title: user.title,
    typeNames: user.employeeTypes.map((t) => t.name),
    permissions,
  };
});

/** Use in pages and server actions: redirects to /login if not logged in. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Use in pages and server actions: 403 if the user lacks the permission. */
export async function requirePermission(...anyOf: Permission[]) {
  const user = await requireUser();
  if (!anyOf.some((p) => user.permissions.has(p))) forbidden();
  return user;
}

/** Owner or admin. */
export async function requireAdmin() {
  const user = await requireUser();
  if (!isAdminRole(user.role)) forbidden();
  return user;
}

export async function requireOwner() {
  const user = await requireUser();
  if (user.role !== "OWNER") forbidden();
  return user;
}
