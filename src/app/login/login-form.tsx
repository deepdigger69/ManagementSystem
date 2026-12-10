"use client";

import { useFormAction } from "@/lib/use-form-action";
import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Loader2, Lock, User } from "lucide-react";
import { FormMessage } from "@/components/form-message";
import { login } from "./actions";

/** Remembered nickname on this device ("Remember me"). Never the password. */
const SAVED_KEY = "login.nickname";

export function LoginForm() {
  const [state, action, pending] = useFormAction(login);
  const [showPassword, setShowPassword] = useState(false);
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
        <label className="label" htmlFor="nickname">Nickname</label>
        <div className="relative">
          <User className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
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
            className="input h-10 pl-9"
          />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <input
            ref={passwordRef}
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            placeholder="••••••••"
            className="input h-10 pr-10 pl-9"
          />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600 select-none">
        <input ref={rememberRef} type="checkbox" name="remember" className="size-4 rounded accent-brand-600" />
        Remember me
        <span className="text-xs text-slate-400">· stay signed in for 30 days on this device</span>
      </label>
      <FormMessage state={state?.error ? { error: state.error } : undefined} />
      <button type="submit" disabled={pending} className="btn-primary h-10 w-full">
        {pending && <Loader2 className="animate-spin" />}
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
