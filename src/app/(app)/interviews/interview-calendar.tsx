"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  AlarmClock,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  List,
  Loader2,
  Lock,
  Trophy,
  Video,
} from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { INTERVIEW_TYPES, ROUNDS, ROUND_KEYS } from "@/lib/interview-types";
import { WEEKDAYS, addDays, addMonths, formatTime, monthGrid, parseYmd, sameDay, startOfWeek, ymd } from "@/lib/calendar";
import type { Option } from "@/app/(app)/bids/types";
import type { CalendarItem, CalendarStats, CalendarView } from "./types";
import { InterviewDetails } from "./interview-details";
import { CAL_STATUSES, STATUS_STYLE, StatusPill, statusOf, type CalStatus } from "./status";
import { Queues } from "./queues";
import { RoundDot, RoundTag } from "@/components/round-tag";

const HOUR_PX = 48;
/** The signed-in caller's own interviews stand out; other callers' (details hidden) recede. */
const MINE = "ring-2 ring-brand-600 ring-offset-1 font-semibold";
const OTHER = "opacity-60 saturate-50";
const tone = (i: CalendarItem, me: string) => (i.ownerId !== null && i.ownerId === me ? MINE : i.limited ? OTHER : "");
/** Who takes it, as shown on the calendar. */
const callerLabel = (i: CalendarItem, me: string) => (i.ownerId === null ? "Open" : i.ownerId === me ? "You" : (i.ownerName ?? "?"));

function YouTag() {
  return <span className="shrink-0 rounded bg-brand-600 px-1 text-[9.5px] leading-4 font-bold tracking-wide text-white uppercase">You</span>;
}

/** Company, or for another caller's interview a lock and the caller's name. */
function Title({ item, me }: { item: CalendarItem; me: string }) {
  if (item.limited)
    return (
      <>
        <Lock className="size-3 shrink-0 opacity-70" aria-label="Details are private" />
        <span className="truncate">{item.ownerName ?? "Caller"}</span>
      </>
    );
  return (
    <>
      <span className="truncate">{item.companyName}</span>
      {item.ownerId === me && <YouTag />}
    </>
  );
}
const noop = () => () => {};

function useIsClient() {
  return useSyncExternalStore(noop, () => true, () => false);
}

/** Current time, refreshed every minute. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

type Props = {
  items: CalendarItem[];
  focus: CalendarItem | null;
  view: CalendarView;
  date: string;
  filters: { caller: string; type: string };
  callers: Option[];
  attendees: Option[];
  currentUserId: string;
  stats: CalendarStats;
  /** No caller yet. */
  openItems: CalendarItem[];
  /** Calendar link, taken, no time booked yet. */
  toBookItems: CalendarItem[];
  canTake: boolean;
  isAdmin: boolean;
  /** For administrators: edit the bid's profile from the interview. */
  profiles: Option[];
};

export function InterviewCalendar(props: Props) {
  const isClient = useIsClient();
  const { stats } = props;

  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Next 24 hours" value={stats.next24h} icon={AlarmClock} tone="amber" hint="Reminders go out 1 day and 1 hour before" />
        <StatCard label="Upcoming" value={stats.upcoming} icon={CalendarClock} tone="brand" hint="Scheduled from now on" />
        <StatCard label="Awaiting result" value={stats.awaiting} icon={ClipboardList} tone="violet" hint="Past interviews with no result yet" />
        <StatCard
          label="Pass rate"
          value={stats.passRate === null ? "—" : `${stats.passRate}%`}
          icon={Trophy}
          tone="green"
          hint="Passed out of passed + failed"
        />
      </div>
      {isClient ? (
        <Calendar {...props} />
      ) : (
        <div className="card flex h-[560px] items-center justify-center text-slate-400">
          <Loader2 className="size-5 animate-spin" />
        </div>
      )}
    </>
  );
}

