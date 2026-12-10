// Backs up the database (dev.db) and uploaded files (storage/) into one dated archive.
//
//   npm run backup              make a backup now
//   npm run backup -- --daily   only if there is no backup from today yet (used by cron every hour)
//
// Archives go to BACKUP_DIR (default ~/ManagementSystem-backups); the newest KEEP_DAYS days are kept.
import Database from "better-sqlite3";
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, cpSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PROJECT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
try {
  process.loadEnvFile(path.join(PROJECT, ".env"));
} catch {}
const BACKUP_DIR = process.env.BACKUP_DIR || path.join(homedir(), "ManagementSystem-backups");
const KEEP_DAYS = Number(process.env.BACKUP_KEEP_DAYS || 30);
const DB_FILE = path.resolve(PROJECT, (process.env.DATABASE_URL || "file:./dev.db").replace(/^file:/, ""));
const STORAGE = path.join(PROJECT, "storage");
const LOG = path.join(BACKUP_DIR, "backup.log");

const pad = (n) => String(n).padStart(2, "0");
const d = new Date();
const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const stamp = `${today}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;

mkdirSync(BACKUP_DIR, { recursive: true, mode: 0o700 });
const log = (msg) => {
  const line = `${new Date().toISOString()} ${msg}`;
  console.log(line);
  appendFileSync(LOG, line + "\n");
};
const archives = () => readdirSync(BACKUP_DIR).filter((f) => /^backup-\d{4}-\d{2}-\d{2}_\d{6}\.tar\.gz$/.test(f)).sort();

if (process.argv.includes("--daily") && archives().some((f) => f.startsWith(`backup-${today}_`))) process.exit(0);

const work = mkdtempSync(path.join(tmpdir(), "ms-backup-"));
try {
  if (!existsSync(DB_FILE)) throw new Error(`Database not found: ${DB_FILE}`);

  // SQLite's online backup: a consistent copy even while the app is writing.
  const src = new Database(DB_FILE, { readonly: true, fileMustExist: true });
  await src.backup(path.join(work, "dev.db"));
  src.close();

  // Make sure the copy is healthy before keeping it.
  const copy = new Database(path.join(work, "dev.db"), { readonly: true });
  const check = copy.pragma("integrity_check", { simple: true });
  const counts = Object.fromEntries(
    ["User", "Bid", "Interview", "Offer", "Profile", "Announcement"].map((t) => {
      try {
        return [t, copy.prepare(`select count(*) c from "${t}"`).get().c];
      } catch {
        return [t, "?"];
      }
    }),
  );
  copy.close();
  if (check !== "ok") throw new Error(`Integrity check failed: ${check}`);

  if (existsSync(STORAGE)) cpSync(STORAGE, path.join(work, "storage"), { recursive: true });

  const name = `backup-${stamp}.tar.gz`;
  const target = path.join(BACKUP_DIR, name);
  execFileSync("tar", ["-czf", target, "-C", work, "."]);
  execFileSync("chmod", ["600", target]);
  const kb = Math.round(statSync(target).size / 1024);
  log(`OK ${name} (${kb} KB) ${Object.entries(counts).map(([k, v]) => `${k}=${v}`).join(" ")}`);

  // Keep the last KEEP_DAYS days (never fewer than 7 archives).
  const cutoff = Date.now() - KEEP_DAYS * 86_400_000;
  const all = archives();
  for (const f of all.slice(0, Math.max(0, all.length - 7))) {
    const p = path.join(BACKUP_DIR, f);
    if (statSync(p).mtimeMs < cutoff) {
      rmSync(p);
      log(`removed old ${f}`);
    }
  }
} catch (e) {
  log(`FAILED ${e instanceof Error ? e.message : e}`);
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}
