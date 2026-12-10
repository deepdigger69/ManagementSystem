import "server-only";
import { prisma } from "@/lib/db";
import { loadMonth } from "@/lib/plan-data";
import { paceOf, type Pace } from "@/lib/plans";
import { teamToday } from "@/lib/team-time";

export type PlanStatus = Pace | "completed" | "missed" | "no-plan" | "day-off" | "in-progress";

export const monthKey = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}`;
export function addMonth(y: number, m: number, n: number) {
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}

/** % of the monthly target reached, for the last `count` months (oldest first). */
export async function planHistory(people: { id: string; name: string }[], count = 6) {
  const today = teamToday();
  const [y, m] = today.split("-").map(Number);
  const months = Array.from({ length: count }, (_, i) => addMonth(y, m, i - count + 1));
  const ids = people.map((p) => p.id);
  const loaded = await Promise.all(months.map((mo) => loadMonth(mo.year, mo.month, ids)));
  return {
    months: months.map((mo) => ({ key: monthKey(mo.year, mo.month), current: monthKey(mo.year, mo.month) === today.slice(0, 7) })),
    rows: people.map((p) => ({
      id: p.id,
      name: p.name,
      cells: loaded.map((map) => {
        const s = map.get(p.id)!;
        return s.planId && s.targets.bids > 0 ? { target: s.targets.bids, done: s.actual.bids } : null;
      }),
    })),
  };
}

export type PeriodPlanRow = {
  id: string;
  name: string;
  hasPlan: boolean;
  /** Sum of the daily targets inside the period. */
  target: number;
  /** Part of the target up to and including today. */
  expected: number;
  done: number;
  status: PlanStatus;
};

/**
 * Plan vs bids for any period: the target is the sum of each day's plan target
 * between `from` and `to` (both "YYYY-MM-DD", team time).
 */
export async function periodPlan(from: string, to: string, people: { id: string; name: string }[], doneBy: Map<string, number>) {
  const today = teamToday();
  const ids = people.map((p) => p.id);
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  // Only months that have a plan for one of these people.
  const plans = ids.length
    ? await prisma.plan.findMany({
        where: {
          userId: { in: ids },
          OR: [{ year: { gt: fy, lt: ty } }, { year: fy, month: { gte: fm } }, { year: ty, month: { lte: tm } }],
        },
        select: { year: true, month: true },
      })
    : [];
  const months = [...new Set(plans.map((p) => monthKey(p.year, p.month)))]
    .filter((k) => k >= monthKey(fy, fm) && k <= monthKey(ty, tm))
    .map((k) => ({ year: Number(k.slice(0, 4)), month: Number(k.slice(5, 7)) }));
  const loaded = await Promise.all(months.map((m) => loadMonth(m.year, m.month, ids)));

  const isToday = from === today && to === today;
  return people.map((p): PeriodPlanRow => {
    let target = 0;
    let expected = 0;
    let hasPlan = false;
    for (const map of loaded) {
      const s = map.get(p.id);
      if (!s?.planId || s.targets.bids <= 0) continue;
      const days = s.days.filter((d) => d.date >= from && d.date <= to);
      if (!days.length) continue;
      hasPlan = true;
      for (const d of days) {
        target += d.targets.bids;
        if (d.date <= today) expected += d.targets.bids;
      }
    }
    const done = doneBy.get(p.id) ?? 0;
    let status: PlanStatus;
    if (!hasPlan) status = "no-plan";
    else if (target <= 0) status = "day-off";
    else if (done >= target) status = "completed";
    else if (to < today) status = "missed";
    else if (isToday) status = "in-progress";
    else status = paceOf(done, expected, target);
    return { id: p.id, name: p.name, hasPlan, target, expected, done, status };
  });
}
