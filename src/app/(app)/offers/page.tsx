import { CircleCheck, Hourglass, PartyPopper, Wallet } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toDateInput } from "@/lib/dates";
import { offerBidScope, offerScope, canManageOffer } from "@/lib/offer-access";
import { teamToday } from "@/lib/team-time";
import { OFFER_STATUS_KEYS, annualPay, formatPay, type OfferStatusKey } from "@/lib/offer-types";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/ui/stat-card";
import type { Prisma } from "@/generated/prisma/client";
import type { OfferRow } from "./types";
import { MissingOffers, OffersTable } from "./offers-table";

export default async function OffersPage({ searchParams }: PageProps<"/offers">) {
  const user = await requirePermission("offers.view", "offers.viewAll");
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const status = OFFER_STATUS_KEYS.includes(str("status") as OfferStatusKey) ? (str("status") as OfferStatusKey) : null;
  const q = str("q").trim();

  const scope = offerScope(user);
  const where: Prisma.OfferWhereInput = {
    AND: [
      scope,
      status ? { status } : {},
      q ? { OR: [{ companyName: { contains: q } }, { position: { contains: q } }, { location: { contains: q } }] } : {},
    ],
  };

  const [offers, all, missing] = await Promise.all([
    prisma.offer.findMany({
      where,
      orderBy: [{ offeredAt: "desc" }, { createdAt: "desc" }],
      include: {
        bid: {
          include: {
            bidder: { select: { nickname: true } },
            profile: { select: { name: true } },
            interviews: {
              orderBy: { createdAt: "asc" },
              select: { type: true, result: true, ownerId: true, createdById: true, owner: { select: { nickname: true } } },
            },
          },
        },
      },
    }),
    // For the cards: every offer the user can see, ignoring filters.
    prisma.offer.findMany({ where: scope, select: { status: true, offeredAt: true, deadline: true, payAmount: true, payPeriod: true, payCurrency: true } }),
    // Bids marked "Offer" whose details were never recorded.
    prisma.bid.findMany({
      where: { AND: [offerBidScope(user), { status: "OFFER", offer: null }] },
      orderBy: { updatedAt: "desc" },
      include: { bidder: { select: { nickname: true } }, interviews: { select: { ownerId: true, createdById: true } } },
    }),
  ]);

  const today = teamToday();
  const year = today.slice(0, 4);
  const thisYear = all.filter((o) => toDateInput(o.offeredAt).startsWith(year)).length;
  const accepted = all.filter((o) => o.status === "ACCEPTED").length;
  const open = all.filter((o) => o.status === "PENDING" || o.status === "NEGOTIATING");
  const soon = open.filter((o) => o.deadline && toDateInput(o.deadline) <= addDays(today, 3)).length;
  const usd = all.map((o) => (o.payCurrency === "USD" ? annualPay(o.payAmount, o.payPeriod) : null)).filter((v): v is number => v !== null);
  const avg = usd.length ? Math.round(usd.reduce((a, b) => a + b, 0) / usd.length) : null;

  const rows: OfferRow[] = offers.map((o) => {
    const ivs = o.bid.interviews;
    return {
      id: o.id,
      bidId: o.bidId,
      companyName: o.companyName,
      position: o.position ?? undefined,
      employmentType: o.employmentType,
      workMode: o.workMode,
      location: o.location ?? undefined,
      payAmount: o.payAmount,
      payPeriod: o.payPeriod,
      payCurrency: o.payCurrency,
      offeredAt: toDateInput(o.offeredAt),
      deadline: toDateInput(o.deadline) || undefined,
      startDate: toDateInput(o.startDate) || undefined,
      status: o.status,
      notes: o.notes ?? undefined,
      bidderName: o.bid.bidder.nickname,
      callerName: [...ivs].reverse().find((i) => i.owner)?.owner?.nickname ?? null,
      profileName: o.bid.profile?.name ?? null,
      rounds: ivs.map((i) => ({ type: i.type, result: i.result })),
      canEdit: canManageOffer(user, o.bid),
    };
  });

  return (
    <>
      <PageHeader title="Offers" description="Every offer the team received, with pay, dates and the rounds it took." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Offers" value={all.length} icon={PartyPopper} tone="violet" hint={`${thisYear} this year`} />
        <StatCard label="Accepted" value={accepted} icon={CircleCheck} tone="green" hint={all.length ? `${Math.round((accepted / all.length) * 100)}% of offers` : "—"} />
        <StatCard
          label="Waiting for a decision"
          value={open.length}
          icon={Hourglass}
          tone="amber"
          hint={soon ? `${soon} must be answered within 3 days` : "Pending or negotiating"}
        />
        <StatCard
          label="Average pay"
          value={avg === null ? "—" : formatPay(avg, null, "USD")}
          icon={Wallet}
          hint="USD offers, as a yearly amount"
        />
      </div>
      {missing.length > 0 && (
        <MissingOffers
          bids={missing.map((b) => ({ id: b.id, companyName: b.companyName, bidderName: b.bidder.nickname, canEdit: canManageOffer(user, b) }))}
        />
      )}
      <OffersTable rows={rows} today={today} filters={{ status: status ?? "", q }} counts={countBy(all.map((o) => o.status))} />
    </>
  );
}

function addDays(ymd: string, n: number) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function countBy(list: OfferStatusKey[]) {
  const out = Object.fromEntries(OFFER_STATUS_KEYS.map((k) => [k, 0])) as Record<OfferStatusKey, number>;
  for (const s of list) out[s]++;
  return out;
}
