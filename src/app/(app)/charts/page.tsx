import { BarChart3, Briefcase, CalendarCheck, CircleCheck, PartyPopper, Reply, Trophy } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listBidders } from "@/lib/bidders";
import { listAttendees } from "@/lib/attendees";
import { ROUND_KEYS, ROUNDS } from "@/lib/interview-types";
import {
  RANGES,
  RANGE_KEYS,
  bidReach,
  bidSeries,
  funnelOf,
  interviewSeries,
  interviewStats,
  rate,
  resolvePeriod,
  roundStats,
  type BidRow,
  type Period,
  type RangeKey,
  type Scope,
} from "@/lib/analytics";
import { planHistory } from "@/lib/analytics-plan";
import { teamRanks } from "@/lib/team-ranks";
import { rankOf, sortBidders, sortCallers } from "@/lib/ranking";
import { teamToday } from "@/lib/team-time";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs } from "@/components/ui/tabs";
import { ColumnChart, type Series } from "./column-chart";
import { PersonPicker } from "./filters";
import { PlanHistory, PlanSummary } from "./sections";
import { BidderRanking, CallerRanking } from "./ranking";

/** Validated categorical order (blue, orange, aqua, yellow): one color per round, same everywhere on this page. */
const ROUND_COLORS = { RECRUITER: "#257de0", HR: "#f47230", TC: "#00b894", FN: "#f2a600" } as const;
const BAR = "#257de0";

const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);

