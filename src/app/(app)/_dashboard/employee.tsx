import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  CircleCheck,
  Code2,
  Handshake,
  Hourglass,
  Inbox,
  Lightbulb,
  PartyPopper,
  PhoneCall,
  Send,
  Sparkles,
  Target,
  ThumbsUp,
  TrendingUp,
  Trophy,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { STAGES, type Stage } from "@/lib/analytics";
import type { RoundKey } from "@/lib/interview-types";
import { PlanStatusBadge } from "@/app/(app)/charts/status-badge";
import type { EmployeeDashboard, RankInfo, Tip } from "./data";

const BLUE = "#257de0";
const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

/* ================= How we work ================= */

const STEPS: Record<Stage, { title: string; who: string; icon: LucideIcon; text: string; round?: RoundKey }> = {
  BIDS: { title: "Bid", who: "Bidder", icon: Send, text: "Apply to good-fit jobs with the company profiles, every day, on plan." },
  RECRUITER: { title: "Recruiter", who: "Admin → Caller", icon: PhoneCall, text: "Admins read the reply and schedule it (AI, phone or video). A caller takes it.", round: "RECRUITER" },
  HR: { title: "HR", who: "Caller", icon: Users, text: "Culture fit, motivation and expectations.", round: "HR" },
  TC: { title: "Technical", who: "Caller", icon: Code2, text: "Skills interview on the job's stack.", round: "TC" },
  FN: { title: "Final", who: "Caller", icon: Handshake, text: "Hiring manager or team. The last step before an offer.", round: "FN" },
  OFFER: { title: "Offer", who: "Whole team", icon: PartyPopper, text: "The goal. Every offer is a team win." },
};

