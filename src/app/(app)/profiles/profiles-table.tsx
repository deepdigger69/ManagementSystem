"use client";

import { useFormAction } from "@/lib/use-form-action";
import { useMemo, useState, useTransition } from "react";
import {
  CalendarDays,
  Check,
  Copy,
  Download,
  FileText,
  GraduationCap,
  IdCard,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Upload,
  User,
  Wallet,
} from "lucide-react";
import { Modal, ModalBody, ModalFooter } from "@/components/modal";
import { FormMessage } from "@/components/form-message";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { GitHubIcon, LinkedInIcon } from "@/components/ui/brand-icons";
import { ageFrom, formatDateOnly, parseDateOnly } from "@/lib/dates";
import type { FormState } from "@/lib/form";
import { deleteProfile, saveProfile } from "./actions";
import { HOURS_PER_YEAR, annualFromHourly, usd } from "@/lib/rates";
import { CRYPTO_TYPES, cryptoLabel, shortAddress } from "@/lib/crypto-payment";

export type ProfileRow = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  linkedin: string | null;
  github: string | null;
  stack: string | null;
  address: string | null;
  zipCode: string | null;
  hourlyRate: number | null;
  cryptoType: string | null;
  cryptoAddress: string | null;
  university: string | null;
  notes: string | null;
  dateOfBirth: string; // "YYYY-MM-DD" or ""
  resumeName: string | null;
  resumeSize: number | null;
  bidCount: number;
  /** Bidders who use this profile. */
  bidderIds: string[];
};

type Person = { id: string; name: string };

