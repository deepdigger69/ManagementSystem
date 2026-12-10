import bcrypt from "bcryptjs";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";

try {
  process.loadEnvFile(".env");
} catch {}

const prisma = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./dev.db" }),
});

const DEFAULT_TYPES: { name: string; description: string; permissions: string[] }[] = [
  {
    name: "Bidder",
    description: "Sends bids and records them in the bid sheet",
    permissions: [
      "dashboard.view",
      "bids.view",
      "bids.create",
      "bids.edit",
      "bids.delete",
      "interviews.view",
      // See the whole company's interviews and their status (read only).
      "interviews.viewAll",
      "profiles.view",
      "plans.view",
      "charts.view",
      // See the whole team's analytics and rankings, to compare with others.
      "charts.viewAll",
      "offers.view",
      // The whole company's offers, read only.
      "offers.viewAll",
      // Read the admins' announcements.
      "announcements.view",
    ],
  },
  {
    name: "Caller",
    description: "Attends interviews and calls",
    permissions: [
      "dashboard.view",
      // Manage every interview (no Bids, no Plans).
      "interviews.view",
      "interviews.viewAll",
      "interviews.edit",
      "interviews.editAll",
      "interviews.attend",
      // Every profile with all its info, read only.
      "profiles.viewAll",
      // Analytics like admins: rankings to compare with others.
      "charts.view",
      "charts.viewAll",
      // Offers: see only.
      "offers.view",
      // The whole company's offers, read only.
      "offers.viewAll",
      // Read the admins' announcements.
      "announcements.view",
    ],
  },
];

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@example.com";
  const password = process.env.SEED_ADMIN_PASSWORD ?? "admin12345";

  const existing = await prisma.user.findUnique({ where: { email } });
  const hasOwner = await prisma.user.count({ where: { role: "OWNER" } });
  if (!existing && !hasOwner) {
    await prisma.user.create({
      data: {
        email,
        nickname: "Owner",
        name: "Owner",
        role: "OWNER",
        passwordHash: await bcrypt.hash(password, 10),
      },
    });
    console.log(`Created owner ${email}`);
  } else {
    console.log("Owner account already exists");
  }

  for (const t of DEFAULT_TYPES) {
    const exists = await prisma.employeeType.findUnique({ where: { name: t.name } });
    if (exists) continue;
    await prisma.employeeType.create({
      data: {
        name: t.name,
        description: t.description,
        permissions: { create: t.permissions.map((permission) => ({ permission })) },
      },
    });
    console.log(`Created employee type ${t.name}`);
  }

  // Administrators: every permission except the work ones, until the owner changes it.
  if ((await prisma.rolePermission.count({ where: { role: "ADMIN" } })) === 0) {
    const { ALL_PERMISSIONS, WORK_PERMISSIONS } = await import("../src/lib/permissions");
    await prisma.rolePermission.createMany({
      data: ALL_PERMISSIONS.filter((p) => !WORK_PERMISSIONS.includes(p)).map((permission) => ({ role: "ADMIN" as const, permission })),
    });
    console.log("Gave administrators the default permissions");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
