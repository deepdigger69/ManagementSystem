import Link from "next/link";
import { CalendarCheck, Check, CircleCheck, Target, X } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import type { PeriodPlanRow } from "@/lib/analytics-plan";
import { PlanStatusBadge } from "./status-badge";

const BAR = "#257de0";

const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0);

function Section({ title, description, actions, children }: { title: React.ReactNode; description?: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">{title}</h2>
          {description && <p className="card-description">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

function Tile({ icon: Icon, label, value, hint, children }: { icon: typeof Target; label: string; value: React.ReactNode; hint?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
      <div className="flex items-center gap-2 text-[13px] font-medium text-slate-500">
        <Icon className="size-4 text-slate-400" />
        {label}
      </div>
      <div className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
      {children}
    </div>
  );
}

function Progress({ value, max, marker }: { value: number; max: number; marker?: number }) {
  const w = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const m = marker !== undefined && max > 0 ? Math.min(100, (marker / max) * 100) : null;
  return (
    <span className="relative block h-2 rounded-full bg-slate-100">
      <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${w}%`, background: BAR }} />
      {m !== null && m > 0 && m < 100 && (
        <span className="absolute -inset-y-1 w-0.5 rounded-full bg-slate-700" style={{ left: `calc(${m}% - 1px)` }} title="Where the plan expects you today" />
      )}
    </span>
  );
}

/* ---------------- Plan for the period ---------------- */

export function PlanSummary({
  periodLabel,
  isToday,
  past,
  rows,
  single,
  rank,
}: {
  periodLabel: string;
  isToday: boolean;
  /** The period is over: final result. */
  past: boolean;
  rows: PeriodPlanRow[];
  single: boolean;
  /** Single person: their place in the bidder ranking. */
  rank?: { place: number; of: number } | null;
}) {
  const planned = rows.filter((r) => r.hasPlan && r.target > 0);
  const target = planned.reduce((a, r) => a + r.target, 0);
  const done = planned.reduce((a, r) => a + r.done, 0);
  const expected = planned.reduce((a, r) => a + r.expected, 0);
  // What each bidder still owes: one bidder's extra bids don't cover another's.
  const left = planned.reduce((a, r) => a + Math.max(0, r.target - r.done), 0);
  const completed = planned.filter((r) => r.status === "completed").length;
  const good = planned.filter((r) => ["completed", "ahead", "on-track"].includes(r.status)).length;
  const me = single ? rows[0] : null;

  return (
    <Section
      title={<>Plan <span className="ml-1 font-normal text-slate-400">· {periodLabel}</span></>}
      description={
        isToday
          ? "Bids today against today's targets from the monthly plans."
          : past
            ? "Final result: bids against the plan targets of this period."
            : "Bids against the plan targets of this period (the daily targets added up)."
      }
    >
      <div className="px-6 pb-6">
        {planned.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
            {me?.status === "day-off" ? "Day off in the plan." : `No plan targets for ${single ? "this bidder" : "the bidders"} in this period.`}{" "}
            <Link href="/plans" className="font-medium text-brand-700 hover:underline">
              Open plans
            </Link>
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Tile
              icon={Target}
              label={isToday ? "Today's target" : "Plan target"}
              value={
                <>
                  {done}
                  <span className="text-base font-medium text-slate-400"> / {target}</span>
                </>
              }
              hint={`${pct(done, target)}% of the target`}
            >
              <div className="mt-2">
                <Progress value={done} max={target} marker={!past && !isToday ? expected : undefined} />
              </div>
            </Tile>
            <Tile
              icon={CalendarCheck}
              label={past ? "Result" : isToday ? "Still to do today" : "Expected by today"}
              value={past ? `${pct(done, target)}%` : isToday ? left : expected}
              hint={
                past
                  ? left === 0
                    ? "Every target reached"
                    : `${left} bids short`
                  : isToday
                    ? left === 0
                      ? "Today's target reached 🎉"
                      : "bids to reach today's target"
                    : done >= expected
                      ? `${done - expected} ahead of plan`
                      : `${expected - done} behind plan`
              }
            />
            {single ? (
              <Tile icon={CircleCheck} label="Status" value={<PlanStatusBadge status={me!.status} />} hint={rank ? `#${rank.place} of ${rank.of} bidders by plan %` : undefined} />
            ) : (
              <Tile
                icon={CircleCheck}
                label={past || isToday ? "Reached the target" : "On track or done"}
                value={
                  <>
                    {past || isToday ? completed : good}
                    <span className="text-base font-medium text-slate-400"> / {planned.length}</span>
                  </>
                }
                hint={past || isToday ? "bidders" : `bidders · ${completed} already completed`}
              />
            )}
            <Tile
              icon={Target}
              label="Bids left"
              value={left}
              hint={past ? "The period is over" : `to reach ${single ? "the" : "all"} target${single ? "" : "s"}`}
            />
          </div>
        )}
      </div>
    </Section>
  );
}

/* ---------------- History ---------------- */

export function PlanHistory({
  months,
  rows,
}: {
  months: { key: string; current: boolean }[];
  rows: { id: string; name: string; cells: ({ target: number; done: number } | null)[] }[];
}) {
  const label = (key: string) => new Date(`${key}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
  return (
    <Section title="Plan history" description="Share of the monthly bid target reached, for the last 6 months. ✓ = target completed.">
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Bidder</th>
              {months.map((m) => (
                <th key={m.key} className="text-center!">
                  {label(m.key)}
                  {m.current && <span className="ml-1 font-normal normal-case text-slate-400">(now)</span>}
                </th>
              ))}
              <th className="text-center!">Completed</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const finished = r.cells.filter((c, i) => c && !months[i].current);
              const made = finished.filter((c) => c!.done >= c!.target).length;
              return (
                <tr key={r.id}>
                  <td>
                    <span className="flex items-center gap-2.5 font-medium text-slate-800">
                      <Avatar name={r.name} size="sm" />
                      {r.name}
                    </span>
                  </td>
                  {r.cells.map((c, i) => (
                    <td key={months[i].key} className="text-center tabular-nums">
                      {c ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[13px] font-medium ${
                            c.done >= c.target ? "bg-emerald-50 text-emerald-700" : months[i].current ? "text-slate-700" : "bg-red-50 text-red-700"
                          }`}
                          title={`${c.done} of ${c.target} bids`}
                        >
                          {c.done >= c.target ? <Check className="size-3.5" /> : !months[i].current && <X className="size-3.5" />}
                          {pct(c.done, c.target)}%
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                  ))}
                  <td className="text-center text-[13px] tabular-nums">
                    {finished.length ? (
                      <>
                        <span className="font-semibold text-slate-900">{made}</span>
                        <span className="text-slate-400"> of {finished.length}</span>
                      </>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
