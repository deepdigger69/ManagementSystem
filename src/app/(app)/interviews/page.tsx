import { requirePermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canEditInterview, canSeeInterviewDetails, interviewScope, limitedInterviewView } from "@/lib/bid-access";
import { canManageOffer } from "@/lib/offer-access";
import { listAttendees } from "@/lib/attendees";
import { ROUNDS, isRound } from "@/lib/interview-types";
import { roleLabel } from "@/components/ui/role-badge";
import { PageHeader } from "@/components/page-header";
import type { Prisma } from "@/generated/prisma/client";
import type { CalendarItem, CalendarView } from "./types";
import { InterviewCalendar } from "./interview-calendar";

const DAY = 24 * 60 * 60 * 1000;
const VIEWS: CalendarView[] = ["month", "week", "list"];

const include = {
  owner: { select: { nickname: true } },
  createdBy: { select: { nickname: true } },
  bid: {
    select: {
      date: true,
      jobUrl: true,
      status: true,
      bidderId: true,
      profile: { select: { id: true, name: true, stack: true } },
      interviews: { select: { ownerId: true, createdById: true } },
    },
  },
} satisfies Prisma.InterviewInclude;

export default async function InterviewsPage({ searchParams }: PageProps<"/interviews">) {
  const user = await requirePermission("interviews.view", "interviews.viewAll");
  const canOpenBid = user.permissions.has("bids.view") || user.permissions.has("bids.viewAll");
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");

  const view = VIEWS.includes(str("view") as CalendarView) ? (str("view") as CalendarView) : "month";
  const seeAll = user.permissions.has("interviews.viewAll");
  const caller = seeAll ? str("caller") : "";
  const type = isRound(str("type")) ? str("type") : "";
  const scope = interviewScope(user);
  // Callers see other callers' interviews only as busy slots (time, round, caller).
  const limited = limitedInterviewView(user);

  // Interview opened from a notification or a link.
  const openId = str("open");
  const focusRow = openId
    ? await prisma.interview.findFirst({ where: { AND: [{ id: openId }, scope] }, include })
    : null;

  // The browser lays out days in its own time zone, so load a few extra days on each side.
  let date = /^\d{4}-\d{2}-\d{2}$/.test(str("date")) ? str("date") : "";
  if (!date) date = (focusRow?.scheduledAt ?? new Date()).toISOString().slice(0, 10);
  // Assign interviews / leave them open / set job & profile (administrators by default).
  const admin = user.permissions.has("interviews.assign");
  const canTake = user.permissions.has("interviews.attend");
  const anchor = new Date(`${date}T00:00:00Z`);
  const [from, to] =
    view === "week"
      ? [new Date(anchor.getTime() - 8 * DAY), new Date(anchor.getTime() + 9 * DAY)]
      : [
          new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1) - 8 * DAY),
          new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + 1, 1) + 8 * DAY),
        ];

  const filters: Prisma.InterviewWhereInput = {
    AND: [scope, caller ? { ownerId: caller } : {}, isRound(type) ? { type: { in: ROUNDS[type].types } } : {}],
  };
  // A caller's numbers are about their own interviews.
  const statFilters: Prisma.InterviewWhereInput = limited ? { AND: [filters, { ownerId: user.id }] } : filters;
  const now = new Date();

  const [rows, attendees, next24h, upcoming, awaiting, passed, decided, openRows, toBookRows, profiles] = await Promise.all([
    prisma.interview.findMany({
      where: { AND: [filters, { scheduledAt: { gte: from, lt: to } }] },
      include,
      orderBy: { scheduledAt: "asc" },
    }),
    listAttendees(),
    prisma.interview.count({
      where: { AND: [statFilters, { result: "PENDING", scheduledAt: { gte: now, lt: new Date(now.getTime() + DAY) } }] },
    }),
    prisma.interview.count({ where: { AND: [statFilters, { result: "PENDING", scheduledAt: { gte: now } }] } }),
    prisma.interview.count({ where: { AND: [statFilters, { result: "PENDING", scheduledAt: { lt: now } }] } }),
    prisma.interview.count({ where: { AND: [statFilters, { result: "PASSED" }] } }),
    prisma.interview.count({ where: { AND: [statFilters, { result: { in: ["PASSED", "FAILED"] } }] } }),
    // Open: no caller yet. Callers don't see the ones they said "Not for me" to.
    admin || canTake
      ? prisma.interview.findMany({
          where: { AND: [scope, { ownerId: null }, admin ? {} : { skippedBy: { none: { id: user.id } } }] },
          include,
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
    // Calendar link, taken, but no time booked yet.
    prisma.interview.findMany({
      where: {
        AND: [scope, limited ? { ownerId: user.id } : caller ? { ownerId: caller } : { ownerId: { not: null } }, { scheduledAt: null }],
      },
      include,
      orderBy: { createdAt: "asc" },
    }),
    admin ? prisma.profile.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, email: true, stack: true } }) : Promise.resolve([]),
  ]);

  const toItem = (i: (typeof rows)[number]): CalendarItem => {
    const item: CalendarItem = {
    id: i.id,
    type: i.type,
    scheduledAt: i.scheduledAt?.toISOString() ?? null,
    linkType: i.linkType,
    bookingUrl: i.bookingUrl,
    durationMinutes: i.durationMinutes,
    companyName: i.companyName,
    recruiterName: i.recruiterName,
    recruiterEmail: i.recruiterEmail,
    meetingUrl: i.meetingUrl,
    receivedMail: i.receivedMail,
    notes: i.notes,
    result: i.result,
    ownerId: i.ownerId,
    ownerName: i.owner?.nickname ?? null,
    createdByName: i.createdBy?.nickname ?? null,
    bidId: i.bidId,
    bidDate: i.bid ? i.bid.date.toISOString().slice(0, 10) : null,
    jobUrl: i.bid?.jobUrl ?? null,
    bidStatus: i.bid?.status ?? null,
    profileId: i.bid?.profile?.id ?? null,
    profileName: i.bid?.profile?.name ?? null,
    profileStack: i.bid?.profile?.stack ?? null,
    canEdit: canEditInterview(user, i),
    canOffer: !!i.bid && canManageOffer(user, i.bid),
    canOpenBid,
    limited: false,
    };
    if (canSeeInterviewDetails(user, i)) return item;
    // Someone else's interview: keep only when, which round, its status and who takes it.
    return {
      ...item,
      companyName: "Private",
      recruiterName: null,
      recruiterEmail: null,
      meetingUrl: null,
      bookingUrl: null,
      receivedMail: null,
      notes: null,
      createdByName: null,
      bidId: null,
      bidDate: null,
      jobUrl: null,
      bidStatus: null,
      profileId: null,
      profileName: null,
      profileStack: null,
      canEdit: false,
      canOffer: false,
      canOpenBid: false,
      limited: true,
    };
  };

  const attendeeOptions = attendees.map((a) => ({ id: a.id, label: a.nickname, hint: roleLabel(a.role, a.typeNames) }));

  return (
    <>
      <PageHeader
        title="Interviews"
        description={limited && seeAll ? "Your interviews are highlighted. Other callers' interviews show only the time and who takes them." : seeAll ? "Every interview scheduled from the bid sheet." : "Interviews you take, and open ones you can take."}
      />
      <InterviewCalendar
        // Remount when the opened interview changes (e.g. a notification was clicked).
        key={focusRow?.id ?? "none"}
        items={rows.map(toItem)}
        openItems={openRows.map(toItem)}
        toBookItems={toBookRows.map(toItem)}
        canTake={canTake}
        isAdmin={admin}
        profiles={profiles.map((p) => ({ id: p.id, label: p.name, hint: p.email, stack: p.stack }))}
        focus={focusRow ? toItem(focusRow) : null}
        view={view}
        date={date}
        filters={{ caller, type }}
        callers={seeAll ? attendeeOptions : []}
        attendees={attendeeOptions}
        currentUserId={user.id}
        stats={{ next24h, upcoming, awaiting, passRate: decided ? Math.round((passed / decided) * 100) : null }}
      />
    </>
  );
}
