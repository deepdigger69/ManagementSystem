"use client";

import { useState, useTransition } from "react";
import { CalendarClock, CalendarDays, ExternalLink, Hand, IdCard, Inbox, Loader2, ThumbsDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatTime } from "@/lib/calendar";
import type { CalendarItem } from "./types";
import { skipInterview, takeInterview } from "./actions";
import { RoundTag } from "@/components/round-tag";

/**
 * Above the calendar:
 *  - open interviews (no caller yet): callers take one that fits their stack,
 *  - calendar-link interviews nobody booked a time for yet.
 */
export function Queues({
  openItems,
  toBookItems,
  canTake,
  isAdmin,
  currentUserId,
  onOpen,
}: {
  openItems: CalendarItem[];
  toBookItems: CalendarItem[];
  canTake: boolean;
  isAdmin: boolean;
  currentUserId: string;
  onOpen: (id: string) => void;
}) {
  if (!openItems.length && !toBookItems.length) return null;
  return (
    <div className="mb-6 grid gap-6 xl:grid-cols-2">
      {openItems.length > 0 && (
        <section className={`card ${toBookItems.length ? "" : "xl:col-span-2"}`} id="open">
          <div className="card-header">
            <div>
              <h2 className="card-title flex items-center gap-2">
                <Inbox className="size-4 text-brand-600" /> {canTake ? "Open interviews" : "Waiting for a caller"}
                <Badge tone="blue">{openItems.length}</Badge>
              </h2>
              <p className="card-description">
                {canTake ? "Check the profile, stack and job. Take the ones that fit you." : "Every caller was notified. The first who takes it gets it."}
              </p>
            </div>
          </div>
          <ul className="divide-y divide-slate-100 border-t border-slate-100">
            {openItems.map((i) => (
              <OpenRow key={i.id} item={i} canTake={canTake} onOpen={() => onOpen(i.id)} />
            ))}
          </ul>
        </section>
      )}
      {toBookItems.length > 0 && (
        <section className={`card ${openItems.length ? "" : "xl:col-span-2"}`}>
          <div className="card-header">
            <div>
              <h2 className="card-title flex items-center gap-2">
                <CalendarDays className="size-4 text-amber-600" /> Not booked yet
                <Badge tone="amber">{toBookItems.length}</Badge>
              </h2>
              <p className="card-description">Book a time with the calendar link, then fill in the booked time.</p>
            </div>
          </div>
          <ul className="divide-y divide-slate-100 border-t border-slate-100">
            {toBookItems.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <button className="min-w-0 flex-1 text-left" onClick={() => onOpen(i.id)}>
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium text-slate-900">{i.companyName}</span>
                    <RoundTag type={i.type} />
                  </div>
                  <div className="text-[13px] text-slate-500">
                    {i.ownerId === currentUserId ? "You" : i.ownerName}
                    {i.profileName && ` · ${i.profileName}`}
                  </div>
                </button>
                {i.bookingUrl && (i.ownerId === currentUserId || isAdmin) && (
                  <a href={i.bookingUrl} target="_blank" rel="noreferrer" className="btn-secondary btn-sm">
                    <ExternalLink /> Calendar link
                  </a>
                )}
                {i.canEdit && (
                  <button className="btn-primary btn-sm" onClick={() => onOpen(i.id)}>
                    <CalendarClock /> Set time
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function OpenRow({ item: i, canTake, onOpen }: { item: CalendarItem; canTake: boolean; onOpen: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const run = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>) =>
    start(async () => {
      setError(undefined);
      const res = await fn();
      if (!res.ok) setError(res.error);
    });
  const when = i.scheduledAt ? new Date(i.scheduledAt) : null;

  return (
    <li className="flex flex-wrap items-start gap-4 px-5 py-4" data-open={i.companyName}>
      <button className="min-w-0 flex-1 text-left" onClick={onOpen}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-slate-900">{i.companyName}</span>
          <RoundTag type={i.type} long />
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <IdCard className="size-3.5 text-slate-400" />
            {i.profileName ?? <span className="text-slate-400">No profile</span>}
          </span>
          {i.profileStack && <span className="rounded-md bg-brand-50 px-2 py-0.5 font-medium text-brand-700">{i.profileStack}</span>}
          <span className="inline-flex items-center gap-1.5 text-slate-500">
            <CalendarClock className="size-3.5 text-slate-400" />
            {when
              ? `${when.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} · ${formatTime(when)}`
              : "Calendar link: you pick the time"}
          </span>
        </div>
        {error && <div className="mt-1.5 text-[13px] text-red-600">{error}</div>}
      </button>
      <div className="flex items-center gap-2">
        {i.jobUrl && (
          <a href={i.jobUrl} target="_blank" rel="noreferrer" className="btn-ghost btn-sm" title="Read the job description">
            <ExternalLink /> Job
          </a>
        )}
        {canTake && (
          <>
            <button className="btn-secondary btn-sm" disabled={pending} onClick={() => run(() => skipInterview(i.id))} title="Hide it from your list">
              <ThumbsDown /> Not for me
            </button>
            <button className="btn-primary btn-sm" disabled={pending} onClick={() => run(() => takeInterview(i.id))}>
              {pending ? <Loader2 className="animate-spin" /> : <Hand />} Take it
            </button>
          </>
        )}
      </div>
    </li>
  );
}
