"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BarChart3,
  Briefcase,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  IdCard,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Megaphone,
  Menu,
  Award,
  Target,
  UserCircle2,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { NavIcon } from "@/lib/nav";
import { SEGMENT_LABELS } from "@/lib/nav";
import { Avatar } from "@/components/ui/avatar";
import { Glow, LogoMark } from "@/components/illustrations";
import { NotificationBell } from "@/components/notification-bell";
import { LiveRefresh } from "@/components/live-refresh";
import { PresenceLabel, PresenceTracker, useOwnPresence } from "@/components/presence";

/** Line icon for each sidebar item. */
const NAV_ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  bids: Briefcase,
  interviews: CalendarDays,
  offers: Award,
  profiles: IdCard,
  plans: Target,
  charts: BarChart3,
  announcements: Megaphone,
  employees: Users,
  permissions: LockKeyhole,
};

/** A count next to a nav item. "warn" = needs someone to act (e.g. an interview with no caller). */
export type NavBadge = { count: number; title: string; tone?: "warn" };
type Item = { href: string; label: string; icon: NavIcon; section: string; badges?: NavBadge[] };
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
    <PresenceTracker>
    <LiveRefresh />
    <AppBackdrop />
    <div className="min-h-screen lg:pl-64">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col overflow-hidden bg-sidebar transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <Glow className="-top-24 -left-20 size-64 bg-brand-600/30" />
        <Glow className="-bottom-24 -right-24 size-56 bg-fuchsia-600/15" />
        <div className="relative flex h-16 items-center gap-3 px-5">
          <LogoMark className="size-9" />
          <div className="leading-tight">
            <div className="text-[15px] font-bold text-white">Management</div>
            <div className="text-[11px] text-slate-400">Team workspace</div>
          </div>
          <button className="ml-auto text-slate-400 hover:text-white lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu">
            <X className="size-5" />
          </button>
        </div>

        <SidebarNav items={items} pathname={pathname} />

        <div className="relative p-3">
          <Link
            href="/account"
            className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.04] px-2.5 py-2.5 transition hover:border-white/10 hover:bg-white/[0.07]"
          >
            <OwnAvatar name={user.nickname} size="sm" dotRing="ring-sidebar" />
            <div className="min-w-0 leading-tight">
              <div className="truncate text-sm font-medium text-white">{user.nickname}</div>
              <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-slate-400">
                <span className="truncate">{user.roleLabel}</span>
                <span aria-hidden>·</span>
                <OwnPresenceLabel className="shrink-0" />
              </div>
            </div>
          </Link>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-slate-200/60 bg-white/65 px-4 backdrop-blur-xl backdrop-saturate-150 sm:px-6 lg:px-8">
        <button className="btn-icon lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
          <Menu />
        </button>
        <Breadcrumbs pathname={pathname} />
        <div className="ml-auto flex items-center gap-3">
          <span
            className="hidden items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/70 px-3 py-1 text-[13px] font-medium text-slate-600 md:inline-flex"
            suppressHydrationWarning
          >
            <CalendarDays className="size-4 text-brand-600" />
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </span>
          <NotificationBell />
          <UserMenu user={user} logoutAction={logoutAction} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] animate-fade-up px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {children}
      </main>
    </div>
    </PresenceTracker>
  );
}

function NavGlyph({ icon: Icon, active }: { icon: LucideIcon; active: boolean }) {
  return <Icon className={`size-[17px] transition ${active ? "text-white" : "text-slate-400 group-hover:text-slate-100"}`} strokeWidth={1.9} />;
}