export default async function AnalyticsPage({ searchParams }: PageProps<"/charts">) {
  const user = await requirePermission("charts.view", "charts.viewAll");
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const rangeKey: RangeKey = RANGE_KEYS.includes(str("range") as RangeKey) ? (str("range") as RangeKey) : "today";
  const viewAll = user.permissions.has("charts.viewAll");

  // Bidders and callers (employees only: admins don't work). Needed for the rankings.
  const [bidders, callers] = await Promise.all([listBidders(), listAttendees()]);
  const people = new Map<string, { id: string; name: string; bids: boolean; calls: boolean }>();
  for (const b of bidders) people.set(b.id, { id: b.id, name: b.nickname, bids: true, calls: false });
  for (const c of callers) {
    const p = people.get(c.id);
    if (p) p.calls = true;
    else people.set(c.id, { id: c.id, name: c.nickname, bids: false, calls: true });
  }
  const picked = viewAll ? people.get(str("person")) : undefined;
  const team = viewAll && !picked;

  // Whose numbers, and which sections.
  const subjectId = picked?.id ?? user.id;
  const showBids = team || (picked ? picked.bids : user.permissions.has("bids.create"));
  const showCalls = team || (picked ? picked.calls : user.permissions.has("interviews.attend"));
  const scope: Scope = team ? { bidderIds: null, callerIds: null } : { bidderIds: showBids ? [subjectId] : [], callerIds: showCalls ? [subjectId] : [] };

  const period = await resolvePeriod(rangeKey);
  const today = teamToday();
  const isToday = rangeKey === "today";
  const past = period.to < today;
  const now = new Date();

  // The whole team's numbers feed the rankings; one person's are a slice of them.
  const [{ teamBids, teamIvs, planAll, bidderRanks, callerRanks, anyPlan }, offers, upcoming] = await Promise.all([
    teamRanks(period, now),
    countOffers(period, scope, showBids, showCalls),
    showCalls
      ? prisma.interview.count({
          where: {
            scheduledAt: { gt: now },
            result: { notIn: ["CANCELLED", "RESCHEDULED"] },
            ...(scope.callerIds ? { ownerId: { in: scope.callerIds } } : {}),
          },
        })
      : 0,
  ]);
  const bids = !showBids ? [] : scope.bidderIds ? teamBids.filter((b) => scope.bidderIds!.includes(b.bidderId)) : teamBids;
  const interviews = !showCalls ? [] : scope.callerIds ? teamIvs.filter((i) => i.ownerId && scope.callerIds!.includes(i.ownerId)) : teamIvs;

  const planRows = team ? planAll : planAll.filter((r) => r.id === subjectId);
  const myBidRank = !team && showBids ? rankOf(sortBidders(bidderRanks, anyPlan ? "plan" : "bids"), subjectId) : null;
  const myCallRank = !team && showCalls ? rankOf(sortCallers(callerRanks, "passed"), subjectId) : null;

  // Plans belong to bidders only: shown when looking at one bidder, never for admins (team view) or callers.
  const showPlan = !team && showBids;
  const history =
    showPlan && ["month", "lastMonth", "year", "all"].includes(rangeKey)
      ? await planHistory(planRows.map((r) => ({ id: r.id, name: r.name })))
      : null;

  const funnel = funnelOf(bids);
  const ivStats = interviewStats(interviews, now);
  const got = funnel[1].count;
  const subject = picked ? picked.name : team ? "the team" : "you";
  const periodLabel =
    isToday
      ? new Date(`${today}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })
      : RANGES[rangeKey];

  const href = (changes: Record<string, string | null>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string") q.set(k, v);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) q.delete(k);
      else q.set(k, v);
    }
    const out = q.toString();
    return `/charts${out ? `?${out}` : ""}`;
  };
  const todayTarget = planRows.reduce((a, r) => a + (r.hasPlan ? r.target : 0), 0);

  return (
    <>
      <PageHeader
        title="Analytics"
        description={
          team
            ? "How the team is doing: bids against the plan, interviews, offers and rankings."
            : picked
              ? `${picked.name}'s results: ${[picked.bids && "bids and plan", picked.calls && "interviews"].filter(Boolean).join(", ")}.`
              : "Your results."
        }
        actions={
          viewAll ? (
            <PersonPicker
              person={picked?.id ?? ""}
              people={[...people.values()]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((p) => ({ id: p.id, name: p.name, kind: p.bids && p.calls ? "Bidder & Caller" : p.bids ? "Bidder" : "Caller" }))}
            />
          ) : undefined
        }
      />
      <Tabs current={rangeKey} tabs={RANGE_KEYS.map((k) => ({ key: k, label: RANGES[k], href: href({ range: k === "today" ? null : k }) }))} />

      {!showBids && !showCalls ? (
        <div className="card">
          <EmptyState icon={BarChart3} title="Nothing to show" description="Statistics are for people who bid or take interviews." />
        </div>
      ) : (
        <div className="space-y-6">
          {(myBidRank || myCallRank) && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-amber-200 bg-amber-50/60 px-5 py-3 text-sm" data-my-rank>
              <Trophy className="size-4 text-amber-600" />
              {myBidRank && (
                <span>
                  <span className="font-semibold text-slate-900">#{myBidRank}</span>
                  <span className="text-slate-600"> of {bidders.length} bidders</span>
                  <span className="text-slate-400"> · by {anyPlan ? "plan %" : "bids"}</span>
                </span>
              )}
              {myCallRank && (
                <span>
                  <span className="font-semibold text-slate-900">#{myCallRank}</span>
                  <span className="text-slate-600"> of {callers.length} callers</span>
                  <span className="text-slate-400"> · by interviews passed</span>
                </span>
              )}
            </div>
          )}

          <div className={`grid gap-4 sm:grid-cols-2 ${showBids && showCalls ? "xl:grid-cols-5" : "xl:grid-cols-3"}`}>
            {showBids && (
              <>
                <StatCard
                  label={isToday ? "Bids today" : "Bids"}
                  value={bids.length}
                  icon={Briefcase}
                  hint={isToday ? (showPlan ? (todayTarget ? `Today's target: ${todayTarget}` : "No target today") : "Made today") : perDay(bids.length, period)}
                />
                <StatCard
                  label="Got an interview"
                  value={pct(rate(got, bids.length))}
                  icon={Reply}
                  tone="violet"
                  hint={`${got} of ${bids.length} bids reached the recruiter round`}
                />
              </>
            )}
            {showCalls && (
              <>
                <StatCard
                  label={isToday ? "Interviews today" : "Interviews held"}
                  value={isToday ? ivStats.held + ivStats.upcoming : ivStats.held}
                  icon={CalendarCheck}
                  tone="amber"
                  hint={isToday ? `${ivStats.held} done · ${ivStats.upcoming} to go` : upcoming ? `${upcoming} coming up` : "Nothing scheduled ahead"}
                />
                <StatCard
                  label="Pass rate"
                  value={pct(ivStats.passRate)}
                  icon={CircleCheck}
                  tone="green"
                  hint={`${ivStats.passed} passed · ${ivStats.failed} failed${ivStats.awaiting ? ` · ${ivStats.awaiting} without a result` : ""}`}
                />
              </>
            )}
            <StatCard label={isToday ? "Offers today" : "Offers"} value={offers} icon={PartyPopper} tone="violet" hint={isToday ? (offers ? "🎉 Congratulations" : "None yet") : "Received in this period"} />
          </div>

          {showPlan && (
            <PlanSummary
              periodLabel={periodLabel}
              isToday={isToday}
              past={past}
              rows={planRows}
              single={!team}
              rank={myBidRank && anyPlan ? { place: myBidRank, of: bidders.length } : null}
            />
          )}

          {team && (
            <div className="grid gap-6 2xl:grid-cols-2">
              <BidderRanking rows={bidderRanks} withPlan={anyPlan} personHref={href({ person: "__ID__" })} meId={user.id} />
              <CallerRanking rows={callerRanks} personHref={href({ person: "__ID__" })} meId={user.id} />
            </div>
          )}

          {!isToday && (
            <>
              <div className={`grid gap-6 ${showBids && showCalls ? "xl:grid-cols-2" : ""}`}>
                {showBids && (
                  <Card title="Bids" description={`Bids made by ${subject}, per ${period.bucket}.`}>
                    <ColumnChart data={bidSeries(period, bids)} series={[{ name: "Bids", color: BAR }]} bucket={period.bucket} unit="bids" />
                  </Card>
                )}
                {showCalls && (
                  <Card title="Interviews" description={`Interviews ${team ? "taken by the team" : picked ? `${picked.name} took` : "you took"}, by round.`}>
                    <ColumnChart
                      data={interviewSeries(period, interviews)}
                      series={ROUND_KEYS.map((r): Series => ({ name: ROUNDS[r].short, color: ROUND_COLORS[r] }))}
                      bucket={period.bucket}
                      unit="interviews"
                    />
                  </Card>
                )}
              </div>

              <div className={`grid gap-6 ${showBids && showCalls ? "xl:grid-cols-2" : ""}`}>
                {showBids && (
                  <Card title="Funnel" description="Bids made in this period and how far they got. Each step shows the share of the step before.">
                    <Funnel steps={funnel} />
                  </Card>
                )}
                {showCalls && (
                  <Card title="Results by round" description="Interviews that took place, and how many were passed.">
                    <RoundTable rows={roundStats(interviews, now)} />
                  </Card>
                )}
              </div>

              {team && <ProfileBoard bids={bids} />}
            </>
          )}

          {history && history.rows.some((r) => r.cells.some(Boolean)) && <PlanHistory months={history.months} rows={history.rows} />}
        </div>
      )}
    </>
  );
}

