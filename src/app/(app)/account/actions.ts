"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { NicknameSchema, nicknameTakenError } from "@/lib/nickname";
import { firstIssue, formToObject, optionalText, type FormState } from "@/lib/form";

const ProfileSchema = z.object({
  nickname: NicknameSchema,
  name: optionalText,
  telegram: optionalText,
  whatsapp: optionalText,
  phone: optionalText,
  otherContacts: optionalText,
});

export async function updateMyAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = ProfileSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const taken = await nicknameTakenError(parsed.data.nickname, { userId: user.id });
  if (taken) return { error: taken };
  await prisma.user.update({ where: { id: user.id }, data: parsed.data });
  revalidatePath("/", "layout");
  return { ok: "Saved" };
}

const PasswordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password"),
    next: z.string().min(8, "New password must be at least 8 characters"),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { message: "New passwords don't match", path: ["confirm"] });

export async function changeMyPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = PasswordSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await bcrypt.compare(parsed.data.current, row.passwordHash))) {
    return { error: "Current password is wrong" };
  }
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(parsed.data.next, 10) },
  });
  return { ok: "Password changed" };
}
