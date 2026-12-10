"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { firstIssue, formToObject, optionalText } from "@/lib/form";
import { NicknameSchema, nicknameTakenError } from "@/lib/nickname";

export type SignupState = { error?: string; done?: { nickname: string } } | undefined;

/** Stop a flood of fake sign-ups from filling the owner's list. */
const MAX_PENDING = 200;

const SignupSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    nickname: NicknameSchema,
    name: optionalText,
    password: z.string().min(8, "Password must be at least 8 characters").max(200),
    confirm: z.string(),
    role: z.enum(["ADMIN", "EMPLOYEE"], { message: "Choose Administrator or Employee" }),
    telegram: optionalText,
    whatsapp: optionalText,
    phone: optionalText,
    message: optionalText.pipe(z.string().max(1000, "Message is too long").nullable()),
  })
  .refine((d) => d.password === d.confirm, { message: "The passwords don't match", path: ["confirm"] });

export async function signup(_prev: SignupState, formData: FormData): Promise<SignupState> {
  const parsed = SignupSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: issue.path[0] === "confirm" || issue.path[0] === "role" ? issue.message : firstIssue(parsed.error) };
  }
  const { password, confirm, ...data } = parsed.data;
  void confirm; // only checked above

  let typeIds: string[] = [];
  if (data.role === "EMPLOYEE") {
    const wanted = [...new Set(formData.getAll("employeeTypeIds").map(String))];
    const found = await prisma.employeeType.findMany({ where: { id: { in: wanted } }, select: { id: true } });
    if (found.length === 0) return { error: "Choose what you do: Bidder, Caller, or both" };
    typeIds = found.map((t) => t.id);
  }

  if (await prisma.user.findUnique({ where: { email: data.email }, select: { id: true } })) {
    return { error: "An account with this email already exists. Sign in instead." };
  }
  const taken = await nicknameTakenError(data.nickname, { requestEmail: data.email });
  if (taken) return { error: taken };
  const existing = await prisma.signupRequest.findUnique({ where: { email: data.email } });
  if (existing?.status === "PENDING") {
    return { error: "A request with this email is already waiting for the owner's approval." };
  }
  if (!existing && (await prisma.signupRequest.count({ where: { status: "PENDING" } })) >= MAX_PENDING) {
    return { error: "Too many requests are waiting right now. Please try again later." };
  }

  const fields = {
    ...data,
    passwordHash: await bcrypt.hash(password, 10),
    status: "PENDING" as const,
    decidedAt: null,
    createdAt: new Date(),
  };
  const types = typeIds.map((id) => ({ id }));
  // A declined person may ask again: their old request is replaced.
  const request = existing
    ? await prisma.signupRequest.update({ where: { id: existing.id }, data: { ...fields, employeeTypes: { set: types } } })
    : await prisma.signupRequest.create({ data: { ...fields, employeeTypes: { connect: types } } });

  const owner = await prisma.user.findFirst({ where: { role: "OWNER" }, select: { id: true } });
  if (owner) {
    const typeNames = (await prisma.employeeType.findMany({ where: { id: { in: typeIds } }, select: { name: true }, orderBy: { name: "asc" } })).map(
      (t) => t.name,
    );
    await prisma.notification.create({
      data: {
        userId: owner.id,
        title: `New sign-up: ${request.nickname}`,
        body: `Wants to join as ${data.role === "ADMIN" ? "Administrator" : typeNames.join(" & ")} · ${request.email}`,
        link: "/users/requests",
      },
    });
  }
  return { done: { nickname: request.nickname } };
}
