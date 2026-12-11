import { requirePermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toDateInput } from "@/lib/dates";
import { profileScope, seesAllProfiles } from "@/lib/profile-access";
import { PageHeader } from "@/components/page-header";
import { listBidders } from "@/lib/bidders";
import { canSetPermissions } from "@/lib/roles";
import { ProfilesTable } from "./profiles-table";

export default async function ProfilesPage() {
  const user = await requirePermission("profiles.view", "profiles.viewAll", "profiles.manage");
  const [profiles, bidders] = await Promise.all([
    prisma.profile.findMany({
      where: profileScope(user),
      orderBy: { name: "asc" },
      include: { _count: { select: { bids: true } }, assignments: { select: { userId: true } } },
    }),
    listBidders(),
  ]);
  const bidderIds = new Set(bidders.map((b) => b.id));

  return (
    <>
      <PageHeader
        title="Profiles"
        description={
          seesAllProfiles(user)
            ? "Identities used for bidding, with contacts, skills and resumes."
            : "Profiles assigned to you by an administrator."
        }
      />
      <ProfilesTable
        canManage={user.permissions.has("profiles.manage")}
        canAssign={canSetPermissions(user.role)}
        showBidders={seesAllProfiles(user)}
        bidders={bidders.map((b) => ({ id: b.id, name: b.nickname }))}
        profiles={profiles.map((p) => ({
          id: p.id,
          name: p.name,
          email: p.email,
          phone: p.phone,
          linkedin: p.linkedin,
          github: p.github,
          stack: p.stack,
          address: p.address,
          zipCode: p.zipCode,
          hourlyRate: p.hourlyRate,
          cryptoType: p.cryptoType,
          cryptoAddress: p.cryptoAddress,
          university: p.university,
          notes: p.notes,
          dateOfBirth: toDateInput(p.dateOfBirth),
          resumeName: p.resumeName,
          resumeSize: p.resumeSize,
          bidCount: p._count.bids,
          bidderIds: p.assignments.map((a) => a.userId).filter((id) => bidderIds.has(id)),
        }))}
      />
    </>
  );
}
