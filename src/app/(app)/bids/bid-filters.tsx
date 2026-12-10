"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Loader2, Search, X } from "lucide-react";
import { BID_STATUSES, BID_STATUS_KEYS, type BidStatusKey } from "@/lib/interview-types";
import type { Option } from "./types";

export type Filters = { from: string; to: string; status: string; bidder: string; profile: string; q: string };

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Date presets computed in the user's own time zone. */
function presets() {
  const today = new Date();
  const day = (offset: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offset);
    return d;
  };
  const mondayOffset = -((today.getDay() + 6) % 7);
  return [
    { key: "all", label: "All time", from: "", to: "" },
    { key: "today", label: "Today", from: iso(today), to: iso(today) },
    { key: "yesterday", label: "Yesterday", from: iso(day(-1)), to: iso(day(-1)) },
    { key: "week", label: "This week", from: iso(day(mondayOffset)), to: iso(today) },
    { key: "month", label: "This month", from: iso(new Date(today.getFullYear(), today.getMonth(), 1)), to: iso(today) },
  ];
}

export function BidFilters({
  filters,
  counts,
  showBidder,
  bidders,
  profiles,
}: {
  filters: Filters;
  counts: Record<BidStatusKey, number>;
  showBidder: boolean;
  bidders: Option[];
  profiles: Option[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(filters.q);
  const [custom, setCustom] = useState(false);
  const list = presets();
  const activePreset = list.find((p) => p.from === filters.from && p.to === filters.to)?.key;
  const showCustom = custom || (!activePreset && (filters.from || filters.to));

  function apply(patch: Partial<Filters>) {
    const next = { ...filters, ...patch };
    const params = new URLSearchParams();
    Object.entries(next).forEach(([k, v]) => v && params.set(k, v));
    start(() => router.push(`/bids${params.size ? `?${params}` : ""}`));
  }

  // Debounced search: runs 400 ms after the last keystroke.
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  function onSearch(value: string) {
    setQ(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => apply({ q: value.trim() }), 400);
  }

  const total = BID_STATUS_KEYS.reduce((n, k) => n + counts[k], 0);
  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <div className="space-y-3 border-b border-slate-100 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[13px] font-medium">
          {list.map((p) => (
            <button
              key={p.key}
              onClick={() => {
                setCustom(false);
                apply({ from: p.from, to: p.to });
              }}
              className={`rounded-md px-2.5 py-1 transition ${
                activePreset === p.key && !custom ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {p.label}
            </button>
          ))}
          <button
            onClick={() => setCustom(true)}
            className={`rounded-md px-2.5 py-1 transition ${showCustom ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"}`}
          >
            Custom
          </button>
        </div>
        {showCustom && (
          <div className="flex items-center gap-1.5">
            <input type="date" defaultValue={filters.from} onChange={(e) => apply({ from: e.target.value })} className="input h-8 w-auto text-[13px]" aria-label="From date" />
            <span className="text-slate-400">–</span>
            <input type="date" defaultValue={filters.to} onChange={(e) => apply({ to: e.target.value })} className="input h-8 w-auto text-[13px]" aria-label="To date" />
          </div>
        )}
        {pending && <Loader2 className="size-4 animate-spin text-slate-400" />}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search company, link, notes…"
            className="input h-8 pl-9 text-[13px]"
          />
        </div>
        {showBidder && (
          <select value={filters.bidder} onChange={(e) => apply({ bidder: e.target.value })} className="input h-8 w-auto text-[13px]" aria-label="Bidder">
            <option value="">All bidders</option>
            {bidders.map((b) => (
              <option key={b.id} value={b.id}>{b.label}</option>
            ))}
          </select>
        )}
        <select value={filters.profile} onChange={(e) => apply({ profile: e.target.value })} className="input h-8 w-auto text-[13px]" aria-label="Profile">
          <option value="">All profiles</option>
          <option value="none">No profile</option>
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>{p.label}</option>
          ))}
        </select>
        {hasFilters && (
          <button
            onClick={() => {
              clearTimeout(searchTimer.current);
              setQ("");
              setCustom(false);
              start(() => router.push("/bids"));
            }}
            className="btn-ghost btn-sm"
          >
            <X /> Clear filters
          </button>
        )}

        <div className="ml-auto flex flex-wrap gap-1">
          <StatusChip label="All" count={total} active={!filters.status} onClick={() => apply({ status: "" })} />
          {BID_STATUS_KEYS.map((k) => (
            <StatusChip
              key={k}
              label={BID_STATUSES[k].label}
              title={BID_STATUSES[k].long}
              count={counts[k]}
              active={filters.status === k}
              onClick={() => apply({ status: k })}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function StatusChip({ label, title, count, active, onClick }: { label: string; title?: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[13px] font-medium transition ${
        active ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
      }`}
    >
      {label}
      <span className={`rounded px-1 text-xs tabular-nums ${active ? "bg-brand-100" : "bg-slate-100 text-slate-500"}`}>{count}</span>
    </button>
  );
}
