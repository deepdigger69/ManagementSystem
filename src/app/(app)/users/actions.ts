"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireOwner, requirePermission } from "@/lib/auth";
import { firstIssue, formToObject, optionalText, type FormState } from "@/lib/form";
import { isPermission } from "@/lib/permissions";
import { assignableRoles, canManageRole, type Role } from "@/lib/roles";
import { NicknameSchema, nicknameTakenError } from "@/lib/nickname";

const UserSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  nickname: NicknameSchema,
  name: optionalText,
  role: z.enum(["ADMIN", "EMPLOYEE"]),
  telegram: optionalText,
  whatsapp: optionalText,
  phone: optionalText,
  otherContacts: optionalText,
});

/** Checked employee types (several allowed, e.g. Bidder and Caller). Admins have none. */
async function readTypes(formData: FormData, role: "ADMIN" | "EMPLOYEE") {
  if (role !== "EMPLOYEE") return { ids: [] as string[] };
  const wanted = [...new Set(formData.getAll("employeeTypeIds").map(String))];
  const found = await prisma.employeeType.findMany({ where: { id: { in: wanted } }, select: { id: true } });
  if (found.length === 0) return { error: "Choose at least one type: Bidder, Caller, or both" };
  return { ids: found.map((t) => t.id) };
}

const PasswordSchema = z.string().min(8, "Password must be at least 8 characters");

const NO_ACCESS = "You don't have permission to manage this account";

/** Loads the target and checks the actor may manage it. */
async function loadManageable(actorRole: Role, id: string) {
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) return { error: "User not found" } as const;
  if (target.role === "OWNER") return { error: "The owner account can only be changed by transferring ownership" } as const;
  if (!canManageRole(actorRole, target.role)) return { error: NO_ACCESS } as const;
  return { target } as const;
}

function refresh(id?: string) {
  revalidatePath("/users");
  if (id) revalidatePath(`/users/${id}`);
}

export async function createUser(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await requirePermission("employees.manage");
  const parsed = UserSchema.extend({ password: PasswordSchema }).safeParse(formToObject(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { password, ...data } = parsed.data;

  if (!assignableRoles(actor.role).includes(data.role)) return { error: "Only the owner can create administrators" };
  if (await prisma.user.findUnique({ where: { email: data.email } })) {
    return { error: "An account with this email already exists" };
  }
  const taken = await nicknameTakenError(data.nickname);
  if (taken) return { error: taken };
  const types = await readTypes(formData, data.role);
  if ("error" in types) return { error: types.error };

  const user = await prisma.user.create({
    data: {
      ...data,
      employeeTypes: { connect: types.ids.map((id) => ({ id })) },
      passwordHash: await bcrypt.hash(password, 10),
    },
  });
  refresh();
  redirect(`/users/${user.id}?created=1`);
}

export async function updateUser(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await requirePermission("employees.manage");
  const parsed = UserSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const data = parsed.data;

  const loaded = await loadManageable(actor.role, id);
  if ("error" in loaded) return { error: loaded.error };
  if (data.role !== loaded.target.role && !assignableRoles(actor.role).includes(data.role)) {
    return { error: "Only the owner can change administrator roles" };
  }
  const sameEmail = await prisma.user.findUnique({ where: { email: data.email } });
  if (sameEmail && sameEmail.id !== id) return { error: "Another account already uses this email" };
  const taken = await nicknameTakenError(data.nickname, { userId: id });
  if (taken) return { error: taken };
  const types = await readTypes(formData, data.role);
  if ("error" in types) return { error: types.error };

  await prisma.user.update({
    where: { id },
    data: { ...data, employeeTypes: { set: types.ids.map((id) => ({ id })) } },
  });
  refresh(id);
  return { ok: "Saved" };
}

export async function resetPassword(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await requirePermission("employees.manage");
  const parsed = PasswordSchema.safeParse(formData.get("password"));
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const loaded = await loadManageable(actor.role, id);
  if ("error" in loaded) return { error: loaded.error };

  await prisma.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(parsed.data, 10) } });
  return { ok: "Password changed" };
}

export async function setActive(id: string, active: boolean): Promise<FormState> {
  const actor = await requirePermission("employees.manage");
  if (id === actor.id && !active) return { error: "You can't disable your own account" };
  const loaded = await loadManageable(actor.role, id);
  if ("error" in loaded) return { error: loaded.error };

  await prisma.user.update({ where: { id }, data: { isActive: active } });
  refresh(id);
  return { ok: active ? "Account enabled" : "Account disabled" };
}

export async function deleteUser(id: string): Promise<FormState> {
  const actor = await requirePermission("employees.manage");
  if (id === actor.id) return { error: "You can't delete your own account" };
  const loaded = await loadManageable(actor.role, id);
  if ("error" in loaded) return { error: loaded.error };

  await prisma.user.delete({ where: { id } });
  refresh();
  redirect("/users");
}

/** Owner hands ownership to an active administrator and becomes an administrator. */
export async function transferOwnership(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const owner = await requireOwner();
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target || target.role !== "ADMIN" || !target.isActive) {
    return { error: "Ownership can only go to an active administrator" };
  }
  if (String(formData.get("confirm") ?? "").trim().toLowerCase() !== target.email) {
    return { error: `Type ${target.email} to confirm` };
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id: owner.id }, data: { role: "ADMIN" } }),
    prisma.user.update({ where: { id: target.id }, data: { role: "OWNER", employeeTypes: { set: [] } } }),
  ]);
  refresh(id);
  revalidatePath("/", "layout");
  return { ok: `${target.nickname} is now the owner` };
}

/** Per-user permission overrides. Form values per permission: "default" | "grant" | "revoke". */
export async function saveOverrides(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireOwner();
  const loaded = await loadManageable(actor.role, id);
  if ("error" in loaded) return { error: loaded.error };
  if (loaded.target.role !== "EMPLOYEE") return { error: "Administrators always have every permission" };

  const rows: { userId: string; permission: string; granted: boolean }[] = [];
  formData.forEach((value, key) => {
    if (!key.startsWith("perm:")) return;
    const permission = key.slice(5);
    if (!isPermission(permission)) return;
    if (value === "grant") rows.push({ userId: id, permission, granted: true });
    if (value === "revoke") rows.push({ userId: id, permission, granted: false });
  });

  await prisma.$transaction([
    prisma.userPermission.deleteMany({ where: { userId: id } }),
    prisma.userPermission.createMany({ data: rows }),
  ]);
  revalidatePath(`/users/${id}`);
  return { ok: "Permissions saved" };
}

/** Suggested job titles for the owner and administrators. */
const TitleSchema = z.string().trim().max(40, "Title must be 40 characters or fewer");

/** Owner only: the job title shown instead of "Owner" / "Administrator" (e.g. CEO, CTO, Bidder Manager). */
export async function setTitle(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireOwner();
  const parsed = TitleSchema.safeParse(formData.get("title") ?? "");
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const target = await prisma.user.findUnique({ where: { id }, select: { role: true } });
  if (!target) return { error: "User not found" };
  if (target.role === "EMPLOYEE") return { error: "Titles are for the owner and administrators" };
  await prisma.user.update({ where: { id }, data: { title: parsed.data || null } });
  refresh(id);
  revalidatePath("/", "layout");
  return { ok: parsed.data ? "Title saved" : "Title removed" };
}
