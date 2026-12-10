"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, AtSign, CircleAlert, Hourglass, Loader2, Lock, Mail, MessageCircle, Phone, Send, User } from "lucide-react";
import { useFormAction } from "@/lib/use-form-action";
import { ROLE_INFO } from "@/lib/roles";
import { DarkField, darkButton, darkLabel } from "@/components/auth/dark-field";
import { GlassIcon } from "@/components/auth/auth-shell";
import { signup } from "./actions";

const choice =
  "flex cursor-pointer rounded-xl border border-white/10 bg-white/[0.03] transition hover:border-white/20 has-[:checked]:border-brand-400/60 has-[:checked]:bg-brand-500/10 has-[:checked]:ring-4 has-[:checked]:ring-brand-500/15";

export function SignupForm({ types }: { types: { id: string; name: string }[] }) {
  const [state, action, pending] = useFormAction(signup);
  const [role, setRole] = useState<"EMPLOYEE" | "ADMIN">("EMPLOYEE");

  if (state?.done) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-7 text-center">
        <GlassIcon icon={Hourglass} size="lg" className="mx-auto" />
        <h3 className="mt-5 text-lg font-bold">Request sent</h3>
        <p className="mt-1.5 text-sm text-slate-400">
          Thanks, {state.done.nickname}. The owner will review your request. You can sign in as soon as it&apos;s approved.
        </p>
        <Link href="/login" className={`${darkButton} mt-6`}>
          Go to sign in <ArrowRight className="size-5 transition group-hover:translate-x-1" />
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={action} className="space-y-6 [color-scheme:dark]">
      <div className="grid gap-4 sm:grid-cols-2">
        <DarkField label="Nickname" name="nickname" required icon={AtSign} placeholder="How the team calls you" hint="You will sign in with this nickname." maxLength={30} autoCapitalize="none" spellCheck={false} />
        <DarkField label="Full name" name="name" icon={User} placeholder="Optional" autoComplete="name" />
        <DarkField className="sm:col-span-2" label="Email" name="email" type="email" required icon={Mail} placeholder="you@company.com" autoComplete="email" />
        <DarkField label="Password" name="password" type="password" required minLength={8} icon={Lock} hint="At least 8 characters." autoComplete="new-password" />
        <DarkField label="Confirm password" name="confirm" type="password" required minLength={8} icon={Lock} autoComplete="new-password" />
      </div>

      <div>
        <span className={darkLabel}>I&apos;m joining as</span>
        <div className="grid gap-3 sm:grid-cols-2">
          {(["EMPLOYEE", "ADMIN"] as const).map((r) => (
            <label key={r} className={`${choice} items-start gap-3 p-3.5`}>
              <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="mt-0.5 accent-brand-500" />
              <span>
                <span className="block text-sm font-semibold text-slate-100">{ROLE_INFO[r].label}</span>
                <span className="block text-[13px] text-slate-400">{ROLE_INFO[r].description}</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      {role === "EMPLOYEE" && (
        <div>
          <span className={darkLabel}>What do you do?</span>
          <div className="flex flex-wrap gap-2">
            {types.map((t) => (
              <label key={t.id} className={`${choice} items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium text-slate-200`}>
                <input type="checkbox" name="employeeTypeIds" value={t.id} className="size-4 accent-brand-500" />
                {t.name}
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">Pick one or both. Bidders add bids, callers take the interviews.</p>
        </div>
      )}

      <div>
        <span className={darkLabel}>Contacts</span>
        <div className="grid gap-3 sm:grid-cols-3">
          <DarkField label="Telegram" name="telegram" icon={Send} placeholder="@username" />
          <DarkField label="WhatsApp" name="whatsapp" icon={MessageCircle} placeholder="+1 555 000 0000" />
          <DarkField label="Phone" name="phone" icon={Phone} placeholder="+1 555 000 0000" />
        </div>
      </div>

      <div>
        <label className={darkLabel} htmlFor="message">
          Message to the owner
        </label>
        <textarea
          id="message"
          name="message"
          rows={3}
          maxLength={1000}
          placeholder="Who you are, who invited you… (optional)"
          className="w-full resize-y rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-[15px] text-white transition outline-none placeholder:text-slate-500 hover:border-white/20 focus:border-brand-400/70 focus:bg-white/[0.07] focus:ring-4 focus:ring-brand-500/20"
        />
      </div>

      {state?.error && (
        <p className="flex items-start gap-2 rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-200" role="alert">
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-red-300" />
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending} className={darkButton}>
        <span
          className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-full"
          aria-hidden
        />
        {pending && <Loader2 className="size-5 animate-spin" />}
        {pending ? "Sending…" : "Send request"}
        {!pending && <ArrowRight className="size-5 transition group-hover:translate-x-1" />}
      </button>
    </form>
  );
}
