import type { LucideIcon } from "lucide-react";

/** Labeled text input with an optional leading icon. */
export function Field({
  label,
  name,
  defaultValue,
  icon: Icon,
  hint,
  className = "",
  ...rest
}: {
  label: string;
  name: string;
  defaultValue?: string | null;
  icon?: LucideIcon;
  hint?: string;
  className?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "defaultValue" | "className">) {
  return (
    <div className={className}>
      <label className="label" htmlFor={name}>{label}</label>
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />}
        <input id={name} name={name} className={`input ${Icon ? "pl-9" : ""}`} defaultValue={defaultValue ?? ""} {...rest} />
      </div>
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

/** Settings-style section: title + description on the left, content on the right. */
export function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-x-8 gap-y-4 px-6 py-6 lg:grid-cols-[220px_1fr]">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {description && <p className="mt-1 text-[13px] text-slate-500">{description}</p>}
      </div>
      <div>{children}</div>
    </div>
  );
}
