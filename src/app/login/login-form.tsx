"use client";

import { useFormAction } from "@/lib/use-form-action";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, CircleAlert, Eye, EyeOff, Loader2, Lock, User } from "lucide-react";
import { darkButton, darkIcon, darkInput, darkLabel } from "@/components/auth/dark-field";
import { login } from "./actions";

/** Remembered nickname on this device ("Remember me"). Never the password. */
const SAVED_KEY = "login.nickname";

export function LoginForm() {
  const [state, action, pending] = useFormAction(login);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const nicknameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const rememberRef = useRef<HTMLInputElement>(null);

  // Fill in the remembered nickname and jump to the password.
  useEffect(() => {
    const saved = localStorage.getItem(SAVED_KEY);
    if (saved && nicknameRef.current && !nicknameRef.current.value) {
      nicknameRef.current.value = saved;
      if (rememberRef.current) rememberRef.current.checked = true;
      passwordRef.current?.focus();
    }
  }, []);

  const checkCaps = (e: React.KeyboardEvent) => setCapsLock(e.getModifierState("CapsLock"));

  return (
    <form
      onSubmit={(e) => {
        const nickname = nicknameRef.current?.value.trim();
        if (rememberRef.current?.checked && nickname) localStorage.setItem(SAVED_KEY, nickname);
        else localStorage.removeItem(SAVED_KEY);
        action(e);
      }}
      className="space-y-5"
    >
      <div>
        <label className={darkLabel} htmlFor="nickname">
          Nickname
        </label>
        <div className="relative">
          <input
            ref={nicknameRef}
            id="nickname"
            name="nickname"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            autoFocus
            placeholder="Your nickname"
            defaultValue={state?.nickname}
            className={`${darkInput} pr-4 pl-11`}
          />
          <User className={darkIcon} />
        </div>
      </div>

      <div>
        <label className={darkLabel} htmlFor="password">
          Password
        </label>
        <div className="relative">
          <input
            ref={passwordRef}
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            placeholder="••••••••"
            onKeyDown={checkCaps}
            onKeyUp={checkCaps}
            onBlur={() => setCapsLock(false)}
            className={`${darkInput} pr-12 pl-11`}
          />
          <Lock className={darkIcon} />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            className="absolute top-1/2 right-2.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        </div>
        {capsLock && (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-amber-300" role="status">
            <CircleAlert className="size-3.5" /> Caps Lock is on
          </p>
        )}
      </div>

      <label className="flex cursor-pointer items-center gap-3 select-none">
        <input ref={rememberRef} type="checkbox" name="remember" className="peer sr-only" />
        <span className="relative h-6 w-10 shrink-0 rounded-full bg-white/10 ring-1 ring-white/15 transition peer-checked:bg-brand-500 peer-checked:ring-transparent peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400 after:absolute after:top-1 after:left-1 after:size-4 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-4" />
        <span className="text-sm">
          <span className="font-semibold text-slate-200">Remember me</span>
          <span className="block text-xs text-slate-500">Stay signed in for 30 days on this device</span>
        </span>
      </label>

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
        {pending ? "Signing in…" : "Sign in"}
        {!pending && <ArrowRight className="size-5 transition group-hover:translate-x-1" />}
      </button>
    </form>
  );
}