function SidebarNav({ items, pathname }: { items: Item[]; pathname: string }) {
  const sections = [...new Set(items.map((i) => i.section))];
  return (
    <nav className="relative flex-1 space-y-6 overflow-y-auto px-3 py-4">
      {sections.map((section) => (
        <div key={section}>
          <div className="mb-2 px-3 text-[10.5px] font-bold tracking-[0.14em] text-slate-500 uppercase">{section}</div>
          <ul className="space-y-0.5">
            {items
              .filter((i) => i.section === section)
              .map((item) => {
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      // Load the whole page in the background so the click is instant (fresh for
                      // 30 s; hovering an older link loads it again). See LiveRefresh.
                      prefetch
                      className={`group relative flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm transition ${
                        active
                          ? "bg-gradient-to-r from-brand-600/35 via-brand-600/15 to-transparent font-semibold text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]"
                          : "font-medium text-slate-400 hover:bg-white/[0.05] hover:text-slate-100"
                      }`}
                    >
                      {active && <span className="absolute inset-y-2 -left-3 w-1 rounded-r-full bg-gradient-to-b from-brand-400 to-fuchsia-500 shadow-[0_0_12px_rgb(140_125_255/0.8)]" />}
                      <span
                        className={`flex size-8 items-center justify-center rounded-[10px] transition duration-300 ${
                          active
                            ? "bg-gradient-to-br from-brand-500/60 to-fuchsia-600/50 shadow-lg shadow-brand-600/40 ring-1 ring-white/20"
                            : "bg-white/[0.05] ring-1 ring-white/[0.06] group-hover:bg-white/[0.1]"
                        }`}
                      >
                        <NavGlyph icon={NAV_ICONS[item.icon]} active={active} />
                      </span>
                      {item.label}
                      {!!item.badges?.length && (
                        <span className="ml-auto flex items-center gap-1">
                          {item.badges.map((b) => (
                            <span
                              key={b.title}
                              data-badge
                              title={b.title}
                              aria-label={b.title}
                              className={`rounded-full px-1.5 py-px text-[11px] font-bold text-white tabular-nums shadow-md ${
                                b.tone === "warn"
                                  ? "bg-gradient-to-r from-amber-500 to-orange-500 shadow-amber-500/30"
                                  : "bg-gradient-to-r from-fuchsia-500 to-brand-500 shadow-fuchsia-500/30"
                              }`}
                            >
                              {b.count > 99 ? "99+" : b.count}
                            </span>
                          ))}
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
        className="flex items-center gap-2 rounded-full border border-transparent py-1 pr-2.5 pl-1 transition hover:border-slate-200 hover:bg-white"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <OwnAvatar name={user.nickname} size="sm" />
        <span className="hidden text-sm font-semibold text-slate-700 sm:block">{user.nickname}</span>
        <ChevronDown className="size-4 text-slate-400" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-72 animate-fade-up overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-lift backdrop-blur-xl [animation-duration:0.18s]">
          <div className="flex items-center gap-3 border-b border-slate-100 bg-gradient-to-br from-brand-50 via-white to-fuchsia-50 px-4 py-4">
            <OwnAvatar name={user.nickname} />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{user.nickname}</div>
              <div className="truncate text-xs text-slate-500">{user.email}</div>
              <OwnPresenceLabel className="mt-0.5 text-xs text-slate-600" />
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

/** The signed-in user's avatar with their live status dot. */
function OwnAvatar(props: Omit<React.ComponentProps<typeof Avatar>, "status">) {
  return <Avatar {...props} status={useOwnPresence()} />;
}

function OwnPresenceLabel({ className }: { className?: string }) {
  return <PresenceLabel status={useOwnPresence()} className={className} />;
}

/** The app background: colorful mesh, a 2D dot grid and soft 3D shapes at the edges. */
function AppBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden lg:left-64" aria-hidden>
      <div className="absolute -top-40 -right-32 size-[42rem] rounded-full bg-brand-300/30 blur-[120px]" />
      <div className="absolute top-1/3 -left-40 size-[36rem] rounded-full bg-sky-200/40 blur-[120px]" />
      <div className="absolute -bottom-48 right-1/4 size-[38rem] rounded-full bg-fuchsia-200/40 blur-[120px]" />
      <div className="absolute top-2/3 right-[-10rem] size-[26rem] rounded-full bg-amber-100/60 blur-[100px]" />
      <div
        className="absolute inset-0 opacity-[0.35] [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]"
        style={{ backgroundImage: "radial-gradient(rgb(91 67 235 / 0.22) 1px, transparent 1px)", backgroundSize: "22px 22px" }}
      />
    </div>
  );
}
