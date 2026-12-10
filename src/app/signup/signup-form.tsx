"use client";

import Link from "next/link";
import { useState } from "react";
import { AtSign, Hourglass, Loader2, Lock, Mail, MessageCircle, Phone, Send, User } from "lucide-react";
import { useFormAction } from "@/lib/use-form-action";
import { FormMessage } from "@/components/form-message";
import { Field } from "@/components/ui/field";
import { ROLE_INFO } from "@/lib/roles";
import { signup } from "./actions";

export function SignupForm({ types }: { types: { id: string; name: string }[] }) {
  const [state, action, pending] = useFormAction(signup);
  const [role, setRole] = useState<"EMPLOYEE" | "ADMIN">("EMPLOYEE");

  if (state?.done) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-6 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-amber-100">
          <Hourglass className="size-6 text-amber-600" />
        </span>
        <h2 className="mt-4 text-lg font-semibold">Request sent</h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Thanks, {state.done.nickname}. The owner will review your request. You can sign in as soon as it&apos;s approved.
        </p>
        <Link href="/login" className="btn-primary mt-5 inline-flex">
          Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={action} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nickname" name="nickname" required icon={AtSign} placeholder="How the team calls you" hint="You will sign in with this nickname." maxLength={30} />
        <Field label="Full name" name="name" icon={User} />
        <div className="sm:col-span-2">
          <Field label="Email" name="email" type="email" required icon={Mail} placeholder="you@company.com" autoComplete="email" />
        </div>
        <Field label="Password" name="password" type="password" required minLength={8} icon={Lock} hint="At least 8 characters." autoComplete="new-password" />
        <Field label="Confirm password" name="confirm" type="password" required minLength={8} icon={Lock} autoComplete="new-password" />
      </div>

      <div>
        <span className="label">I&apos;m joining as</span>
        <div className="grid gap-3 sm:grid-cols-2">
          {(["EMPLOYEE", "ADMIN"] as const).map((r) => (
            <label
              key={r}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition ${
                role === r ? "border-brand-500 bg-brand-50/50 ring-4 ring-brand-500/10" : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="mt-0.5 accent-brand-600" />
              <span>
                <span className="block text-sm font-medium">{ROLE_INFO[r].label}</span>
                <span className="block text-[13px] text-slate-500">{ROLE_INFO[r].description}</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      {role === "EMPLOYEE" && (
        <div>
          <span className="label">What do you do?</span>
          <div className="flex flex-wrap gap-2">
            {types.map((t) => (
              <label
                key={t.id}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium transition hover:border-slate-300 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50/50 has-[:checked]:ring-4 has-[:checked]:ring-brand-500/10"
              >
                <input type="checkbox" name="employeeTypeIds" value={t.id} className="size-4 rounded border-slate-300 accent-brand-600" />
                {t.name}
              </label>
            ))}
          </div>
          <p className="hint">Pick one or both. Bidders add bids, callers take the interviews.</p>
        </div>
      )}

      <div>
        <span className="label">Contacts</span>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Telegram" name="telegram" icon={Send} placeholder="@username" />
          <Field label="WhatsApp" name="whatsapp" icon={MessageCircle} placeholder="+1 555 000 0000" />
          <Field label="Phone" name="phone" icon={Phone} placeholder="+1 555 000 0000" />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="message">Message to the owner</label>
        <textarea id="message" name="message" rows={2} maxLength={1000} className="textarea" placeholder="Who you are, who invited you… (optional)" />
      </div>

      <FormMessage state={state?.error ? { error: state.error } : undefined} />
      <button type="submit" disabled={pending} className="btn-primary h-10 w-full">
        {pending && <Loader2 className="animate-spin" />}
        {pending ? "Sending…" : "Send request"}
      </button>
    </form>
  );
}
