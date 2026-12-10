/**
 * User presence: Active (working), Sleep (site open, no activity), Passive (not on the site).
 * Every open tab sends a heartbeat each HEARTBEAT_MS with how long the user has been idle.
 */
export type Presence = "active" | "sleep" | "passive";

/** How often an open tab reports. */
export const HEARTBEAT_MS = 60_000;
/** No mouse, keyboard, scroll or click for this long = Sleep. */
export const SLEEP_AFTER_MS = 5 * 60_000;
/** No heartbeat for this long = the site is closed = Passive. Room for throttled background tabs. */
export const PASSIVE_AFTER_MS = 3 * 60_000;

export function presenceOf(
  user: { lastSeenAt: Date | string | null; lastActiveAt: Date | string | null },
  now = Date.now(),
): Presence {
  const seen = user.lastSeenAt ? new Date(user.lastSeenAt).getTime() : 0;
  if (now - seen > PASSIVE_AFTER_MS) return "passive";
  const active = user.lastActiveAt ? new Date(user.lastActiveAt).getTime() : 0;
  return now - active > SLEEP_AFTER_MS ? "sleep" : "active";
}

export const PRESENCE_LABEL: Record<Presence, string> = { active: "Active", sleep: "Sleep", passive: "Passive" };

/** Dot colors: green Active, amber Sleep, gray Passive. */
export const PRESENCE_DOT: Record<Presence, string> = {
  active: "bg-emerald-500",
  sleep: "bg-amber-400",
  passive: "bg-slate-400",
};

/** "now", "4m", "2h", "3d" */
export function shortDuration(ms: number) {
  const m = Math.floor(ms / 60_000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}