function perDay(n: number, p: Period) {
  const days = Math.round((Date.parse(p.to) - Date.parse(p.from)) / 86400000) + 1;
  const daily = n / days;
  if (daily >= 0.95 || days < 7) return `${daily.toFixed(1)} per day on average`;
  return `${(daily * 7).toFixed(1)} per week on average`;
}

/** Offers received (offer date) in the period: on the person's bids, or on bids where they took an interview. */
async function countOffers(p: Period, scope: Scope, bids: boolean, calls: boolean) {
  const offeredAt = { gte: new Date(`${p.from}T00:00:00Z`), lte: new Date(`${p.to}T00:00:00Z`) };
  if (!scope.bidderIds && !scope.callerIds) return prisma.offer.count({ where: { offeredAt } });
  const or = [
    ...(bids && scope.bidderIds ? [{ bidderId: { in: scope.bidderIds } }] : []),
    ...(calls && scope.callerIds ? [{ interviews: { some: { ownerId: { in: scope.callerIds } } } }] : []),
  ];
  if (!or.length) return 0;
  return prisma.offer.count({ where: { offeredAt, bid: { OR: or } } });
}

function Card({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">{title}</h2>
          <p className="card-description">{description}</p>
        </div>
      </div>
      <div className="px-6 pt-2 pb-6">{children}</div>
    </section>
  );
}

