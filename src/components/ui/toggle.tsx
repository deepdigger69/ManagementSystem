/** Form checkbox styled as a switch (uncontrolled, submits "on" when checked). */
export function Toggle({
  name,
  defaultChecked,
  label,
  ...rest
}: { name: string; defaultChecked?: boolean; label: string } & Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type" | "name" | "defaultChecked"
>) {
  return (
    <label className="relative inline-flex cursor-pointer items-center">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} aria-label={label} className="peer sr-only" {...rest} />
      <span className="h-5 w-9 rounded-full bg-slate-200 transition peer-checked:bg-brand-600 peer-focus-visible:ring-4 peer-focus-visible:ring-brand-500/20" />
      <span className="absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-sm transition peer-checked:translate-x-4" />
    </label>
  );
}
