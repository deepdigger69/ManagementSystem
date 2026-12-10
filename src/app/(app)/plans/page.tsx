import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Target, TrendingDown, TrendingUp, Users } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { loadMonth, type PlanSummary } from "@/lib/plan-data";
import { isBidder, listBidders } from "@/lib/bidders";
import { teamToday } from "@/lib/team-time";
import { METRICS, PACE_INFO, type Pace } from "@/lib/plans";
import type { Role } from "@/lib/roles";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { roleLabel } from "@/components/ui/role-badge";
import { CopyLastMonthButton, PlanEditorButton } from "./plan-editor";
import { PlanDetail } from "./plan-detail";
import { Progress } from "./progress";

/** Only what the plan editor needs (keeps the page payload small). */
const editable = (s: PlanSummary) => ({ planId: s.planId, targets: s.targets, workDays: s.workDays, notes: s.notes, overrides: s.overrides });

const PACE_RANK: Record<Pace, number> = { "far-behind": 0, behind: 1, "on-track": 2, ahead: 3, none: 4 };

function parseMonth(v: string, fallback: string) {
  const m = /^(\d{4})-(\d{2})$/.exec(v) ?? /^(\d{4})-(\d{2})/.exec(fallback)!;
  const year = Number(m[1]);
  const month = Math.min(12, Math.max(1, Number(m[2])));
  return { year, month };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const monthKey = (year: number, month: number) => `${year}-${String(month).padStart(2, "0")}`;
const shift = (year: number, month: number, by: number) => {
  const d = new Date(Date.UTC(year, month - 1 + by, 1));
  return monthKey(d.getUTCFullYear(), d.getUTCMonth() + 1);
};

export default async function PlansPage({ searchParams }: PageProps<"/plans">) {
  const me = await requirePermission("plans.view", "plans.manage");
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");

  const { year, month } = parseMonth(str("month"), teamToday());
  const canManage = me.permissions.has("plans.manage");
  const userId = canManage ? str("user") : me.id;
  const label = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const link = (patch: { month?: string; user?: string | null }) => {
    const qs = new URLSearchParams({ month: patch.month ?? monthKey(year, month) });
    const u = patch.user === undefined ? (canManage ? userId : "") : patch.user;
    if (u) qs.set("user", u);
    return `/plans?${qs}`;
  };

  const monthNav = (
    <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
      <Link href={link({ month: shift(year, month, -1) })} className="btn-icon" aria-label="Previous month">
        <ChevronLeft />
      </Link>
      <span className="min-w-32 text-center text-sm font-semibold text-slate-900">{label}</span>
      <Link href={link({ month: shift(year, month, 1) })} className="btn-icon" aria-label="Next month">
        <ChevronRight />
      </Link>
    </div>
  );

  /* ── One person's plan ── */
  if (userId) {
    const person = await prisma.user.findUnique({ where: { id: userId }, include: { employeeTypes: { orderBy: { name: "asc" } } } });
    if (!person) {
      return <EmptyState icon={Users} title="Person not found" description="This account no longer exists." />;
    }
    const isMe = person.id === me.id;
    if (!(await isBidder(person.id))) {
      return (
        <div className="card">
          <EmptyState
            icon={Users}
            title="Plans are for bidders"
            description={isMe ? "You don't bid, so you don't have a plan." : `${person.nickname} doesn't bid, so there's no plan. Callers and administrators don't have plans.`}
          />
        </div>
      );
    }
    const summary = (await loadMonth(year, month, [person.id])).get(person.id)!;

    return (
      <>
        {canManage && (
          <Link href={link({ user: null })} className="mb-3 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900">
            <ArrowLeft className="size-4" /> Team plans
          </Link>
        )}
        <PageHeader
          title={isMe ? "My plan" : `${person.nickname}'s plan`}
          description={`${roleLabel(person.role as Role, person.employeeTypes.map((t) => t.name))} · monthly targets split into weeks and working days`}
          actions={
            <>
              {monthNav}
              {canManage && (
                <PlanEditorButton
                  person={{ id: person.id, name: person.nickname }}
                  year={year}
                  month={month}
                  summary={editable(summary)}
                  variant="primary"
                />
              )}
            </>
          }
        />
        <PlanDetail summary={summary} canManage={canManage} person={{ id: person.id, name: person.nickname }} year={year} month={month} />
      </>
    );
  }

  /* ── Team overview (managers) ── */
  // Plans are for bidders (incl. Bidder & Caller); callers and admins don't have one.
  const people = await listBidders();
  const summaries = await loadMonth(year, month, people.map((p) => p.id));
  const rows = people.map((p) => ({ person: p, s: summaries.get(p.id)! }));
  const planned = rows.filter((r) => r.s.planId);

  const total = (key: "targets" | "actual" | "expected", m: (typeof METRICS)[number]) => planned.reduce((n, r) => n + r.s[key][m], 0);
  const worst = (s: PlanSummary): Pace =>
    METRICS.map((m) => s.pace[m]).sort((a, b) => PACE_RANK[a] - PACE_RANK[b])[0];
  const behind = planned.filter((r) => ["behind", "far-behind"].includes(worst(r.s))).length;

  return (
    <>
      <PageHeader
        title="Plans"
        description="Monthly bid targets for each bidder, split automatically into weekly and daily targets."
        actions={
          <>
            {monthNav}
            <CopyLastMonthButton year={year} month={month} />
          </>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Team bids"
          value={`${total("actual", "bids")} / ${total("targets", "bids")}`}
          icon={Target}
          hint={`Expected by today: ${total("expected", "bids")}`}
        />
        <StatCard
          label="On track or ahead"
          value={planned.length - behind}
          icon={TrendingUp}
          tone="green"
          hint={`of ${planned.length} bidder${planned.length === 1 ? "" : "s"} with a plan`}
        />
        <StatCard label="People with a plan" value={`${planned.length} / ${rows.length}`} icon={Users} tone="violet" hint={label} />
        <StatCard label="Behind plan" value={behind} icon={TrendingDown} tone="amber" hint="Below 95% of today's expected count" />
      </div>

      <div className="card overflow-hidden">
        <div className="card-header">
          <div>
            <h2 className="card-title">Team</h2>
            <p className="card-description">The marker on each bar shows where the person should be by today.</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Person</th>
                <th className="w-[40%]">Bids</th>
                <th>Pace</th>
                <th className="w-0" />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ person, s }) => {
                const pace = PACE_INFO[worst(s)];
                return (
                  <tr key={person.id}>
                    <td>
                      <Link href={link({ user: person.id })} className="flex items-center gap-3">
                        <Avatar name={person.nickname} size="sm" />
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-slate-900 hover:underline">
                            {person.nickname}
                            {person.id === me.id && <span className="font-normal text-slate-400"> (you)</span>}
                          </span>
                          <span className="block truncate text-xs text-slate-500">{roleLabel(person.role as Role, person.employeeTypes.map((t) => t.name))}</span>
                        </span>
                      </Link>
                    </td>
                    {s.planId ? (
                      <>
                        {METRICS.map((m) => (
                          <td key={m}>
                            <Progress actual={s.actual[m]} target={s.targets[m]} expected={s.expected[m]} />
                          </td>
                        ))}
                        <td>
                          <Badge tone={pace.tone} dot>{pace.label}</Badge>
                        </td>
                      </>
                    ) : (
                      <td colSpan={2} className="text-[13px] text-slate-400">
                        No plan for {label} · done so far: {plural(s.actual.bids, "bid")}
                      </td>
                    )}
                    <td>
                      <div className="flex justify-end gap-1">
                        <PlanEditorButton person={{ id: person.id, name: person.nickname }} year={year} month={month} summary={editable(s)} />
                        <Link href={link({ user: person.id })} className="btn-ghost btn-sm">View</Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