function Funnel({ steps }: { steps: { stage: string; label: string; count: number }[] }) {
  const max = Math.max(1, steps[0].count);
  return (
    <ol className="space-y-2.5">
      {steps.map((s, i) => {
        const prev = i ? steps[i - 1].count : null;
        const conv = prev === null ? null : rate(s.count, prev);
        return (
          <li key={s.stage} className="group grid grid-cols-[84px_1fr_88px] items-center gap-3 text-[13px]" title={`${s.label}: ${s.count}`}>
            <span className="font-medium text-slate-700">{s.label}</span>
            <span className="relative h-6 rounded-md bg-slate-50">
              <span
                className="absolute inset-y-0 left-0 rounded-md transition-opacity group-hover:opacity-85"
                style={{ width: `${(s.count / max) * 100}%`, minWidth: s.count ? 4 : 0, background: BAR }}
              />
            </span>
            <span className="text-right tabular-nums">
              <span className="font-semibold text-slate-900">{s.count}</span>
              {conv !== null && <span className="ml-1.5 text-xs text-slate-500">{pct(conv)}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function RoundTable({ rows }: { rows: ReturnType<typeof roundStats> }) {
  return (
    <table className="w-full text-[13px]">
      <thead className="text-xs text-slate-500">
        <tr>
          <th className="py-2 text-left font-medium">Round</th>
          <th className="py-2 text-right font-medium">Held</th>
          <th className="py-2 text-right font-medium">Passed</th>
          <th className="py-2 text-right font-medium">Failed</th>
          <th className="w-[38%] py-2 pl-4 text-left font-medium">Pass rate</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {rows.map((r) => (
          <tr key={r.round}>
            <td className="py-2.5">
              <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                <span className="size-2.5 rounded-sm" style={{ background: ROUND_COLORS[r.round] }} />
                {r.label}
              </span>
            </td>
            <td className="py-2.5 text-right tabular-nums">{r.held}</td>
            <td className="py-2.5 text-right tabular-nums">{r.passed}</td>
            <td className="py-2.5 text-right tabular-nums">{r.failed}</td>
            <td className="py-2.5 pl-4">
              <RateBar value={r.passRate} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RateBar({ value }: { value: number | null }) {
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
        {value !== null && <span className="block h-full rounded-full" style={{ width: `${value * 100}%`, background: BAR }} />}
      </span>
      <span className="w-9 text-right text-xs font-medium text-slate-700 tabular-nums">{pct(value)}</span>
    </span>
  );
}

function MagnitudeCell({ value, max }: { value: number; max: number }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="w-8 text-right font-medium text-slate-900 tabular-nums">{value}</span>
      <span className="h-1.5 flex-1 rounded-full bg-slate-100">
        <span className="block h-full rounded-full" style={{ width: `${max ? (value / max) * 100 : 0}%`, background: BAR }} />
      </span>
    </span>
  );
}

/** Which profiles get answers (team view). */
async function ProfileBoard({ bids }: { bids: BidRow[] }) {
  const byProfile = new Map<string, { id: string; name: string; bids: number; got: number; offers: number }>();
  for (const b of bids) {
    const reach = bidReach(b);
    const pid = b.profileId ?? "";
    const pr = byProfile.get(pid) ?? { id: pid, name: "", bids: 0, got: 0, offers: 0 };
    pr.bids++;
    if (reach >= 1) pr.got++;
    if (reach >= 5) pr.offers++;
    byProfile.set(pid, pr);
  }
  const names = await prisma.profile.findMany({ where: { id: { in: [...byProfile.keys()].filter(Boolean) } }, select: { id: true, name: true, stack: true } });
  for (const p of byProfile.values()) p.name = names.find((n) => n.id === p.id)?.name ?? "No profile";
  const rows = [...byProfile.values()].sort((a, b) => b.bids - a.bids);
  const max = Math.max(0, ...rows.map((r) => r.bids));
  return (
    <Board title="Profiles" description="Which profiles get answers. Bids made in this period.">
      <thead>
        <tr>
          <th>Profile</th>
          <th className="w-[34%]">Bids</th>
          <th className="text-right!">Got interview</th>
          <th className="text-right!">Offers</th>
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 && <EmptyRow cols={4} text="No bids in this period" />}
        {rows.map((r) => (
          <tr key={r.id || "none"}>
            <td className={r.id ? "font-medium text-slate-800" : "text-slate-400"}>
              {r.name}
              {r.id && names.find((n) => n.id === r.id)?.stack && (
                <div className="text-xs font-normal text-slate-500">{names.find((n) => n.id === r.id)!.stack}</div>
              )}
            </td>
            <td>
              <MagnitudeCell value={r.bids} max={max} />
            </td>
            <td className="text-right tabular-nums">
              {r.got} <span className="text-xs text-slate-400">{pct(rate(r.got, r.bids))}</span>
            </td>
            <td className="text-right tabular-nums">{r.offers}</td>
          </tr>
        ))}
      </tbody>
    </Board>
  );
}

function Board({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="card overflow-hidden">
      <div className="card-header">
        <div>
          <h2 className="card-title">{title}</h2>
          <p className="card-description">{description}</p>
        </div>
      </div>
      <table className="data-table">{children}</table>
    </section>
  );
}

function EmptyRow({ cols, text }: { cols: number; text: string }) {
  return (
    <tr>
      <td colSpan={cols} className="py-8 text-center text-slate-400">
        {text}
      </td>
    </tr>
  );
}

