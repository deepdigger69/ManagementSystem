"use client";

import { useFormAction } from "@/lib/use-form-action";

import { AtSign, KeyRound, Loader2, Mail, MessageCircle, Phone, Send, User } from "lucide-react";
import type { FormState } from "@/lib/form";
import { FormMessage } from "@/components/form-message";
import { Field, FormSection } from "@/components/ui/field";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;
type Values = {
  nickname: string;
  name: string | null;
  telegram: string | null;
  whatsapp: string | null;
  phone: string | null;
  otherContacts: string | null;
};

export function AccountForm({ action, email, initial }: { action: Action; email: string; initial: Values }) {
  const [state, formAction, pending] = useFormAction(action);
  return (
    <form onSubmit={formAction} className="card divide-y divide-slate-100">
      <div className="card-header">
        <div>
          <h2 className="card-title">Personal information</h2>
          <p className="card-description">How you appear to the rest of the team.</p>
        </div>
      </div>
      <FormSection title="Profile" description="Your email is managed by an administrator.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" name="email-readonly" icon={Mail} defaultValue={email} disabled readOnly className="sm:col-span-2" />
          <Field label="Nickname" name="nickname" required icon={AtSign} defaultValue={initial.nickname} hint="You sign in with this nickname." maxLength={30} />
          <Field label="Full name" name="name" icon={User} defaultValue={initial.name} />
        </div>
      </FormSection>
      <FormSection title="Contacts" description="Channels your teammates can use.">
        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          <Field label="Telegram" name="telegram" icon={Send} placeholder="@username" defaultValue={initial.telegram} />
          <Field label="WhatsApp" name="whatsapp" icon={MessageCircle} defaultValue={initial.whatsapp} />
          <Field label="Phone" name="phone" icon={Phone} defaultValue={initial.phone} />
        </div>
        <div className="mt-4">
          <label className="label" htmlFor="otherContacts">Other contacts</label>
          <textarea id="otherContacts" name="otherContacts" rows={2} className="textarea" defaultValue={initial.otherContacts ?? ""} />
        </div>
      </FormSection>
      <div className="flex items-center justify-end gap-4 bg-slate-50/60 px-6 py-4">
        <FormMessage state={state} />
        <button className="btn-primary" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          Save changes
        </button>
      </div>
    </form>
  );
}

export function ChangePasswordForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useFormAction(action);
  return (
    <form onSubmit={formAction} className="card self-start">
      <div className="card-header">
        <div>
          <h2 className="card-title">Password</h2>
          <p className="card-description">Use at least 8 characters.</p>
        </div>
        <KeyRound className="size-5 text-slate-400" />
      </div>
      <div className="space-y-4 p-5">
        <Field label="Current password" name="current" type="password" required autoComplete="current-password" />
        <Field label="New password" name="next" type="password" required minLength={8} autoComplete="new-password" />
        <Field label="Confirm new password" name="confirm" type="password" required autoComplete="new-password" />
        <button className="btn-secondary w-full" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          Update password
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
