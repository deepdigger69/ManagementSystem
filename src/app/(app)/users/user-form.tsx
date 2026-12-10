"use client";

import { useFormAction } from "@/lib/use-form-action";
import Link from "next/link";
import { useState } from "react";
import { AtSign, Crown, Loader2, Lock, Mail, MessageCircle, Phone, Plus, Send, User } from "lucide-react";
import type { FormState } from "@/lib/form";
import { FormMessage } from "@/components/form-message";
import { Field, FormSection } from "@/components/ui/field";
import { ROLE_INFO, type Role } from "@/lib/roles";

export type UserValues = {
  email: string;
  nickname: string;
  name: string | null;
  role: Role;
  employeeTypeIds: string[];
  telegram: string | null;
  whatsapp: string | null;
  phone: string | null;
  otherContacts: string | null;
};

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  types: { id: string; name: string }[];
  initial?: UserValues;
  /** Roles the current user may choose from. */
  allowedRoles: ("ADMIN" | "EMPLOYEE")[];
  canManageTypes?: boolean;
  isNew?: boolean;
};

export function UserForm({ action, types, initial, allowedRoles, canManageTypes, isNew }: Props) {
  const [state, formAction, pending] = useFormAction(action);
  const [role, setRole] = useState<Role>(initial?.role ?? "EMPLOYEE");

  return (
    <form onSubmit={formAction} className="card divide-y divide-slate-100">
      <div className="card-header">
        <div>
          <h2 className="card-title">{isNew ? "New user" : "User details"}</h2>
          <p className="card-description">Account information and contact channels.</p>
        </div>
      </div>

      <FormSection title="Account" description="Used to sign in and identify the person.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" name="email" type="email" required icon={Mail} defaultValue={initial?.email} placeholder="name@company.com" />
          <Field label="Nickname" name="nickname" required icon={AtSign} defaultValue={initial?.nickname} hint="Used to sign in. Must be unique." maxLength={30} />
          <Field label="Full name" name="name" icon={User} defaultValue={initial?.name} />
          {isNew && (
            <Field label="Password" name="password" type="password" required minLength={8} icon={Lock} hint="At least 8 characters." />
          )}
        </div>
      </FormSection>

      <FormSection title="Role" description="What this person can access.">
        {role === "OWNER" ? (
          <div className="flex items-start gap-3 rounded-lg border border-violet-200 bg-violet-50/60 p-3.5">
            <Crown className="mt-0.5 size-4 text-violet-600" />
            <div>
              <div className="text-sm font-medium text-slate-900">Owner</div>
              <div className="text-[13px] text-slate-600">
                The owner role can only be changed by transferring ownership to an administrator.
              </div>
            </div>
            <input type="hidden" name="role" value="OWNER" />
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {(["EMPLOYEE", "ADMIN"] as const).map((r) => {
              const allowed = allowedRoles.includes(r) || r === initial?.role;
              return (
                <label
                  key={r}
                  className={`flex items-start gap-3 rounded-lg border p-3.5 transition ${
                    role === r ? "border-brand-500 bg-brand-50/50 ring-4 ring-brand-500/10" : "border-slate-200 hover:border-slate-300"
                  } ${allowed ? "cursor-pointer" : "cursor-not-allowed opacity-50"}`}
                  title={allowed ? undefined : "Only the owner can create administrators"}
                >
                  <input
                    type="radio"
                    name="role"
                    value={r}
                    checked={role === r}
                    onChange={() => setRole(r)}
                    disabled={!allowed}
                    className="mt-0.5 accent-brand-600"
                  />
                  <span>
                    <span className="block text-sm font-medium">{ROLE_INFO[r].label}</span>
                    <span className="block text-[13px] text-slate-500">{ROLE_INFO[r].description}</span>
                  </span>
                </label>
              );
            })}
          </div>
        )}
        {role === "EMPLOYEE" && (
          <div className="mt-4">
            <span className="label">What does this person do?</span>
            <div className="flex flex-wrap gap-2">
              {types.map((t) => (
                <label
                  key={t.id}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium transition hover:border-slate-300 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50/50 has-[:checked]:ring-4 has-[:checked]:ring-brand-500/10"
                >
                  <input
                    type="checkbox"
                    name="employeeTypeIds"
                    value={t.id}
                    defaultChecked={initial?.employeeTypeIds.includes(t.id)}
                    className="size-4 rounded border-slate-300 accent-brand-600"
                  />
                  {t.name}
                </label>
              ))}
            </div>
            <p className="hint">
              Pick one or more. Someone who is both Bidder and Caller can bid and take interviews.{" "}
              {canManageTypes && (
                <Link href="/permissions" className="inline-flex items-center gap-0.5 font-medium text-brand-600 hover:underline">
                  <Plus className="size-3" /> Manage types
                </Link>
              )}
            </p>
          </div>
        )}
      </FormSection>

      <FormSection title="Contacts" description="How the team can reach this person.">
        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          <Field label="Telegram" name="telegram" icon={Send} placeholder="@username" defaultValue={initial?.telegram} />
          <Field label="WhatsApp" name="whatsapp" icon={MessageCircle} placeholder="+1 555 000 0000" defaultValue={initial?.whatsapp} />
          <Field label="Phone" name="phone" icon={Phone} placeholder="+1 555 000 0000" defaultValue={initial?.phone} />
        </div>
        <div className="mt-4">
          <label className="label" htmlFor="otherContacts">Other contacts</label>
          <textarea
            id="otherContacts"
            name="otherContacts"
            rows={2}
            className="textarea"
            placeholder="Discord, Skype, LinkedIn…"
            defaultValue={initial?.otherContacts ?? ""}
          />
        </div>
      </FormSection>

      <div className="flex items-center justify-end gap-4 bg-slate-50/60 px-6 py-4">
        <FormMessage state={state} />
        <button className="btn-primary" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {isNew ? "Create user" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
