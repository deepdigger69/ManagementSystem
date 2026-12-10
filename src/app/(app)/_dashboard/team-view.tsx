import Link from "next/link";
import { Briefcase, CalendarCheck, PartyPopper, Percent, Target, Users } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { STATUS_STYLE, type CalStatus } from "@/app/(app)/interviews/status";
import { TEAM_RANGES, TEAM_RANGE_KEYS, type TeamDashboard, type TeamRange } from "./team";

const BLUE = "#257de0";
const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

/** Result kinds shown in the mix, with the same colors and icons as the interview calendar. */
const MIX: { key: "passed" | "failed" | "noShow" | "awaiting" | "upcoming"; status: CalStatus; label: string }[] = [
  { key: "passed", status: "passed", label: "Passed" },
  { key: "failed", status: "failed", label: "Failed" },
  { key: "noShow", status: "noShow", label: "No-show" },
  { key: "awaiting", status: "awaiting", label: "Awaiting result" },
  { key: "upcoming", status: "scheduled", label: "Upcoming" },
];

function fmtRange(from: string, to: string, range: TeamRange) {
  const d = (s: string, o: Intl.DateTimeFormatOptions) => new Date(`${s}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", ...o });
  if (range === "today") return d(from, { weekday: "long", month: "long", day: "numeric" });
  if (range === "month") return d(from, { month: "long", year: "numeric" });
  if (range === "year") return from.slice(0, 4);
  return `${d(from, { month: "short", day: "numeric" })} – ${d(to, { month: "short", day: "numeric" })}`;
}

function RangeSwitch({ current }: { current: TeamRange }) {
  return (
    <nav className="flex rounded-lg bg-slate-100 p-0.5 text-[13px] font-medium" aria-label="Period" data-range-switch>
      {TEAM_RANGE_KEYS.map((k) => (
        <Link
          key={k}
          href={k === "today" ? "/?" : `/?range=${k}`}
          scroll={false}
          aria-current={k === current ? "page" : undefined}
          className={`rounded-md px-3 py-1.5 transition ${k === current ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"}`}
        >
          {TEAM_RANGES[k]}
        </Link>
      ))}
    </nav>
  );
}

function Kpi({ icon: Icon, label, value, hint, status }: { icon?: typeof Target; label: string; value: React.ReactNode; hint?: string; status?: CalStatus }) {
  const s = status ? STATUS_STYLE[status] : null;
  const I = s?.icon ?? Icon!;
  return (
    <div className="rounded-xl border border-slate-200 px-4 py-3" data-kpi={label}>
      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
        <span className={`flex size-5 items-center justify-center rounded-md ${s ? s.pill.replace(/ring\S*/g, "") : "bg-slate-100 text-slate-500"}`}>
          <I className="size-3" />
        </span>
        {label}
      </div>
      <div className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">{value}</div>
      {hint && <div className="text-[11px] text-slate-500">{hint}</div>}
    </div>
  );
}

