"use client";

import { useState, useTransition } from "react";
import { Briefcase, CalendarClock, CalendarDays, Clock, ExternalLink, IdCard, Link2, Loader2, Mail, User, Video, Wand2 } from "lucide-react";
import { Modal, ModalBody, ModalFooter } from "@/components/modal";
import { FormMessage } from "@/components/form-message";
import { RECRUITER_FORMATS, ROUNDS, ROUND_KEYS, roundOf, type InterviewTypeKey } from "@/lib/interview-types";
import type { InterviewInput, Option } from "@/app/(app)/bids/types";

const DURATIONS = [15, 20, 30, 45, 60, 90, 120];
const BOOKING_LINK = /https?:\/\/[^\s<>"')]*(calendly\.com|cal\.com|meetings\.hubspot\.com|calendar\.app\.google|calendar\.google\.com\/calendar\/appointments|zcal\.co|savvycal\.com|youcanbook\.me|tidycal\.com)[^\s<>"')]*/i;
const MEETING_LINK = /https?:\/\/[^\s<>"')]*(zoom\.us|meet\.google\.com|teams\.microsoft\.com|teams\.live\.com|webex\.com|whereby\.com|gotomeet)[^\s<>"')]*/i;
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const OPEN = "__open__";

/** ISO time -> value for <input type="datetime-local"> in the browser's time zone. */
function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Job link and profile of the bid: editable by administrators, shown to callers. */
export type JobInfo = { jobUrl: string | null; profileId: string | null; profileName?: string | null; stack?: string | null };

/** Create or edit an interview. Used by the bid sheet (new) and the calendar (edit, next round). */
export function InterviewDialog({
  title = "Schedule interview",
  description,
  companyName,
  type,
  initial,
  attendees,
  defaultOwnerId,
  allowOpen = false,
  job,
  profiles,
  submitLabel = "Save interview",
  onClose,
  onSave,
}: {
  title?: string;
  description?: string;
  companyName: string;
  type: InterviewTypeKey;
  initial?: Partial<InterviewInput>;
  attendees: Option[];
  /** null = open for callers. */
  defaultOwnerId: string | null;
  /** Administrators can leave the caller empty: any caller can take it. */
  allowOpen?: boolean;
  job?: JobInfo;
  /** Given = the job link and profile can be edited (administrators). */
  profiles?: Option[];
  submitLabel?: string;
  onClose: () => void;
  onSave: (input: InterviewInput) => Promise<{ ok: true } | { ok: false; error: string }>;
}) {
  const [kind, setKind] = useState<InterviewTypeKey>(type);
  const [lastFormat, setLastFormat] = useState<InterviewTypeKey>(roundOf(type) === "RECRUITER" ? type : "RV");
  const [linkType, setLinkType] = useState<"MEETING" | "CALENDAR">(initial?.linkType ?? "MEETING");
  const [bookingUrl, setBookingUrl] = useState(initial?.bookingUrl ?? "");
  const [meetingUrl, setMeetingUrl] = useState(initial?.meetingUrl ?? "");
  const [recruiterEmail, setRecruiterEmail] = useState(initial?.recruiterEmail ?? "");
  const [profileId, setProfileId] = useState(job?.profileId ?? "");
  const durations =
    initial?.durationMinutes && !DURATIONS.includes(initial.durationMinutes) ? [...DURATIONS, initial.durationMinutes].sort((a, b) => a - b) : DURATIONS;
  const [error, setError] = useState<string>();
  const [detected, setDetected] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const editJob = !!profiles;
  const profile = profiles?.find((p) => p.id === profileId);
  const calendar = linkType === "CALENDAR";

  const ownerDefault = defaultOwnerId === null ? (allowOpen ? OPEN : "") : attendees.some((a) => a.id === defaultOwnerId) ? defaultOwnerId : "";

  /** Pull the links and recruiter email out of a pasted invitation. */
  function detectFromMail(text: string) {
    const found: string[] = [];
    const booking = text.match(BOOKING_LINK);
    if (booking && !bookingUrl) {
      setBookingUrl(booking[0]);
      if (linkType !== "CALENDAR" && !meetingUrl) setLinkType("CALENDAR");
      found.push("calendar link");
    }
    const meeting = text.match(MEETING_LINK);
    if (meeting && !meetingUrl) {
      setMeetingUrl(meeting[0]);
      found.push("meeting link");
    }
    const e = text.match(EMAIL);
    if (e && !recruiterEmail) {
      setRecruiterEmail(e[0]);
      found.push("recruiter email");
    }
    setDetected(found);
  }

  function submit(form: FormData) {
    const local = String(form.get("scheduledAt") ?? "");
    const when = local ? new Date(local) : null;
    if (when && Number.isNaN(when.getTime())) return setError("Pick a valid date and time");
    if (!calendar && !when) return setError("A meeting link needs the date and time");
    if (calendar && !bookingUrl.trim()) return setError("Paste the calendar link the caller books the time with");
    const owner = String(form.get("ownerId") ?? "");
    if (!owner) return setError("Choose the caller who takes this interview");

    const get = (k: string) => String(form.get(k) ?? "").trim() || undefined;
    const input: InterviewInput = {
      type: kind,
      linkType,
      bookingUrl: calendar ? bookingUrl.trim() : undefined,
      scheduledAt: when ? when.toISOString() : null,
      durationMinutes: Number(form.get("durationMinutes")),
      companyName: get("companyName") ?? "",
      recruiterName: get("recruiterName"),
      recruiterEmail: get("recruiterEmail"),
      meetingUrl: get("meetingUrl"),
      receivedMail: get("receivedMail"),
      notes: get("notes"),
      ownerId: owner === OPEN ? null : owner,
      job: editJob ? { jobUrl: get("jobUrl") ?? null, profileId: profileId || null } : undefined,
    };
    setError(undefined);
    start(async () => {
      const res = await onSave(input);
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <Modal open onClose={onClose} title={title} description={description ?? `${companyName} · fill in what you know, you can edit later.`} wide>
      <form
        // onSubmit (not action=) so React doesn't clear the fields when saving fails.
        onSubmit={(e) => {
          e.preventDefault();
          submit(new FormData(e.currentTarget));
        }}
        className="flex min-h-0 flex-1 flex-col"
      >
        <ModalBody>
          {/* 1. How the time is set */}
          <div>
            <span className="label">Interview link</span>
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Interview link">
              {(
                [
                  { key: "MEETING", icon: Video, title: "Meeting link", text: "Zoom, Meet, Teams… with a fixed date and time" },
                  { key: "CALENDAR", icon: CalendarDays, title: "Calendar link", text: "Calendly or similar: the caller books the time" },
                ] as const
              ).map((o) => (
                <button
                  type="button"
                  role="radio"
                  aria-checked={linkType === o.key}
                  key={o.key}
                  onClick={() => setLinkType(o.key)}
                  className={`flex items-start gap-3 rounded-lg border px-3.5 py-3 text-left transition ${
                    linkType === o.key ? "border-brand-500 bg-brand-50/50 ring-4 ring-brand-500/10" : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <o.icon className={`mt-0.5 size-5 ${linkType === o.key ? "text-brand-600" : "text-slate-400"}`} />
                  <span>
                    <span className="block text-sm font-semibold">{o.title}</span>
                    <span className="block text-xs text-slate-500">{o.text}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          {calendar ? (
            <div>
              <label className="label" htmlFor="bookingUrl">Calendar link</label>
              <div className="relative">
                <CalendarDays className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="bookingUrl"
                  value={bookingUrl}
                  onChange={(e) => setBookingUrl(e.target.value)}
                  required
                  placeholder="https://calendly.com/…"
                  className="input pl-9"
                />
              </div>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="scheduledAt">
                {calendar ? "Booked time" : "Date & time"}
                {calendar && <span className="font-normal text-slate-400"> (optional)</span>}
              </label>
              <div className="relative">
                <CalendarClock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="scheduledAt"
                  name="scheduledAt"
                  type="datetime-local"
                  required={!calendar}
                  defaultValue={initial?.scheduledAt ? toLocalInput(initial.scheduledAt) : undefined}
                  className="input pl-9"
                />
              </div>
              <p className="hint">
                {calendar ? "Leave empty: the caller books a time with the link and fills it in. " : ""}Your time zone: {timeZone}
              </p>
            </div>
            <div>
              <label className="label" htmlFor="durationMinutes">Duration</label>
              <div className="relative">
                <Clock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                <select id="durationMinutes" name="durationMinutes" defaultValue={initial?.durationMinutes ?? 30} className="input pl-9">
                  {durations.map((d) => (
                    <option key={d} value={d}>{d} min</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="label" htmlFor="meetingUrl">
              Meeting link{calendar && <span className="font-normal text-slate-400"> (after booking)</span>}
            </label>
            <div className="relative">
              <Link2 className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input
                id="meetingUrl"
                name="meetingUrl"
                value={meetingUrl}
                onChange={(e) => setMeetingUrl(e.target.value)}
                placeholder="Zoom, Google Meet, Teams…"
                className="input pl-9"
              />
            </div>
          </div>

          {/* 2. Round */}
          <div>
            <span className="label">Round</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ROUND_KEYS.map((r) => {
                const active = roundOf(kind) === r;
                return (
                  <button
                    type="button"
                    key={r}
                    onClick={() => setKind(r === "RECRUITER" ? (roundOf(kind) === "RECRUITER" ? kind : lastFormat) : ROUNDS[r].types[0])}
                    className={`rounded-lg border px-3 py-2.5 text-left transition ${
                      active ? "border-brand-500 bg-brand-50/50 ring-4 ring-brand-500/10" : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="text-sm font-semibold">{r === "RECRUITER" ? "Recruiter" : r}</div>
                    <div className="text-xs text-slate-500">{r === "RECRUITER" ? "AI, phone or video" : ROUNDS[r].label}</div>
                  </button>
                );
              })}
            </div>
            {roundOf(kind) === "RECRUITER" && (
              <div className="mt-2 flex items-center gap-3">
                <span className="text-[13px] text-slate-500">Format</span>
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[13px] font-medium">
                  {RECRUITER_FORMATS.map((f) => (
                    <button
                      type="button"
                      key={f.type}
                      onClick={() => {
                        setKind(f.type);
                        setLastFormat(f.type);
                      }}
                      className={`rounded-md px-3 py-1 transition ${kind === f.type ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"}`}
                    >
                      {f.label} <span className="text-slate-400">({f.type})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 3. What the caller needs to prepare and decide */}
          {(editJob || job) && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
              <div className="mb-3 text-sm font-semibold text-slate-900">Job & profile</div>
              {editJob ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="jobUrl">Job link</label>
                    <div className="relative">
                      <Briefcase className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                      <input id="jobUrl" name="jobUrl" defaultValue={job?.jobUrl ?? ""} placeholder="https://…" className="input bg-white pl-9" />
                    </div>
                    <p className="hint">The caller reads the job description to prepare.</p>
                  </div>
                  <div>
                    <label className="label" htmlFor="profileId">Profile</label>
                    <div className="relative">
                      <IdCard className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                      <select id="profileId" value={profileId} onChange={(e) => setProfileId(e.target.value)} className="input bg-white pl-9">
                        <option value="">No profile</option>
                        {profiles!.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                            {p.stack ? ` · ${p.stack}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                    <p className="hint">
                      {profile ? (profile.stack ? `Stack: ${profile.stack}` : "This profile has no stack yet.") : "Callers see the profile's stack and decide if it's for them."}
                    </p>
                  </div>
                </div>
              ) : (
                <JobSummary job={job!} />
              )}
            </div>
          )}

          {/* 4. People */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="companyName">Company</label>
              <input id="companyName" name="companyName" required defaultValue={initial?.companyName ?? companyName} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="ownerId">Caller</label>
              <select id="ownerId" name="ownerId" required defaultValue={ownerDefault} className="input">
                <option value="" disabled>
                  Choose who takes the interview…
                </option>
                {allowOpen && <option value={OPEN}>Open: any caller can take it</option>}
                {attendees.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                    {a.hint ? ` · ${a.hint}` : ""}
                  </option>
                ))}
              </select>
              <p className="hint">
                {allowOpen
                  ? "Open: every caller is notified and the first who takes it gets it."
                  : attendees.length
                    ? "People who take interviews."
                    : "No one can take interviews yet. Ask the owner to set it up."}
              </p>
            </div>
            <div>
              <label className="label" htmlFor="recruiterName">Recruiter / interviewer</label>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                <input id="recruiterName" name="recruiterName" defaultValue={initial?.recruiterName} className="input pl-9" />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="recruiterEmail">Recruiter email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="recruiterEmail"
                  name="recruiterEmail"
                  type="email"
                  value={recruiterEmail}
                  onChange={(e) => setRecruiterEmail(e.target.value)}
                  className="input pl-9"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="label" htmlFor="receivedMail">Received email</label>
            <textarea
              id="receivedMail"
              name="receivedMail"
              rows={4}
              defaultValue={initial?.receivedMail}
              className="textarea font-mono text-xs"
              placeholder="Paste the recruiter's email here. Calendar link, meeting link and recruiter email are filled in automatically."
              onPaste={(e) => detectFromMail(e.clipboardData.getData("text"))}
              onBlur={(e) => detectFromMail(e.target.value)}
            />
            {detected.length > 0 && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-brand-700">
                <Wand2 className="size-3.5" /> Filled in {detected.join(", ")} from the email.
              </p>
            )}
          </div>

          <div>
            <label className="label" htmlFor="notes">Notes</label>
            <textarea id="notes" name="notes" rows={2} defaultValue={initial?.notes} className="textarea" />
          </div>
        </ModalBody>
        <ModalFooter>
          <div className="mr-auto">
            <FormMessage state={error ? { error } : undefined} />
          </div>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            {submitLabel}
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

/** Read-only job link + profile + stack (what a caller needs to decide and prepare). */
export function JobSummary({ job }: { job: JobInfo }) {
  return (
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      <div className="flex gap-2.5">
        <IdCard className="mt-0.5 size-4 shrink-0 text-slate-400" />
        <div className="min-w-0">
          <dt className="text-xs font-medium text-slate-500">Profile & stack</dt>
          <dd className="text-slate-900">
            {job.profileName ?? <span className="text-slate-400">No profile</span>}
            {job.stack && <span className="mt-1 block text-[13px] font-medium text-brand-700">{job.stack}</span>}
          </dd>
        </div>
      </div>
      <div className="flex gap-2.5">
        <Briefcase className="mt-0.5 size-4 shrink-0 text-slate-400" />
        <div className="min-w-0">
          <dt className="text-xs font-medium text-slate-500">Job description</dt>
          <dd>
            {job.jobUrl ? (
              <a href={job.jobUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-700 hover:underline">
                Open job post <ExternalLink className="size-3" />
              </a>
            ) : (
              <span className="text-slate-400">No job link</span>
            )}
          </dd>
        </div>
      </div>
    </dl>
  );
}
