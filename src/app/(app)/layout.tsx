import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NAV_ITEMS } from "@/lib/nav";
import { AppShell, type NavBadge } from "@/components/app-shell";
import { logout } from "@/app/login/actions";
import { roleLabel } from "@/components/ui/role-badge";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // The owner sees how many sign-ups are waiting for approval next to "Users".
  const pendingSignups = user.role === "OWNER" ? await prisma.signupRequest.count({ where: { status: "PENDING" } }) : 0;
  // Unread announcements (their notifications) next to "Announcements".
  const unreadAnnouncements = user.permissions.has("announcements.view")
    ? await prisma.notification.count({ where: { userId: user.id, readAt: null, link: { startsWith: "/announcements" } } })
    : 0;
  // Interviews: open ones waiting for a caller, and the user's own interviews in the next 24 hours.
  const canTake = user.permissions.has("interviews.attend");
  const canAssign = user.permissions.has("interviews.assign");
  const now = new Date();
  const [openInterviews, upcomingInterviews] = await Promise.all([
    canTake || canAssign
      ? prisma.interview.count({
          where: {
            ownerId: null,
            result: "PENDING",
            // Callers don't count the ones they said "Not for me" to.
            ...(canAssign ? {} : { skippedBy: { none: { id: user.id } } }),
          },
        })
      : 0,
    user.permissions.has("interviews.view") || user.permissions.has("interviews.viewAll")
      ? prisma.interview.count({
          where: { ownerId: user.id, result: "PENDING", scheduledAt: { gte: now, lt: new Date(now.getTime() + 24 * 60 * 60_000) } },
        })
      : 0,
  ]);

  const badges: Record<string, NavBadge[]> = {
    "/users": [{ count: pendingSignups, title: `${pendingSignups} waiting for approval` }],
    "/announcements": [{ count: unreadAnnouncements, title: `${unreadAnnouncements} new` }],
    "/interviews": [
      { count: openInterviews, title: `${openInterviews} waiting for a caller`, tone: "warn" },
      { count: upcomingInterviews, title: `${upcomingInterviews} of yours in the next 24 hours` },
    ],
  };
  const items = NAV_ITEMS.filter((i) =>
    i.ownerOnly ? user.role === "OWNER" : !i.anyOf || i.anyOf.some((p) => user.permissions.has(p)),
  ).map(
    ({ href, label, icon, section }) => ({ href, label, icon, section, badges: (badges[href] ?? []).filter((b) => b.count > 0) }),
  );

  return (
    <AppShell
      items={items}
      user={{
        nickname: user.nickname,
        email: user.email,
        roleLabel: roleLabel(user.role, user.typeNames, user.title),
      }}
      logoutAction={logout}
    >
      {children}
    </AppShell>
  );
}
