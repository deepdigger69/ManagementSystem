import { requirePermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { bidScope } from "@/lib/bid-access";
import { bidRowInclude, toBidRows } from "@/lib/bid-rows";
import { listAttendees } from "@/lib/attendees";
import { parseDateOnly } from "@/lib/dates";
import { BID_STATUS_KEYS, type BidStatusKey } from "@/lib/interview-types";
import { profileScope } from "@/lib/profile-access";
import { roleLabel } from "@/components/ui/role-badge";
import { PageHeader } from "@/components/page-header";
import type { Prisma } from "@/generated/prisma/client";
import { BidSheet } from "./bid-sheet";

const PAGE_SIZE = 100;

export default async function BidsPage({ searchParams }: PageProps<"/bids">) {
  const user = await requirePermission("bids.view", "bids.viewAll");
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");

  const from = parseDateOnly(str("from"));
  const to = parseDateOnly(str("to"));
  const status = BID_STATUS_KEYS.includes(str("status") as BidStatusKey) ? (str("status") as BidStatusKey) : null;
  const seeAll = user.permissions.has("bids.viewAll");
  const bidder = seeAll ? str("bidder") : "";
  const profile = str("profile");
  const q = str("q").trim();
  const page = Math.max(1, Number.parseInt(str("page")) || 1);

  // Filters except status (status counts are shown for every status).
  const base: Prisma.BidWhereInput = {
    AND: [
      bidScope(user),
      from || to ? { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {},
      bidder ? { bidderId: bidder } : {},
      profile === "none" ? { profileId: null } : profile ? { profileId: profile } : {},
      q ? { OR: [{ companyName: { contains: q } }, { jobUrl: { contains: q } }, { notes: { contains: q } }] } : {},
    ],
  };
  const where: Prisma.BidWhereInput = status ? { AND: [base, { status }] } : base;

  const [grouped, total, bids, profiles, bidders, attendees] = await Promise.all([
    prisma.bid.groupBy({ by: ["status"], where: base, _count: { _all: true } }),
    prisma.bid.count({ where }),
    prisma.bid.findMany({
      where,
      include: bidRowInclude,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.profile.findMany({ where: profileScope(user), orderBy: { name: "asc" }, select: { id: true, name: true, email: true, stack: true } }),
    seeAll
      ? prisma.user.findMany({ where: { bids: { some: {} } }, orderBy: { nickname: "asc" }, select: { id: true, nickname: true } })
      : Promise.resolve([]),
    listAttendees(),
  ]);

  const counts = Object.fromEntries(BID_STATUS_KEYS.map((k) => [k, 0])) as Record<BidStatusKey, number>;
  grouped.forEach((g) => (counts[g.status] = g._count._all));

  return (
    <>
      <PageHeader title="Bids" description="Every application the team sends. Click a cell to edit, it saves automatically." />
      <BidSheet
        key={JSON.stringify(sp)}
        rows={await toBidRows(user, bids)}
        total={total}
        page={page}
        pageSize={PAGE_SIZE}
        counts={counts}
        filters={{ from: str("from"), to: str("to"), status: status ?? "", bidder, profile, q }}
        showBidder={seeAll}
        canCreate={user.permissions.has("bids.create")}
        canSchedule={user.permissions.has("bids.status")}
        currentUserId={user.id}
        profiles={profiles.map((p) => ({ id: p.id, label: p.name, hint: p.email, stack: p.stack }))}
        bidders={bidders.map((b) => ({ id: b.id, label: b.nickname }))}
        attendees={attendees.map((a) => ({ id: a.id, label: a.nickname, hint: roleLabel(a.role, a.typeNames) }))}
      />
    </>
  );
}
