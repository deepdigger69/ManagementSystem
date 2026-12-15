/**
 * Role rules, shared by pages and server actions.
 *
 * OWNER    – exactly one. Full access. The only one who can create/edit admins
 *            and hand ownership to an admin.
 * ADMIN    – the permissions the owner gives the Administrators column (all by default).
 *            Manages employees, not other admins. Never sets permissions or titles.
 * EMPLOYEE – permissions from their employee type (+ personal overrides).
 *            With "employees.manage" they can manage other employees only.
 */

export type Role = "OWNER" | "ADMIN" | "EMPLOYEE";

export const ROLE_RANK: Record<Role, number> = { OWNER: 3, ADMIN: 2, EMPLOYEE: 1 };

export const ROLE_INFO: Record<Role, { label: string; description: string }> = {
  OWNER: { label: "Owner", description: "Manages the team and the administrators." },
  ADMIN: { label: "Administrator", description: "Manages the team with the permissions the owner gives administrators. No bidding or interviews." },
  EMPLOYEE: { label: "Employee", description: "Does the work: bids, interviews, or both." },
};

/** Only the owner sets permissions: employee types, the matrix, personal overrides. (Admins may also pick the bidders of each profile.) */
export function canSetPermissions(role: Role) {
  return role === "OWNER";
}

/** Admins and the owner: people who manage (never bid or take interviews). What they may do comes from permissions. */
export function isAdminRole(role: Role) {
  return role === "OWNER" || role === "ADMIN";
}

/** Can `actor` edit, reset, disable or delete an account with role `target`? */
export function canManageRole(actor: Role, target: Role) {
  if (target === "OWNER") return false; // the owner is changed only by transferring ownership
  if (actor === "OWNER") return true;
  return target === "EMPLOYEE"; // admins and employee-managers handle employees only
}

/** Roles `actor` may give to someone (OWNER only via transfer). */
export function assignableRoles(actor: Role): Role[] {
  return actor === "OWNER" ? ["ADMIN", "EMPLOYEE"] : ["EMPLOYEE"];
}

/** Sort key for user lists: owner first, then admins, then employees. */
export function roleOrder(role: Role) {
  return -ROLE_RANK[role];
}
