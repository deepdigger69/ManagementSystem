import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { LogIn, ShieldCheck, UserPlus, type LucideIcon } from "lucide-react";
import { prisma } from "@/lib/db";
import { AuthCard, AuthShell, GlassIcon, OrbitScene } from "@/components/auth/auth-shell";
import { Parallax, RotatingWord } from "@/components/auth/scene";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Request access · Management" };

const STEPS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: UserPlus, title: "Send your request", text: "Your nickname, role and how to reach you." },
  { icon: ShieldCheck, title: "The owner reviews it", text: "Every account is approved by hand." },
  { icon: LogIn, title: "Sign in and start", text: "Your workspace is ready for your role." },
];

export default async function SignupPage() {
  await connection(); // types come from the database: render on each request
  const types = await prisma.employeeType.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });

  return (
    <AuthShell
      wide
      link={{ href: "/login", label: "Sign in" }}
      story={
        <>
          <span className="inline-flex animate-fade-up items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-slate-200 backdrop-blur-md">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
            Invite-only workspace
          </span>

          <h1 className="mt-6 animate-fade-up text-[40px] leading-[1.04] font-bold tracking-[-0.035em] [animation-delay:80ms] sm:text-5xl xl:text-[56px]">
            Join the team.
            <br />
            <span className="text-slate-300">Start </span>
            <RotatingWord
              words={["bidding.", "winning.", "earning."]}
              className="bg-gradient-to-r from-brand-300 via-violet-300 to-sky-300 bg-clip-text text-transparent"
            />
          </h1>
          <p className="mt-5 max-w-md animate-fade-up text-[17px] leading-relaxed text-slate-400 [animation-delay:160ms]">
            Request an account in a minute. You can sign in as soon as the owner approves it.
          </p>

          <ol className="relative mt-10 hidden animate-fade-up space-y-3 sm:block [animation-delay:240ms]">
            <span className="absolute top-8 bottom-8 left-[22px] w-px bg-gradient-to-b from-brand-400/60 via-white/10 to-sky-400/40" aria-hidden />
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative flex items-center gap-4 rounded-2xl p-1 pr-4">
                <GlassIcon icon={s.icon} />
                <div>
                  <div className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Step {i + 1}</div>
                  <div className="text-sm font-bold">{s.title}</div>
                  <div className="text-xs text-slate-400">{s.text}</div>
                </div>
              </li>
            ))}
          </ol>
        </>
      }
    >
      <section className="relative mx-auto w-full max-w-[640px] animate-fade-up [animation-delay:120ms] lg:mr-0">
        <OrbitScene />
        <div className="relative z-10">
          <Parallax depth={0.15}>
            <AuthCard>
              <div className="flex items-center justify-between">
                <GlassIcon icon={UserPlus} size="lg" />
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                  <ShieldCheck className="size-3.5" /> Reviewed by the owner
                </span>
              </div>
              <h2 className="mt-6 text-[30px] leading-tight font-bold tracking-tight">Request access</h2>
              <p className="mt-1.5 mb-8 text-sm text-slate-400">Tell us who you are. You&apos;ll sign in with your nickname.</p>

              <SignupForm types={types} />

              <p className="mt-7 text-center text-sm text-slate-400">
                Already have an account?{" "}
                <Link href="/login" className="font-semibold text-white underline-offset-4 hover:underline">
                  Sign in
                </Link>
              </p>
            </AuthCard>
          </Parallax>
        </div>
      </section>
    </AuthShell>
  );
}
