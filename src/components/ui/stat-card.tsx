import type { LucideIcon } from "lucide-react";
import { IconTile } from "@/components/ui/icon-tile";

const TONES = {
  brand: { bar: "from-brand-500 to-violet-500", glow: "bg-brand-300/30" },
  green: { bar: "from-emerald-400 to-teal-500", glow: "bg-emerald-300/30" },
  violet: { bar: "from-violet-500 to-fuchsia-500", glow: "bg-fuchsia-300/30" },
  amber: { bar: "from-amber-400 to-orange-500", glow: "bg-amber-300/35" },
};

export function StatCard({
  label,
  value,
  icon,
  hint,
  tone = "brand",
}: {
  label: string;
  value: React.ReactNode;
  icon: LucideIcon;
  hint?: React.ReactNode;
  tone?: keyof typeof TONES;
}) {
  const t = TONES[tone];
  return (
    <div className="card card-hover group relative overflow-hidden p-5">
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${t.bar}`} aria-hidden />
      <div className={`pointer-events-none absolute -top-12 -right-12 size-36 rounded-full blur-2xl ${t.glow}`} aria-hidden />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums text-slate-900">{value}</p>
          {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
        </div>
        <IconTile icon={icon} tone={tone} className="transition duration-300 group-hover:-translate-y-0.5" />
      </div>
    </div>
  );
}
