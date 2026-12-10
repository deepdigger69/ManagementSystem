import "server-only";
import { prisma } from "@/lib/db";
import { STAGES, funnelOf, interviewStats, loadBids, loadInterviews, rate, resolvePeriod, roundStats, bidReach, type Stage } from "@/lib/analytics";
import { periodPlan, type PeriodPlanRow } from "@/lib/analytics-plan";
import { rankOf, sortBidders, sortCallers } from "@/lib/ranking";
import { teamRanks } from "@/lib/team-ranks";
import { teamToday } from "@/lib/team-time";
import { ROUNDS, type RoundKey } from "@/lib/interview-types";

const EVERYONE = { bidderIds: null, callerIds: null };
/** Own numbers are compared with the team only once there is enough of them. */
const MIN_BIDS = 10;
const MIN_HELD = 3;

export type Tip = {
  kind: "action" | "improve" | "good" | "habit";
  title: string;
  detail: string;
  /** "You 8% · Team 12%" */
  compare?: { you: string; team: string };
  href?: string;
  cta?: string;
};

export type RankInfo = {
  place: number;
  of: number;
  by: string;
  /** What it takes to move up one place (null when first). */
  gap: string | null;
};

const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export async function loadEmployeeDashboard(user: { id: string; permissions: Set<string> }) {
  const isBidder = user.permissions.has("bids.create");
  const isCaller = user.permissions.has("interviews.attend");
  const now = new Date();
  const today = teamToday();
  const [month, quarter] = await Promise.all([resolvePeriod("month"), resolvePeriod("90d")]);

  const [ranks, qBids, qIvs] = await Promise.all([teamRanks(month, now), loadBids(quarter, EVERYONE), loadInterviews(quarter, EVERYONE)]);

  /* ----- The process: how far bids get (team, last 90 days) ----- */
  const teamFunnel = funnelOf(qBids);
  const myQBids = qBids.filter((b) => b.bidderId === user.id);
  const myFunnel = isBidder ? funnelOf(myQBids) : null;
  const teamRounds = roundStats(qIvs, now);
  const myQIvs = qIvs.filter((i) => i.ownerId === user.id);
  const myRounds = isCaller ? roundStats(myQIvs, now) : null;
  const stageRate = Object.fromEntries(
    STAGES.map((s, i) => [s, i === 0 ? null : rate(teamFunnel[i].count, teamFunnel[i - 1].count)]),
  ) as Record<Stage, number | null>;

  /* ----- Plan (bidders) ----- */
  let todayPlan: PeriodPlanRow | null = null;
  let monthPlan: PeriodPlanRow | null = null;
  if (isBidder) {
    // The whole month's target (the ranking only counts up to today).
    const [yy, mm] = today.split("-").map(Number);
    const monthEnd = new Date(Date.UTC(yy, mm, 0)).toISOString().slice(0, 10);
    const mine = ranks.teamBids.filter((b) => b.bidderId === user.id);
    const doneToday = mine.filter((b) => b.date.toISOString().slice(0, 10) === today).length;
    const me = [{ id: user.id, name: "" }];
    [[todayPlan], [monthPlan]] = await Promise.all([
      periodPlan(today, today, me, new Map([[user.id, doneToday]])),
      periodPlan(month.from, monthEnd, me, new Map([[user.id, mine.length]])),
    ]);
  }

  /* ----- Caller to-dos ----- */
  const [awaiting, openToTake, toBook, todayIvs] = isCaller
    ? await Promise.all([
        prisma.interview.count({ where: { ownerId: user.id, result: "PENDING", scheduledAt: { lt: new Date(now.getTime() - 30 * 60_000) } } }),
        prisma.interview.count({ where: { ownerId: null, result: "PENDING", skippedBy: { none: { id: user.id } } } }),
        prisma.interview.count({ where: { ownerId: user.id, scheduledAt: null, result: "PENDING" } }),
        Promise.resolve(ranks.teamIvs.filter((i) => i.ownerId === user.id && i.day === today && i.result !== "CANCELLED" && i.result !== "RESCHEDULED")),
      ])
    : [0, 0, 0, []];
  const myMonthIvs = interviewStats(
    ranks.teamIvs.filter((i) => i.ownerId === user.id),
    now,
  );

  /* ----- Rank (this month) ----- */
  let bidRank: RankInfo | null = null;
  if (isBidder) {
    const by = ranks.anyPlan ? "plan" : "bids";
    const sorted = sortBidders(ranks.bidderRanks, by);
    const place = rankOf(sorted, user.id);
    if (place) {
      const me = sorted[place - 1];
      const ahead = place > 1 ? sorted[place - 2] : null;
      let gap: string | null = null;
      if (ahead) {
        if (by === "plan" && me.target) {
          const need = Math.max(1, Math.ceil((ahead.planRate ?? 0) * me.target) - me.bids + (ahead.planRate === me.planRate ? 1 : 0));
          gap = `${plural(need, "more bid")} to move up to #${place - 1}`;
        } else {
          gap = `${plural(Math.max(1, ahead.bids - me.bids + 1), "more bid")} to move up to #${place - 1}`;
        }
      }
      bidRank = { place, of: sorted.length, by: by === "plan" ? "plan %" : "bids", gap };
    }
  }
  let callRank: RankInfo | null = null;
  if (isCaller) {
    const sorted = sortCallers(ranks.callerRanks, "passed");
    const place = rankOf(sorted, user.id);
    if (place) {
      const me = sorted[place - 1];
      const ahead = place > 1 ? sorted[place - 2] : null;
      callRank = {
        place,
        of: sorted.length,
        by: "interviews passed",
        gap: ahead ? `${plural(Math.max(1, ahead.passed - me.passed + 1), "more passed interview")} to move up to #${place - 1}` : null,
      };
    }
  }

  /* ----- How to grow ----- */
  const tips: Tip[] = [];
  if (isBidder) {
    if (todayPlan?.hasPlan && todayPlan.target > todayPlan.done) {
      tips.push({
        kind: "action",
        title: `${plural(todayPlan.target - todayPlan.done, "bid")} left for today`,
        detail: "Finish today's target first: steady daily bids keep interviews coming every week.",
        href: "/bids",
        cta: "Open bid sheet",
      });
    }
    if (monthPlan?.hasPlan && monthPlan.target > 0) {
      const behind = monthPlan.expected - monthPlan.done;
      if (["behind", "far-behind"].includes(monthPlan.status) && behind > 0) {
        tips.push({
          kind: "action",
          title: `${plural(behind, "bid")} behind this month's plan`,
          detail: "Add a few extra bids each day this week to get back on pace before the month ends.",
        });
      } else if (["ahead", "completed"].includes(monthPlan.status)) {
        tips.push({ kind: "good", title: monthPlan.status === "completed" ? "Monthly plan completed" : "Ahead of your plan", detail: "Great pace. Use the extra time to make every bid a strong match." });
      }
    }
    const myReply = rate(myFunnel![1].count, myFunnel![0].count);
    const teamReply = rate(teamFunnel[1].count, teamFunnel[0].count);
    if (myQBids.length >= MIN_BIDS && myReply !== null && teamReply !== null) {
      const compare = { you: pct(myReply), team: pct(teamReply) };
      if (myReply + 0.02 < teamReply) {
        tips.push({
          kind: "improve",
          title: "Get more replies from your bids",
          detail: "Pick the profile whose stack matches the job, apply soon after the job is posted, and skip jobs that don't fit.",
          compare,
        });
      } else {
        tips.push({ kind: "good", title: "Your bids get replies", detail: "Your bid → interview rate is at or above the team. Keep choosing jobs the same way.", compare });
      }
    }
    // Which of my profiles gets answers.
    const byProfile = new Map<string, { bids: number; got: number }>();
    for (const b of myQBids) {
      if (!b.profileId) continue;
      const p = byProfile.get(b.profileId) ?? { bids: 0, got: 0 };
      p.bids++;
      if (bidReach(b) >= 1) p.got++;
      byProfile.set(b.profileId, p);
    }
    const best = [...byProfile.entries()].filter(([, p]) => p.bids >= 5 && p.got > 0).sort((a, b) => b[1].got / b[1].bids - a[1].got / a[1].bids)[0];
    if (best) {
      const prof = await prisma.profile.findUnique({ where: { id: best[0] }, select: { name: true, stack: true } });
      if (prof) {
        tips.push({
          kind: "habit",
          title: `${prof.name} gets you the most interviews`,
          detail: `${pct(best[1].got / best[1].bids)} of your bids with this profile${prof.stack ? ` (${prof.stack})` : ""} got an interview. Look for more jobs that fit it.`,
        });
      }
    }
  }
  if (isCaller) {
    if (awaiting > 0) {
      tips.push({
        kind: "action",
        title: `Record ${plural(awaiting, "result")}`,
        detail: "Past interviews still have no result. The next round can only be scheduled once you record it.",
        href: "/interviews",
        cta: "Open interviews",
      });
    }
    if (toBook > 0) {
      tips.push({ kind: "action", title: `Book ${plural(toBook, "interview")}`, detail: "Use the calendar link to pick a time, then fill in the booked time.", href: "/interviews", cta: "Book now" });
    }
    if (openToTake > 0) {
      tips.push({
        kind: "action",
        title: `${plural(openToTake, "open interview")} waiting for a caller`,
        detail: "Take the ones that fit your stack: more interviews mean more chances to pass and get offers.",
        href: "/interviews#open",
        cta: "See open interviews",
      });
    }
    // Weakest round compared with the team.
    const weak = myRounds!
      .map((r, i) => ({ r, team: teamRounds[i] }))
      .filter(({ r, team }) => r.passed + r.failed >= MIN_HELD && r.passRate !== null && team.passRate !== null && r.passRate + 0.1 < team.passRate)
      .sort((a, b) => a.r.passRate! - a.team.passRate! - (b.r.passRate! - b.team.passRate!))[0];
    if (weak) {
      tips.push({
        kind: "improve",
        title: `Pass more ${ROUNDS[weak.r.round].label} rounds`,
        detail: ROUND_ADVICE[weak.r.round],
        compare: { you: pct(weak.r.passRate), team: pct(weak.team.passRate) },
      });
    }
    const mine = interviewStats(myQIvs, now);
    const team = interviewStats(qIvs, now);
    if (!weak && mine.passed + mine.failed >= MIN_HELD && mine.passRate !== null && team.passRate !== null && mine.passRate >= team.passRate) {
      tips.push({ kind: "good", title: "Strong pass rate", detail: "You pass as many interviews as the team or more. Keep preparing the same way.", compare: { you: pct(mine.passRate), team: pct(team.passRate) } });
    }
    if (mine.noShow > 0) {
      tips.push({ kind: "habit", title: "Avoid no-shows", detail: "Check the meeting link the day before and join 5 minutes early." });
    }
  }
  // Always end with a good habit when the list is short.
  if (tips.length < 3) {
    tips.push(
      isCaller
        ? { kind: "habit", title: "Prepare before each call", detail: "Open the job link and the profile: know the stack, the company and the story you'll tell." }
        : { kind: "habit", title: "Quality and volume together", detail: "The more good-fit bids you send, the more interviews the team gets. Fit matters as much as count." },
    );
  }

  return {
    isBidder,
    isCaller,
    process: { teamFunnel, myFunnel, teamRounds, myRounds, stageRate, bids90: qBids.length },
    plan: { today: todayPlan, month: monthPlan },
    calls: { awaiting, openToTake, toBook, today: todayIvs.length, todayDone: todayIvs.filter((i) => i.scheduledAt <= now).length, month: myMonthIvs },
    rank: { bids: bidRank, calls: callRank },
    tips: tips.slice(0, 5),
  };
}

export type EmployeeDashboard = Awaited<ReturnType<typeof loadEmployeeDashboard>>;

const ROUND_ADVICE: Record<RoundKey, string> = {
  RECRUITER: "Know the profile's story by heart: experience, why this company, salary range and availability.",
  HR: "Prepare short stories for behavioral questions (situation, action, result) and questions about the team.",
  TC: "Read the job's stack before the call and practice the core topics: coding, system design, past projects.",
  FN: "Be clear and confident about start date and expectations, and ask thoughtful questions about the role.",
};
