import { z } from "zod";

/** Result returned by server actions used with useActionState. */
export type FormState = { error?: string; ok?: string } | undefined;

/** Turns empty form strings into null for optional DB columns. */
export const optionalText = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional()
  .transform((v) => v ?? null);

export function firstIssue(error: z.ZodError) {
  const issue = error.issues[0];
  const field = issue.path.join(".");
  return field ? `${field}: ${issue.message}` : issue.message;
}

/** Reads a FormData into a plain object (single values only). */
export function formToObject(formData: FormData) {
  const out: Record<string, string> = {};
  formData.forEach((v, k) => {
    if (typeof v === "string" && !k.startsWith("$ACTION")) out[k] = v;
  });
  return out;
}
