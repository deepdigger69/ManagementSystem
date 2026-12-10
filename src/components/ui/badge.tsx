const TONES = {
  gray: "bg-slate-50 text-slate-600 ring-slate-500/15",
  blue: "bg-brand-50 text-brand-700 ring-brand-600/15",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/20",
  red: "bg-red-50 text-red-700 ring-red-600/15",
  violet: "bg-violet-50 text-violet-700 ring-violet-600/15",
  cyan: "bg-cyan-50 text-cyan-700 ring-cyan-600/20",
} as const;

export type BadgeTone = keyof typeof TONES;

export function Badge({
  tone = "gray",
  dot,
  children,
  className = "",
}: {
  tone?: BadgeTone;
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={`badge ${TONES[tone]} ${className}`}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
