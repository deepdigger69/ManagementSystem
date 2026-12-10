import Link from "next/link";
import type { LucideIcon } from "lucide-react";

/** URL-driven tabs (?tab=...). */
export function Tabs({
  tabs,
  current,
}: {
  tabs: { key: string; label: string; href: string; icon?: LucideIcon; count?: number }[];
  current: string;
}) {
  return (
    <div className="mb-6 border-b border-slate-200">
      <nav className="-mb-px flex gap-6 overflow-x-auto">
        {tabs.map(({ key, label, href, icon: Icon, count }) => {
          const active = key === current;
          return (
            <Link
              key={key}
              href={href}
              className={`flex items-center gap-2 border-b-2 pb-3 text-sm font-medium whitespace-nowrap transition ${
                active ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800"
              }`}
            >
              {Icon && <Icon className="size-4" />}
              {label}
              {count !== undefined && (
                <span className={`rounded-full px-1.5 py-0.5 text-[11px] ${active ? "bg-brand-50 text-brand-700" : "bg-slate-100 text-slate-500"}`}>
                  {count}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
