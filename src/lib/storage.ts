import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

/** Uploaded files live outside /public so they are only served after a permission check. */
const ROOT = path.join(process.cwd(), "storage");
const RESUME_DIR = path.join(ROOT, "resumes");

export const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB

export type StoredFile = { file: string; name: string; size: number };

/** Validates and stores a PDF. Returns an error message or the stored file. */
export async function saveResume(upload: File): Promise<StoredFile | { error: string }> {
  if (upload.size === 0) return { error: "The resume file is empty" };
  if (upload.size > MAX_RESUME_BYTES) return { error: "Resume must be 5 MB or smaller" };

  const bytes = Buffer.from(await upload.arrayBuffer());
  // Check the real content, not just the extension: every PDF starts with "%PDF-".
  if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") return { error: "Resume must be a PDF file" };

  await mkdir(RESUME_DIR, { recursive: true });
  const file = `${randomUUID()}.pdf`;
  await writeFile(path.join(RESUME_DIR, file), bytes);
  return { file, name: upload.name || "resume.pdf", size: upload.size };
}

function resumePath(file: string) {
  // Only accept names we generated, so a stored value can never point outside the folder.
  if (!/^[0-9a-f-]{36}\.pdf$/.test(file)) throw new Error("Invalid file name");
  return path.join(RESUME_DIR, file);
}

export async function readResume(file: string) {
  return readFile(resumePath(file));
}

export async function deleteResume(file: string | null | undefined) {
  if (!file) return;
  try {
    await unlink(resumePath(file));
  } catch {
    // already gone
  }
}
