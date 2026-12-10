import {
  Award,
  BadgeCheck,
  BarChart3,
  Bell,
  Briefcase,
  CalendarCheck,
  CalendarDays,
  CircleCheck,
  Crown,
  FileText,
  FolderOpen,
  Gauge,
  Globe,
  Handshake,
  Hourglass,
  IdCard,
  Inbox,
  KeyRound,
  Laptop,
  Layers,
  LayoutGrid,
  LineChart,
  Link2,
  LockKeyhole,
  Mail,
  Megaphone,
  MessagesSquare,
  PhoneCall,
  PieChart,
  Pin,
  Search,
  Settings,
  ShieldCheck,
  Sunrise,
  Sunset,
  Target,
  TrendingUp,
  Trophy,
  UserPlus,
  UserRound,
  Users,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { IconTile } from "@/components/ui/icon-tile";

type Theme = {
  /** Banner gradient. */
  bg: string;
  /** Glow behind the icon scene. */
  glow: string;
  main: LucideIcon;
  accents: [LucideIcon, LucideIcon, LucideIcon];
  tag: string;
};

/** Each page has its own colors and icon scene, picked from the title. */
const THEMES: [RegExp, Theme][] = [
  [/^good morning/i, { bg: "from-amber-500 via-orange-500 to-rose-500", glow: "bg-yellow-200/50", main: Sunrise, accents: [TrendingUp, Target, CalendarCheck], tag: "Dashboard" }],
  [/^good (afternoon|evening)/i, { bg: "from-brand-600 via-violet-600 to-fuchsia-600", glow: "bg-fuchsia-300/40", main: Sunset, accents: [TrendingUp, Target, CalendarCheck], tag: "Dashboard" }],
  [/^bids/i, { bg: "from-sky-500 via-blue-600 to-brand-700", glow: "bg-sky-300/40", main: Briefcase, accents: [Laptop, Link2, FileText], tag: "Pipeline" }],
  [/^interviews/i, { bg: "from-violet-600 via-purple-600 to-pink-600", glow: "bg-pink-300/40", main: CalendarDays, accents: [PhoneCall, MessagesSquare, Bell], tag: "Schedule" }],
  [/^offers/i, { bg: "from-amber-500 via-orange-500 to-rose-500", glow: "bg-yellow-200/50", main: Award, accents: [Trophy, Wallet, Handshake], tag: "Wins" }],
  [/^profiles/i, { bg: "from-teal-500 via-cyan-600 to-blue-600", glow: "bg-cyan-200/40", main: IdCard, accents: [Globe, KeyRound, FolderOpen], tag: "Identity" }],
  [/plan/i, { bg: "from-rose-500 via-fuchsia-600 to-violet-700", glow: "bg-rose-300/40", main: Target, accents: [TrendingUp, Zap, Gauge], tag: "Goals" }],
  [/^analytics/i, { bg: "from-indigo-600 via-blue-600 to-cyan-500", glow: "bg-cyan-300/40", main: BarChart3, accents: [LineChart, PieChart, Search], tag: "Insights" }],
  [/^announcements/i, { bg: "from-fuchsia-600 via-pink-600 to-orange-500", glow: "bg-orange-200/50", main: Megaphone, accents: [Bell, Pin, MessagesSquare], tag: "News" }],
  [/^add user/i, { bg: "from-emerald-500 via-teal-600 to-cyan-700", glow: "bg-emerald-200/40", main: UserPlus, accents: [Users, KeyRound, CircleCheck], tag: "Team" }],
  [/^users/i, { bg: "from-emerald-500 via-teal-600 to-cyan-700", glow: "bg-emerald-200/40", main: Users, accents: [Crown, ShieldCheck, BadgeCheck], tag: "Team" }],
  [/^sign-up requests/i, { bg: "from-sky-500 via-indigo-600 to-violet-700", glow: "bg-sky-200/40", main: Inbox, accents: [Hourglass, CircleCheck, Mail], tag: "Requests" }],
  [/^permissions/i, { bg: "from-slate-700 via-indigo-800 to-brand-700", glow: "bg-indigo-300/30", main: LockKeyhole, accents: [ShieldCheck, KeyRound, Crown], tag: "Security" }],
  [/^my account/i, { bg: "from-slate-700 via-brand-700 to-violet-600", glow: "bg-violet-300/30", main: Settings, accents: [UserRound, ShieldCheck, Bell], tag: "Account" }],
];
const DEFAULT_THEME: Theme = {
  bg: "from-brand-600 via-violet-600 to-fuchsia-600",
  glow: "bg-fuchsia-300/40",
  main: LayoutGrid,
  accents: [Layers, Zap, TrendingUp],
  tag: "Workspace",
};

/** A page's hero banner: gradient, 2D patterns and a floating 3D scene. */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const t = THEMES.find(([re]) => re.test(title))?.[1] ?? DEFAULT_THEME;
  return (
    <section
      className={`relative isolate mb-8 overflow-hidden rounded-[28px] bg-gradient-to-br ${t.bg} px-6 py-7 text-white shadow-[0_24px_60px_-20px_rgb(60_40_160/0.5)] sm:px-9 sm:py-9`}
      data-page-hero
    >
      <HeroPatterns />

      <div className="relative flex flex-wrap items-center justify-between gap-6">
        <div className="max-w-2xl min-w-0 flex-1">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 py-1 pr-3 pl-1.5 text-xs font-semibold tracking-wide backdrop-blur-md">
            <span className="flex size-5 items-center justify-center rounded-full bg-white/25">
              <t.main className="size-3" strokeWidth={2.25} />
            </span>
            {t.tag}
          </span>
          <h1 className="mt-3 text-3xl leading-tight font-extrabold tracking-tight drop-shadow-sm sm:text-[40px]">{title}</h1>
          {description && (
            <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-white/85 [&_a]:font-semibold [&_a]:text-white [&_a]:underline">
              {description}
            </p>
          )}
          {actions && (
            <div className="mt-5 flex flex-wrap items-center gap-2 [&_.btn-ghost]:text-white [&_.btn-ghost]:hover:bg-white/15 [&_.btn-primary]:bg-white [&_.btn-primary]:bg-none [&_.btn-primary]:text-slate-900 [&_.btn-primary]:shadow-[0_10px_30px_-8px_rgb(0_0_0/0.35)] [&_.btn-primary]:ring-0 [&_.btn-secondary]:border-white/30 [&_.btn-secondary]:bg-white/15 [&_.btn-secondary]:text-white [&_.btn-secondary]:backdrop-blur-md [&_.btn-secondary]:hover:bg-white/25">
              {actions}
            </div>
          )}
        </div>

        <HeroScene theme={t} />
      </div>
    </section>
  );
}

