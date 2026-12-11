import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { runReminderSweep } from "@/lib/reminders";

/** The bell polls this: creates due reminders, then returns the latest notifications. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  await runReminderSweep();
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, title: true, body: true, link: true, readAt: true, createdAt: true },
    }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);
  return Response.json({ unread, items }, { headers: { "Cache-Control": "no-store" } });
}

/** Marks notifications as read: { ids: [...] } or { all: true }. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as { ids?: unknown; all?: unknown };
  const ids = Array.isArray(body.ids) ? body.ids.filter((v): v is string => typeof v === "string").slice(0, 100) : [];
  if (!body.all && ids.length === 0) return Response.json({ error: "Nothing to mark" }, { status: 400 });

  await prisma.notification.updateMany({
    where: { userId: user.id, readAt: null, ...(body.all ? {} : { id: { in: ids } }) },
    data: { readAt: new Date() },
  });
  return Response.json({ ok: true });
}

export const dynamic = 'force-static';