/** One stacked bar: how the interviews of the period ended (or not yet). */
function ResultMix({ stats }: { stats: TeamDashboard["stats"] }) {
  const parts = MIX.map((m) => ({ ...m, n: stats[m.key] })).filter((p) => p.n > 0);
  const total = parts.reduce((a, p) => a + p.n, 0);
  return (
    <div data-mix>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-slate-100">
        {parts.map((p) => (
          <span key={p.key} className={`h-full first:rounded-l-full last:rounded-r-full ${STATUS_STYLE[p.status].bar}`} style={{ width: `${(p.n / total) * 100}%` }} title={`${p.label}: ${p.n}`} />
        ))}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        {MIX.map((m) => {
          const Icon = STATUS_STYLE[m.status].icon;
          return (
            <li key={m.key} className="inline-flex items-center gap-1.5">
              <span className={`size-2.5 rounded-sm ${STATUS_STYLE[m.status].bar}`} />
              <Icon className="size-3 text-slate-400" />
              {m.label} <span className="font-semibold text-slate-900 tabular-nums">{stats[m.key]}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function RateBar({ value }: { value: number | null }) {
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
        {value !== null && <span className="block h-full rounded-full" style={{ width: `${value * 100}%`, background: BLUE }} />}
      </span>
      <span className="w-9 text-right text-xs font-medium text-slate-700 tabular-nums">{pct(value)}</span>
    </span>
  );
}

export function TeamResults({ data }: { data: TeamDashboard }) {
  const { stats, rounds, callers, plan, offers, range, period } = data;
  const isToday = range === "today";
  return (
    <section className="card" data-team-results>
      <div className="card-header flex-wrap gap-3">
        <div>
          <h2 className="card-title flex items-center gap-2">
            <CalendarCheck className="size-4 text-brand-600" /> Team results
          </h2>
          <p className="card-description">
            Interviews and bids of the whole team · <span className="font-medium text-slate-700">{fmtRange(period.from, period.to, range)}</span>
          </p>
        </div>
        <RangeSwitch current={range} />
      </div>

      <div className="space-y-6 px-5 pb-6">
        {/* Interviews */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-7">
          <Kpi icon={CalendarCheck} label="Interviews" value={stats.held + stats.upcoming} hint={`${stats.held} held · ${stats.upcoming} upcoming`} />
          <Kpi status="passed" label="Passed" value={stats.passed} />
          <Kpi status="failed" label="Failed" value={stats.failed} />
          <Kpi status="noShow" label="No-show" value={stats.noShow} />
          <Kpi status="awaiting" label="Awaiting result" value={stats.awaiting} hint={stats.awaiting ? "Callers must record these" : undefined} />
          <Kpi icon={Percent} label="Pass rate" value={pct(stats.passRate)} hint="Passed of passed + failed" />
          <Kpi icon={PartyPopper} label="Offers" value={offers} hint={offers ? "🎉" : undefined} />
        </div>

        {stats.held + stats.upcoming > 0 && <ResultMix stats={stats} />}

        <div className="grid gap-6 xl:grid-cols-2">
          <div>
            <h3 className="mb-2 text-[13px] font-semibold text-slate-700">By round</h3>
            <table className="w-full text-[13px]" data-by-round>
              <thead className="text-xs text-slate-500">
                <tr>
                  <th className="py-1.5 text-left font-medium">Round</th>
                  <th className="py-1.5 text-right font-medium">Held</th>
                  <th className="py-1.5 text-right font-medium">Passed</th>
                  <th className="py-1.5 text-right font-medium">Failed</th>
                  <th className="py-1.5 text-right font-medium" title="Awaiting result">Waiting</th>
                  <th className="py-1.5 text-right font-medium">Upcoming</th>
                  <th className="w-[28%] py-1.5 pl-4 text-left font-medium">Pass rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rounds.map((r) => (
                  <tr key={r.round}>
                    <td className="py-2 font-medium text-slate-700">{r.label}</td>
                    <td className="py-2 text-right tabular-nums">{r.held}</td>
                    <td className="py-2 text-right text-emerald-700 tabular-nums">{r.passed}</td>
                    <td className="py-2 text-right text-red-700 tabular-nums">{r.failed}</td>
                    <td className={`py-2 text-right tabular-nums ${r.awaiting ? "font-semibold text-amber-700" : ""}`}>{r.awaiting}</td>
                    <td className="py-2 text-right tabular-nums">{r.upcoming}</td>
                    <td className="py-2 pl-4">
                      <RateBar value={r.passRate} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <h3 className="mb-2 flex items-center justify-between text-[13px] font-semibold text-slate-700">
              By caller
              <Link href={`/charts?range=${range === "week" ? "7d" : range}`} className="text-xs font-medium text-brand-700 hover:underline">
                Full ranking →
              </Link>
            </h3>
            {callers.length === 0 ? (
              <p className="rounded-lg bg-slate-50 px-4 py-6 text-center text-[13px] text-slate-400">No interviews {isToday ? "today" : "in this period"}</p>
            ) : (
              <table className="w-full text-[13px]" data-by-caller>
                <thead className="text-xs text-slate-500">
                  <tr>
                    <th className="py-1.5 text-left font-medium">Caller</th>
                    <th className="py-1.5 text-right font-medium">Held</th>
                    <th className="py-1.5 text-right font-medium">Passed</th>
                    <th className="py-1.5 text-right font-medium">Failed</th>
                    <th className="py-1.5 text-right font-medium">Upcoming</th>
                    <th className="w-[28%] py-1.5 pl-4 text-left font-medium">Pass rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {callers.map((c) => (
                    <tr key={c.id}>
                      <td className="py-1.5">
                        <span className="flex items-center gap-2 font-medium text-slate-800">
                          <Avatar name={c.name} size="sm" />
                          {c.name}
                        </span>
                      </td>
                      <td className="py-1.5 text-right tabular-nums">{c.held}</td>
                      <td className="py-1.5 text-right text-emerald-700 tabular-nums">{c.passed}</td>
                      <td className="py-1.5 text-right text-red-700 tabular-nums">{c.failed}</td>
                      <td className="py-1.5 text-right tabular-nums">{c.upcoming}</td>
                      <td className="py-1.5 pl-4">
                        <RateBar value={c.passRate} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Bids & plan */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4" data-team-plan>
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                <Briefcase className="size-[18px]" />
              </span>
              <div>
                <div className="text-xs text-slate-500">Bids</div>
                <div className="text-xl font-semibold text-slate-900 tabular-nums">{plan.bids}</div>
              </div>
            </div>
            <div className="min-w-56 flex-1">
              {plan.target > 0 ? (
                <>
                  <div className="flex items-baseline justify-between text-xs text-slate-500">
                    <span>
                      Plan: <span className="font-semibold text-slate-900 tabular-nums">{plan.done}</span> of{" "}
                      <span className="tabular-nums">{plan.target}</span>
                      {!isToday && plan.expected < plan.target && <> · expected <span className="tabular-nums">{plan.expected}</span> by today</>}
                    </span>
                    <span className="font-semibold text-slate-700 tabular-nums">{pct(plan.done / plan.target)}</span>
                  </div>
                  <span className="relative mt-1.5 block h-2 rounded-full bg-slate-200/70">
                    <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, (plan.done / plan.target) * 100)}%`, background: BLUE }} />
                    {!isToday && plan.expected > 0 && plan.expected < plan.target && (
                      <span className="absolute -inset-y-1 w-0.5 rounded-full bg-slate-700" style={{ left: `calc(${(plan.expected / plan.target) * 100}% - 1px)` }} title="Where the plan expects the team today" />
                    )}
                  </span>
                </>
              ) : (
                <p className="text-xs text-slate-500">No bid plan for this period.</p>
              )}
            </div>
            <div className="flex items-center gap-2 text-[13px] text-slate-600">
              <Users className="size-4 text-slate-400" />
              {plan.bidders ? (
                <span>
                  <span className="font-semibold text-slate-900 tabular-nums">{plan.onTrack}</span> of {plan.bidders} bidders {isToday ? "reached today's target" : "on track"}
                </span>
              ) : (
                "No bidders with a plan"
              )}
            </div>
            <div className="flex items-center gap-2 text-[13px] text-slate-600">
              <Target className="size-4 text-slate-400" />
              <span>
                <span className="font-semibold text-slate-900 tabular-nums">{plan.gotInterview}</span> got an interview ({pct(plan.bids ? plan.gotInterview / plan.bids : null)})
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
