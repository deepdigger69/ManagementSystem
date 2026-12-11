import "server-only";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";
import { notifyChange } from "@/lib/live";

const WRITES = new Set([
  "create",
  "createMany",
  "createManyAndReturn",
  "update",
  "updateMany",
  "updateManyAndReturn",
  "upsert",
  "delete",
  "deleteMany",
]);

/** Presence heartbeats touch only these: no need to refresh everyone's page each minute. */
const QUIET_USER_FIELDS = new Set(["lastSeenAt", "lastActiveAt"]);

function isQuiet(model: string, args: unknown) {
  if (model !== "User") return false;
  const data = (args as { data?: unknown } | undefined)?.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) return false;
  const keys = Object.keys(data);
  return keys.length > 0 && keys.every((k) => QUIET_USER_FIELDS.has(k));
}

function createClient() {
  const adapter = new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./dev.db" });
  // Every write tells open pages to refresh (see src/lib/live.ts).
  return new PrismaClient({ adapter }).$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const result = await query(args);
          if (WRITES.has(operation) && !isQuiet(model, args)) notifyChange(model);
          return result;
        },
      },
    },
  });
}

type Client = ReturnType<typeof createClient>;

// Reuse one client across hot reloads in development.
const globalForPrisma = globalThis as unknown as { prismaLive?: Client };
export const prisma = globalForPrisma.prismaLive ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prismaLive = prisma;
