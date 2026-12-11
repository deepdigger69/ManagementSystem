"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  Briefcase,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  CircleCheck,
  Award, Check,
  Copy,
  Lock,
  Mail,
  Pencil,
  Trash2,
  User,
  UserCheck,
  Video,
} from "lucide-react";
import { Modal, ModalBody, ModalFooter } from "@/components/modal";
import { Badge } from "@/components/ui/badge";
import { FormMessage } from "@/components/form-message";
import { InterviewDialog, JobSummary, type JobInfo } from "@/components/interview-dialog";
import {
  INTERVIEW_RESULTS,
  INTERVIEW_RESULT_KEYS,
  INTERVIEW_TYPES,
  ROUNDS,
  ROUND_KEYS,
  nextStep,
  roundOf,
  type InterviewResultKey,
  type InterviewTypeKey,
} from "@/lib/interview-types";
import { formatTime, relative } from "@/lib/calendar";
import type { Option } from "@/app/(app)/bids/types";
import { StatusPill, resultStatus, statusOf } from "./status";
import type { CalendarItem } from "./types";
import { getBidInterviews, type BidInterview } from "@/app/(app)/bids/actions";
import { deleteInterview, scheduleNextRound, setInterviewResult, skipInterview, takeInterview, updateInterview } from "./actions";
import { deleteOffer, saveOffer } from "@/app/(app)/offers/actions";
import { OfferDialog } from "@/components/offer-dialog";
import { RoundTag } from "@/components/round-tag";