function Calendar({ items, focus, view, date, filters, callers, attendees, currentUserId, openItems, toBookItems, canTake, isAdmin, profiles }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [navigating, startNav] = useTransition();
  const [selectedId, setSelectedId] = useState<string | null>(focus?.id ?? null);
  const now = useNow();
  const anchor = parseYmd(date);

  const all = [...items, ...openItems, ...toBookItems];
  const selected = selectedId ? (all.find((i) => i.id === selectedId) ?? (focus?.id === selectedId ? focus : null)) : null;

  function go(patch: Partial<{ view: CalendarView; date: string; caller: string; type: string }>) {
    const next = { view, date, ...filters, ...patch };
    const qs = new URLSearchParams();
    if (next.view !== "month") qs.set("view", next.view);
    qs.set("date", next.date);
    if (next.caller) qs.set("caller", next.caller);
    if (next.type) qs.set("type", next.type);
    startNav(() => router.push(`${pathname}?${qs}`, { scroll: false }));
  }

  function step(dir: -1 | 1) {
    go({ date: ymd(view === "week" ? addDays(anchor, 7 * dir) : addMonths(anchor, dir)) });
  }

  function closeDetails() {
    setSelectedId(null);
    // Drop ?open= so a refresh doesn't open it again.
    if (focus) {
      const qs = new URLSearchParams(window.location.search);
      qs.delete("open");
      router.replace(`${pathname}?${qs}`, { scroll: false });
    }
  }

  const weekStart = startOfWeek(anchor);
  const title =
    view === "week"
      ? `${weekStart.toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${addDays(weekStart, 6).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        })}`
      : anchor.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  const [hidden, setHidden] = useState<Set<CalStatus>>(new Set());
  const placed = useMemo(
    () => items.flatMap((i) => (i.scheduledAt ? [{ ...i, start: new Date(i.scheduledAt), status: statusOf(i, now) }] : [])),
    [items, now],
  );
  const visible = placed.filter((i) => !hidden.has(i.status));
  const counts = Object.fromEntries(CAL_STATUSES.map((k) => [k, placed.filter((i) => i.status === k).length])) as Record<CalStatus, number>;
  const toggle = (k: CalStatus) =>
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  return (
    <>
    <Queues openItems={openItems} toBookItems={toBookItems} canTake={canTake} isAdmin={isAdmin} currentUserId={currentUserId} onOpen={setSelectedId} />
    <div className="card overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-1">
          <button className="btn-secondary btn-sm" onClick={() => go({ date: ymd(new Date()) })}>Today</button>
          <button className="btn-icon" onClick={() => step(-1)} aria-label="Previous">
            <ChevronLeft />
          </button>
          <button className="btn-icon" onClick={() => step(1)} aria-label="Next">
            <ChevronRight />
          </button>
        </div>
        <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
          {title}
          {navigating && <Loader2 className="size-4 animate-spin text-slate-400" />}
        </h2>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
            <TypeChip active={!filters.type} onClick={() => go({ type: "" })}>All</TypeChip>
            {ROUND_KEYS.map((k) => (
              <TypeChip key={k} active={filters.type === k} onClick={() => go({ type: k })} title={ROUNDS[k].label}>
                <RoundDot round={k} />
                {ROUNDS[k].short}
              </TypeChip>
            ))}
          </div>
          {callers.length > 0 && (
            <select
              className="input h-8 w-auto py-0 text-[13px]"
              value={filters.caller}
              onChange={(e) => go({ caller: e.target.value })}
              aria-label="Caller"
            >
              <option value="">All callers</option>
              {callers.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          )}
          <div className="flex rounded-lg border border-slate-200 p-0.5 text-[13px] font-medium">
            {(
              [
                ["month", "Month", CalendarDays],
                ["week", "Week", CalendarRange],
                ["list", "List", List],
              ] as const
            ).map(([v, label, Icon]) => (
              <button
                key={v}
                onClick={() => go({ view: v })}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
                  view === v ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Icon className="size-3.5" /> {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Status legend: click to hide / show a status */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 px-4 py-2.5" role="group" aria-label="Statuses" data-legend>
        {CAL_STATUSES.map((k) => {
          const st = STATUS_STYLE[k];
          const Icon = st.icon;
          const off = hidden.has(k);
          return (
            <button
              key={k}
              type="button"
              aria-pressed={!off}
              onClick={() => toggle(k)}
              title={`${st.hint}. Click to ${off ? "show" : "hide"}.`}
              className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition ${off ? "opacity-40 grayscale" : ""} ${st.chip.replace(/line-through|-?outline\S*|border\S*/g, "")}`}
            >
              <Icon className="size-3.5" />
              {st.label}
              <span className="tabular-nums opacity-70">{counts[k]}</span>
            </button>
          );
        })}
        {canTake && (
          <span className="ml-auto flex items-center gap-3 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className={`inline-block h-3.5 w-5 rounded-sm bg-blue-100 ${MINE}`} /> Yours
            </span>
            <span className="flex items-center gap-1.5">
              <Lock className="size-3" /> Other callers (details private)
            </span>
          </span>
        )}
        {hidden.size > 0 && (
          <button type="button" onClick={() => setHidden(new Set())} className="ml-1 text-xs font-medium text-brand-700 hover:underline">
            Show all
          </button>
        )}
      </div>

      <div className={navigating ? "opacity-60 transition-opacity" : "transition-opacity"}>
        {view === "month" && (
          <MonthView anchor={anchor} items={visible} now={now} me={currentUserId} onOpen={setSelectedId} onDay={(d) => go({ view: "week", date: ymd(d) })} />
        )}
        {view === "week" && <WeekView weekStart={weekStart} items={visible} now={now} me={currentUserId} onOpen={setSelectedId} />}
        {view === "list" && <ListView anchor={anchor} items={visible} now={now} me={currentUserId} onOpen={setSelectedId} />}
      </div>

      {selected && (
        <InterviewDetails
          item={selected}
          attendees={attendees}
          currentUserId={currentUserId}
          now={now}
          canTake={canTake}
          isAdmin={isAdmin}
          profiles={profiles}
          onClose={closeDetails}
        />
      )}
    </div>
    </>
  );
}

function TypeChip({ active, onClick, title, children }: { active: boolean; onClick: () => void; title?: string; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${active ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"}`}
    >
      {children}
    </button>
  );
}

type Positioned = CalendarItem & { start: Date; status: CalStatus };

/* ───────────── Month ───────────── */

function MonthView({
  anchor,
  items,
  now,
  me,
  onOpen,
  onDay,
}: {
  anchor: Date;
  items: Positioned[];
  now: Date;
  me: string;
  onOpen: (id: string) => void;
  onDay: (d: Date) => void;
}) {
  const days = monthGrid(anchor);
  const byDay = new Map<string, Positioned[]>();
  for (const i of items) {
    const k = ymd(i.start);
    byDay.set(k, [...(byDay.get(k) ?? []), i]);
  }
  const MAX = 3;

  return (
    <div>
      <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
        {WEEKDAYS.map((d) => (
          <div key={d} className="px-2 py-2 text-center">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d, idx) => {
          const list = byDay.get(ymd(d)) ?? [];
          const inMonth = d.getMonth() === anchor.getMonth();
          const today = sameDay(d, now);
          const weekend = idx % 7 >= 5;
          return (
            <div
              key={idx}
              className={`min-h-28 border-r border-b border-slate-100 p-1.5 ${idx % 7 === 6 ? "border-r-0" : ""} ${
                inMonth ? (weekend ? "bg-slate-50/40" : "bg-white") : "bg-slate-50/80"
              }`}
            >
              <button
                onClick={() => onDay(d)}
                title="Open this week"
                className={`mb-1 flex size-6 items-center justify-center rounded-full text-xs font-medium transition ${
                  today ? "bg-brand-600 text-white" : inMonth ? "text-slate-700 hover:bg-slate-100" : "text-slate-400 hover:bg-slate-100"
                }`}
              >
                {d.getDate()}
              </button>
              <div className="space-y-1">
                {list.slice(0, MAX).map((i) => (
                  <button
                    key={i.id}
                    onClick={() => onOpen(i.id)}
                    title={tooltip(i, me)}
                    data-status={i.status}
                    className={`flex w-full items-center gap-1.5 overflow-hidden rounded px-1.5 py-0.5 text-left text-[11.5px] leading-5 ${STATUS_STYLE[i.status].chip} ${tone(i, me)}`}
                  >
                    <StatusIcon status={i.status} />
                    <span className="shrink-0 font-medium tabular-nums">{formatTime(i.start)}</span>
                    <RoundTag type={i.type} className="text-[9.5px]! leading-4!" />
                    <Title item={i} me={me} />
                    {!i.limited && i.ownerId !== me && (
                      <span className="ml-auto max-w-[40%] shrink-0 truncate text-[10.5px] opacity-70">{callerLabel(i, me)}</span>
                    )}
                  </button>
                ))}
                {list.length > MAX && (
                  <button onClick={() => onDay(d)} className="w-full rounded px-1.5 text-left text-[11.5px] font-medium text-slate-500 hover:bg-slate-100">
                    +{list.length - MAX} more
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────── Week ───────────── */

/** Side-by-side columns for overlapping interviews in one day. */
function layoutDay(list: Positioned[]) {
  const sorted = [...list].sort((a, b) => a.start.getTime() - b.start.getTime());
  const out: { item: Positioned; col: number; cols: number }[] = [];
  let cluster: { item: Positioned; col: number; end: number }[] = [];
  let clusterEnd = 0;

  const flush = () => {
    const cols = Math.max(1, ...cluster.map((c) => c.col + 1));
    cluster.forEach((c) => out.push({ item: c.item, col: c.col, cols }));
    cluster = [];
  };

  for (const item of sorted) {
    const start = item.start.getTime();
    const end = start + Math.max(item.durationMinutes, 20) * 60_000;
    if (cluster.length && start >= clusterEnd) flush();
    const used = new Set(cluster.filter((c) => c.end > start).map((c) => c.col));
    let col = 0;
    while (used.has(col)) col++;
    cluster.push({ item, col, end });
    clusterEnd = Math.max(clusterEnd, end);
  }
  flush();
  return out;
}

function WeekView({ weekStart, items, now, me, onOpen }: { weekStart: Date; items: Positioned[]; now: Date; me: string; onOpen: (id: string) => void }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const scroller = useRef<HTMLDivElement>(null);
  const inWeek = items.filter((i) => i.start >= weekStart && i.start < addDays(weekStart, 7));

  // Start scrolled to 7:00, or earlier if an interview starts before that.
  const firstHour = Math.min(7, ...inWeek.map((i) => i.start.getHours()));
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = Math.max(0, firstHour - 0.5) * HOUR_PX;
  }, [firstHour, weekStart]);

  return (
    <div>
      <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-slate-100 bg-slate-50/60">
        <div />
        {days.map((d, i) => {
          const today = sameDay(d, now);
          return (
            <div key={i} className="border-l border-slate-100 px-2 py-2 text-center">
              <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">{WEEKDAYS[i]}</div>
              <div
                className={`mx-auto mt-0.5 flex size-7 items-center justify-center rounded-full text-sm font-semibold ${
                  today ? "bg-brand-600 text-white" : "text-slate-800"
                }`}
              >
                {d.getDate()}
              </div>
            </div>
          );
        })}
      </div>
      <div ref={scroller} className="max-h-[640px] overflow-y-auto">
        <div className="relative grid grid-cols-[56px_repeat(7,minmax(0,1fr))]" style={{ height: 24 * HOUR_PX }}>
          <div className="relative">
            {Array.from({ length: 24 }, (_, h) => (
              <div key={h} className="absolute right-2 -translate-y-1/2 text-[11px] text-slate-400 tabular-nums" style={{ top: h * HOUR_PX }}>
                {h === 0 ? "" : new Date(2000, 0, 1, h).toLocaleTimeString(undefined, { hour: "numeric" })}
              </div>
            ))}
          </div>
          {days.map((d, di) => {
            const list = inWeek.filter((i) => sameDay(i.start, d));
            const today = sameDay(d, now);
            return (
              <div key={di} className={`relative border-l border-slate-100 ${di >= 5 ? "bg-slate-50/40" : ""}`}>
                {Array.from({ length: 24 }, (_, h) => (
                  <div key={h} className="absolute inset-x-0 border-t border-slate-100" style={{ top: h * HOUR_PX }} />
                ))}
                {today && (
                  <div className="absolute inset-x-0 z-20 flex items-center" style={{ top: (now.getHours() + now.getMinutes() / 60) * HOUR_PX }}>
                    <span className="-ml-1 size-2 rounded-full bg-red-500" />
                    <span className="h-px flex-1 bg-red-500" />
                  </div>
                )}
                {layoutDay(list).map(({ item: i, col, cols }) => {
                  const top = (i.start.getHours() + i.start.getMinutes() / 60) * HOUR_PX;
                  const height = Math.max((i.durationMinutes / 60) * HOUR_PX, 22);
                  return (
                    <button
                      key={i.id}
                      onClick={() => onOpen(i.id)}
                      data-status={i.status}
                      className={`absolute overflow-hidden rounded-md border border-white py-1 pr-1.5 pl-2 text-left text-[11.5px] leading-tight shadow-xs ${STATUS_STYLE[i.status].chip} ${tone(i, me)} ${i.ownerId !== null && i.ownerId === me ? "z-[15]" : "z-10"}`}
                      style={{ top, height, left: `calc(${(col / cols) * 100}% + 2px)`, width: `calc(${100 / cols}% - 4px)` }}
                      title={tooltip(i, me)}
                    >
                      <span className={`absolute inset-y-0 left-0 w-1 ${STATUS_STYLE[i.status].bar}`} />
                      <div className="flex items-center gap-1 truncate font-semibold">
                        <StatusIcon status={i.status} />
                        <RoundTag type={i.type} className="text-[9.5px]! leading-4!" />
                        <Title item={i} me={me} />
                      </div>
                      {height > 30 && (
                        <div className="truncate opacity-75">
                          {formatTime(i.start)}
                          {!i.limited && ` · ${callerLabel(i, me)}`}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ───────────── List ───────────── */

function ListView({ anchor, items, now, me, onOpen }: { anchor: Date; items: Positioned[]; now: Date; me: string; onOpen: (id: string) => void }) {
  const inMonth = items.filter((i) => i.start.getMonth() === anchor.getMonth() && i.start.getFullYear() === anchor.getFullYear());
  if (inMonth.length === 0) {
    return (
      <EmptyState
        icon={CalendarCheck2}
        title="No interviews this month"
        description="Interviews appear here when a bid is marked RA, RP or RV."
      />
    );
  }

  const groups = new Map<string, Positioned[]>();
  for (const i of inMonth) groups.set(ymd(i.start), [...(groups.get(ymd(i.start)) ?? []), i]);

  return (
    <div className="divide-y divide-slate-100">
      {[...groups.entries()].map(([key, list]) => {
        const d = parseYmd(key);
        const today = sameDay(d, now);
        return (
          <div key={key} className="flex gap-4 px-4 py-3 sm:px-5">
            <div className="w-14 shrink-0 pt-1 text-center">
              <div className={`text-[11px] font-semibold uppercase ${today ? "text-brand-600" : "text-slate-500"}`}>
                {d.toLocaleDateString(undefined, { weekday: "short" })}
              </div>
              <div className={`text-xl font-semibold tabular-nums ${today ? "text-brand-600" : "text-slate-900"}`}>{d.getDate()}</div>
            </div>
            <ul className="min-w-0 flex-1 space-y-1">
              {list.map((i) => {
                const mine = i.ownerId !== null && i.ownerId === me;
                return (
                  <li key={i.id}>
                    <button
                      onClick={() => onOpen(i.id)}
                      title={tooltip(i, me)}
                      className={`flex w-full flex-wrap items-center gap-x-4 gap-y-1 rounded-lg px-3 py-2 text-left transition ${
                        mine ? "bg-brand-50 ring-2 ring-brand-500 hover:bg-brand-100/70" : i.limited ? "opacity-60 hover:bg-slate-50 hover:opacity-100" : "hover:bg-slate-50"
                      }`}
                    >
                      <span className={`h-8 w-1 shrink-0 rounded-full ${STATUS_STYLE[i.status].bar}`} />
                      <span className="w-32 shrink-0 text-sm text-slate-600 tabular-nums">
                        {formatTime(i.start)} · {i.durationMinutes}m
                      </span>
                      <span className={`min-w-0 flex-1 ${i.result === "CANCELLED" ? "line-through opacity-60" : ""}`}>
                        <span className="flex items-center gap-1.5 truncate text-sm font-medium text-slate-900">
                          {i.limited ? (
                            <>
                              <Lock className="size-3.5 shrink-0 text-slate-400" /> {i.ownerName ?? "Caller"}&apos;s interview
                            </>
                          ) : (
                            <>
                              <span className="truncate">{i.companyName}</span>
                              {mine && <YouTag />}
                            </>
                          )}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-500">
                          <RoundTag type={i.type} long />
                          {i.recruiterName ?? ""}
                        </span>
                      </span>
                      <span className={`w-28 truncate text-[13px] ${mine ? "font-semibold text-brand-700" : "text-slate-600"}`}>{callerLabel(i, me)}</span>
                      <span className="flex w-32 justify-end" data-status={i.status}>
                        <StatusPill status={i.status} />
                      </span>
                      {i.meetingUrl ? (
                        <Video className="size-4 text-slate-400" aria-label="Has meeting link" />
                      ) : (
                        <span className="size-4" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function StatusIcon({ status }: { status: CalStatus }) {
  const Icon = STATUS_STYLE[status].icon;
  return <Icon className="size-3 shrink-0" aria-label={STATUS_STYLE[status].label} />;
}

function tooltip(i: Positioned, me: string) {
  const parts = [STATUS_STYLE[i.status].label, formatTime(i.start), INTERVIEW_TYPES[i.type].label];
  if (!i.limited) parts.splice(2, 0, i.companyName);
  parts.push(i.limited ? `${i.ownerName ?? "Caller"} (details private)` : `Caller: ${callerLabel(i, me)}`);
  return parts.join(" · ");
}