/** 2D decoration: dot grid, rings, a wave and sparkles. */
function HeroPatterns() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
      <div
        className="absolute inset-0 opacity-25 [mask-image:linear-gradient(to_right,black,transparent_70%)]"
        style={{ backgroundImage: "radial-gradient(rgb(255 255 255 / 0.55) 1px, transparent 1px)", backgroundSize: "18px 18px" }}
      />
      <div className="absolute -top-24 right-10 size-96 rounded-full border-[28px] border-white/[0.07]" />
      <div className="absolute -right-24 -bottom-40 size-[28rem] rounded-full border border-white/15" />
      <div className="absolute -right-10 -bottom-24 size-80 rounded-full border border-white/10" />
      <div className="absolute -bottom-24 -left-24 size-72 rounded-full bg-white/10 blur-2xl" />
      <svg className="absolute bottom-0 left-0 h-20 w-full text-white/10" viewBox="0 0 1200 80" preserveAspectRatio="none">
        <path d="M0 50 C 200 10, 400 80, 600 45 S 1000 10, 1200 40 L1200 80 L0 80 Z" fill="currentColor" />
      </svg>
      <svg className="absolute top-6 left-[46%] size-4 text-white/70" viewBox="0 0 24 24">
        <path d="M12 0 L14 10 L24 12 L14 14 L12 24 L10 14 L0 12 L10 10 Z" fill="currentColor" />
      </svg>
      <svg className="absolute bottom-8 left-[58%] size-3 text-white/50" viewBox="0 0 24 24">
        <path d="M12 0 L14 10 L24 12 L14 14 L12 24 L10 14 L0 12 L10 10 Z" fill="currentColor" />
      </svg>
    </div>
  );
}

/** Floating glass icon tiles over a soft glow, linked by faint lines. */
function HeroScene({ theme: t }: { theme: Theme }) {
  return (
    <div className="relative hidden h-44 w-[340px] shrink-0 md:block" aria-hidden>
      <div className={`absolute top-1/2 left-1/2 size-44 -translate-1/2 rounded-full blur-3xl ${t.glow}`} />
      <svg className="absolute inset-0 size-full text-white/30" viewBox="0 0 340 176" fill="none">
        <path d="M70 46 L170 88 L292 52 M170 88 L300 132" stroke="currentColor" strokeDasharray="3 5" />
        <circle cx="170" cy="88" r="70" stroke="currentColor" strokeOpacity="0.5" />
      </svg>

      <div className="absolute top-1/2 left-1/2 -translate-1/2">
        <div className="animate-float">
          <IconTile icon={t.main} size="2xl" variant="glass" />
        </div>
      </div>
      <div className="absolute top-3 left-8 animate-float-slow [animation-delay:-2s]">
        <IconTile icon={t.accents[0]} size="md" variant="glass" className="-rotate-6" />
      </div>
      <div className="absolute top-5 right-6 animate-float [animation-delay:-4s]">
        <IconTile icon={t.accents[1]} size="sm" variant="glass" className="rotate-6" />
      </div>
      <div className="absolute right-4 bottom-3 animate-float-slow [animation-delay:-1s]">
        <IconTile icon={t.accents[2]} size="md" variant="glass" />
      </div>
    </div>
  );
}