export function InterviewDetails({
  item,
  attendees,
  currentUserId,
  now,
  canTake,
  isAdmin,
  profiles,
  onClose,
}: {
  item: CalendarItem;
  attendees: Option[];
  currentUserId: string;
  now: Date;
  canTake: boolean;
  isAdmin: boolean;
  profiles: Option[];
  onClose: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [nextRound, setNextRound] = useState<InterviewTypeKey | null>(null);
  const [offering, setOffering] = useState(false);
  const [timeline, setTimeline] = useState<BidInterview[] | null>(null);
  const [error, setError] = useState<string>();
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  // Every round of this application (same bid), refreshed when this interview or the bid changes.
  useEffect(() => {
    if (!item.bidId) return;
    let alive = true;
    getBidInterviews(item.bidId).then((res) => alive && res.ok && setTimeline(res.data));
    return () => {
      alive = false;
    };
  }, [item.bidId, item.result, item.type, item.scheduledAt, item.bidStatus]);

  // Another caller's interview: only when, which round and who takes it.
  if (item.limited) {
    const at = item.scheduledAt ? new Date(item.scheduledAt) : null;
    return (
      <Modal open onClose={onClose} title={`${item.ownerName ?? "Another caller"}'s interview`} description={INTERVIEW_TYPES[item.type].label}>
        <ModalBody>
          <div className="flex flex-wrap items-center gap-2">
            <RoundTag type={item.type} long />
            <StatusPill status={statusOf(item, now)} />
          </div>
          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <Detail icon={UserCheck} label="Caller">{item.ownerName ?? "—"}</Detail>
            <Detail icon={CalendarClock} label="When">
              {at
                ? `${at.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} · ${formatTime(at)} · ${item.durationMinutes} min`
                : "Not booked yet"}
            </Detail>
          </dl>
          <p className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[13px] text-slate-600">
            <Lock className="size-4 shrink-0 text-slate-400" /> Company, recruiter and meeting details are visible only to the caller.
          </p>
        </ModalBody>
        <ModalFooter>
          <button className="btn-primary" onClick={onClose}>Done</button>
        </ModalFooter>
      </Modal>
    );
  }

  const step = nextStep(item.type);
  const suggested: InterviewTypeKey = step === "OFFER" ? "FN" : step;
  const isLatestRound = item.bidStatus === item.type;
  const showNext = item.canEdit && !!item.bidId && item.result === "PASSED" && isLatestRound;

  const startAt = item.scheduledAt ? new Date(item.scheduledAt) : null;
  const endAt = startAt ? new Date(startAt.getTime() + item.durationMinutes * 60_000) : null;
  const type = INTERVIEW_TYPES[item.type];
  const live = !!startAt && !!endAt && now >= startAt && now <= endAt;
  const past = !!endAt && now > endAt;
  const open = item.ownerId === null;
  const job: JobInfo = { jobUrl: item.jobUrl, profileId: item.profileId, profileName: item.profileName, stack: item.profileStack };

  // Editing an interview whose caller can no longer attend: keep them in the list so the form stays valid.
  const callerOptions: Option[] =
    !item.ownerId || attendees.some((a) => a.id === item.ownerId)
      ? attendees
      : [{ id: item.ownerId, label: item.ownerName ?? "?", hint: "current" }, ...attendees];

  if (offering && item.bidId) {
    return (
      <OfferDialog
        bidId={item.bidId}
        interviewId={item.id}
        companyName={item.companyName}
        onClose={() => setOffering(false)}
        onSave={async (input) => {
          const res = await saveOffer(input);
          if (res.ok) setOffering(false);
          return res;
        }}
      />
    );
  }

  if (nextRound) {
    return (
      <InterviewDialog
        title="Schedule next round"
        description={`${item.companyName} · after ${INTERVIEW_TYPES[item.type].label}`}
        companyName={item.companyName}
        type={nextRound}
        initial={{ companyName: item.companyName, recruiterEmail: item.recruiterEmail ?? undefined }}
        attendees={callerOptions}
        defaultOwnerId={item.ownerId}
        allowOpen={isAdmin}
        job={item.bidId ? job : undefined}
        profiles={isAdmin && item.bidId ? profiles : undefined}
        onClose={() => setNextRound(null)}
        onSave={async (input) => {
          const res = await scheduleNextRound(item.id, input);
          if (res.ok) setNextRound(null);
          return res;
        }}
      />
    );
  }

  if (editing) {
    return (
      <InterviewDialog
        title="Edit interview"
        description={`${item.companyName} · changing the time sends the caller new reminders.`}
        companyName={item.companyName}
        type={item.type}
        initial={{
          linkType: item.linkType,
          bookingUrl: item.bookingUrl ?? undefined,
          scheduledAt: item.scheduledAt,
          durationMinutes: item.durationMinutes,
          companyName: item.companyName,
          recruiterName: item.recruiterName ?? undefined,
          recruiterEmail: item.recruiterEmail ?? undefined,
          meetingUrl: item.meetingUrl ?? undefined,
          receivedMail: item.receivedMail ?? undefined,
          notes: item.notes ?? undefined,
        }}
        attendees={callerOptions}
        defaultOwnerId={item.ownerId}
        allowOpen={isAdmin}
        job={item.bidId ? job : undefined}
        profiles={isAdmin && item.bidId ? profiles : undefined}
        submitLabel="Save changes"
        onClose={() => setEditing(false)}
        onSave={async (input) => {
          const res = await updateInterview(item.id, input);
          if (res.ok) setEditing(false);
          return res;
        }}
      />
    );
  }

  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, after?: () => void) {
    setError(undefined);
    start(async () => {
      const res = await action();
      if (!res.ok) setError(res.error);
      else after?.();
    });
  }

  async function copyLink() {
    if (!item.meetingUrl) return;
    await navigator.clipboard.writeText(item.meetingUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Modal open onClose={onClose} title={item.companyName} description={type.label} wide>
      <ModalBody>
        <div className="flex flex-wrap items-center gap-2">
          <RoundTag type={item.type} long />
          <StatusPill status={statusOf(item, now)} />
          {live && <Badge tone="red" dot>Happening now</Badge>}
          {item.bidStatus === "OFFER" && <Badge tone="green">🎉 Offer received</Badge>}
          {item.bidStatus === "REJECTED" && <Badge tone="red">Application rejected</Badge>}
        </div>

        {open && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-brand-200 bg-brand-50/60 p-4">
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-brand-900">Open: waiting for a caller</div>
              <div className="text-[13px] text-brand-800/80">
                {canTake ? "Check the profile, stack and job below. Take it if it fits you." : "Every caller was notified. The first who takes it gets it."}
              </div>
            </div>
            {canTake && (
              <div className="flex items-center gap-2">
                <button className="btn-secondary btn-sm" disabled={pending} onClick={() => run(() => skipInterview(item.id), onClose)}>
                  Not for me
                </button>
                <button className="btn-primary btn-sm" disabled={pending} onClick={() => run(() => takeInterview(item.id))}>
                  <UserCheck /> Take it
                </button>
              </div>
            )}
          </div>
        )}

        {/* When + join */}
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
          <span className="flex size-10 items-center justify-center rounded-lg bg-white text-brand-600 shadow-xs ring-1 ring-slate-200">
            <CalendarClock className="size-5" />
          </span>
          {startAt && endAt ? (
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-slate-900">
                {startAt.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
              </div>
              <div className="text-sm text-slate-600">
                {formatTime(startAt)} – {formatTime(endAt)} · {item.durationMinutes} min ·{" "}
                <span className={past ? "text-slate-500" : "font-medium text-brand-700"}>{relative(startAt, now)}</span>
              </div>
            </div>
          ) : (
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-slate-900">Not booked yet</div>
              <div className="text-sm text-slate-600">
                {open ? "The caller who takes it books a time with the calendar link." : "Book a time with the calendar link, then set the booked time."}
              </div>
            </div>
          )}
          <div className="flex items-center gap-1">
            {item.linkType === "CALENDAR" && item.bookingUrl && (!open || isAdmin) && (
              <a href={item.bookingUrl} target="_blank" rel="noreferrer" className={startAt ? "btn-secondary" : "btn-primary"}>
                <CalendarDays /> Calendar link
              </a>
            )}
            {!startAt && item.canEdit && !open && (
              <button className="btn-secondary" onClick={() => setEditing(true)}>
                <CalendarClock /> Set booked time
              </button>
            )}
            {item.meetingUrl && (
              <>
                <a href={item.meetingUrl} target="_blank" rel="noreferrer" className="btn-primary">
                  <Video /> Join meeting
                </a>
                <button className="btn-icon" onClick={copyLink} title="Copy meeting link" aria-label="Copy meeting link">
                  {copied ? <Check className="text-emerald-600" /> : <Copy />}
                </button>
              </>
            )}
          </div>
        </div>

        {item.bidId && (
          <div className="rounded-xl border border-slate-200 p-4">
            <JobSummary job={job} />
          </div>
        )}

        {item.bidId && timeline && timeline.length > 0 && (
          <div>
            <div className="label">Rounds of this application</div>
            <ol className="flex flex-wrap items-center gap-1.5">
              {timeline.map((t, i) => {
                const current = t.id === item.id;
                return (
                  <li key={t.id} className="flex items-center gap-1.5">
                    {i > 0 && <span className="text-slate-300">→</span>}
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs ${
                        current ? "border-brand-500 bg-brand-50/60 ring-2 ring-brand-500/10" : "border-slate-200"
                      }`}
                      title={`${INTERVIEW_TYPES[t.type].label} · ${t.scheduledAt ? new Date(t.scheduledAt).toLocaleString() : "not booked yet"}`}
                    >
                      <RoundTag type={t.type} />
                      <span className="text-slate-500">
                        {t.scheduledAt ? new Date(t.scheduledAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "not booked"}
                      </span>
                      <StatusPill status={resultStatus(t.result, t.scheduledAt)} />
                    </span>
                  </li>
                );
              })}
              {item.bidStatus === "OFFER" && (
                <li className="flex items-center gap-1.5">
                  <span className="text-slate-300">→</span>
                  <span className="rounded-lg bg-emerald-600 px-2 py-1 text-xs font-semibold text-white">Offer 🎉</span>
                </li>
              )}
            </ol>
          </div>
        )}

        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <Detail icon={UserCheck} label="Caller">
            {item.ownerName ?? <span className="text-brand-700">Open</span>}
            {item.ownerId === currentUserId && <span className="text-slate-400"> (you)</span>}
          </Detail>
          <Detail icon={User} label="Recorded by">{item.createdByName ?? "—"}</Detail>
          <Detail icon={User} label="Recruiter">{item.recruiterName ?? "—"}</Detail>
          <Detail icon={Mail} label="Recruiter email">
            {item.recruiterEmail ? (
              <a href={`mailto:${item.recruiterEmail}`} className="text-brand-700 hover:underline">{item.recruiterEmail}</a>
            ) : (
              "—"
            )}
          </Detail>
          <Detail icon={Briefcase} label="Bid">
            {item.bidDate ? (
              <span className="flex flex-wrap items-center gap-x-2">
                Bid on {new Date(`${item.bidDate}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" })}
              </span>
            ) : (
              "—"
            )}
          </Detail>
        </dl>

        {item.notes && (
          <div>
            <div className="label">Notes</div>
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm whitespace-pre-wrap text-slate-700">{item.notes}</p>
          </div>
        )}
        {item.receivedMail && (
          <details className="group rounded-lg border border-slate-200">
            <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-slate-700 select-none">Received email</summary>
            <pre className="max-h-64 overflow-auto border-t border-slate-100 px-3 py-2 font-mono text-xs whitespace-pre-wrap text-slate-600">
              {item.receivedMail}
            </pre>
          </details>
        )}

        {item.canEdit && !open && startAt && (
          <div>
            <div className="label">Result</div>
            <div className="flex flex-wrap gap-1.5">
              {INTERVIEW_RESULT_KEYS.map((k) => (
                <button
                  key={k}
                  disabled={pending}
                  onClick={() => k !== item.result && run(() => setInterviewResult(item.id, k as InterviewResultKey))}
                  className={`rounded-lg border px-3 py-1.5 text-[13px] font-medium transition ${
                    item.result === k
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  {INTERVIEW_RESULTS[k].label}
                </button>
              ))}
            </div>
            {past && item.result === "PENDING" && (
              <p className="hint">This interview is over. Record how it went.</p>
            )}
            {item.result === "FAILED" && item.bidStatus === "REJECTED" && (
              <p className="hint">The application is marked as rejected. If the company comes back, schedule another round.</p>
            )}
          </div>
        )}

        {showNext && item.bidStatus !== "OFFER" && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
              <CircleCheck className="size-4" /> Passed the {ROUNDS[roundOf(item.type)].label.toLowerCase()}. What&apos;s next?
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {step !== "OFFER" && (
                <button className="btn-primary btn-sm" onClick={() => setNextRound(suggested)}>
                  <CalendarPlus /> Schedule {ROUNDS[roundOf(suggested)].label}
                </button>
              )}
              {item.canOffer && (
                <button
                  className={step === "OFFER" ? "btn-primary btn-sm !bg-emerald-600 hover:!bg-emerald-700" : "btn-secondary btn-sm"}
                  disabled={pending}
                  onClick={() => setOffering(true)}
                >
                  <Award /> Offer received
                </button>
              )}
              {!item.canOffer && step === "OFFER" && (
                <span className="text-xs text-emerald-800">An administrator records the offer when it arrives.</span>
              )}
              <span className="ml-1 text-xs text-slate-500">or another round:</span>
              {ROUND_KEYS.filter((r) => r !== roundOf(suggested) || step === "OFFER").map((r) => (
                <button key={r} className="btn-ghost btn-sm" onClick={() => setNextRound(ROUNDS[r].types[r === "RECRUITER" ? 1 : 0])}>
                  {ROUNDS[r].short}
                </button>
              ))}
            </div>
          </div>
        )}

        {item.bidStatus === "OFFER" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
              <Award className="size-4" /> {item.companyName} made an offer.
            </p>
            <div className="flex items-center gap-3">
              <Link href="/offers" className="btn-secondary btn-sm">View offer</Link>
              {item.canOffer && (
              <button
                className="text-xs font-medium text-slate-500 hover:text-slate-800 hover:underline"
                disabled={pending}
                onClick={() =>
                  confirm("Remove the offer? Its details are deleted and the application goes back to its last round.") &&
                  run(() => deleteOffer(item.bidId!))
                }
              >
                Undo offer
              </button>
              )}
            </div>
          </div>
        )}
      </ModalBody>
      <ModalFooter>
        <div className="mr-auto flex items-center gap-3">
          {item.canEdit && (
            <button
              className="btn-danger-outline btn-sm"
              disabled={pending}
              onClick={() => {
                if (confirm(`Delete this interview with ${item.companyName}? This can't be undone.`)) run(() => deleteInterview(item.id), onClose);
              }}
            >
              <Trash2 /> Delete
            </button>
          )}
          <FormMessage state={error ? { error } : undefined} />
        </div>
        {item.bidId && item.canOpenBid && (
          <Link href={`/bids?q=${encodeURIComponent(item.companyName)}`} className="btn-ghost btn-sm">Open in bids</Link>
        )}
        {item.canEdit && item.bidId && !showNext && item.bidStatus !== "OFFER" && (
          <button className="btn-secondary" onClick={() => setNextRound(suggested)}>
            <CalendarPlus /> Next round
          </button>
        )}
        {item.canEdit && (
          <button className="btn-secondary" onClick={() => setEditing(true)}>
            <Pencil /> Edit
          </button>
        )}
        <button className="btn-primary" onClick={onClose}>Done</button>
      </ModalFooter>
    </Modal>
  );
}

function Detail({ icon: Icon, label, children }: { icon: typeof User; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-slate-400" />
      <div className="min-w-0">
        <dt className="text-xs font-medium text-slate-500">{label}</dt>
        <dd className="truncate text-sm text-slate-900">{children}</dd>
      </div>
    </div>
  );
}
