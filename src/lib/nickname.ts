import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db";

/** People sign in with their nickname, so it must be unique (ignoring upper/lower case) and not look like an email. */
export const NicknameSchema = z
  .string()
  .trim()
  .min(2, "Nickname must be at least 2 characters")
  .max(30, "Nickname must be 30 characters or fewer")
  .refine((v) => !v.includes("@"), "Nickname can't contain @");

const key = (nickname: string) => nickname.trim().toLowerCase();

/** The user whose nickname matches, ignoring case. */
export async function userByNickname(nickname: string) {
  const rows = await prisma.$queryRaw<{ id: string }[]>`SELECT id FROM "User" WHERE lower(nickname) = ${key(nickname)} LIMIT 1`;
  return rows[0] ? prisma.user.findUnique({ where: { id: rows[0].id } }) : null;
}

/** A sign-up request (pending or declined) with this nickname, ignoring case. */
export async function requestByNickname(nickname: string) {
  const rows = await prisma.$queryRaw<{ id: string }[]>`SELECT id FROM "SignupRequest" WHERE lower(nickname) = ${key(nickname)} LIMIT 1`;
  return rows[0] ? prisma.signupRequest.findUnique({ where: { id: rows[0].id } }) : null;
}

/**
 * Error message when the nickname is already used by another account or by a
 * pending sign-up request; null when it's free.
 */
export async function nicknameTakenError(nickname: string, except: { userId?: string; requestEmail?: string } = {}) {
  const n = key(nickname);
  const users = await prisma.$queryRaw<{ id: string }[]>`SELECT id FROM "User" WHERE lower(nickname) = ${n}`;
  if (users.some((u) => u.id !== except.userId)) return "This nickname is already taken. Choose another one.";
  const requests = await prisma.$queryRaw<{ email: string }[]>`SELECT email FROM "SignupRequest" WHERE lower(nickname) = ${n} AND status = 'PENDING'`;
  if (requests.some((r) => r.email !== except.requestEmail)) return "Someone who is waiting for approval already uses this nickname.";
  return null;
}
