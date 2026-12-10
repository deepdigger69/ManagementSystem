import type { LucideIcon } from "lucide-react";
import { IconTile } from "@/components/ui/icon-tile";

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="relative mb-6 flex size-36 items-center justify-center" aria-hidden>
        {/* concentric rings around the icon */}
        <span className="absolute inset-0 rounded-full border border-slate-200/70" />
        <span className="absolute inset-5 rounded-full border border-slate-200" />
        <span className="absolute inset-8 rounded-full bg-gradient-to-br from-brand-200/60 to-sky-200/50 blur-xl" />
        <IconTile icon={icon} size="xl" className="animate-float" />
      </div>
      <p className="text-lg font-extrabold tracking-tight text-slate-900">{title}</p>
      {description && <p className="mt-1.5 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
