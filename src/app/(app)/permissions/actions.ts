"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { firstIssue, optionalText, type FormState } from "@/lib/form";
import { WORK_PERMISSIONS, isPermission } from "@/lib/permissions";

const TypeSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(40),
  description: optionalText,
});

export async function createType(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireOwner();
  const parsed = TypeSchema.safeParse({ name: formData.get("name"), description: formData.get("description") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  if (await prisma.employeeType.findUnique({ where: { name: parsed.data.name } })) {
    return { error: "A type with this name already exists" };
  }
  await prisma.employeeType.create({ data: parsed.data });
  revalidatePath("/permissions");
  return { ok: `Type "${parsed.data.name}" created` };
}

export async function renameType(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireOwner();
  const parsed = TypeSchema.safeParse({ name: formData.get("name"), description: formData.get("description") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const same = await prisma.employeeType.findUnique({ where: { name: parsed.data.name } });
  if (same && same.id !== id) return { error: "A type with this name already exists" };
  await prisma.employeeType.update({ where: { id }, data: parsed.data });
  revalidatePath("/permissions");
  return { ok: "Saved" };
}

export async function deleteType(id: string): Promise<FormState> {
  await requireOwner();
  const count = await prisma.user.count({ where: { employeeTypes: { some: { id } } } });
  if (count > 0) return { error: `${count} employee(s) still have this type. Change their type first.` };
  await prisma.employeeType.delete({ where: { id } });
  revalidatePath("/permissions");
  return { ok: "Type deleted" };
}

/** Saves which employees may use which profiles. Checkbox names are "<profileId>|<userId>". */
/** Saves the whole matrix. Checkbox names are "<typeId>|<permission>". */
export async function saveMatrix(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireOwner();
  const types = await prisma.employeeType.findMany({ select: { id: true } });
  const typeIds = new Set(types.map((t) => t.id));

  const rows: { typeId: string; permission: string }[] = [];
  const adminRows: { role: "ADMIN"; permission: string }[] = [];
  formData.forEach((_v, key) => {
    const [typeId, permission] = key.split("|");
    if (!typeId || !permission || !isPermission(permission)) return;
    // Administrators: never the work permissions (they manage, they don't bid or take interviews).
    if (typeId === "ADMIN") {
      if (!WORK_PERMISSIONS.includes(permission)) adminRows.push({ role: "ADMIN", permission });
    } else if (typeIds.has(typeId)) rows.push({ typeId, permission });
  });

  await prisma.$transaction([
    prisma.typePermission.deleteMany({ where: { typeId: { in: [...typeIds] } } }),
    prisma.typePermission.createMany({ data: rows }),
    prisma.rolePermission.deleteMany({ where: { role: "ADMIN" } }),
    prisma.rolePermission.createMany({ data: adminRows }),
  ]);
  revalidatePath("/", "layout");
  revalidatePath("/permissions");
  return { ok: "Permissions saved" };
}
