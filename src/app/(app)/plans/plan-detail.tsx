"use client";

import { useState, useTransition } from "react";
import { CalendarRange, Loader2, NotebookPen, Target } from "lucide-react";
import { Modal, ModalBody, ModalFooter } from "@/components/modal";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/form-message";
import { METRICS, METRIC_LABEL, PACE_INFO, WEEKDAY_ORDER, WEEKDAY_SHORT, type Metric } from "@/lib/plans";
import type { PlanSummary } from "@/lib/plan-data";
import { saveDayTargets } from "./actions";
import { Progress } from "./progress";

type Day = PlanSummary["days"][number];

const fmt = (ymd: string, opts: Intl.DateTimeFormatOptions) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });

export function PlanDetail({
  summary,
  canManage,
  person,
  year,
  month,
}: {
  summary: PlanSummary;
  canManage: boolean;
  person: { id: string; name: string };
  year: number;
  month: number;
}) {
  const [editingDay, setEditingDay] = useState<Day | null>(null);
  const s = summary;
  const hasPlan = !!s.planId;

  return (
    <div className="space-y-6">
      {!hasPlan && (
        <div className="card">
          <EmptyState
            icon={Target}
            title="No plan for this month"
            description={
              canManage
                ? "Set monthly targets and they are split into weekly and daily targets automatically. Work done so far is shown below."
                : "Your manager hasn't set a plan for this month yet. Your work so far is shown below."
            }
          />
        </div>
      )}

      {hasPlan && (
        <div className="grid gap-4">
          {METRICS.map((m) => (
            <MetricCard key={m} metric={m} s={s} />
          ))}
        </div>
      )}

      {hasPlan && s.notes && (
        <div className="card flex gap-3 p-5">
          <NotebookPen className="mt-0.5 size-5 shrink-0 text-slate-400" />
          <p className="text-sm whitespace-pre-wrap text-slate-700">{s.notes}</p>
        </div>
      )}

      {hasPlan && (
        <div className="card overflow-hidden">
          <div className="card-header">
            <div>
              <h2 className="card-title">Weekly plan</h2>
              <p className="card-description">Weeks run Monday to Sunday.</p>
            </div>
            <CalendarRange className="size-5 text-slate-400" />
          </div>
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Week</th>
                  {METRICS.map((m) => (
                    <th key={m} className="w-[32%]">{METRIC_LABEL[m]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {s.weeks.map((w) => {
                  const current = w.start <= s.today && s.today <= w.end;
                  return (
                    <tr key={w.index} className={current ? "bg-brand-50/40" : ""}>
                      <td>
                        <div className="font-medium text-slate-900">
                          Week {w.index} {current && <Badge tone="blue" className="ml-1">This week</Badge>}
                        </div>
                        <div className="text-xs text-slate-500">
                          {fmt(w.start, { month: "short", day: "numeric" })} – {fmt(w.end, { month: "short", day: "numeric" })}
                        </div>
                      </td>
                      {METRICS.map((m) => (
                        <td key={m}>
                          <Progress actual={w.actual[m]} target={w.targets[m]} compact />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="card-header">
          <div>
            <h2 className="card-title">Daily plan</h2>
            <p className="card-description">
              Bids done / target for each day.{canManage && hasPlan ? " Click a day to give it its own target or mark a day off." : ""}
            </p>
          </div>
          <Legend />
        </div>
        <DayGrid s={s} onDay={canManage && hasPlan ? setEditingDay : undefined} />
      </div>

      {editingDay && (
        <DayEditor day={editingDay} s={s} person={person} year={year} month={month} onClose={() => setEditingDay(null)} />
      )}
    </div>
  );
}

function MetricCard({ metric, s }: { metric: Metric; s: PlanSummary }) {
  const target = s.targets[metric];
  const actual = s.actual[metric];
  const left = Math.max(0, target - actual);
  const pace = PACE_INFO[s.pace[metric]];
  const perDay = s.remainingDays > 0 ? left / s.remainingDays : null;
  return (
    <div className="card p-5">
      <div className="mb-3 flex items-start justify-between">
        <div>
          <p className="text-[13px] font-medium text-slate-500">{METRIC_LABEL[metric]}</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {actual}
            <span className="text-lg font-normal text-slate-400"> / {target}</span>
          </p>
        </div>
        <Badge tone={pace.tone} dot>{pace.label}</Badge>
      </div>
      <Progress actual={actual} target={target} expected={s.expected[metric]} barOnly />
      <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 text-sm">
        <div>
          <dt className="text-xs text-slate-500">Expected by today</dt>
          <dd className="font-semibold tabular-nums">{s.expected[metric]}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Still needed</dt>
          <dd className="font-semibold tabular-nums">{left}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Per day to finish</dt>
          <dd className="font-semibold tabular-nums">
            {left === 0 ? "Done 🎉" : perDay === null ? "—" : perDay.toFixed(1)}
            {left > 0 && perDay !== null && <span className="font-normal text-slate-400"> · {s.remainingDays} days left</span>}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function Legend() {
  const item = (cls: string, text: string) => (
    <span className="flex items-center gap-1.5">
      <span className={`size-2.5 rounded-sm ${cls}`} /> {text}
    </span>
  );
  return (
    <div className="hidden flex-wrap gap-3 text-xs text-slate-500 md:flex">
      {item("bg-emerald-500", "Met")}
      {item("bg-amber-400", "Partly")}
      {item("bg-red-400", "Missed")}
      {item("bg-slate-300", "Upcoming")}
    </div>
  );
}

function cellTone(actual: number, target: number, past: boolean) {
  if (target === 0) return actual > 0 ? "text-emerald-700" : "text-slate-400";
  if (actual >= target) return "text-emerald-700";
  if (!past) return "text-slate-500";
  return actual > 0 ? "text-amber-700" : "text-red-600";
}

function dayBar(d: Day, past: boolean) {
  const t = d.targets.bids;
  const a = Math.min(d.actual.bids, d.targets.bids);
  if (t === 0) return "bg-transparent";
  if (a >= t) return "bg-emerald-500";
  if (!past) return "bg-slate-300";
  return a > 0 ? "bg-amber-400" : "bg-red-400";
}

function DayGrid({ s, onDay }: { s: PlanSummary; onDay?: (d: Day) => void }) {
  const lead = WEEKDAY_ORDER.indexOf(s.days[0].weekday);
  return (
    <div>
      <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
        {WEEKDAY_ORDER.map((d) => (
          <div key={d} className="px-2 py-2 text-center">{WEEKDAY_SHORT[d]}</div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {Array.from({ length: lead }, (_, i) => (
          <div key={`lead-${i}`} className="border-r border-b border-slate-100 bg-slate-50/60" />
        ))}
        {s.days.map((d, i) => {
          const past = d.date < s.today;
          const today = d.date === s.today;
          const col = (lead + i) % 7;
          const Cell = onDay ? "button" : "div";
          return (
            <Cell
              key={d.date}
              {...(onDay ? { onClick: () => onDay(d), type: "button" as const } : {})}
              className={`relative flex min-h-24 flex-col justify-start border-b border-slate-100 p-2 text-left ${col === 6 ? "" : "border-r"} ${
                d.working ? "bg-white" : "bg-slate-50/80"
              } ${onDay ? "transition hover:bg-brand-50/40" : ""}`}
            >
              <span className={`absolute inset-x-0 top-0 h-0.5 ${dayBar(d, past)}`} />
              <div className="mb-1.5 flex w-full items-center justify-between">
                <span
                  className={`flex size-6 items-center justify-center rounded-full text-xs font-medium ${
                    today ? "bg-brand-600 text-white" : d.working ? "text-slate-700" : "text-slate-400"
                  }`}
                >
                  {d.day}
                </span>
                {d.overridden.length > 0 && (
                  <span className="size-1.5 rounded-full bg-violet-500" title="Has its own target" />
                )}
              </div>
              {d.working || d.actual.bids ? (
                <div className="w-full space-y-0.5 text-[12px]">
                  {METRICS.map((m) => (
                    <div key={m} className="flex justify-between gap-1">
                      <span className="text-slate-400">{METRIC_LABEL[m]}</span>
                      <span className={`font-medium tabular-nums ${cellTone(d.actual[m], d.targets[m], past)}`}>
                        {d.actual[m]}
                        <span className="font-normal text-slate-400">/{d.targets[m]}</span>
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <span className="text-[11px] text-slate-400">Off</span>
              )}
            </Cell>
          );
        })}
      </div>
    </div>
  );
}

function DayEditor({
  day,
  s,
  person,
  year,
  month,
  onClose,
}: {
  day: Day;
  s: PlanSummary;
  person: { id: string; name: string };
  year: number;
  month: number;
  onClose: () => void;
}) {
  const own = s.overrides[day.date] ?? {};
  const [values, setValues] = useState<Record<Metric, string>>({
    bids: own.bids === null || own.bids === undefined ? "" : String(own.bids),
  });
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  function save(next: Record<Metric, string>) {
    setError(undefined);
    start(async () => {
      const res = await saveDayTargets({
        userId: person.id,
        year,
        month,
        date: day.date,
        bids: next.bids === "" ? null : Number(next.bids),
      });
      if (res.ok) onClose();
      else setError(res.error);
    });
  }

  return (
    <Modal open onClose={onClose} title={fmt(day.date, { weekday: "long", month: "long", day: "numeric" })} description={`${person.name} · targets for this day`}>
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          save(values);
        }}
      >
        <ModalBody>
          <div className="max-w-xs">
            {METRICS.map((m) => (
              <div key={m}>
                <label className="label" htmlFor={`day-${m}`}>{METRIC_LABEL[m]}</label>
                <input
                  id={`day-${m}`}
                  type="number"
                  min={0}
                  value={values[m]}
                  placeholder={`Auto (${own[m] === null || own[m] === undefined ? day.targets[m] : "—"})`}
                  onChange={(e) => setValues((v) => ({ ...v, [m]: e.target.value }))}
                  className="input tabular-nums"
                />
                <p className="hint">Done: {day.actual[m]}</p>
              </div>
            ))}
          </div>
          <p className="text-[13px] text-slate-500">
            Leave it empty to use the automatic split. The rest of the month&apos;s target is shared out over the other working days.
          </p>
          <FormMessage state={error ? { error } : undefined} />
        </ModalBody>
        <ModalFooter>
          <div className="mr-auto flex gap-2">
            <button type="button" className="btn-secondary btn-sm" disabled={pending} onClick={() => save({ bids: "0" })}>
              Day off
            </button>
            {day.overridden.length > 0 && (
              <button type="button" className="btn-ghost btn-sm" disabled={pending} onClick={() => save({ bids: "" })}>
                Reset to auto
              </button>
            )}
          </div>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Save
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
