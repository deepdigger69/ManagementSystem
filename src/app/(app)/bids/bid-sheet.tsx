"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { CalendarCheck2, ChevronLeft, ChevronRight, ExternalLink, Loader2, Plus, Trash2, TriangleAlert } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { useToasts } from "@/components/ui/toast";
import { BID_STATUSES, isInterviewType, nextStep, type BidStatusKey, type InterviewTypeKey } from "@/lib/interview-types";
import { clearBidStatus, createBid, deleteBids, rejectBid, scheduleInterview, updateBid } from "./actions";
import { saveOffer } from "@/app/(app)/offers/actions";
import { OfferDialog } from "@/components/offer-dialog";
import { BidFilters, type Filters } from "./bid-filters";
import { BidInterviewsDialog } from "./bid-interviews-dialog";
import { InterviewDialog } from "@/components/interview-dialog";
import type { BidRow, Option } from "./types";
import { ROUND_STYLE } from "@/components/round-tag";

type Props = {
  rows: BidRow[];
  total: number;
  page: number;
  pageSize: number;
  counts: Record<BidStatusKey, number>;
  filters: Filters;
  showBidder: boolean;
  canCreate: boolean;
  canSchedule: boolean;
  currentUserId: string;
  profiles: Option[];
  bidders: Option[];
  attendees: Option[];
};

/** Columns that can be reached with the keyboard (index used in data-cell="row:col"). */
const COL = { date: 0, company: 1, url: 2, profile: 3, status: 4, notes: 5 } as const;

const STATUS_STYLE: Record<BidStatusKey, string> = {
  NA: "bg-slate-100 text-slate-600",
  // Same colors as the round tags everywhere else.
  RA: ROUND_STYLE.RECRUITER.solid,
  RP: ROUND_STYLE.RECRUITER.solid,
  RV: ROUND_STYLE.RECRUITER.solid,
  HR: ROUND_STYLE.HR.solid,
  TC: ROUND_STYLE.TC.solid,
  FN: ROUND_STYLE.FN.solid,
  OFFER: "bg-emerald-600 text-white",
  REJECTED: "bg-red-100 text-red-700",
};

/** Round to pre-select when scheduling another interview for a bid. */
function suggestNext(status: BidStatusKey): InterviewTypeKey {
  if (!isInterviewType(status)) return "RP";
  const next = nextStep(status);
  return next === "OFFER" ? "FN" : next;
}

function todayLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatDuplicate(d: { date: string; bidderName: string }) {
  const date = new Date(`${d.date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  return `${date} by ${d.bidderName}`;
}

export function BidSheet(props: Props) {
  const { showBidder, profiles, attendees } = props;
  const [rows, setRows] = useState(props.rows);
  const [total, setTotal] = useState(props.total);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Live refresh (someone else added / edited / deleted a bid) sends new rows: show them.
  const [serverRows, setServerRows] = useState(props.rows);
  if (serverRows !== props.rows) {
    setServerRows(props.rows);
    setRows(props.rows);
    setTotal(props.total);
    const ids = new Set(props.rows.map((r) => r.id));
    setSelected((s) => new Set([...s].filter((id) => ids.has(id))));
  }
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const [revisions, setRevisions] = useState<Record<string, number>>({});
  const [scheduling, setScheduling] = useState<{ bid: BidRow; type: InterviewTypeKey } | null>(null);
  const [listing, setListing] = useState<BidRow | null>(null);
  const [offering, setOffering] = useState<BidRow | null>(null);
  const [deleting, startDelete] = useTransition();
  const { toast, toasts } = useToasts();

  const firstRowNumber = (props.page - 1) * props.pageSize + 1;
  const deletable = rows.filter((r) => r.canDelete);
  const allSelected = deletable.length > 0 && deletable.every((r) => selected.has(r.id));

  const replaceRow = (row: BidRow) => setRows((list) => list.map((r) => (r.id === row.id ? row : r)));
  const markSaving = (id: string, on: boolean) =>
    setSaving((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  /** A bid deleted by someone else (or in another tab): drop it from the sheet instead of failing again. */
  const GONE = "This bid no longer exists";
  function dropRow(id: string) {
    setRows((list) => list.filter((r) => r.id !== id));
    setTotal((t) => Math.max(0, t - 1));
    setScheduling(null);
    toast("warning", "That bid was deleted (by someone else or in another tab). It's been removed from the sheet.");
  }
  /** Re-mounts a row so its cells show the saved values again (after a failed save). */
  const resetRow = (id: string) => setRevisions((r) => ({ ...r, [id]: (r[id] ?? 0) + 1 }));

  async function saveCell(row: BidRow, patch: Parameters<typeof updateBid>[1]) {
    markSaving(row.id, true);
    const res = await updateBid(row.id, patch);
    markSaving(row.id, false);
    if (!res.ok) {
      if (res.error === GONE) return dropRow(row.id);
      toast("error", res.error);
      resetRow(row.id);
      return;
    }
    replaceRow(res.data);
    if (patch.jobUrl !== undefined && res.data.duplicates.length) {
      toast("warning", `This job was already bid on ${formatDuplicate(res.data.duplicates[0])}.`);
    }
  }

  async function changeStatus(row: BidRow, status: BidStatusKey) {
    if (status === row.status) return;
    if (row.status === "OFFER" && !confirm(`This removes the offer recorded for ${row.companyName}. Continue?`)) return resetRow(row.id);
    if (status === "NA") {
      markSaving(row.id, true);
      const res = await clearBidStatus(row.id);
      markSaving(row.id, false);
      if (res.ok) replaceRow(res.data);
      else if (res.error === GONE) dropRow(row.id);
      else toast("error", res.error);
      return;
    }
    if (status === "OFFER") {
      resetRow(row.id); // the select shows the saved status until the offer is saved
      setOffering(row);
      return;
    }
    if (status === "REJECTED") {
      markSaving(row.id, true);
      const res = await rejectBid(row.id);
      markSaving(row.id, false);
      if (res.ok) replaceRow(res.data);
      else if (res.error === GONE) dropRow(row.id);
      else toast("error", res.error);
      return;
    }
    if (!props.canSchedule) {
      toast("error", "Only administrators change the status");
      return;
    }
    setScheduling({ bid: row, type: status });
  }

  function onAdded(row: BidRow) {
    setRows((list) => [row, ...list]);
    setTotal((t) => t + 1);
    if (row.duplicates.length) toast("warning", `Added. Heads-up: this job was already bid on ${formatDuplicate(row.duplicates[0])}.`);
    else toast("success", `Bid for ${row.companyName} added`);
  }

  function removeSelected() {
    const ids = [...selected];
    if (!confirm(`Delete ${ids.length} bid${ids.length > 1 ? "s" : ""}? Their interviews are kept but no longer linked.`)) return;
    startDelete(async () => {
      const res = await deleteBids(ids);
      if (!res.ok) {
        toast("error", res.error);
        return;
      }
      const gone = new Set(res.data.deleted);
      setRows((list) => list.filter((r) => !gone.has(r.id)));
      setTotal((t) => t - gone.size);
      setSelected(new Set());
      toast("success", `Deleted ${gone.size} bid${gone.size > 1 ? "s" : ""}${res.data.skipped ? ` (${res.data.skipped} not allowed)` : ""}`);
    });
  }

  /** Spreadsheet keys: Enter / ↓ next row, ↑ previous row. */
  function onKeyDown(e: React.KeyboardEvent) {
    const el = e.target as HTMLElement;
    const cell = el.dataset.cell;
    if (!cell || cell.startsWith("new")) return;
    const [r, c] = cell.split(":").map(Number);
    const isText = el instanceof HTMLInputElement && (el.type === "text" || el.type === "search");
    let target: number | null = null;
    if (e.key === "Enter") target = e.shiftKey ? r - 1 : r + 1;
    else if (isText && e.key === "ArrowDown") target = r + 1;
    else if (isText && e.key === "ArrowUp") target = r - 1;
    if (target === null) return;
    e.preventDefault();
    const next = document.querySelector<HTMLElement>(`[data-cell="${target}:${c}"]`);
    if (next) next.focus();
    else el.blur();
  }

  const colCount = 8 + (showBidder ? 1 : 0);

  return (
    <div className="card overflow-hidden">
      <BidFilters filters={props.filters} counts={props.counts} showBidder={showBidder} bidders={props.bidders} profiles={profiles} />

      {selected.size > 0 && (
        <div className="flex items-center gap-3 border-b border-brand-100 bg-brand-50/60 px-4 py-2 text-sm">
          <span className="font-medium text-brand-800">{selected.size} selected</span>
          <button className="btn-danger-outline btn-sm" onClick={removeSelected} disabled={deleting}>
            {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />} Delete
          </button>
          <button className="btn-ghost btn-sm" onClick={() => setSelected(new Set())}>Clear selection</button>
        </div>
      )}

      <div className="overflow-x-auto" onKeyDown={onKeyDown}>
        <table
          className="w-full table-fixed border-separate border-spacing-0 text-sm"
          style={{ minWidth: showBidder ? 1360 : 1220 }}
        >
          <colgroup>
            <col style={{ width: 48 }} />
            <col style={{ width: 40 }} />
            <col style={{ width: 150 }} />
            <col style={{ width: 210 }} />
            <col style={{ width: 300 }} />
            <col style={{ width: 170 }} />
            <col style={{ width: 200 }} />
            {showBidder && <col style={{ width: 140 }} />}
            <col />
          </colgroup>
          <thead>
            <tr className="text-left text-xs font-medium tracking-wide text-slate-500 uppercase">
              <Th className="text-center">#</Th>
              <Th className="text-center">
                <input
                  type="checkbox"
                  aria-label="Select all"
                  checked={allSelected}
                  disabled={deletable.length === 0}
                  onChange={() => setSelected(allSelected ? new Set() : new Set(deletable.map((r) => r.id)))}
                  className="size-4 accent-brand-600"
                />
              </Th>
              <Th>Date</Th>
              <Th>Company</Th>
              <Th>Job link</Th>
              <Th>Profile</Th>
              <Th>Status</Th>
              {showBidder && <Th>Bidder</Th>}
              <Th>Notes</Th>
            </tr>
          </thead>
          <tbody>
            {props.canCreate && <NewBidRow profiles={profiles} showBidder={showBidder} onAdded={onAdded} onError={(m) => toast("error", m)} />}
            {rows.length === 0 && (
              <tr>
                <td colSpan={colCount} className="px-4 py-12 text-center text-sm text-slate-500">
                  {Object.values(props.filters).some(Boolean) ? "No bids match these filters." : "No bids yet. Add the first one above."}
                </td>
              </tr>
            )}
            {rows.map((row, i) => (
              <SheetRow
                key={`${row.id}:${revisions[row.id] ?? 0}`}
                row={row}
                index={i}
                number={firstRowNumber + i}
                showBidder={showBidder}
                profiles={profiles}
                selected={selected.has(row.id)}
                saving={saving.has(row.id)}
                onSelect={(on) =>
                  setSelected((s) => {
                    const next = new Set(s);
                    if (on) next.add(row.id);
                    else next.delete(row.id);
                    return next;
                  })
                }
                onSave={(patch) => saveCell(row, patch)}
                onStatus={(s) => changeStatus(row, s)}
                onShowInterviews={() => setListing(row)}
              />
            ))}
          </tbody>
        </table>
      </div>

      <Pagination total={total} page={props.page} pageSize={props.pageSize} shown={rows.length} filters={props.filters} />

      {scheduling && (
        <InterviewDialog
          companyName={scheduling.bid.companyName}
          type={scheduling.type}
          attendees={attendees}
          defaultOwnerId={null}
          allowOpen
          profiles={profiles}
          job={{ jobUrl: scheduling.bid.jobUrl, profileId: scheduling.bid.profileId }}
          onClose={() => setScheduling(null)}
          onSave={async (input) => {
            const res = await scheduleInterview(scheduling.bid.id, input);
            if (res.ok) {
              replaceRow(res.data);
              setScheduling(null);
              toast("success", `Interview with ${input.companyName} scheduled`);
            } else if (res.error === GONE) {
              dropRow(scheduling.bid.id);
              return { ok: true as const };
            }
            return res;
          }}
        />
      )}
      {offering && (
        <OfferDialog
          bidId={offering.id}
          companyName={offering.companyName}
          onClose={() => setOffering(null)}
          onSave={async (input) => {
            const res = await saveOffer(input);
            if (res.ok) {
              replaceRow({ ...offering, status: "OFFER" });
              setOffering(null);
              toast("success", `🎉 Offer from ${input.companyName} recorded`);
            } else if (res.error === GONE) {
              dropRow(offering.id);
              return { ok: true as const };
            }
            return res;
          }}
        />
      )}
      {listing && (
        <BidInterviewsDialog
          bid={listing}
          onClose={() => setListing(null)}
          onScheduleAnother={
            listing.statusAccess === "all" && props.canSchedule
              ? () => {
                  const bid = listing;
                  setListing(null);
                  setScheduling({ bid, type: suggestNext(bid.status) });
                }
              : undefined
          }
        />
      )}
      {toasts}
    </div>
  );
}

function Th({ children, className = "" }: { children?: React.ReactNode; className?: string }) {
  return (
    <th className={`sticky top-0 z-10 border-r border-b border-slate-200 bg-slate-50 px-3 py-2 last:border-r-0 ${className}`}>
      {children}
    </th>
  );
}

const cellClass = "border-r border-b border-slate-100 p-0 last:border-r-0";
const inputClass =
  "h-10 w-full min-w-0 truncate bg-transparent px-3 text-sm text-slate-800 outline-none placeholder:text-slate-300 focus:bg-white focus:ring-2 focus:ring-brand-500 focus:ring-inset";

/** Text/date cell that keeps a draft and saves on blur. Esc cancels. */
function CellInput({
  value,
  onCommit,
  cell,
  type = "text",
  placeholder,
  label,
  required,
}: {
  value: string;
  onCommit: (v: string) => void;
  cell: string;
  type?: "text" | "date";
  placeholder?: string;
  label: string;
  required?: boolean;
}) {
  const [draft, setDraft] = useState(value);
  const [editing, setEditing] = useState(false);
  // The saved value changed (live refresh, someone else's edit): show it, unless this cell is being typed in.
  const [lastValue, setLastValue] = useState(value);
  if (lastValue !== value) {
    setLastValue(value);
    if (!editing) setDraft(value);
  }
  const cancelled = useRef(false);
  return (
    <input
      type={type}
      value={draft}
      data-cell={cell}
      aria-label={label}
      placeholder={placeholder}
      onFocus={() => setEditing(true)}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          cancelled.current = true;
          setDraft(value);
          e.currentTarget.blur();
        }
      }}
      onBlur={() => {
        setEditing(false);
        if (cancelled.current) {
          cancelled.current = false;
          return;
        }
        const v = draft.trim();
        if (v === value) return;
        if (required && !v) {
          setDraft(value);
          return;
        }
        onCommit(v);
      }}
      className={inputClass}
    />
  );
}

function SheetRow({
  row,
  index,
  number,
  showBidder,
  profiles,
  selected,
  saving,
  onSelect,
  onSave,
  onStatus,
  onShowInterviews,
}: {
  row: BidRow;
  index: number;
  number: number;
  showBidder: boolean;
  profiles: Option[];
  selected: boolean;
  saving: boolean;
  onSelect: (on: boolean) => void;
  onSave: (patch: Parameters<typeof updateBid>[1]) => void;
  onStatus: (s: BidStatusKey) => void;
  onShowInterviews: () => void;
}) {
  const cell = (c: number) => `${index}:${c}`;
  const profileKnown = !row.profileId || profiles.some((p) => p.id === row.profileId);
  const ro = !row.canEdit;

  return (
    <tr className={`group ${selected ? "bg-brand-50/50" : "hover:bg-slate-50/60"}`}>
      <td className={`${cellClass} bg-slate-50/60 text-center text-xs text-slate-400 tabular-nums`}>
        {saving ? <Loader2 className="mx-auto size-3.5 animate-spin text-brand-600" /> : number}
      </td>
      <td className={`${cellClass} text-center`}>
        {row.canDelete && (
          <input type="checkbox" checked={selected} onChange={(e) => onSelect(e.target.checked)} aria-label="Select row" className="size-4 accent-brand-600" />
        )}
      </td>
      <td className={cellClass}>
        {ro ? <ReadOnly>{row.date}</ReadOnly> : <CellInput type="date" value={row.date} cell={cell(COL.date)} label="Date" required onCommit={(v) => onSave({ date: v })} />}
      </td>
      <td className={cellClass}>
        {ro ? (
          <ReadOnly className="font-medium">{row.companyName}</ReadOnly>
        ) : (
          <CellInput value={row.companyName} cell={cell(COL.company)} label="Company" required onCommit={(v) => onSave({ companyName: v })} />
        )}
      </td>
      <td className={cellClass}>
        <div className="flex min-w-0 items-center">
          {ro ? (
            <ReadOnly className="truncate">{row.jobUrl ?? ""}</ReadOnly>
          ) : (
            <CellInput value={row.jobUrl ?? ""} cell={cell(COL.url)} label="Job link" placeholder="https://…" onCommit={(v) => onSave({ jobUrl: v || null })} />
          )}
          {row.duplicates.length > 0 && (
            <span
              className="mr-1 flex size-7 shrink-0 items-center justify-center text-amber-500"
              title={`Same job also bid on:\n${row.duplicates.map(formatDuplicate).join("\n")}`}
            >
              <TriangleAlert className="size-4" />
            </span>
          )}
          {row.jobUrl && (
            <a href={row.jobUrl} target="_blank" rel="noreferrer" className="btn-icon mr-1 size-7 shrink-0 opacity-0 group-hover:opacity-100 focus:opacity-100" title="Open job">
              <ExternalLink />
            </a>
          )}
        </div>
      </td>
      <td className={cellClass}>
        {ro ? (
          <ReadOnly>{profiles.find((p) => p.id === row.profileId)?.label ?? (row.profileId ? "Hidden profile" : "")}</ReadOnly>
        ) : (
          <select
            value={row.profileId ?? ""}
            data-cell={cell(COL.profile)}
            aria-label="Profile"
            onChange={(e) => onSave({ profileId: e.target.value || null })}
            className={`${inputClass} cursor-pointer`}
          >
            <option value="">—</option>
            {!profileKnown && <option value={row.profileId!}>Hidden profile</option>}
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        )}
      </td>
      <td className={cellClass}>
        <div className="flex items-center gap-1 px-2">
          {ro || row.statusAccess === "none" ? (
            <span
              className={`rounded-md px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[row.status]}`}
              title={`${BID_STATUSES[row.status].long} · administrators update it from the recruiter's email, then the caller's results move it`}
            >
              {BID_STATUSES[row.status].label}
            </span>
          ) : (
            <select
              value={row.status}
              data-cell={cell(COL.status)}
              aria-label="Status"
              title={BID_STATUSES[row.status].long}
              onChange={(e) => onStatus(e.target.value as BidStatusKey)}
              className={`h-7 cursor-pointer rounded-md border-0 px-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-brand-500 ${STATUS_STYLE[row.status]}`}
            >
              <option value="NA">N/A – Bid only</option>
              <optgroup label="Recruiter round">
                {(["RA", "RP", "RV"] as const).map((k) => (
                  <option key={k} value={k}>{`${k} – ${BID_STATUSES[k].long}`}</option>
                ))}
              </optgroup>
              {row.statusAccess === "all" && (
              <>
              <optgroup label="Next rounds">
                {(["HR", "TC", "FN"] as const).map((k) => (
                  <option key={k} value={k}>{`${k} – ${BID_STATUSES[k].long}`}</option>
                ))}
              </optgroup>
              <optgroup label="Outcome">
                <option value="OFFER">🎉 Offer</option>
                <option value="REJECTED">Rejected</option>
              </optgroup>
              </>
              )}
            </select>
          )}
          {row.interviewCount > 0 && (
            <button
              onClick={onShowInterviews}
              title="Show interviews"
              className="ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <CalendarCheck2 className="size-3.5" /> {row.interviewCount}
            </button>
          )}
        </div>
      </td>
      {showBidder && (
        <td className={cellClass}>
          <div className="flex items-center gap-2 px-3">
            <Avatar name={row.bidderName} size="sm" />
            <span className="truncate text-[13px] text-slate-700">{row.bidderName}</span>
          </div>
        </td>
      )}
      <td className={cellClass}>
        {ro ? (
          <ReadOnly className="text-slate-500">{row.notes ?? ""}</ReadOnly>
        ) : (
          <CellInput value={row.notes ?? ""} cell={cell(COL.notes)} label="Notes" onCommit={(v) => onSave({ notes: v || null })} />
        )}
      </td>
    </tr>
  );
}

function ReadOnly({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`flex h-10 items-center px-3 text-sm text-slate-700 ${className}`}>{children}</div>;
}

/** Quick-add row at the top of the sheet. Enter in any field adds the bid. */
function NewBidRow({
  profiles,
  showBidder,
  onAdded,
  onError,
}: {
  profiles: Option[];
  showBidder: boolean;
  onAdded: (row: BidRow) => void;
  onError: (message: string) => void;
}) {
  const [date, setDate] = useState(todayLocal);
  const [company, setCompany] = useState("");
  const [url, setUrl] = useState("");
  const [profileId, setProfileId] = useState(profiles.length === 1 ? profiles[0].id : "");
  const [notes, setNotes] = useState("");
  const [pending, start] = useTransition();
  const companyRef = useRef<HTMLInputElement>(null);

  function submit() {
    if (!company.trim()) {
      companyRef.current?.focus();
      onError("Enter the company name");
      return;
    }
    start(async () => {
      const res = await createBid({ date, companyName: company, jobUrl: url || null, profileId: profileId || null, notes: notes || null });
      if (!res.ok) {
        onError(res.error);
        return;
      }
      onAdded(res.data);
      setCompany("");
      setUrl("");
      setNotes("");
      companyRef.current?.focus();
    });
  }

  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submit();
    }
  };
  const newInput = `${inputClass} bg-white`;

  return (
    <tr className="bg-brand-50/30">
      <td className={`${cellClass} text-center`}>
        <Plus className="mx-auto size-4 text-brand-500" />
      </td>
      <td className={cellClass} />
      <td className={cellClass}>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} onKeyDown={onEnter} data-cell="new:0" aria-label="New bid date" className={newInput} />
      </td>
      <td className={cellClass}>
        <input
          ref={companyRef}
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          onKeyDown={onEnter}
          data-cell="new:1"
          placeholder="Company name…"
          aria-label="New bid company"
          className={newInput}
        />
      </td>
      <td className={cellClass}>
        <input value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={onEnter} data-cell="new:2" placeholder="Paste job link…" aria-label="New bid job link" className={newInput} />
      </td>
      <td className={cellClass}>
        <select value={profileId} onChange={(e) => setProfileId(e.target.value)} data-cell="new:3" aria-label="New bid profile" className={`${newInput} cursor-pointer`}>
          <option value="">Profile…</option>
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>{p.label}</option>
          ))}
        </select>
      </td>
      <td className={cellClass}>
        <div className="px-2">
          <button onClick={submit} disabled={pending} className="btn-primary btn-sm w-full">
            {pending ? <Loader2 className="animate-spin" /> : <Plus />} Add
          </button>
        </div>
      </td>
      {showBidder && <td className={`${cellClass} px-3 text-xs text-slate-400`}>You</td>}
      <td className={cellClass}>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} onKeyDown={onEnter} data-cell="new:5" placeholder="Notes (optional)" aria-label="New bid notes" className={newInput} />
      </td>
    </tr>
  );
}

function Pagination({ total, page, pageSize, shown, filters }: { total: number; page: number; pageSize: number; shown: number; filters: Filters }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => v && params.set(k, v));
    if (p > 1) params.set("page", String(p));
    return `/bids${params.size ? `?${params}` : ""}`;
  };
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;

  return (
    <div className="flex items-center justify-between gap-4 border-t border-slate-100 px-4 py-3 text-[13px] text-slate-500">
      <span>
        {total === 0 ? "No bids" : `Showing ${start}–${start + shown - 1} of ${total}`}
        <span className="ml-3 hidden text-slate-400 lg:inline">Tip: Enter / ↓ moves down, ↑ up, Esc cancels an edit.</span>
      </span>
      <div className="flex items-center gap-2">
        <span>
          Page {page} of {pages}
        </span>
        {page > 1 ? (
          <Link href={href(page - 1)} className="btn-secondary btn-sm"><ChevronLeft /> Prev</Link>
        ) : (
          <span className="btn-secondary btn-sm pointer-events-none opacity-40"><ChevronLeft /> Prev</span>
        )}
        {page < pages ? (
          <Link href={href(page + 1)} className="btn-secondary btn-sm">Next <ChevronRight /></Link>
        ) : (
          <span className="btn-secondary btn-sm pointer-events-none opacity-40">Next <ChevronRight /></span>
        )}
      </div>
    </div>
  );
}
