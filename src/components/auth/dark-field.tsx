import type { LucideIcon } from "lucide-react";

/** Shared look for inputs on the dark sign-in / sign-up pages. */
export const darkInput =
  "autofill-dark peer h-12 w-full rounded-xl border border-white/10 bg-white/[0.04] text-[15px] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.04)] transition outline-none placeholder:text-slate-500 hover:border-white/20 focus:border-brand-400/70 focus:bg-white/[0.07] focus:ring-4 focus:ring-brand-500/20";
export const darkLabel = "mb-2 block text-[13px] font-semibold text-slate-300";
export const darkIcon =
  "pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-slate-500 transition peer-focus:text-brand-300";
export const darkButton =
  "group relative flex h-12 w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-brand-600 via-brand-500 to-violet-500 text-[15px] font-semibold text-white shadow-[0_14px_40px_-10px_rgb(120_100_255/0.75)] ring-1 ring-white/20 ring-inset transition hover:-translate-y-0.5 hover:shadow-[0_20px_50px_-10px_rgb(130_110_255/0.85)] active:translate-y-0 disabled:pointer-events-none disabled:opacity-70";

/** Labeled dark input with a leading icon that lights up on focus. */
export function DarkField({
  label,
  name,
  icon: Icon,
  hint,
  className = "",
  ...rest
}: {
  label: string;
  name: string;
  icon: LucideIcon;
  hint?: string;
  className?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "className" | "name">) {
  return (
    <div className={className}>
      <label className={darkLabel} htmlFor={name}>
        {label}
      </label>
      <div className="relative">
        <input id={name} name={name} className={`${darkInput} pr-4 pl-11`} {...rest} />
        <Icon className={darkIcon} />
      </div>
      {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
