import Link from "next/link";
import { ArrowRight, Briefcase, CalendarCheck2, CalendarClock, CalendarX2, TrendingUp } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { bidScope as bidScopeFor, interviewScope as interviewScopeFor, limitedInterviewView } from "@/lib/bid-access";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { LocalTime } from "@/components/local-time";
import { loadEmployeeDashboard } from "./_dashboard/data";
import { GrowTips, HowWeWork, MyRank, MyStatus } from "./_dashboard/employee";
import { TEAM_RANGE_KEYS, loadTeamDashboard, type TeamRange } from "./_dashboard/team";
import { TeamResults } from "./_dashboard/team-view";
import { isAdminRole } from "@/lib/roles";
import { RoundTag } from "@/components/round-tag";

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  const user = await requirePermission("dashboard.view");
  const seeAllBids = user.permissions.has("bids.viewAll");
  const bidScope = bidScopeFor(user);
  // Callers' dashboard lists only their own interviews (others' details are private).
  const interviewScope: Prisma.InterviewWhereInput = limitedInterviewView(user)
    ? { AND: [interviewScopeFor(user), { ownerId: user.id }] }
    : interviewScopeFor(user);

  const now = new Date();
  // Bid dates are stored as UTC midnight (calendar dates).
  const todayUtc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const monthStartUtc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [bidsToday, bidsMonth, interviewsMonth, upcomingCount, upcoming] = await Promise.all([
    prisma.bid.count({ where: { AND: [bidScope, { date: { gte: todayUtc } }] } }),
    prisma.bid.count({ where: { AND: [bidScope, { date: { gte: monthStartUtc } }] } }),
    prisma.interview.count({ where: { AND: [interviewScope, { scheduledAt: { gte: monthStart } }] } }),
    prisma.interview.count({ where: { AND: [interviewScope, { scheduledAt: { gte: now }, result: { not: "CANCELLED" } }] } }),
    prisma.interview.findMany({
      where: { AND: [interviewScope, { scheduledAt: { gte: now }, result: { not: "CANCELLED" } }] },
      orderBy: { scheduledAt: "asc" },
      take: 6,
      include: { owner: { select: { nickname: true } } },
    }),
  ]);

  // Employees who work (bid / take interviews) get their own dashboard.
  const works = user.role === "EMPLOYEE" && (user.permissions.has("bids.create") || user.permissions.has("interviews.attend"));
  const mine = works ? await loadEmployeeDashboard(user) : null;

  const upcomingCard = (
      <div className={`card ${mine || isAdminRole(user.role) ? "" : "mt-6"}`}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Upcoming interviews</h2>
            <p className="card-description">{mine ? (mine.isCaller ? "Your next interviews" : user.permissions.has("interviews.viewAll") ? "Next interviews in the company" : "Next interviews on your bids") : "The next interviews on the calendar"}</p>
          </div>
          <Link href="/interviews" className="btn-ghost btn-sm">
            {mine ? "Calendar" : "View calendar"} <ArrowRight />
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <EmptyState
            icon={CalendarX2}
            title="No upcoming interviews"
            description="When a bid gets an interview, it will show up here automatically."
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {upcoming.filter((i) => !mine || i.ownerId).map((i) => {
              const at = (i.scheduledAt ?? now).toISOString(); // the query only returns booked ones
              return (
                <li key={i.id}>
                  <Link href={`/interviews?open=${i.id}`} className="flex items-center gap-4 px-5 py-3.5 transition hover:bg-slate-50">
                  <div className="w-14 shrink-0 rounded-lg border border-slate-200 text-center">
                    <div className="rounded-t-lg bg-slate-50 py-0.5 text-[10px] font-semibold text-slate-500 uppercase">
                      <LocalTime iso={at} options={{ month: "short" }} />
                    </div>
                    <div className="py-0.5 text-lg font-semibold tabular-nums"><LocalTime iso={at} options={{ day: "numeric" }} /></div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-slate-900">{i.companyName}</div>
                    <div className="text-[13px] text-slate-500">
                      <LocalTime iso={at} options={{ hour: "numeric", minute: "2-digit" }} /> ·{" "}
                      {i.durationMinutes} min{i.recruiterName ? ` · ${i.recruiterName}` : ""}
                    </div>
                  </div>
                  <RoundTag type={i.type} long={!mine} />
                  {!mine && (
                  <div className="hidden items-center gap-2 sm:flex">
                    <Avatar name={i.owner?.nickname ?? "?"} size="sm" />
                    <span className="text-[13px] text-slate-600">{i.owner?.nickname ?? "Open"}</span>
                  </div>
                  )}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
  );

  if (mine) {
    const roles = [mine.isBidder && "Bidder", mine.isCaller && "Caller"].filter(Boolean).join(" & ");
    return (
      <>
        <PageHeader
          title={`${greeting(now.getHours())}, ${user.nickname}`}
          description={`${roles} · Here's how we work, where you stand and how to grow.`}
          actions={
            mine.isBidder ? (
              <Link href="/bids" className="btn-primary">
                <Briefcase /> Open bid sheet
              </Link>
            ) : (
              <Link href="/interviews" className="btn-primary">
                <CalendarClock /> Open interviews
              </Link>
            )
          }
        />
        <div className="space-y-6">
          <HowWeWork process={mine.process} isBidder={mine.isBidder} isCaller={mine.isCaller} />
          <div className="grid gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <MyStatus data={mine} />
            </div>
            <MyRank data={mine} />
          </div>
          <div className="grid gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <GrowTips tips={mine.tips} />
            </div>
            {upcomingCard}
          </div>
        </div>
      </>
    );
  }

  // Owner and admins: the process and the whole team's results.
  if (isAdminRole(user.role)) {
    const sp = await searchParams;
    const range: TeamRange = TEAM_RANGE_KEYS.includes(sp.range as TeamRange) ? (sp.range as TeamRange) : "today";
    const team = await loadTeamDashboard(range);
    return (
      <>
        <PageHeader
          title={`${greeting(now.getHours())}, ${user.nickname}`}
          description="How the team works and how it is doing."
          actions={
            <Link href="/bids" className="btn-primary">
              <Briefcase /> Open bid sheet
            </Link>
          }
        />
        <div className="space-y-6">
          <HowWeWork process={team.process} isBidder={false} isCaller={false} />
          <TeamResults data={team} />
          {upcomingCard}
        </div>
      </>
    );
  }

  const rate = bidsMonth > 0 ? ((interviewsMonth / bidsMonth) * 100).toFixed(1) + "%" : "—";

  return (
    <>
      <PageHeader
        title={`${greeting(now.getHours())}, ${user.nickname}`}
        description={seeAllBids ? "Here's what's happening across your team." : "Here's your activity at a glance."}
        actions={
          <Link href="/bids" className="btn-primary">
            <Briefcase /> Open bid sheet
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Bids today" value={bidsToday} icon={Briefcase} hint="Submitted since midnight" />
        <StatCard label="Bids this month" value={bidsMonth} icon={TrendingUp} tone="violet" hint={now.toLocaleString("en-US", { month: "long", year: "numeric" })} />
        <StatCard label="Interviews this month" value={interviewsMonth} icon={CalendarCheck2} tone="green" hint={`Bid → interview rate ${rate}`} />
        <StatCard label="Upcoming interviews" value={upcomingCount} icon={CalendarClock} tone="amber" hint="Scheduled from now on" />
      </div>

      {upcomingCard}
    </>
  );
}
