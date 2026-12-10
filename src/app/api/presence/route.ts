import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { HEARTBEAT_MS } from "@/lib/presence";

/** Heartbeat from an open tab: { idleMs } = time since the user's last activity in that tab. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as { idleMs?: unknown };
  const idleMs = typeof body.idleMs === "number" && Number.isFinite(body.idleMs) ? Math.max(0, body.idleMs) : Infinity;
  const now = new Date();

  // Several tabs report separately: keep the most recent activity of any of them.
  await prisma.user.update({ where: { id: user.id }, data: { lastSeenAt: now } });
  if (idleMs < 24 * 60 * 60_000) {
    const activeAt = new Date(now.getTime() - idleMs);
    await prisma.user.updateMany({
      where: { id: user.id, OR: [{ lastActiveAt: null }, { lastActiveAt: { lt: activeAt } }] },
      data: { lastActiveAt: activeAt },
    });
  }
  return Response.json({ ok: true, next: HEARTBEAT_MS }, { headers: { "Cache-Control": "no-store" } });
}
