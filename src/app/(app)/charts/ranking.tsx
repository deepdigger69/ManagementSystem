"use client";

import { useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import {
  BIDDER_SORTS,
  CALLER_SORTS,
  sortBidders,
  sortCallers,
  type BidderRank,
  type BidderSort,
  type CallerRank,
  type CallerSort,
} from "@/lib/ranking";
import { PlanStatusBadge } from "./status-badge";

const BAR = "#257de0";
const MEDALS = ["🥇", "🥈", "🥉"];
const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

function SortTabs<K extends string>({ options, value, onChange }: { options: Record<K, string>; value: K; onChange: (k: K) => void }) {
  return (
    <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium" role="group" aria-label="Rank by">
      {(Object.keys(options) as K[]).map((k) => (
        <button
          key={k}
          type="button"
          aria-pressed={k === value}
          onClick={() => onChange(k)}
          className={`rounded-md px-2.5 py-1 transition ${k === value ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"}`}
        >
          {options[k]}
        </button>
      ))}
    </div>
  );
}

function Place({ n, show }: { n: number; show: boolean }) {
  return (
    <span className="inline-flex w-7 justify-center text-sm font-semibold text-slate-400 tabular-nums">
      {show && n <= 3 ? <span className="text-base" aria-label={`#${n}`}>{MEDALS[n - 1]}</span> : n}
    </span>
  );
}

function Person({ id, name, href, me }: { id: string; name: string; href: string; me?: boolean }) {
  return (
    <Link href={href.replace("__ID__", id)} className="flex min-w-0 items-center gap-2.5 font-medium text-slate-800 hover:text-brand-700">
      <Avatar name={name} size="sm" />
      <span className="truncate">{name}</span>
      {me && <span className="rounded bg-brand-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">You</span>}
    </Link>
  );
}

function Bar({ value }: { value: number }) {
  return (
    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
      <span className="block h-full rounded-full" style={{ width: `${Math.min(100, value * 100)}%`, background: BAR }} />
    </span>
  );
}

function Card({ title, description, actions, children }: { title: string; description: string; actions: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="card overflow-hidden">
      <div className="card-header flex-wrap gap-3">
        <div>
          <h2 className="card-title">{title}</h2>
          <p className="card-description">{description}</p>
        </div>
        {actions}
      </div>
      <div className="overflow-x-auto">{children}</div>
    </section>
  );
}

/** Bidders ranked by plan % (default), bids, interviews or offers. */
export function BidderRanking({ rows, personHref, withPlan, meId }: { rows: BidderRank[]; personHref: string; withPlan: boolean; meId?: string }) {
  const [by, setBy] = useState<BidderSort>(withPlan ? "plan" : "bids");
  const sorted = sortBidders(rows, by);
  const max = Math.max(1, ...rows.map((r) => r.bids));
  const key = (r: BidderRank) => (by === "plan" ? r.planRate : by === "bids" ? r.bids : by === "got" ? r.got : r.offers);
  return (
    <Card
      title="Bidder ranking"
      description="Bids in this period against each bidder's plan."
      actions={<SortTabs options={BIDDER_SORTS} value={by} onChange={setBy} />}
    >
      <table className="data-table" data-ranking="bidders">
        <thead>
          <tr>
            <th className="w-10">#</th>
            <th>Bidder</th>
            <th className="w-[30%]">Plan</th>
            <th className="text-right!">Bids</th>
            <th className="text-right!">Interviews</th>
            <th className="text-right!">Offers</th>
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 && (
            <tr>
              <td colSpan={6} className="py-8 text-center text-slate-400">No bidders</td>
            </tr>
          )}
          {sorted.map((r, i) => (
            <tr key={r.id} className={r.id === meId ? "bg-brand-50/70" : ""} data-me={r.id === meId || undefined}>
              <td>
                <Place n={i + 1} show={!!key(r)} />
              </td>
              <td>
                <Person id={r.id} name={r.name} href={personHref} me={r.id === meId} />
              </td>
              <td>
                {r.target !== null && r.target > 0 ? (
                  <span className="flex items-center gap-2">
                    <Bar value={r.planRate ?? 0} />
                    <span className="w-24 text-right text-xs text-slate-500 tabular-nums">
                      <span className="font-semibold text-slate-900">{pct(r.planRate)}</span> of {r.target}
                    </span>
                  </span>
                ) : (
                  <PlanStatusBadge status={r.status} />
                )}
              </td>
              <td className="text-right font-medium tabular-nums">
                <span className="inline-flex items-center gap-2">
                  {by === "bids" && <span className="hidden w-16 sm:inline-flex"><Bar value={r.bids / max} /></span>}
                  {r.bids}
                </span>
              </td>
              <td className="text-right tabular-nums">
                {r.got}
                <span className="ml-1 text-xs text-slate-400">{r.bids ? pct(r.got / r.bids) : ""}</span>
              </td>
              <td className="text-right tabular-nums">{r.offers}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

/** Callers ranked by passed (default), held, pass rate or offers. */
export function CallerRanking({ rows, personHref, meId }: { rows: CallerRank[]; personHref: string; meId?: string }) {
  const [by, setBy] = useState<CallerSort>("passed");
  const sorted = sortCallers(rows, by);
  const key = (r: CallerRank) => (by === "passed" ? r.passed : by === "held" ? r.held : by === "passRate" ? r.passRate : r.offers);
  return (
    <Card
      title="Caller ranking"
      description="Interviews that took place in this period and how they went."
      actions={<SortTabs options={CALLER_SORTS} value={by} onChange={setBy} />}
    >
      <table className="data-table" data-ranking="callers">
        <thead>
          <tr>
            <th className="w-10">#</th>
            <th>Caller</th>
            <th className="text-right!">Held</th>
            <th className="text-right!">Passed</th>
            <th className="w-[26%]">Pass rate</th>
            <th className="text-right!">Offers</th>
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 && (
            <tr>
              <td colSpan={6} className="py-8 text-center text-slate-400">No callers</td>
            </tr>
          )}
          {sorted.map((r, i) => (
            <tr key={r.id} className={r.id === meId ? "bg-brand-50/70" : ""} data-me={r.id === meId || undefined}>
              <td>
                <Place n={i + 1} show={!!key(r)} />
              </td>
              <td>
                <Person id={r.id} name={r.name} href={personHref} me={r.id === meId} />
              </td>
              <td className="text-right tabular-nums">
                {r.held}
                {r.upcoming > 0 && <span className="ml-1 text-xs text-slate-400">+{r.upcoming} ahead</span>}
              </td>
              <td className="text-right font-medium tabular-nums">
                {r.passed}
                {r.failed > 0 && <span className="ml-1 text-xs font-normal text-slate-400">/ {r.failed} failed</span>}
              </td>
              <td>
                <span className="flex items-center gap-2">
                  <Bar value={r.passRate ?? 0} />
                  <span className="w-9 text-right text-xs font-medium text-slate-700 tabular-nums">{pct(r.passRate)}</span>
                </span>
              </td>
              <td className="text-right tabular-nums">{r.offers}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
