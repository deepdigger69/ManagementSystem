"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { firstIssue } from "@/lib/form";
import { nicknameTakenError } from "@/lib/nickname";

type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string) => ({ ok: false as const, error });

/** Only the owner reviews sign-ups. */
async function owner() {
  const user = await getCurrentUser();
  return user?.role === "OWNER" ? user : null;
}

function refresh() {
  revalidatePath("/users", "layout"); // also refreshes the sidebar count
}

const ApproveSchema = z.object({
  id: z.string().min(1),
  role: z.enum(["ADMIN", "EMPLOYEE"]),
  typeIds: z.array(z.string()),
});

/** Creates the account (with the password they chose) and removes the request. */
export async function approveSignup(input: z.input<typeof ApproveSchema>): Promise<Result> {
  if (!(await owner())) return fail("Only the owner can approve sign-ups");
  const parsed = ApproveSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const { id, role } = parsed.data;

  const request = await prisma.signupRequest.findUnique({ where: { id } });
  if (!request) return fail("This request no longer exists");
  if (await prisma.user.findUnique({ where: { email: request.email }, select: { id: true } })) {
    return fail("An account with this email already exists");
  }
  const taken = await nicknameTakenError(request.nickname, { requestEmail: request.email });
  if (taken) return fail(`${taken} Ask them to sign up again with another nickname.`);
  let typeIds: string[] = [];
  if (role === "EMPLOYEE") {
    const found = await prisma.employeeType.findMany({ where: { id: { in: parsed.data.typeIds } }, select: { id: true } });
    if (found.length === 0) return fail("Choose at least one type: Bidder, Caller, or both");
    typeIds = found.map((t) => t.id);
  }

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: request.email,
        nickname: request.nickname,
        name: request.name,
        passwordHash: request.passwordHash,
        role,
        telegram: request.telegram,
        whatsapp: request.whatsapp,
        phone: request.phone,
        employeeTypes: { connect: typeIds.map((t) => ({ id: t })) },
      },
    });
    await tx.notification.create({
      data: { userId: user.id, title: "Welcome to the team!", body: "Your account was approved by the owner.", link: "/" },
    });
    await tx.signupRequest.delete({ where: { id } });
  });
  refresh();
  return { ok: true };
}

export async function rejectSignup(id: string): Promise<Result> {
  if (!(await owner())) return fail("Only the owner can review sign-ups");
  const { count } = await prisma.signupRequest.updateMany({ where: { id }, data: { status: "REJECTED", decidedAt: new Date() } });
  if (!count) return fail("This request no longer exists");
  refresh();
  return { ok: true };
}

export async function deleteSignup(id: string): Promise<Result> {
  if (!(await owner())) return fail("Only the owner can review sign-ups");
  await prisma.signupRequest.deleteMany({ where: { id } });
  refresh();
  return { ok: true };
}
