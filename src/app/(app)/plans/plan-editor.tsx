"use client";

import { useMemo, useState, useTransition } from "react";
import { Copy, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Modal, ModalBody, ModalFooter } from "@/components/modal";
import { FormMessage } from "@/components/form-message";
import { METRICS, METRIC_LABEL, WEEKDAY_ORDER, WEEKDAY_SHORT, splitPlan, type DayOverride, type Metric } from "@/lib/plans";
import { copyPreviousMonth, deletePlan, savePlan } from "./actions";

export type EditablePlan = {
  planId: string | null;
  targets: Record<Metric, number>;
  workDays: number[];
  notes: string | null;
  overrides: Record<string, DayOverride>;
};

const shortDate = (ymd: string) =>
  new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export function PlanEditorButton({
  person,
  year,
  month,
  summary,
  variant = "ghost",
}: {
  person: { id: string; name: string };
  year: number;
  month: number;
  summary: EditablePlan;
  variant?: "ghost" | "primary";
}) {
  const [open, setOpen] = useState(false);
  const exists = !!summary.planId;
  return (
    <>
      <button className={variant === "primary" ? "btn-primary" : "btn-secondary btn-sm"} onClick={() => setOpen(true)}>
        {exists ? <Pencil /> : <Plus />} {exists ? "Edit plan" : "Set plan"}
      </button>
      {open && <PlanEditor person={person} year={year} month={month} plan={summary} onClose={() => setOpen(false)} />}
    </>
  );
}

function PlanEditor({
  person,
  year,
  month,
  plan,
  onClose,
}: {
  person: { id: string; name: string };
  year: number;
  month: number;
  plan: EditablePlan;
  onClose: () => void;
}) {
  const [targets, setTargets] = useState<Record<Metric, string>>({
    bids: plan.planId ? String(plan.targets.bids) : "",
  });
  const [workDays, setWorkDays] = useState<number[]>(plan.workDays);
  const [notes, setNotes] = useState(plan.notes ?? "");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const monthLabel = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

  const numbers = { bids: Number(targets.bids) || 0 };
  const preview = useMemo(
    () => splitPlan({ year, month, targets: numbers, workDays, overrides: plan.overrides }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [year, month, numbers.bids, workDays, plan.overrides],
  );
  const working = preview.days.filter((d) => d.working).length;
  const overrideCount = Object.keys(plan.overrides).length;

  function toggleDay(d: number) {
    setWorkDays((list) => (list.includes(d) ? list.filter((x) => x !== d) : [...list, d]));
  }

  function save() {
    setError(undefined);
    start(async () => {
      const res = await savePlan({
        userId: person.id,
        year,
        month,
        targetBids: targets.bids === "" ? 0 : Number(targets.bids),
        workDays,
        notes,
      });
      if (res.ok) onClose();
      else setError(res.error);
    });
  }

  function remove() {
    if (!confirm(`Delete ${person.name}'s plan for ${monthLabel}?`)) return;
    start(async () => {
      const res = await deletePlan({ userId: person.id, year, month });
      if (res.ok) onClose();
      else setError(res.error);
    });
  }

  return (
    <Modal open onClose={onClose} title={`${plan.planId ? "Edit" : "Set"} plan · ${person.name}`} description={monthLabel} wide>
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <ModalBody>
          <div className="max-w-sm">
            {METRICS.map((m) => (
              <div key={m}>
                <label className="label" htmlFor={`target-${m}`}>{METRIC_LABEL[m]} this month</label>
                <input
                  id={`target-${m}`}
                  type="number"
                  min={0}
                  inputMode="numeric"
                  placeholder="0"
                  value={targets[m]}
                  autoFocus={m === "bids"}
                  onChange={(e) => setTargets((t) => ({ ...t, [m]: e.target.value }))}
                  className="input tabular-nums"
                />
                <p className="hint">
                  {working ? `≈ ${(numbers[m] / working).toFixed(1)} per working day` : "No working days selected"}
                </p>
              </div>
            ))}
          </div>

          <div>
            <span className="label">Working days</span>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAY_ORDER.map((d) => {
                const on = workDays.includes(d);
                return (
                  <button
                    type="button"
                    key={d}
                    onClick={() => toggleDay(d)}
                    aria-pressed={on}
                    className={`w-12 rounded-lg border py-1.5 text-[13px] font-medium transition ${
                      on ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200 text-slate-500 hover:border-slate-300"
                    }`}
                  >
                    {WEEKDAY_SHORT[d]}
                  </button>
                );
              })}
            </div>
            <p className="hint">
              {working} working days in {monthLabel}.
              {overrideCount > 0 && ` ${overrideCount} day${overrideCount > 1 ? "s have" : " has"} its own target (set on the calendar).`}
            </p>
          </div>

          <div>
            <span className="label">Weekly split</span>
            <div className="overflow-hidden rounded-lg border border-slate-200">
              <table className="w-full text-[13px]">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Week</th>
                    <th className="px-3 py-2 text-left font-medium">Days</th>
                    {METRICS.map((m) => (
                      <th key={m} className="px-3 py-2 text-right font-medium">{METRIC_LABEL[m]}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {preview.weeks.map((w) => (
                    <tr key={w.index}>
                      <td className="px-3 py-1.5 font-medium text-slate-700">Week {w.index}</td>
                      <td className="px-3 py-1.5 text-slate-500">
                        {shortDate(w.start)} – {shortDate(w.end)}
                      </td>
                      {METRICS.map((m) => (
                        <td key={m} className="px-3 py-1.5 text-right tabular-nums">{w.targets[m]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <label className="label" htmlFor="plan-notes">Notes</label>
            <textarea id="plan-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="textarea" placeholder="Focus for this month (optional)" />
          </div>
        </ModalBody>
        <ModalFooter>
          <div className="mr-auto flex items-center gap-3">
            {plan.planId && (
              <button type="button" className="btn-danger-outline btn-sm" onClick={remove} disabled={pending}>
                <Trash2 /> Delete
              </button>
            )}
            <FormMessage state={error ? { error } : undefined} />
          </div>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Save plan
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

export function CopyLastMonthButton({ year, month }: { year: number; month: number }) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok?: string; error?: string }>();
  return (
    <div className="flex items-center gap-3">
      <FormMessage state={message} />
      <button
        className="btn-secondary"
        disabled={pending}
        title="Copy last month's targets to everyone who has no plan this month"
        onClick={() =>
          start(async () => {
            const res = await copyPreviousMonth({ year, month });
            if (!res.ok) setMessage({ error: res.error });
            else setMessage({ ok: res.data?.copied ? `Copied ${res.data.copied} plan${res.data.copied > 1 ? "s" : ""}` : "Everyone already has a plan" });
          })
        }
      >
        {pending ? <Loader2 className="animate-spin" /> : <Copy />} Copy last month
      </button>
    </div>
  );
}
