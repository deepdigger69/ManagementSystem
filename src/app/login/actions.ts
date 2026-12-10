"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requestByNickname, userByNickname } from "@/lib/nickname";
import { createSession, deleteSession, readSession } from "@/lib/session";

export type LoginState = { error?: string; nickname?: string } | undefined;

const LoginSchema = z.object({
  nickname: z.string().trim().min(1, "Enter your nickname"),
  password: z.string().min(1, "Enter your password"),
  remember: z.boolean(),
});

const WRONG = "Wrong nickname or password";

/** Sign in with nickname (an email still works too) and password. */
export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const nickname = String(formData.get("nickname") ?? "");
  const parsed = LoginSchema.safeParse({ nickname, password: formData.get("password"), remember: formData.get("remember") === "on" });
  if (!parsed.success) return { error: parsed.error.issues[0].message, nickname };
  const { password, remember } = parsed.data;
  const id = parsed.data.nickname;
  const byEmail = id.includes("@");

  const user = byEmail ? await prisma.user.findUnique({ where: { email: id.toLowerCase() } }) : await userByNickname(id);
  if (!user) {
    // Signed up but not approved yet? Tell them (only with the right password).
    const request = byEmail ? await prisma.signupRequest.findUnique({ where: { email: id.toLowerCase() } }) : await requestByNickname(id);
    if (request && (await bcrypt.compare(password, request.passwordHash))) {
      return {
        error:
          request.status === "PENDING"
            ? "Your sign-up request is waiting for the owner's approval."
            : "Your sign-up request was declined. Contact the owner.",
        nickname,
      };
    }
    return { error: WRONG, nickname };
  }
  if (!(await bcrypt.compare(password, user.passwordHash))) return { error: WRONG, nickname };
  if (!user.isActive) return { error: "This account is disabled. Contact an admin.", nickname };

  await createSession({ userId: user.id, role: user.role }, remember);
  redirect("/");
}

export async function logout() {
  // Signed out = Passive right away (no waiting for the heartbeat to go stale).
  const session = await readSession();
  if (session) await prisma.user.updateMany({ where: { id: session.userId }, data: { lastSeenAt: null } });
  await deleteSession();
  redirect("/login");
}
