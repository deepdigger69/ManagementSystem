"use client";

import { useState, useTransition } from "react";
import { Loader2, PartyPopper } from "lucide-react";
import { Modal, ModalBody, ModalFooter } from "@/components/modal";
import { FormMessage } from "@/components/form-message";
import {
  CURRENCIES,
  EMPLOYMENT_TYPES,
  OFFER_STATUSES,
  OFFER_STATUS_KEYS,
  PAY_PERIODS,
  WORK_MODES,
  type OfferStatusKey,
  type WorkModeKey,
} from "@/lib/offer-types";
import type { OfferInput } from "@/app/(app)/offers/types";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">{title}</legend>
      {children}
    </fieldset>
  );
}

function todayLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Record or edit the offer of an application. */
export function OfferDialog({
  bidId,
  interviewId,
  companyName,
  initial,
  onClose,
  onSave,
}: {
  bidId: string;
  interviewId?: string;
  companyName: string;
  initial?: Partial<OfferInput>;
  onClose: () => void;
  onSave: (input: OfferInput) => Promise<{ ok: true } | { ok: false; error: string }>;
}) {
  const editing = !!initial;
  const [status, setStatus] = useState<OfferStatusKey>(initial?.status ?? "PENDING");
  const [workMode, setWorkMode] = useState<WorkModeKey | "">(initial?.workMode ?? "");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  function submit(form: FormData) {
    const get = (k: string) => String(form.get(k) ?? "").trim();
    const input: OfferInput = {
      bidId,
      interviewId,
      companyName: get("companyName"),
      position: get("position"),
      employmentType: get("employmentType") as OfferInput["employmentType"],
      workMode,
      location: get("location"),
      payAmount: get("payAmount"),
      payPeriod: get("payPeriod") as OfferInput["payPeriod"],
      payCurrency: get("payCurrency"),
      offeredAt: get("offeredAt"),
      deadline: get("deadline"),
      startDate: get("startDate"),
      status,
      notes: get("notes"),
    };
    setError(undefined);
    start(async () => {
      const res = await onSave(input);
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? "Edit offer" : "🎉 Offer received"}
      description={editing ? companyName : `${companyName} · record the offer details. Only the starred fields are required.`}
      wide
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(new FormData(e.currentTarget));
        }}
        className="flex min-h-0 flex-1 flex-col"
      >
        <ModalBody>
          <Section title="Job">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="o-company">Company *</label>
                <input id="o-company" name="companyName" required defaultValue={initial?.companyName ?? companyName} className="input" />
              </div>
              <div>
                <label className="label" htmlFor="o-position">Position</label>
                <input id="o-position" name="position" defaultValue={initial?.position} placeholder="e.g. Senior Frontend Engineer" className="input" />
              </div>
              <div>
                <label className="label" htmlFor="o-type">Job type *</label>
                <select id="o-type" name="employmentType" required defaultValue={initial?.employmentType ?? ""} className="input">
                  <option value="" disabled>Choose…</option>
                  {Object.entries(EMPLOYMENT_TYPES).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="o-location">Location</label>
                <input id="o-location" name="location" defaultValue={initial?.location} placeholder="City, country" className="input" />
              </div>
            </div>
            <div>
              <span className="label">Work mode</span>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[13px] font-medium">
                {(["", ...Object.keys(WORK_MODES)] as (WorkModeKey | "")[]).map((k) => (
                  <button
                    type="button"
                    key={k || "none"}
                    onClick={() => setWorkMode(k)}
                    className={`rounded-md px-3 py-1 transition ${workMode === k ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"}`}
                  >
                    {k ? WORK_MODES[k] : "Not set"}
                  </button>
                ))}
              </div>
            </div>
          </Section>

          <Section title="Pay">
            <div className="grid gap-4 sm:grid-cols-[1fr_10rem_8rem]">
              <div>
                <label className="label" htmlFor="o-amount">Amount</label>
                <input
                  id="o-amount"
                  name="payAmount"
                  inputMode="decimal"
                  defaultValue={initial?.payAmount}
                  placeholder="e.g. 120000 or 65"
                  className="input tabular-nums"
                />
              </div>
              <div>
                <label className="label" htmlFor="o-period">Per</label>
                <select id="o-period" name="payPeriod" defaultValue={initial?.payPeriod ?? "YEAR"} className="input">
                  {Object.entries(PAY_PERIODS).map(([k, v]) => (
                    <option key={k} value={k}>{v.replace("per ", "")}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="o-currency">Currency</label>
                <select id="o-currency" name="payCurrency" defaultValue={initial?.payCurrency ?? "USD"} className="input">
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>
          </Section>

          <Section title="Dates">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="o-offered">Offer date *</label>
                <input id="o-offered" name="offeredAt" type="date" required defaultValue={initial?.offeredAt ?? todayLocal()} className="input" />
              </div>
              <div>
                <label className="label" htmlFor="o-deadline">Respond by</label>
                <input id="o-deadline" name="deadline" type="date" defaultValue={initial?.deadline} className="input" />
              </div>
              <div>
                <label className="label" htmlFor="o-start">Start date</label>
                <input id="o-start" name="startDate" type="date" defaultValue={initial?.startDate} className="input" />
              </div>
            </div>
          </Section>

          <div>
            <span className="label">Status *</span>
            <div className="flex flex-wrap gap-1.5">
              {OFFER_STATUS_KEYS.map((k) => (
                <button
                  type="button"
                  key={k}
                  onClick={() => setStatus(k)}
                  className={`rounded-lg border px-3 py-1.5 text-[13px] font-medium transition ${
                    status === k ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {OFFER_STATUSES[k].label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label" htmlFor="o-notes">Notes</label>
            <textarea id="o-notes" name="notes" rows={3} defaultValue={initial?.notes} placeholder="Benefits, equity, conditions, who to answer…" className="textarea" />
          </div>
        </ModalBody>
        <ModalFooter>
          <div className="mr-auto">
            <FormMessage state={error ? { error } : undefined} />
          </div>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : !editing && <PartyPopper />}
            {editing ? "Save changes" : "Save offer"}
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
