"use client";

import { useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CalendarClock, Loader2, MapPin, PartyPopper, Pencil, Search, Trash2, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { OfferDialog } from "@/components/offer-dialog";
import { useToasts } from "@/components/ui/toast";
import { INTERVIEW_TYPES } from "@/lib/interview-types";
import {
  EMPLOYMENT_TYPES,
  OFFER_STATUSES,
  OFFER_STATUS_KEYS,
  WORK_MODES,
  formatPay,
  type OfferStatusKey,
} from "@/lib/offer-types";
import { deleteOffer, saveOffer, setOfferStatus } from "./actions";
import type { OfferRow } from "./types";
import { STATUS_STYLE as IV_STATUS, resultStatus } from "@/app/(app)/interviews/status";

const STATUS_STYLE: Record<OfferStatusKey, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  NEGOTIATING: "bg-violet-100 text-violet-700",
  ACCEPTED: "bg-emerald-600 text-white",
  DECLINED: "bg-slate-100 text-slate-600",
  WITHDRAWN: "bg-red-100 text-red-700",
};

const fmt = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

export function OffersTable({
  rows,
  today,
  filters,
  counts,
}: {
  rows: OfferRow[];
  today: string;
  filters: { status: string; q: string };
  counts: Record<OfferStatusKey, number>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [navigating, startNav] = useTransition();
  const [editing, setEditing] = useState<OfferRow | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { toast, toasts } = useToasts();
  const total = OFFER_STATUS_KEYS.reduce((n, k) => n + counts[k], 0);

  function go(patch: Partial<typeof filters>) {
    const next = { ...filters, ...patch };
    const qs = new URLSearchParams();
    if (next.status) qs.set("status", next.status);
    if (next.q) qs.set("q", next.q);
    startNav(() => router.replace(`${pathname}${qs.size ? `?${qs}` : ""}`, { scroll: false }));
  }

  async function changeStatus(row: OfferRow, status: OfferStatusKey) {
    setBusy(row.id);
    const res = await setOfferStatus(row.id, status);
    setBusy(null);
    if (!res.ok) toast("error", res.error);
    else if (status === "ACCEPTED") toast("success", `🎉 ${row.companyName} accepted!`);
  }

  async function remove(row: OfferRow) {
    if (!confirm(`Remove the offer from ${row.companyName}? The application goes back to its last round.`)) return;
    setBusy(row.id);
    const res = await deleteOffer(row.bidId);
    setBusy(null);
    if (!res.ok) toast("error", res.error);
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <input
            defaultValue={filters.q}
            placeholder="Search company, position, location…"
            className="input pl-9"
            onChange={(e) => {
              const v = e.target.value;
              clearTimeout(timer.current);
              timer.current = setTimeout(() => go({ q: v.trim() }), 350);
            }}
          />
        </div>
        {navigating && <Loader2 className="size-4 animate-spin text-slate-400" />}
        <div className="ml-auto flex flex-wrap gap-1.5">
          <Chip active={!filters.status} onClick={() => go({ status: "" })} label="All" count={total} />
          {OFFER_STATUS_KEYS.map((k) => (
            <Chip key={k} active={filters.status === k} onClick={() => go({ status: k })} label={OFFER_STATUSES[k].label} count={counts[k]} />
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={PartyPopper}
          title={filters.status || filters.q ? "No offers match" : "No offers yet"}
          description="When a company makes an offer, open the interview (or set the bid to Offer) and record it. It shows up here."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Company</th>
                <th>Pay</th>
                <th>Dates</th>
                <th>Rounds</th>
                <th>Team</th>
                <th>Status</th>
                <th className="w-0" />
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => {
                const pay = formatPay(o.payAmount, o.payPeriod, o.payCurrency);
                const open = o.status === "PENDING" || o.status === "NEGOTIATING";
                const left = o.deadline ? daysBetween(today, o.deadline) : null;
                return (
                  <tr key={o.id} className={busy === o.id ? "opacity-60" : ""}>
                    <td>
                      <div className="font-medium text-slate-900">{o.companyName}</div>
                      <div className="text-xs text-slate-500">{o.position || "—"}</div>
                    </td>
                    <td>
                      <div className={`font-semibold tabular-nums ${pay ? "text-slate-900" : "text-slate-400"}`}>{pay ?? "Not set"}</div>
                      <div className="flex items-center gap-1 text-xs text-slate-500">
                        {EMPLOYMENT_TYPES[o.employmentType]}
                        {o.workMode && ` · ${WORK_MODES[o.workMode]}`}
                        {o.location && (
                          <span className="inline-flex items-center gap-0.5" title={o.location}>
                            · <MapPin className="size-3" />
                            <span className="max-w-28 truncate">{o.location}</span>
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="text-[13px]">
                      <div className="text-slate-700">Offered {fmt(o.offeredAt)}</div>
                      {o.deadline && open && left !== null && (
                        <div className={`flex items-center gap-1 text-xs ${left < 0 ? "text-red-600" : left <= 3 ? "font-medium text-amber-700" : "text-slate-500"}`}>
                          <CalendarClock className="size-3" />
                          Answer by {fmt(o.deadline)} ·{" "}
                          {left < 0 ? `${-left}d overdue` : left === 0 ? "today" : `in ${left}d`}
                        </div>
                      )}
                      {o.startDate && <div className="text-xs text-slate-500">Starts {fmt(o.startDate)}</div>}
                    </td>
                    <td>
                      <div className="flex flex-wrap items-center gap-1">
                        {o.rounds.length === 0 && <span className="text-xs text-slate-400">—</span>}
                        {o.rounds.map((r, i) => {
                          const st = IV_STATUS[resultStatus(r.result, null)];
                          const Icon = st.icon;
                          return (
                            <span
                              key={i}
                              title={`${INTERVIEW_TYPES[r.type].label} · ${st.label}`}
                              className={`badge ${st.pill}`}
                            >
                              <Icon className="size-3" />
                              {INTERVIEW_TYPES[r.type].short}
                            </span>
                          );
                        })}
                      </div>
                    </td>
                    <td className="text-xs leading-5 text-slate-600">
                      <div><span className="text-slate-400">Bidder</span> {o.bidderName}</div>
                      {o.callerName && <div><span className="text-slate-400">Caller</span> {o.callerName}</div>}
                      {o.profileName && <div><span className="text-slate-400">Profile</span> {o.profileName}</div>}
                    </td>
                    <td>
                      {o.canEdit ? (
                        <select
                          value={o.status}
                          disabled={busy === o.id}
                          aria-label="Offer status"
                          onChange={(e) => changeStatus(o, e.target.value as OfferStatusKey)}
                          className={`h-7 cursor-pointer rounded-md border-0 px-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-brand-500 ${STATUS_STYLE[o.status]}`}
                        >
                          {OFFER_STATUS_KEYS.map((k) => (
                            <option key={k} value={k}>{OFFER_STATUSES[k].label}</option>
                          ))}
                        </select>
                      ) : (
                        <Badge tone={OFFER_STATUSES[o.status].tone}>{OFFER_STATUSES[o.status].label}</Badge>
                      )}
                    </td>
                    <td>
                      {o.canEdit && (
                        <div className="flex">
                          <button className="btn-icon" onClick={() => setEditing(o)} aria-label={`Edit offer from ${o.companyName}`} title="Edit">
                            <Pencil />
                          </button>
                          <button
                            className="btn-icon hover:!bg-red-50 hover:!text-red-600"
                            onClick={() => remove(o)}
                            aria-label={`Remove offer from ${o.companyName}`}
                            title="Remove"
                          >
                            <Trash2 />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <OfferDialog
          bidId={editing.bidId}
          companyName={editing.companyName}
          initial={{
            ...editing,
            payAmount: editing.payAmount === null ? "" : String(editing.payAmount),
            payPeriod: editing.payPeriod ?? "",
            workMode: editing.workMode ?? "",
          }}
          onClose={() => setEditing(null)}
          onSave={async (input) => {
            const res = await saveOffer(input);
            if (res.ok) {
              setEditing(null);
              toast("success", "Offer updated");
            }
            return res;
          }}
        />
      )}
      {toasts}
    </div>
  );
}

function Chip({ active, onClick, label, count }: { active: boolean; onClick: () => void; label: string; count: number }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[13px] font-medium transition ${
        active ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 text-slate-600 hover:border-slate-300"
      }`}
    >
      {label}
      <span className={`rounded px-1 text-[11px] ${active ? "bg-brand-100" : "bg-slate-100 text-slate-500"}`}>{count}</span>
    </button>
  );
}

/** Bids set to "Offer" without offer details (e.g. marked before offers had their own page). */
export function MissingOffers({ bids }: { bids: { id: string; companyName: string; bidderName: string; canEdit: boolean }[] }) {
  const [adding, setAdding] = useState<(typeof bids)[number] | null>(null);
  const { toast, toasts } = useToasts();
  return (
    <div className="card mb-6 overflow-hidden border-amber-200">
      <div className="flex items-start gap-3 border-b border-amber-100 bg-amber-50/60 px-5 py-3.5">
        <TriangleAlert className="mt-0.5 size-5 shrink-0 text-amber-600" />
        <div>
          <p className="text-sm font-semibold text-amber-900">
            {bids.length} offer{bids.length > 1 ? "s" : ""} without details
          </p>
          <p className="text-[13px] text-amber-800/80">These bids are marked as Offer, but the offer details were never filled in.</p>
        </div>
      </div>
      <ul className="divide-y divide-slate-100">
        {bids.map((b) => (
          <li key={b.id} className="flex items-center gap-4 px-5 py-3">
            <div className="min-w-0 flex-1">
              <div className="font-medium text-slate-900">{b.companyName}</div>
              <div className="text-xs text-slate-500">Bidder {b.bidderName}</div>
            </div>
            {b.canEdit ? (
              <button className="btn-primary btn-sm" onClick={() => setAdding(b)}>
                <PartyPopper /> Add details
              </button>
            ) : (
              <span className="text-xs text-slate-400">The caller or an administrator can add the details</span>
            )}
          </li>
        ))}
      </ul>
      {adding && (
        <OfferDialog
          bidId={adding.id}
          companyName={adding.companyName}
          onClose={() => setAdding(null)}
          onSave={async (input) => {
            const res = await saveOffer(input);
            if (res.ok) {
              setAdding(null);
              toast("success", `Offer from ${input.companyName} saved`);
            }
            return res;
          }}
        />
      )}
      {toasts}
    </div>
  );
}
