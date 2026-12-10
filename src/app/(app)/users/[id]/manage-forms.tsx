"use client";

import { useFormAction } from "@/lib/use-form-action";
import { useState, useTransition } from "react";
import { BadgeCheck, Crown, KeyRound, Power, Trash2 } from "lucide-react";
import type { FormState } from "@/lib/form";
import { FormMessage } from "@/components/form-message";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

export function PasswordForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useFormAction(action, { resetOnSuccess: true });
  return (
    <form onSubmit={formAction} className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Reset password</h2>
          <p className="card-description">Set a new password for this account.</p>
        </div>
        <KeyRound className="size-5 text-slate-400" />
      </div>
      <div className="space-y-3 p-5">
        <input name="password" type="password" minLength={8} required placeholder="New password (min. 8 characters)" className="input" />
        <button className="btn-secondary w-full" disabled={pending}>Update password</button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

/** Owner only: hand the owner role to this administrator. */
export function TransferOwnershipForm({ action, email, nickname }: { action: Action; email: string; nickname: string }) {
  const [state, formAction, pending] = useFormAction(action);
  return (
    <form
      onSubmit={(e) => {
        if (!confirm(`Make ${nickname} the owner? You will become an administrator.`)) {
          e.preventDefault();
          return;
        }
        formAction(e);
      }}
      className="card border-violet-200"
    >
      <div className="card-header">
        <div>
          <h2 className="card-title">Transfer ownership</h2>
          <p className="card-description">{nickname} becomes the owner and you become an administrator.</p>
        </div>
        <Crown className="size-5 text-violet-500" />
      </div>
      <div className="space-y-3 p-5">
        <label className="label" htmlFor="confirm-transfer">
          Type <span className="font-mono text-slate-900">{email}</span> to confirm
        </label>
        <input id="confirm-transfer" name="confirm" required autoComplete="off" className="input" />
        <button className="btn w-full bg-violet-600 text-white shadow-xs hover:bg-violet-700" disabled={pending}>
          Transfer ownership
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function StatusControls({
  isActive,
  onSetActive,
  onDelete,
}: {
  isActive: boolean;
  onSetActive: (active: boolean) => Promise<FormState>;
  onDelete: () => Promise<FormState>;
}) {
  const [state, setState] = useState<FormState>();
  const [pending, start] = useTransition();

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Account status</h2>
          <p className="card-description">
            {isActive ? "This person can sign in." : "This person can't sign in."}
          </p>
        </div>
        <Power className={`size-5 ${isActive ? "text-emerald-500" : "text-slate-400"}`} />
      </div>
      <div className="space-y-3 p-5">
        <button
          className="btn-secondary w-full"
          disabled={pending}
          onClick={() => start(async () => setState(await onSetActive(!isActive)))}
        >
          {isActive ? "Disable account" : "Enable account"}
        </button>
        <FormMessage state={state} />
      </div>
      <div className="border-t border-red-100 bg-red-50/40 p-5">
        <p className="text-sm font-medium text-red-700">Danger zone</p>
        <p className="mt-0.5 mb-3 text-[13px] text-red-600/80">Deletes the account with all of its bids, interviews and plans.</p>
        <button
          className="btn-danger-outline w-full"
          disabled={pending}
          onClick={() => {
            if (!confirm("Delete this account and all of its bids, interviews and plans? This can't be undone.")) return;
            start(async () => setState(await onDelete()));
          }}
        >
          <Trash2 /> Delete account
        </button>
      </div>
    </div>
  );
}

export function OverridesForm({
  action,
  groups,
  typePermissions,
  overrides,
}: {
  action: Action;
  groups: { label: string; items: { key: string; label: string }[] }[];
  typePermissions: string[];
  overrides: Record<string, boolean>;
}) {
  const [state, formAction, pending] = useFormAction(action);
  const fromType = new Set(typePermissions);

  return (
    <form onSubmit={formAction} className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Personal permissions</h2>
          <p className="card-description">
            &quot;Inherit&quot; follows the employee type. Allow or Deny overrides it for this person only.
          </p>
        </div>
      </div>
      <div className="divide-y divide-slate-100">
        {groups.map((g) => (
          <div key={g.label} className="px-5 py-4">
            <div className="mb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">{g.label}</div>
            <div className="space-y-2">
              {g.items.map((p) => {
                const current = p.key in overrides ? (overrides[p.key] ? "grant" : "revoke") : "default";
                return <OverrideRow key={p.key} name={`perm:${p.key}`} label={p.label} initial={current} inherited={fromType.has(p.key)} />;
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-end gap-4 border-t border-slate-100 bg-slate-50/60 px-5 py-4">
        <FormMessage state={state} />
        <button className="btn-primary" disabled={pending}>Save permissions</button>
      </div>
    </form>
  );
}

/** Segmented control: Inherit / Allow / Deny. */
function OverrideRow({
  name,
  label,
  initial,
  inherited,
}: {
  name: string;
  label: string;
  initial: "default" | "grant" | "revoke";
  inherited: boolean;
}) {
  const [value, setValue] = useState(initial);
  const options = [
    { v: "default", text: `Inherit (${inherited ? "on" : "off"})`, active: "bg-white text-slate-900 shadow-xs" },
    { v: "grant", text: "Allow", active: "bg-emerald-600 text-white shadow-xs" },
    { v: "revoke", text: "Deny", active: "bg-red-600 text-white shadow-xs" },
  ] as const;
  const effective = value === "default" ? inherited : value === "grant";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="flex items-center gap-2 text-sm text-slate-700">
        <span className={`size-1.5 rounded-full ${effective ? "bg-emerald-500" : "bg-slate-300"}`} />
        {label}
      </span>
      <input type="hidden" name={name} value={value} />
      <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
        {options.map((o) => (
          <button
            type="button"
            key={o.v}
            onClick={() => setValue(o.v)}
            className={`rounded-md px-2.5 py-1 transition ${value === o.v ? o.active : "text-slate-500 hover:text-slate-800"}`}
          >
            {o.text}
          </button>
        ))}
      </div>
    </div>
  );
}

const TITLE_SUGGESTIONS = ["CEO", "CTO", "COO", "Bidder Manager", "Caller Manager"];

/** Owner only: job title shown instead of "Owner" / "Administrator". Access stays the same. */
export function TitleForm({ action, title, isOwner }: { action: Action; title: string | null; isOwner: boolean }) {
  const [state, formAction, pending] = useFormAction(action);
  return (
    <form onSubmit={formAction} className="card" data-title-form>
      <div className="card-header">
        <div>
          <h2 className="card-title">Title</h2>
          <p className="card-description">
            Shown everywhere instead of &quot;{isOwner ? "Owner" : "Administrator"}&quot;. It doesn&apos;t change what they can do.
          </p>
        </div>
        <BadgeCheck className="size-5 text-slate-400" />
      </div>
      <div className="space-y-3 p-5">
        <input name="title" list="title-suggestions" defaultValue={title ?? ""} maxLength={40} placeholder="e.g. CTO" className="input" aria-label="Title" />
        <datalist id="title-suggestions">
          {TITLE_SUGGESTIONS.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
        <div className="flex flex-wrap gap-1.5">
          {TITLE_SUGGESTIONS.map((t) => (
            <button
              key={t}
              type="button"
              className="rounded-full border border-slate-200 px-2.5 py-0.5 text-xs text-slate-600 hover:border-brand-500 hover:text-brand-700"
              onClick={(e) => {
                const input = e.currentTarget.form?.elements.namedItem("title") as HTMLInputElement | null;
                if (input) input.value = t;
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <button className="btn-secondary w-full" disabled={pending}>Save title</button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