export function ProfilesTable({
  profiles,
  canManage,
  canAssign,
  showBidders,
  bidders,
}: {
  profiles: ProfileRow[];
  canManage: boolean;
  /** Owner and admins: choose the bidders of each profile. */
  canAssign: boolean;
  /** Show the Bidders column (people who see every profile). */
  showBidders: boolean;
  bidders: Person[];
}) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<ProfileRow | "new" | null>(null);
  const [flash, setFlash] = useState<FormState>();
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter((p) =>
      [p.name, p.email, p.phone, p.stack, p.university, p.address, p.zipCode].some((v) => v?.toLowerCase().includes(q)),
    );
  }, [profiles, query]);

  function remove(p: ProfileRow) {
    const warning = p.bidCount
      ? `\n\n${p.bidCount} bid(s) use this profile. They will be kept, but without a profile.`
      : "";
    if (!confirm(`Delete profile "${p.name}"?${warning}`)) return;
    startTransition(async () => setFlash(await deleteProfile(p.id)));
  }

  return (
    <>
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, stack, university…"
              className="input pl-9"
            />
          </div>
          <span className="text-[13px] text-slate-500">
            {filtered.length} of {profiles.length}
          </span>
          <div className="ml-auto flex items-center gap-3">
            <FormMessage state={flash} />
            {canManage && (
              <button className="btn-primary" onClick={() => setEditing("new")}>
                <Plus /> Add profile
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={IdCard}
            title={profiles.length === 0 ? "No profiles yet" : "No matching profiles"}
            description={
              profiles.length === 0
                ? canManage
                  ? "Create the first bidding profile to get started."
                  : "No profiles have been shared with you yet."
                : "Try a different search term."
            }
            action={
              profiles.length === 0 && canManage ? (
                <button className="btn-primary" onClick={() => setEditing("new")}>
                  <Plus /> Add profile
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Profile</th>
                  <th>Contact</th>
                  <th>Stack</th>
                  {showBidders && <th>Bidders</th>}
                  <th>Rate</th>
                  <th>Born</th>
                  <th>Resume</th>
                  <th className="!text-right">Bids</th>
                  {canManage && <th className="w-20" />}
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <ProfileTableRow
                    key={p.id}
                    p={p}
                    canManage={canManage}
                    bidders={showBidders ? bidders : null}
                    busy={pending}
                    onEdit={() => setEditing(p)}
                    onDelete={() => remove(p)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "New profile" : "Edit profile"}
        description="Details used when applying to jobs."
        wide
      >
        {editing !== null && (
          <ProfileForm
            key={editing === "new" ? "new" : editing.id}
            profile={editing === "new" ? null : editing}
            bidders={canAssign ? bidders : null}
            onDone={(msg) => {
              setEditing(null);
              setFlash({ ok: msg });
            }}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>
    </>
  );
}

function ProfileTableRow({
  p,
  canManage,
  bidders,
  busy,
  onEdit,
  onDelete,
}: {
  p: ProfileRow;
  canManage: boolean;
  bidders: Person[] | null;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const dob = parseDateOnly(p.dateOfBirth);
  const stack = p.stack?.split(", ") ?? [];

  return (
    <tr className="group">
      <td>
        <div className="flex items-center gap-3">
          <Avatar name={p.name} />
          <div className="min-w-0">
            <div className="font-medium text-slate-900">{p.name}</div>
            {p.university && (
              <div className="flex items-center gap-1 text-[13px] text-slate-500">
                <GraduationCap className="size-3.5 shrink-0" /> <span className="truncate">{p.university}</span>
              </div>
            )}
            {(p.address || p.zipCode) && (
              <div className="flex items-center gap-1 text-[13px] text-slate-500">
                <MapPin className="size-3.5 shrink-0" />{" "}
                <span className="max-w-56 truncate">{[p.address, p.zipCode].filter(Boolean).join(" · ")}</span>
              </div>
            )}
          </div>
        </div>
      </td>
      <td>
        <div className="space-y-0.5 text-[13px]">
          <CopyText icon={Mail} text={p.email} />
          {p.phone && <CopyText icon={Phone} text={p.phone} />}
          {(p.linkedin || p.github) && (
            <div className="flex gap-1 pt-1">
              {p.linkedin && (
                <a
                  href={p.linkedin}
                  target="_blank"
                  rel="noreferrer"
                  title="LinkedIn"
                  className="flex size-7 items-center justify-center rounded-md border border-slate-200 text-[#0a66c2] transition hover:bg-slate-50"
                >
                  <LinkedInIcon className="size-3.5" />
                </a>
              )}
              {p.github && (
                <a
                  href={p.github}
                  target="_blank"
                  rel="noreferrer"
                  title="GitHub"
                  className="flex size-7 items-center justify-center rounded-md border border-slate-200 text-slate-800 transition hover:bg-slate-50"
                >
                  <GitHubIcon className="size-3.5" />
                </a>
              )}
            </div>
          )}
        </div>
      </td>
      <td>
        {stack.length ? (
          <div className="flex max-w-xs flex-wrap gap-1">
            {stack.slice(0, 4).map((s) => (
              <span key={s} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-700">
                {s}
              </span>
            ))}
            {stack.length > 4 && (
              <span className="rounded-md px-1.5 py-0.5 text-xs text-slate-500" title={stack.slice(4).join(", ")}>
                +{stack.length - 4}
              </span>
            )}
          </div>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>
      {bidders && (
        <td data-bidders>
          {p.bidderIds.length ? (
            <div className="flex max-w-52 flex-wrap gap-1">
              {bidders
                .filter((b) => p.bidderIds.includes(b.id))
                .map((b) => (
                  <span key={b.id} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 py-0.5 pr-2 pl-0.5 text-xs font-medium text-slate-700">
                    <Avatar name={b.name} size="xs" />
                    {b.name}
                  </span>
                ))}
            </div>
          ) : (
            <span className="text-xs text-amber-700">No bidder</span>
          )}
        </td>
      )}
      <td className="whitespace-nowrap tabular-nums">
        {p.hourlyRate != null ? (
          <div>
            <div className="font-medium text-slate-900">{usd(p.hourlyRate, p.hourlyRate % 1 ? 2 : 0)}/hr</div>
            <div className="text-xs text-slate-500">{usd(annualFromHourly(p.hourlyRate)!)}/yr</div>
          </div>
        ) : (
          <span className="text-slate-400">—</span>
        )}
        {p.cryptoType && p.cryptoAddress && (
          <div className="mt-1 text-[13px]" title={cryptoLabel(p.cryptoType)}>
            <div className="text-[11px] font-medium text-slate-500">{cryptoLabel(p.cryptoType)}</div>
            <CopyText icon={Wallet} text={p.cryptoAddress} display={shortAddress(p.cryptoAddress)} />
          </div>
        )}
      </td>
      <td className="whitespace-nowrap">
        {dob ? (
          <div>
            <div className="text-slate-700">{formatDateOnly(dob)}</div>
            <div className="flex items-center gap-1 text-[13px] text-slate-500">
              <CalendarDays className="size-3.5" /> {ageFrom(dob)} years
            </div>
          </div>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>
      <td>
        {p.resumeName ? (
          <div className="flex items-center gap-1">
            <a
              href={`/api/profiles/${p.id}/resume`}
              target="_blank"
              rel="noreferrer"
              title={p.resumeName}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white py-1 pr-2 pl-1.5 whitespace-nowrap text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            >
              <FileText className="size-3.5 text-red-500" /> PDF
              {p.resumeSize != null && <span className="font-normal text-slate-400">{formatSize(p.resumeSize)}</span>}
            </a>
            <a href={`/api/profiles/${p.id}/resume?download`} className="btn-icon size-7" title="Download">
              <Download />
            </a>
          </div>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>
      <td className="text-right font-medium tabular-nums text-slate-900">{p.bidCount}</td>
      {canManage && (
        <td>
          <div className="flex justify-end opacity-60 transition group-hover:opacity-100">
            <button className="btn-icon" onClick={onEdit} title="Edit" aria-label={`Edit ${p.name}`}>
              <Pencil />
            </button>
            <button
              className="btn-icon hover:!bg-red-50 hover:!text-red-600"
              disabled={busy}
              onClick={onDelete}
              title="Delete"
              aria-label={`Delete ${p.name}`}
            >
              <Trash2 />
            </button>
          </div>
        </td>
      )}
    </tr>
  );
}

function ProfileForm({
  profile,
  bidders,
  onDone,
  onCancel,
}: {
  profile: ProfileRow | null;
  /** Set for the owner: pick who bids with this profile. */
  bidders: Person[] | null;
  onDone: (message: string) => void;
  onCancel: () => void;
}) {
  const [state, formAction, pending] = useFormAction(async (prev: FormState, formData: FormData) => {
    const result = await saveProfile(profile?.id ?? null, prev, formData);
    if (result?.ok) onDone(result.ok);
    return result;
  }, undefined);
  const [fileName, setFileName] = useState<string | null>(null);

  return (
    <form onSubmit={formAction} className="flex min-h-0 flex-1 flex-col">
      <ModalBody>
        <Section title="Personal">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" name="name" required icon={User} defaultValue={profile?.name} autoFocus />
            <Field label="Date of birth" name="dateOfBirth" type="date" defaultValue={profile?.dateOfBirth} />
            <Field label="University" name="university" icon={GraduationCap} defaultValue={profile?.university} />
            <Field label="Address" name="address" icon={MapPin} defaultValue={profile?.address} />
            <Field label="ZIP code" name="zipCode" icon={MapPin} placeholder="94107" maxLength={10} defaultValue={profile?.zipCode} />
          </div>
        </Section>

        <Section title="Rate">
          <RateFields hourly={profile?.hourlyRate ?? null} />
        </Section>

        <Section title="Crypto payment">
          <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
            <div>
              <label className="label" htmlFor="cryptoType">Type</label>
              <select id="cryptoType" name="cryptoType" defaultValue={profile?.cryptoType ?? ""} className="input">
                <option value="">None</option>
                {CRYPTO_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <Field
              label="Wallet address"
              name="cryptoAddress"
              icon={Wallet}
              placeholder="Paste the wallet address"
              spellCheck={false}
              autoComplete="off"
              className="[&_input]:font-mono [&_input]:text-[13px]"
              hint="Checked against the chosen network. Double-check before sending payments."
              defaultValue={profile?.cryptoAddress}
            />
          </div>
        </Section>

        {bidders && <BidderPicker bidders={bidders} selected={profile?.bidderIds ?? []} />}

        <Section title="Contact & links">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email" name="email" type="email" required icon={Mail} defaultValue={profile?.email} />
            <Field label="Phone" name="phone" type="tel" icon={Phone} defaultValue={profile?.phone} />
            <Field label="LinkedIn" name="linkedin" placeholder="linkedin.com/in/…" defaultValue={profile?.linkedin} />
            <Field label="GitHub" name="github" placeholder="github.com/…" defaultValue={profile?.github} />
          </div>
        </Section>

        <Section title="Experience">
          <Field
            label="Stack & skills"
            name="stack"
            placeholder="React, Node.js, TypeScript, AWS"
            hint="Separate skills with commas."
            defaultValue={profile?.stack}
          />
          <div className="mt-4">
            <span className="label">Resume</span>
            {profile?.resumeName && (
              <div className="mb-2 flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5">
                <FileText className="size-5 shrink-0 text-red-500" />
                <div className="min-w-0 flex-1">
                  <a
                    href={`/api/profiles/${profile.id}/resume`}
                    target="_blank"
                    rel="noreferrer"
                    className="block truncate text-sm font-medium text-slate-900 hover:text-brand-600"
                  >
                    {profile.resumeName}
                  </a>
                  {profile.resumeSize != null && <span className="text-xs text-slate-500">{formatSize(profile.resumeSize)}</span>}
                </div>
                <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-red-600">
                  <input type="checkbox" name="removeResume" className="accent-red-600" /> Remove
                </label>
              </div>
            )}
            <label
              htmlFor="resume"
              className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/50 px-4 py-5 text-center transition hover:border-brand-500 hover:bg-brand-50/40"
            >
              <Upload className="mb-2 size-5 text-slate-400" />
              <span className="text-sm font-medium text-slate-700">
                {fileName ?? (profile?.resumeName ? "Upload a new PDF to replace it" : "Click to upload a PDF")}
              </span>
              <span className="mt-0.5 text-xs text-slate-500">PDF only · max 5 MB</span>
            </label>
            <input
              id="resume"
              name="resume"
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f && f.size > 5 * 1024 * 1024) {
                  alert("Resume must be 5 MB or smaller");
                  e.target.value = "";
                  setFileName(null);
                  return;
                }
                setFileName(f?.name ?? null);
              }}
            />
          </div>
        </Section>

        <Section title="Notes">
          <textarea id="notes" name="notes" rows={3} className="textarea" placeholder="Anything the team should know" defaultValue={profile?.notes ?? ""} />
        </Section>
      </ModalBody>
      <ModalFooter>
        <div className="mr-auto">
          <FormMessage state={state} />
        </div>
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn-primary" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {profile ? "Save changes" : "Create profile"}
        </button>
      </ModalFooter>
    </form>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">{title}</h3>
      {children}
    </section>
  );
}

/** Owner: tick the bidders who bid with this profile. They are the only ones who see it. */
function BidderPicker({ bidders, selected }: { bidders: Person[]; selected: string[] }) {
  return (
    <Section title="Bidders">
      <input type="hidden" name="assignBidders" value="1" />
      {bidders.length === 0 ? (
        <p className="text-[13px] text-slate-500">No bidders yet.</p>
      ) : (
        <div className="flex flex-wrap gap-2" data-bidder-picker>
          {bidders.map((b) => (
            <label
              key={b.id}
              className="flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 py-1 pr-3 pl-1 text-[13px] font-medium text-slate-700 transition select-none hover:border-slate-300 has-checked:border-brand-500 has-checked:bg-brand-50 has-checked:text-brand-800"
            >
              <input type="checkbox" name="bidders" value={b.id} defaultChecked={selected.includes(b.id)} className="peer sr-only" />
              <Avatar name={b.name} size="sm" />
              {b.name}
              <Check className="hidden size-3.5 peer-checked:block" />
            </label>
          ))}
        </div>
      )}
      <p className="mt-2 text-xs text-slate-500">Selected bidders see this profile and can bid with it. Administrators always see every profile.</p>
    </Section>
  );
}

/** Click to copy (handy when filling application forms). */
function CopyText({ text, display, icon: Icon }: { text: string; display?: string; icon: typeof Mail }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      title={display ? `${text} — click to copy` : "Click to copy"}
      className="group/copy flex items-center gap-1.5 text-left text-slate-600 hover:text-slate-900"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1200);
      }}
    >
      <Icon className="size-3.5 shrink-0 text-slate-400" />
      <span className={display ? "font-mono text-xs" : undefined}>{display ?? text}</span>
      {copied ? (
        <Check className="size-3.5 text-emerald-600" />
      ) : (
        <Copy className="size-3 text-slate-300 opacity-0 transition group-hover/copy:opacity-100" />
      )}
    </button>
  );
}

function formatSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Hourly rate input; the yearly amount follows as you type (hourly × 2080). */
function RateFields({ hourly }: { hourly: number | null }) {
  const [value, setValue] = useState(hourly == null ? "" : String(hourly));
  const n = Number(value.replace(/[$,\s]/g, ""));
  const annual = value.trim() && Number.isFinite(n) && n >= 0 ? annualFromHourly(n) : null;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="label" htmlFor="hourlyRate">Hourly rate</label>
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-slate-400">$</span>
          <input
            id="hourlyRate"
            name="hourlyRate"
            inputMode="decimal"
            placeholder="65"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="input pr-12 pl-7 tabular-nums"
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[13px] text-slate-400">/ hr</span>
        </div>
      </div>
      <div>
        <span className="label">Annual rate</span>
        <div className="flex h-9 items-center rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 text-sm tabular-nums" aria-live="polite" data-annual>
          {annual !== null ? <span className="font-semibold text-slate-900">{usd(annual)} / yr</span> : <span className="text-slate-400">Set the hourly rate</span>}
        </div>
        <p className="hint">Calculated: hourly × {HOURS_PER_YEAR.toLocaleString("en-US")} hours (40 h × 52 weeks).</p>
      </div>
    </div>
  );
}
