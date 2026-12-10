import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { Role } from "@/lib/roles";

export type SessionPayload = { userId: string; role: Role };

const COOKIE_NAME = "session";
/** "Remember me": stay signed in for 30 days. */
const REMEMBER_SECONDS = 60 * 60 * 24 * 30;
/** Otherwise: until the browser closes, and at most 12 hours. */
const SESSION_SECONDS = 60 * 60 * 12;

function getKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be set and at least 32 characters long");
  }
  return new TextEncoder().encode(secret);
}

export async function encrypt(payload: SessionPayload, seconds = SESSION_SECONDS) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${seconds}s`)
    .sign(getKey());
}

export async function decrypt(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getKey(), { algorithms: ["HS256"] });
    return { userId: String(payload.userId), role: payload.role as SessionPayload["role"] };
  } catch {
    return null;
  }
}

/** `remember`: a 30-day cookie. Without it the cookie ends when the browser closes. */
export async function createSession(payload: SessionPayload, remember = false) {
  const token = await encrypt(payload, remember ? REMEMBER_SECONDS : SESSION_SECONDS);
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    ...(remember ? { maxAge: REMEMBER_SECONDS } : {}),
  });
}

export async function readSession() {
  const store = await cookies();
  return decrypt(store.get(COOKIE_NAME)?.value);
}

export async function deleteSession() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export const SESSION_COOKIE = COOKIE_NAME;