export function HowWeWork({ process: p, isBidder, isCaller }: Pick<EmployeeDashboard, "process" | "isBidder" | "isCaller">) {
  const team = !isBidder && !isCaller;
  const mine = (s: Stage) => (s === "BIDS" ? isBidder : s === "OFFER" ? false : isCaller);
  return (
    <section className="card overflow-hidden" data-process>
      <div className="card-header flex-wrap gap-3">
        <div>
          <h2 className="card-title flex items-center gap-2">
            <TrendingUp className="size-4 text-brand-600" /> How we work
          </h2>
          <p className="card-description">
            {team
              ? "Every offer starts with a bid. The path, who owns each step, how many bids reached it and how many move on (last 90 days)."
              : "Every offer starts with a bid. This is the path, who owns each step, and how many move on (team, last 90 days)."}
          </p>
        </div>
        {!team && (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 ring-1 ring-brand-600/15">
          <Sparkles className="size-3.5" /> Highlighted = your part
        </span>
        )}
      </div>
      <ol className="grid gap-3 px-5 pb-5 sm:grid-cols-2 lg:grid-cols-6 lg:gap-0">
        {STAGES.map((s, i) => {
          const st = STEPS[s];
          const Icon = st.icon;
          const me = mine(s);
          const conv = p.stageRate[s];
          const myRound = st.round && p.myRounds?.find((r) => r.round === st.round);
          const myReached = p.myFunnel?.[i].count;
          const teamRound = team && st.round ? p.teamRounds.find((r) => r.round === st.round) : null;
          return (
            <li key={s} className="relative flex lg:px-1.5" data-step={s} data-mine={me || undefined}>
              {/* connector */}
              {i < STAGES.length - 1 && <span className="absolute top-9 -right-1.5 z-10 hidden h-0.5 w-3 bg-slate-300 lg:block" aria-hidden />}
              <div
                className={`flex w-full flex-col rounded-xl border p-3.5 transition ${
                  me ? "border-brand-300 bg-brand-50/50 shadow-sm ring-2 ring-brand-500/10" : s === "OFFER" ? "border-emerald-200 bg-emerald-50/40" : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                      me ? "bg-brand-600 text-white" : s === "OFFER" ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    <Icon className="size-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium tracking-wide text-slate-400 uppercase">Step {i + 1}</div>
                    <div className="truncate font-semibold text-slate-900">{st.title}</div>
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium ${me ? "bg-brand-600/10 text-brand-800" : "bg-slate-100 text-slate-600"}`}>{st.who}</span>
                  {me && <span className="rounded-md bg-brand-600 px-1.5 py-0.5 text-[11px] font-semibold text-white">You</span>}
                </div>
                <p className="mt-2 flex-1 text-xs leading-relaxed text-slate-500">{st.text}</p>
                <div className="mt-3 space-y-1 border-t border-slate-200/70 pt-2.5 text-xs">
                  {i === 0 ? (
                    <div className="flex justify-between text-slate-500">
                      Team bids <span className="font-semibold text-slate-800 tabular-nums">{p.teamFunnel[0].count}</span>
                    </div>
                  ) : (
                    <div className="flex justify-between text-slate-500" title="Share of the step before that reached this step">
                      Move on <span className="font-semibold text-slate-800 tabular-nums">{pct(conv)}</span>
                    </div>
                  )}
                  {team && i > 0 && (
                    <div className="flex justify-between text-slate-500">
                      Bids reached <span className="font-semibold text-slate-800 tabular-nums">{p.teamFunnel[i].count}</span>
                    </div>
                  )}
                  {teamRound && (
                    <div className="flex justify-between text-slate-500" title="Interviews in this round: passed of those with a result">
                      Passed{" "}
                      <span className="font-semibold text-slate-800 tabular-nums">
                        {teamRound.passed}/{teamRound.passed + teamRound.failed}
                      </span>
                    </div>
                  )}
                  {myReached !== undefined && (
                    <div className="flex justify-between text-slate-500">
                      {i === 0 ? "Your bids" : "Your bids here"} <span className="font-semibold text-brand-700 tabular-nums">{myReached}</span>
                    </div>
                  )}
                  {myRound && (
                    <div className="flex justify-between text-slate-500" title="Interviews you took in this round: passed of those with a result">
                      You passed{" "}
                      <span className="font-semibold text-brand-700 tabular-nums">
                        {myRound.passed}/{myRound.passed + myRound.failed}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <GrowPath isBidder={isBidder} isCaller={isCaller} />
    </section>
  );
}

/** One line on what moves the needle for this person. */
function GrowPath({ isBidder, isCaller }: { isBidder: boolean; isCaller: boolean }) {
  const lines = [
    isBidder && "As a bidder you grow by hitting your plan every day and choosing jobs that fit the profile, so more bids turn into interviews.",
    isCaller && "As a caller you grow by preparing for every call and passing more rounds, so more interviews turn into offers.",
  ].filter(Boolean);
  if (!lines.length) return null;
  return (
    <div className="flex items-start gap-2.5 border-t border-slate-100 bg-slate-50/70 px-6 py-3 text-[13px] text-slate-600">
      <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-500" />
      <div className="space-y-0.5">
        {lines.map((l) => (
          <p key={l as string}>{l}</p>
        ))}
      </div>
    </div>
  );
}

/* ================= Status ================= */

function Ring({ value, max, label }: { value: number; max: number; label: string }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const f = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <div className="relative size-24 shrink-0" role="img" aria-label={`${label}: ${value} of ${max}`}>
      <svg viewBox="0 0 80 80" className="size-full -rotate-90">
        <circle cx="40" cy="40" r={r} fill="none" stroke="#e2e8f0" strokeWidth="7" />
        <circle cx="40" cy="40" r={r} fill="none" stroke={BLUE} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${f * c} ${c}`} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-semibold text-slate-900 tabular-nums">{value}</span>
        <span className="text-[11px] text-slate-500 tabular-nums">of {max}</span>
      </div>
    </div>
  );
}

function Bar({ value, max, marker }: { value: number; max: number; marker?: number }) {
  const w = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const m = marker !== undefined && max > 0 ? Math.min(100, (marker / max) * 100) : null;
  return (
    <span className="relative block h-2 rounded-full bg-slate-100">
      <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${w}%`, background: BLUE }} />
      {m !== null && m > 0 && m < 100 && (
        <span className="absolute -inset-y-1 w-0.5 rounded-full bg-slate-700" style={{ left: `calc(${m}% - 1px)` }} title="Where the plan expects you today" />
      )}
    </span>
  );
}

function Panel({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[13px] font-semibold text-slate-700">
          <Icon className="size-4 text-slate-400" /> {title}
        </h3>
        {action}
      </div>
      {children}
    </div>
  );
}

function Todo({ icon: Icon, n, label, href, tone }: { icon: LucideIcon; n: number; label: string; href: string; tone: string }) {
  return (
    <Link href={href} className={`flex items-center gap-3 rounded-lg px-3 py-2 transition hover:brightness-95 ${n ? tone : "bg-slate-50 text-slate-500"}`}>
      <Icon className="size-4" />
      <span className="flex-1 text-[13px] font-medium">{label}</span>
      <span className="text-base font-semibold tabular-nums">{n}</span>
    </Link>
  );
}

export function MyStatus({ data }: { data: EmployeeDashboard }) {
  const { plan, calls, isBidder, isCaller } = data;
  const t = plan.today;
  const m = plan.month;
  const monthName = new Date().toLocaleString("en-US", { month: "long" });
  return (
    <section className="card" data-status-card>
      <div className="card-header">
        <div>
          <h2 className="card-title flex items-center gap-2">
            <Target className="size-4 text-brand-600" /> Your status
          </h2>
          <p className="card-description">Where you are today and this month.</p>
        </div>
        {isBidder && (
          <Link href="/plans" className="btn-ghost btn-sm">
            My plan <ArrowRight />
          </Link>
        )}
      </div>
      <div className="grid gap-4 px-5 pb-5">
        {isBidder && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Panel icon={CalendarCheck} title="Today's bids" action={t && <PlanStatusBadge status={t.status} />}>
              {t?.hasPlan && t.target > 0 ? (
                <div className="flex items-center gap-4" data-today-plan>
                  <Ring value={t.done} max={t.target} label="Bids today" />
                  <p className="text-[13px] text-slate-600">
                    {t.done >= t.target ? (
                      <span className="font-medium text-emerald-700">Target reached 🎉</span>
                    ) : (
                      <>
                        <span className="font-semibold text-slate-900">{t.target - t.done}</span> left to reach today&apos;s target.
                      </>
                    )}
                  </p>
                </div>
              ) : (
                <p className="text-[13px] text-slate-500" data-today-plan>
                  {t?.hasPlan ? "Day off in your plan." : "No plan for today."} <span className="font-semibold text-slate-900 tabular-nums">{t?.done ?? 0}</span> bids so far.
                </p>
              )}
            </Panel>
            <Panel icon={TrendingUp} title={`${monthName} plan`} action={m && <PlanStatusBadge status={m.status} />}>
              {m?.hasPlan && m.target > 0 ? (
                <div data-month-plan>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-semibold text-slate-900 tabular-nums">{m.done}</span>
                    <span className="text-sm text-slate-500 tabular-nums">/ {m.target} bids</span>
                    <span className="ml-auto text-sm font-semibold text-slate-700 tabular-nums">{pct(m.done / m.target)}</span>
                  </div>
                  <div className="mt-3">
                    <Bar value={m.done} max={m.target} marker={m.expected} />
                  </div>
                  <p className="mt-2.5 text-xs text-slate-500">
                    Plan expects <span className="font-medium text-slate-700 tabular-nums">{m.expected}</span> by today ·{" "}
                    <span className="font-medium text-slate-700 tabular-nums">{Math.max(0, m.target - m.done)}</span> left this month
                  </p>
                </div>
              ) : (
                <p className="text-[13px] text-slate-500" data-month-plan>
                  No plan this month yet. <span className="font-semibold text-slate-900 tabular-nums">{m?.done ?? 0}</span> bids so far.
                </p>
              )}
            </Panel>
          </div>
        )}
        {isCaller && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Panel icon={CalendarClock} title="Interviews">
              <dl className="grid grid-cols-3 gap-3" data-calls>
                {[
                  [String(calls.today), calls.today ? `today · ${calls.todayDone} done` : "today"],
                  [String(calls.month.held), `held in ${monthName}`],
                  [pct(calls.month.passRate), `pass rate · ${calls.month.passed} passed`],
                ].map(([v, l]) => (
                  <div key={l} className="min-w-0">
                    <dd className="text-2xl font-semibold text-slate-900 tabular-nums">{v}</dd>
                    <dt className="text-xs text-slate-500">{l}</dt>
                  </div>
                ))}
              </dl>
            </Panel>
            <Panel icon={Zap} title="To do">
              <div className="space-y-1.5" data-todo>
                <Todo icon={Hourglass} n={calls.awaiting} label="Results to record" href="/interviews" tone="bg-amber-50 text-amber-800" />
                <Todo icon={CalendarClock} n={calls.toBook} label="Times to book" href="/interviews" tone="bg-blue-50 text-blue-800" />
                <Todo icon={Inbox} n={calls.openToTake} label="Open interviews to take" href="/interviews#open" tone="bg-cyan-50 text-cyan-800" />
              </div>
            </Panel>
          </div>
        )}
      </div>
    </section>
  );
}

/* ================= Rank ================= */

export function MyRank({ data }: { data: EmployeeDashboard }) {
  const rows = [
    data.rank.bids && { label: "Bidders", r: data.rank.bids },
    data.rank.calls && { label: "Callers", r: data.rank.calls },
  ].filter(Boolean) as { label: string; r: RankInfo }[];
  return (
    <section className="card flex flex-col" data-rank>
      <div className="card-header">
        <div>
          <h2 className="card-title flex items-center gap-2">
            <Trophy className="size-4 text-amber-500" /> Your rank
          </h2>
          <p className="card-description">This month, among the team.</p>
        </div>
        <Link href="/charts?range=month" className="btn-ghost btn-sm">
          Analytics <ArrowRight />
        </Link>
      </div>
      <div className="flex-1 space-y-3 px-5 pb-5">
        {rows.length === 0 && <p className="text-[13px] text-slate-500">Ranks show once you bid or take interviews.</p>}
        {rows.map(({ label, r }) => (
          <div key={label} className="rounded-xl border border-amber-200/70 bg-gradient-to-br from-amber-50 to-white p-4" data-rank-row={label}>
            <div className="flex items-center gap-3">
              <span className="text-3xl" aria-hidden>
                {["🥇", "🥈", "🥉"][r.place - 1] ?? "🏅"}
              </span>
              <div>
                <div className="text-2xl leading-tight font-semibold text-slate-900 tabular-nums">
                  #{r.place} <span className="text-sm font-normal text-slate-500">of {r.of}</span>
                </div>
                <div className="text-xs text-slate-500">
                  {label} · by {r.by}
                </div>
              </div>
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-[13px] font-medium text-slate-700">
              {r.gap ? (
                <>
                  <TrendingUp className="size-4 text-brand-600" /> {r.gap}
                </>
              ) : (
                <>
                  <Trophy className="size-4 text-amber-500" /> You&apos;re leading. Keep it up!
                </>
              )}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ================= How to grow ================= */

const TIP_STYLE: Record<Tip["kind"], { icon: LucideIcon; label: string; cls: string }> = {
  action: { icon: Zap, label: "Do now", cls: "bg-amber-100 text-amber-700" },
  improve: { icon: TrendingUp, label: "Improve", cls: "bg-blue-100 text-blue-700" },
  good: { icon: ThumbsUp, label: "Going well", cls: "bg-emerald-100 text-emerald-700" },
  habit: { icon: CircleCheck, label: "Good habit", cls: "bg-violet-100 text-violet-700" },
};

export function GrowTips({ tips }: { tips: Tip[] }) {
  return (
    <section className="card" data-tips>
      <div className="card-header">
        <div>
          <h2 className="card-title flex items-center gap-2">
            <Lightbulb className="size-4 text-amber-500" /> How to grow
          </h2>
          <p className="card-description">Based on your own numbers compared with the team (last 90 days).</p>
        </div>
      </div>
      <ul className="divide-y divide-slate-100 border-t border-slate-100">
        {tips.map((t) => {
          const s = TIP_STYLE[t.kind];
          const Icon = s.icon;
          return (
            <li key={t.title} className="flex flex-wrap items-start gap-3.5 px-5 py-3.5" data-tip={t.kind}>
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${s.cls}`}>
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-slate-900">{t.title}</span>
                  <span className="text-[11px] font-medium tracking-wide text-slate-400 uppercase">{s.label}</span>
                </div>
                <p className="mt-0.5 text-[13px] text-slate-500">{t.detail}</p>
              </div>
              {t.compare && (
                <div className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-1.5 text-xs">
                  <span>
                    <span className="text-slate-500">You </span>
                    <span className="font-semibold text-slate-900 tabular-nums">{t.compare.you}</span>
                  </span>
                  <span className="text-slate-300">|</span>
                  <span>
                    <span className="text-slate-500">Team </span>
                    <span className="font-semibold text-slate-900 tabular-nums">{t.compare.team}</span>
                  </span>
                </div>
              )}
              {t.href && (
                <Link href={t.href} className="btn-secondary btn-sm">
                  {t.cta} <ArrowRight />
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
