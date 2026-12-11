"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { listBidders } from "@/lib/bidders";
import { canSetPermissions } from "@/lib/roles";
import { parseDateOnly } from "@/lib/dates";
import { firstIssue, formToObject, optionalText, type FormState } from "@/lib/form";
import { deleteResume, saveResume } from "@/lib/storage";
import { CRYPTO_TYPES, isValidCryptoAddress, type CryptoType } from "@/lib/crypto-payment";

/** Optional link: adds https:// when missing, then checks it is a real URL. */
const optionalUrl = optionalText.transform((v, ctx) => {
  if (!v) return null;
  const url = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    new URL(url);
    return url;
  } catch {
    ctx.addIssue({ code: "custom", message: "Invalid link" });
    return z.NEVER;
  }
});

const ProfileSchema = z
  .object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: optionalText,
  linkedin: optionalUrl,
  github: optionalUrl,
  stack: optionalText,
  address: optionalText,
  zipCode: optionalText.refine((v) => !v || /^[A-Za-z0-9][A-Za-z0-9 -]{2,9}$/.test(v), "Invalid ZIP code"),
  hourlyRate: z
    .string()
    .trim()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const n = Number(v.replace(/[$,\s]/g, ""));
      if (!Number.isFinite(n) || n < 0 || n > 10000) {
        ctx.addIssue({ code: "custom", message: "Hourly rate must be a number like 65 or 72.50" });
        return z.NEVER;
      }
      return Math.round(n * 100) / 100;
    }),
  university: optionalText,
  notes: optionalText,
  dateOfBirth: z
    .string()
    .trim()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const d = parseDateOnly(v);
      if (!d || d > new Date()) {
        ctx.addIssue({ code: "custom", message: "Invalid date of birth" });
        return z.NEVER;
      }
      return d;
    }),
    cryptoType: optionalText.refine((v) => !v || CRYPTO_TYPES.some((t) => t.value === v), "Unknown crypto type") as z.ZodType<CryptoType | null>,
    // Addresses are case-sensitive: trim only, and drop inner whitespace from pasting.
    cryptoAddress: optionalText.transform((v) => v?.replace(/\s+/g, "") || null),
  })
  .superRefine((p, ctx) => {
    if (p.cryptoAddress && !p.cryptoType) {
      ctx.addIssue({ code: "custom", path: ["cryptoType"], message: "Choose the crypto type for the wallet address" });
    } else if (p.cryptoType && !p.cryptoAddress) {
      ctx.addIssue({ code: "custom", path: ["cryptoAddress"], message: "Enter the wallet address" });
    } else if (p.cryptoType && p.cryptoAddress && !isValidCryptoAddress(p.cryptoType, p.cryptoAddress)) {
      ctx.addIssue({ code: "custom", path: ["cryptoAddress"], message: "Wallet address does not match the chosen network" });
    }
  });

/** Normalizes "React,  node.js , ,TS" -> "React, node.js, TS" */
function cleanStack(stack: string | null) {
  if (!stack) return null;
  const parts = stack.split(",").map((s) => s.trim()).filter(Boolean);
  return parts.length ? [...new Set(parts)].join(", ") : null;
}

/** Create (id = null) or update a profile, including an optional resume PDF. */
export async function saveProfile(id: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requirePermission("profiles.manage");
  const fields = formToObject(formData);
  delete fields.removeResume;
  delete fields.bidders;
  delete fields.assignBidders;
  const parsed = ProfileSchema.safeParse(fields);
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const existing = id ? await prisma.profile.findUnique({ where: { id } }) : null;
  if (id && !existing) return { error: "Profile not found" };

  // Resume: a new upload replaces the old file; the checkbox removes it.
  const upload = formData.get("resume");
  const removeResume = formData.get("removeResume") === "on";
  let resume: Record<string, unknown> = {};
  let oldFileToDelete: string | null = null;

  if (upload instanceof File && upload.size > 0) {
    const stored = await saveResume(upload);
    if ("error" in stored) return { error: stored.error };
    resume = { resumeFile: stored.file, resumeName: stored.name, resumeSize: stored.size, resumeUploadedAt: new Date() };
    oldFileToDelete = existing?.resumeFile ?? null;
  } else if (removeResume && existing?.resumeFile) {
    resume = { resumeFile: null, resumeName: null, resumeSize: null, resumeUploadedAt: null };
    oldFileToDelete = existing.resumeFile;
  }

  const data = { ...parsed.data, stack: cleanStack(parsed.data.stack), ...resume };
  const saved = id ? await prisma.profile.update({ where: { id }, data }) : await prisma.profile.create({ data });

  // Bidders who use this profile (only the owner sets who can use what).
  if (formData.get("assignBidders") === "1" && canSetPermissions(user.role)) {
    const bidders = new Set((await listBidders()).map((b) => b.id));
    const chosen = formData.getAll("bidders").map(String).filter((b) => bidders.has(b));
    await prisma.$transaction([
      prisma.profileAssignment.deleteMany({ where: { profileId: saved.id, userId: { in: [...bidders] } } }),
      prisma.profileAssignment.createMany({ data: chosen.map((userId) => ({ profileId: saved.id, userId })) }),
    ]);
    revalidatePath("/bids");
  }

  await deleteResume(oldFileToDelete);
  revalidatePath("/profiles");
  return { ok: id ? "Profile saved" : "Profile created" };
}

export async function deleteProfile(id: string): Promise<FormState> {
  await requirePermission("profiles.manage");
  const profile = await prisma.profile.findUnique({ where: { id }, select: { resumeFile: true } });
  if (!profile) return { error: "Profile not found" };
  await prisma.profile.delete({ where: { id } });
  await deleteResume(profile.resumeFile);
  revalidatePath("/profiles");
  return { ok: "Profile deleted" };
}
