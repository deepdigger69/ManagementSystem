import type { Metadata } from "next";
import Link from "next/link";
import {
  BadgeCheck,
  BarChart3,
  BellRing,
  Briefcase,
  CalendarCheck,
  CalendarDays,
  FileText,
  Fingerprint,
  LineChart,
  ShieldCheck,
  Target,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { AuthCard, AuthShell, GlassIcon, OrbitScene } from "@/components/auth/auth-shell";
import { Parallax, RotatingWord } from "@/components/auth/scene";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in · Management" };

const PIPELINE: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: FileText, title: "Bid", text: "Apply with the right profile" },
  { icon: CalendarCheck, title: "Interview", text: "Callers take every round" },
  { icon: BadgeCheck, title: "Offer", text: "Every win is a team win" },
];

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: BellRing, title: "Smart reminders", text: "1 day and 1 hour before" },
  { icon: BarChart3, title: "Live analytics", text: "Plans, rankings, results" },
  { icon: ShieldCheck, title: "Role-based access", text: "Each person sees their part" },
];

/** Icons circling the sign-in card. */
const ORBIT: LucideIcon[] = [Briefcase, LineChart, Users, Target, BadgeCheck, CalendarDays];

export default function LoginPage() {
  return (
    <AuthShell
      link={{ href: "/signup", label: "Request access" }}
      story={
        <>
          <span className="inline-flex animate-fade-up items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-slate-200 backdrop-blur-md">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
            Private workspace for bidding teams
          </span>

          <h1 className="mt-6 animate-fade-up text-[44px] leading-[1.02] font-bold tracking-[-0.035em] [animation-delay:80ms] sm:text-6xl xl:text-[68px]">
            One team.
            <br />
            <span className="text-slate-300">More </span>
            <RotatingWord
              words={["bids.", "interviews.", "offers.", "wins."]}
              className="bg-gradient-to-r from-brand-300 via-violet-300 to-sky-300 bg-clip-text text-transparent"
            />
          </h1>
          <p className="mt-5 max-w-md animate-fade-up text-[17px] leading-relaxed text-slate-400 [animation-delay:160ms]">
            Bids, interviews, plans and offers in one workspace, so everyone knows what to do next.
          </p>

          <ol className="mt-10 hidden animate-fade-up items-stretch gap-2 sm:flex [animation-delay:240ms]">
            {PIPELINE.map((step, i) => (
              <li key={step.title} className="flex flex-1 items-stretch gap-2">
                <div className="group/step relative flex-1 rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.08] to-white/[0.02] p-3.5 backdrop-blur-md transition hover:-translate-y-1 hover:border-white/25">
                  <GlassIcon icon={step.icon} className="transition duration-300 group-hover/step:scale-105" />
                  <div className="mt-3 text-[11px] font-bold tracking-wider text-slate-500 uppercase">Step {i + 1}</div>
                  <div className="text-sm font-bold">{step.title}</div>
                  <div className="mt-0.5 text-xs text-slate-400">{step.text}</div>
                </div>
                {i < PIPELINE.length - 1 && (
                  <span
                    className="hidden h-0.5 w-6 shrink-0 self-center animate-shine rounded-full bg-[length:200%_100%] sm:block"
                    style={{ backgroundImage: "linear-gradient(90deg, rgb(255 255 255 / 0.1), #a78bfa, #7dd3fc, rgb(255 255 255 / 0.1))" }}
                    aria-hidden
                  />
                )}
              </li>
            ))}
          </ol>

          <ul className="mt-8 hidden animate-fade-up gap-4 sm:grid [animation-delay:320ms] sm:grid-cols-3">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex items-start gap-3">
                <GlassIcon icon={f.icon} size="sm" />
                <div>
                  <div className="text-[13px] font-bold">{f.title}</div>
                  <div className="text-xs text-slate-400">{f.text}</div>
                </div>
              </li>
            ))}
          </ul>
        </>
      }
    >
      <section className="relative mx-auto flex w-full max-w-[460px] animate-fade-up items-center justify-center [animation-delay:120ms] lg:mr-0">
        <OrbitScene orbit={ORBIT} />

        <div className="relative z-10 w-full">
          <Parallax depth={0.35}>
            <AuthCard>
              <div className="flex items-center justify-between">
                <GlassIcon icon={Fingerprint} size="lg" />
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                  <ShieldCheck className="size-3.5" /> Secure sign-in
                </span>
              </div>
              <h2 className="mt-6 text-[30px] leading-tight font-bold tracking-tight">Welcome back</h2>
              <p className="mt-1.5 mb-8 text-sm text-slate-400">Sign in with your team nickname to continue.</p>

              <LoginForm />

              <div className="my-7 flex items-center gap-3 text-xs text-slate-500">
                <span className="h-px flex-1 bg-white/10" /> New to the team? <span className="h-px flex-1 bg-white/10" />
              </div>
              <Link
                href="/signup"
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] text-sm font-semibold text-slate-200 transition hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
              >
                <UserPlus className="size-4" />
                Request access
              </Link>
            </AuthCard>
          </Parallax>
        </div>
      </section>
    </AuthShell>
  );
}
