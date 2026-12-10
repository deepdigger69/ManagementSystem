import "server-only";

/**
 * The team's time zone, used to decide which day an interview counts for in plans.
 * Set TEAM_TIME_ZONE (e.g. "America/New_York") in .env; defaults to the server's zone.
 */
export const TEAM_TIME_ZONE = process.env.TEAM_TIME_ZONE || Intl.DateTimeFormat().resolvedOptions().timeZone;

const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: TEAM_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

/** Instant → "YYYY-MM-DD" in the team's time zone. */
export function teamDate(d: Date) {
  return fmt.format(d);
}

export function teamToday() {
  return teamDate(new Date());
}
