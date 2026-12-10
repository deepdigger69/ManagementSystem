import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NAV_ITEMS } from "@/lib/nav";
import { AppShell } from "@/components/app-shell";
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
  const badges: Record<string, number> = { "/users": pendingSignups, "/announcements": unreadAnnouncements };
  const items = NAV_ITEMS.filter((i) =>
    i.ownerOnly ? user.role === "OWNER" : !i.anyOf || i.anyOf.some((p) => user.permissions.has(p)),
  ).map(
    ({ href, label, icon, section }) => ({ href, label, icon, section, badge: badges[href] ?? 0 }),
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
