"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { firstIssue } from "@/lib/form";
import { parseDateOnly } from "@/lib/dates";
import { isBidder } from "@/lib/bidders";

type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };
const fail = (error: string) => ({ ok: false as const, error });

async function manager() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not signed in");
  return user.permissions.has("plans.manage") ? user : null;
}

const target = z.coerce.number().int("Targets must be whole numbers").min(0, "Targets can't be negative").max(100000);
const MonthSchema = z.object({ year: z.number().int().min(2000).max(2100), month: z.number().int().min(1).max(12) });

const PlanSchema = MonthSchema.extend({
  userId: z.string().min(1),
  targetBids: target,
  workDays: z.array(z.number().int().min(0).max(6)).min(1, "Pick at least one working day"),
  notes: z.string().trim().max(2000).optional(),
});

export async function savePlan(input: z.input<typeof PlanSchema>): Promise<Result> {
  if (!(await manager())) return fail("You don't have permission to manage plans");
  const parsed = PlanSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const { userId, year, month, notes, workDays, ...targets } = parsed.data;
  if (!(await isBidder(userId))) return fail("Plans are only for bidders");

  const data = { ...targets, workDays: [...new Set(workDays)].sort().join(","), notes: notes || null };
  await prisma.plan.upsert({
    where: { userId_year_month: { userId, year, month } },
    create: { userId, year, month, ...data },
    update: data,
  });
  revalidatePath("/plans");
  return { ok: true };
}

const DaySchema = MonthSchema.extend({
  userId: z.string().min(1),
  date: z.string(),
  bids: target.nullable(),
});

/** Sets (or clears, with null) the bid target of one day. */
export async function saveDayTargets(input: z.input<typeof DaySchema>): Promise<Result> {
  if (!(await manager())) return fail("You don't have permission to manage plans");
  const parsed = DaySchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const { userId, year, month, bids } = parsed.data;
  const date = parseDateOnly(parsed.data.date);
  if (!date || date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month) return fail("That day isn't in this month");

  const plan = await prisma.plan.findUnique({ where: { userId_year_month: { userId, year, month } } });
  if (!plan) return fail("Set the monthly plan first");

  if (bids === null) {
    await prisma.planDayOverride.deleteMany({ where: { planId: plan.id, date } });
  } else {
    await prisma.planDayOverride.upsert({
      where: { planId_date: { planId: plan.id, date } },
      create: { planId: plan.id, date, targetBids: bids },
      update: { targetBids: bids },
    });
  }
  revalidatePath("/plans");
  return { ok: true };
}

/** Copies last month's plans to this month for everyone who has no plan yet (day changes are not copied). */
export async function copyPreviousMonth(input: z.input<typeof MonthSchema>): Promise<Result<{ copied: number }>> {
  if (!(await manager())) return fail("You don't have permission to manage plans");
  const parsed = MonthSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const { year, month } = parsed.data;
  const prev = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };

  const [source, existing] = await Promise.all([
    prisma.plan.findMany({ where: { ...prev, user: { isActive: true, role: "EMPLOYEE" } } }),
    prisma.plan.findMany({ where: { year, month }, select: { userId: true } }),
  ]);
  const has = new Set(existing.map((p) => p.userId));
  const bidders = new Set((await Promise.all(source.map(async (p) => ((await isBidder(p.userId)) ? p.userId : null)))).filter(Boolean));
  const toCopy = source.filter((p) => !has.has(p.userId) && bidders.has(p.userId));
  if (source.length === 0) return fail("There are no plans in the previous month");

  await prisma.plan.createMany({
    data: toCopy.map((p) => ({
      userId: p.userId,
      year,
      month,
      targetBids: p.targetBids,
      workDays: p.workDays,
      notes: p.notes,
    })),
  });
  revalidatePath("/plans");
  return { ok: true, data: { copied: toCopy.length } };
}

export async function deletePlan(input: { userId: string; year: number; month: number }): Promise<Result> {
  if (!(await manager())) return fail("You don't have permission to manage plans");
  await prisma.plan.deleteMany({ where: { userId: input.userId, year: input.year, month: input.month } });
  revalidatePath("/plans");
  return { ok: true };
}
