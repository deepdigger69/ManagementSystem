/** Query parameters that only track where a click came from; ignored when comparing job links. */
const TRACKING_PARAMS = new Set([
  "ref",
  "refid",
  "src",
  "source",
  "trk",
  "trkinfo",
  "trackingid",
  "lipi",
  "from",
  "fbclid",
  "gclid",
  "mc_cid",
  "mc_eid",
]);

/** Adds https:// when missing. Returns null for an empty or invalid link. */
export function cleanJobUrl(raw: string | null | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    // "name@site.com" parses as a login on site.com: that's an email, not a link.
    if (url.username || url.password || !url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * Key used to spot the same job posted twice:
 * lower-case host without "www.", path without trailing slash, and the
 * remaining (non-tracking) query parameters in a stable order.
 */
export function jobUrlKey(raw: string | null | undefined): string | null {
  const url = cleanJobUrl(raw);
  if (!url) return null;
  const u = new URL(url);
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const path = u.pathname.replace(/\/+$/, "") || "/";
  const params = [...u.searchParams.entries()]
    .filter(([k]) => !k.toLowerCase().startsWith("utm_") && !TRACKING_PARAMS.has(k.toLowerCase()))
    .sort(([a], [b]) => a.localeCompare(b));
  const query = params.length ? "?" + params.map(([k, v]) => `${k}=${v}`).join("&") : "";
  return `${host}${path}${query}`;
}
