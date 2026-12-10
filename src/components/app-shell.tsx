"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BarChart3,
  Briefcase,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  PartyPopper,
  ShieldCheck,
  Target,
  UserCircle2,
  Users,
  IdCard,
  X,
  type LucideIcon,
} from "lucide-react";
import type { NavIcon } from "@/lib/nav";
import { SEGMENT_LABELS } from "@/lib/nav";
import { Avatar } from "@/components/ui/avatar";
import { NotificationBell } from "@/components/notification-bell";

const ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  bids: Briefcase,
  interviews: CalendarClock,
  offers: PartyPopper,
  profiles: IdCard,
  plans: Target,
  charts: BarChart3,
  announcements: Megaphone,
  employees: Users,
  permissions: ShieldCheck,
};

type Item = { href: string; label: string; icon: NavIcon; section: string; badge?: number };
type ShellUser = { nickname: string; email: string; roleLabel: string };

export function AppShell({
  items,
  user,
  logoutAction,
  children,
}: {
  items: Item[];
  user: ShellUser;
  logoutAction: () => Promise<void>;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  // Close the mobile drawer when the route changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMobileOpen(false);
  }

  return (
    <div className="min-h-screen lg:pl-64">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-sidebar transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center gap-3 border-b border-sidebar-border px-5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-violet-600 text-sm font-bold text-white shadow-lg shadow-brand-600/30">
            M
          </span>
          <div className="leading-tight">
            <div className="text-sm font-semibold text-white">Management</div>
            <div className="text-[11px] text-slate-400">Team workspace</div>
          </div>
          <button className="ml-auto text-slate-400 hover:text-white lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu">
            <X className="size-5" />
          </button>
        </div>

        <SidebarNav items={items} pathname={pathname} />

        <div className="border-t border-sidebar-border p-3">
          <Link
            href="/account"
            className="flex items-center gap-3 rounded-lg px-2 py-2 transition hover:bg-white/5"
          >
            <Avatar name={user.nickname} size="sm" />
            <div className="min-w-0 leading-tight">
              <div className="truncate text-sm font-medium text-white">{user.nickname}</div>
              <div className="truncate text-[11px] text-slate-400">{user.roleLabel}</div>
            </div>
          </Link>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-slate-200/80 bg-white/80 px-4 backdrop-blur-md sm:px-6 lg:px-8">
        <button className="btn-icon lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
          <Menu />
        </button>
        <Breadcrumbs pathname={pathname} />
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden text-[13px] text-slate-500 md:block" suppressHydrationWarning>
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </span>
          <NotificationBell />
          <UserMenu user={user} logoutAction={logoutAction} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}

function SidebarNav({ items, pathname }: { items: Item[]; pathname: string }) {
  const sections = [...new Set(items.map((i) => i.section))];
  return (
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
      {sections.map((section) => (
        <div key={section}>
          <div className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">{section}</div>
          <ul className="space-y-0.5">
            {items
              .filter((i) => i.section === section)
              .map((item) => {
                const Icon = ICONS[item.icon];
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                        active
                          ? "bg-white/10 font-medium text-white"
                          : "text-slate-400 hover:bg-white/5 hover:text-slate-100"
                      }`}
                    >
                      {active && <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-brand-500" />}
                      <Icon className={`size-[18px] ${active ? "text-brand-200" : "text-slate-500 group-hover:text-slate-300"}`} />
                      {item.label}
                      {!!item.badge && (
                        <span data-badge className="ml-auto rounded-full bg-brand-600 px-1.5 py-px text-[11px] font-semibold text-white tabular-nums" title={`${item.badge} new`}>
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Breadcrumbs({ pathname }: { pathname: string }) {
  const segments = pathname.split("/").filter(Boolean);
  const crumbs = [{ href: "/", label: "Dashboard" }];
  segments.forEach((seg, i) => {
    crumbs.push({ href: "/" + segments.slice(0, i + 1).join("/"), label: SEGMENT_LABELS[seg] ?? "Details" });
  });

  return (
    <nav className="flex min-w-0 items-center gap-1.5 text-sm" aria-label="Breadcrumb">
      {crumbs.map((c, i) => {
        const last = i === crumbs.length - 1;
        return (
          <span key={c.href} className="flex min-w-0 items-center gap-1.5">
            {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-slate-300" />}
            {last ? (
              <span className="truncate font-medium text-slate-900">{c.label}</span>
            ) : (
              <Link href={c.href} className="truncate text-slate-500 hover:text-slate-900">
                {c.label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}

function UserMenu({ user, logoutAction }: { user: ShellUser; logoutAction: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-lg py-1 pr-2 pl-1 transition hover:bg-slate-100"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Avatar name={user.nickname} size="sm" />
        <span className="hidden text-sm font-medium text-slate-700 sm:block">{user.nickname}</span>
        <ChevronDown className="size-4 text-slate-400" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg shadow-slate-900/10">
          <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
            <Avatar name={user.nickname} />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{user.nickname}</div>
              <div className="truncate text-xs text-slate-500">{user.email}</div>
            </div>
          </div>
          <div className="p-1.5">
            <Link
              href="/account"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-50"
              role="menuitem"
            >
              <UserCircle2 className="size-4 text-slate-400" /> My account
            </Link>
            <form action={logoutAction}>
              <button className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-red-600 hover:bg-red-50" role="menuitem">
                <LogOut className="size-4" /> Sign out
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
