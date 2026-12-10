// Restores a backup made by scripts/backup.mjs. STOP the app (next dev / next start) first.
//
//   npm run restore                                  list backups
//   npm run restore -- backup-2026-12-07_210000.tar.gz --yes
//
// Before replacing anything it makes a fresh backup of the current data, so a restore can be undone.
import Database from "better-sqlite3";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, renameSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PROJECT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
try {
  process.loadEnvFile(path.join(PROJECT, ".env"));
} catch {}
const BACKUP_DIR = process.env.BACKUP_DIR || path.join(homedir(), "ManagementSystem-backups");
const DB_FILE = path.resolve(PROJECT, (process.env.DATABASE_URL || "file:./dev.db").replace(/^file:/, ""));
const STORAGE = path.join(PROJECT, "storage");

const name = process.argv[2];
if (!name || name.startsWith("-")) {
  const list = existsSync(BACKUP_DIR) ? readdirSync(BACKUP_DIR).filter((f) => f.endsWith(".tar.gz")).sort().reverse() : [];
  console.log(list.length ? `Backups in ${BACKUP_DIR} (newest first):\n  ${list.join("\n  ")}` : `No backups in ${BACKUP_DIR}`);
  console.log("\nRestore one (stop the app first):  npm run restore -- <file> --yes");
  process.exit(0);
}
if (!process.argv.includes("--yes")) {
  console.log("This replaces the current database and uploaded files. Stop the app, then add --yes to confirm.");
  process.exit(1);
}

const archive = path.isAbsolute(name) ? name : path.join(BACKUP_DIR, name);
if (!existsSync(archive)) throw new Error(`Not found: ${archive}`);

const work = mkdtempSync(path.join(tmpdir(), "ms-restore-"));
try {
  execFileSync("tar", ["-xzf", archive, "-C", work]);
  const db = new Database(path.join(work, "dev.db"), { readonly: true });
  if (db.pragma("integrity_check", { simple: true }) !== "ok") throw new Error("The backup's database is damaged");
  db.close();

  console.log("Saving the current data first…");
  execFileSync(process.execPath, [path.join(PROJECT, "scripts", "backup.mjs")], { stdio: "inherit" });

  for (const ext of ["-wal", "-shm", "-journal"]) rmSync(DB_FILE + ext, { force: true });
  cpSync(path.join(work, "dev.db"), DB_FILE + ".restoring");
  renameSync(DB_FILE + ".restoring", DB_FILE);
  if (existsSync(path.join(work, "storage"))) {
    rmSync(STORAGE, { recursive: true, force: true });
    cpSync(path.join(work, "storage"), STORAGE, { recursive: true });
  }
  console.log(`Restored ${path.basename(archive)}. Start the app again.`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
