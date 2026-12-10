/**
 * Monthly plan → daily and weekly targets. Pure functions (used on the server
 * and for the live preview in the plan editor). Dates are "YYYY-MM-DD" strings.
 */

/** Plans are for bidders: the only target is the number of bids. */
export const METRICS = ["bids"] as const;
export type Metric = (typeof METRICS)[number];
export const METRIC_LABEL: Record<Metric, string> = { bids: "Bids" };

/** 0 = Sunday … 6 = Saturday, shown Monday first. */
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export type DayOverride = Partial<Record<Metric, number | null>>;

export type PlanInput = {
  year: number;
  month: number; // 1-12
  targets: Record<Metric, number>;
  workDays: number[];
  overrides?: Record<string, DayOverride>;
};

export type PlanDay = {
  date: string;
  day: number;
  weekday: number;
  working: boolean;
  /** Metrics whose target was set by hand for this day. */
  overridden: Metric[];
  targets: Record<Metric, number>;
};

export type PlanWeek = { index: number; start: string; end: string; days: string[]; targets: Record<Metric, number> };

const pad = (n: number) => String(n).padStart(2, "0");
export const ymdOf = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

export function parseWorkDays(s: string | null | undefined) {
  const days = (s ?? "")
    .split(",")
    .map((x) => Number.parseInt(x, 10))
    .filter((n) => n >= 0 && n <= 6);
  return [...new Set(days)];
}

export function monthDays(year: number, month: number) {
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => {
    const day = i + 1;
    return { date: ymdOf(year, month, day), day, weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay() };
  });
}

/** Spreads `total` over `n` slots as evenly as possible (e.g. 10 over 4 → 2,3,2,3). */
function spread(total: number, n: number) {
  return Array.from({ length: n }, (_, i) => Math.floor(((i + 1) * total) / n) - Math.floor((i * total) / n));
}

export function splitPlan(plan: PlanInput): { days: PlanDay[]; weeks: PlanWeek[] } {
  const overrides = plan.overrides ?? {};
  const work = new Set(plan.workDays);
  const days: PlanDay[] = monthDays(plan.year, plan.month).map((d) => {
    const o = overrides[d.date] ?? {};
    const overridden = METRICS.filter((m) => o[m] !== undefined && o[m] !== null);
    const dayOff = overridden.length === METRICS.length && METRICS.every((m) => o[m] === 0);
    return {
      ...d,
      working: (work.has(d.weekday) && !dayOff) || overridden.some((m) => (o[m] ?? 0) > 0),
      overridden,
      targets: { bids: 0 },
    };
  });

  for (const m of METRICS) {
    // Days set by hand keep their number; the rest of the month's target is shared by the other working days.
    let fixed = 0;
    const flexible: PlanDay[] = [];
    for (const d of days) {
      const o = overrides[d.date]?.[m];
      if (o !== undefined && o !== null) {
        d.targets[m] = Math.max(0, o);
        fixed += d.targets[m];
      } else if (work.has(d.weekday)) {
        flexible.push(d);
      }
    }
    const share = spread(Math.max(0, plan.targets[m] - fixed), flexible.length);
    flexible.forEach((d, i) => (d.targets[m] = share[i]));
  }

  // Weeks run Monday to Sunday, cut at the month's edges.
  const weeks: PlanWeek[] = [];
  for (const d of days) {
    if (weeks.length === 0 || d.weekday === 1) {
      weeks.push({ index: weeks.length + 1, start: d.date, end: d.date, days: [], targets: { bids: 0 } });
    }
    const w = weeks[weeks.length - 1];
    w.end = d.date;
    w.days.push(d.date);
    for (const m of METRICS) w.targets[m] += d.targets[m];
  }
  return { days, weeks };
}

export type Pace = "ahead" | "on-track" | "behind" | "far-behind" | "none";

/** Compares what was done with what the plan expected by now. */
export function paceOf(actual: number, expected: number, target: number): Pace {
  if (target <= 0) return "none";
  if (expected <= 0) return actual > 0 ? "ahead" : "on-track";
  const ratio = actual / expected;
  if (ratio >= 1.1) return "ahead";
  if (ratio >= 0.95) return "on-track";
  if (ratio >= 0.75) return "behind";
  return "far-behind";
}

export const PACE_INFO: Record<Pace, { label: string; tone: "green" | "blue" | "amber" | "red" | "gray" }> = {
  ahead: { label: "Ahead", tone: "green" },
  "on-track": { label: "On track", tone: "blue" },
  behind: { label: "Behind", tone: "amber" },
  "far-behind": { label: "Far behind", tone: "red" },
  none: { label: "No target", tone: "gray" },
};
