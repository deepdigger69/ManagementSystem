import "server-only";
import { prisma } from "@/lib/db";
import { teamToday } from "@/lib/team-time";
import { METRICS, paceOf, parseWorkDays, splitPlan, type DayOverride, type Metric, type Pace, type PlanDay, type PlanWeek } from "@/lib/plans";

export type Counts = Record<Metric, number>;
const zero = (): Counts => ({ bids: 0 });

/** Done = bids the person entered, by bid date. */
export async function loadActuals(year: number, month: number, userIds: string[]) {
  const from = new Date(Date.UTC(year, month - 1, 1));
  const to = new Date(Date.UTC(year, month, 1));
  const result = new Map<string, Map<string, Counts>>(userIds.map((id) => [id, new Map()]));
  const bids = await prisma.bid.groupBy({
    by: ["bidderId", "date"],
    where: { bidderId: { in: userIds }, date: { gte: from, lt: to } },
    _count: { _all: true },
  });
  for (const b of bids) result.get(b.bidderId)?.set(b.date.toISOString().slice(0, 10), { bids: b._count._all });
  return result;
}

export type PlanSummary = {
  planId: string | null;
  targets: Counts;
  workDays: number[];
  notes: string | null;
  overrides: Record<string, DayOverride>;
  days: (PlanDay & { actual: Counts })[];
  weeks: (PlanWeek & { actual: Counts })[];
  actual: Counts;
  expected: Counts; // target up to and including today
  remainingDays: number; // working days after today
  pace: Record<Metric, Pace>;
  today: string;
};

const DEFAULT_WORK_DAYS = [1, 2, 3, 4, 5];

/** Plans + actuals for several people in one month. */
export async function loadMonth(year: number, month: number, userIds: string[]) {
  const [plans, actuals] = await Promise.all([
    prisma.plan.findMany({ where: { year, month, userId: { in: userIds } }, include: { dayOverrides: true } }),
    loadActuals(year, month, userIds),
  ]);
  const today = teamToday();
  const out = new Map<string, PlanSummary>();

  for (const userId of userIds) {
    const plan = plans.find((p) => p.userId === userId) ?? null;
    const overrides: Record<string, DayOverride> = {};
    for (const o of plan?.dayOverrides ?? []) {
      overrides[o.date.toISOString().slice(0, 10)] = { bids: o.targetBids };
    }
    const targets = { bids: plan?.targetBids ?? 0 };
    const workDays = plan ? parseWorkDays(plan.workDays) : DEFAULT_WORK_DAYS;
    const split = splitPlan({ year, month, targets, workDays, overrides });
    const dayActuals = actuals.get(userId) ?? new Map<string, Counts>();

    const days = split.days.map((d) => ({ ...d, actual: dayActuals.get(d.date) ?? zero() }));
    const weeks = split.weeks.map((w) => {
      const actual = zero();
      for (const date of w.days) for (const m of METRICS) actual[m] += dayActuals.get(date)?.[m] ?? 0;
      return { ...w, actual };
    });
    const actual = zero();
    const expected = zero();
    for (const d of days) {
      for (const m of METRICS) {
        actual[m] += d.actual[m];
        if (d.date <= today) expected[m] += d.targets[m];
      }
    }
    out.set(userId, {
      planId: plan?.id ?? null,
      targets,
      workDays,
      notes: plan?.notes ?? null,
      overrides,
      days,
      weeks,
      actual,
      expected,
      remainingDays: days.filter((d) => d.working && d.date > today).length,
      pace: { bids: paceOf(actual.bids, expected.bids, targets.bids) },
      today,
    });
  }
  return out;
}
