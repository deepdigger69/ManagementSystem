"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/** Wait this long after a change before refreshing, so a burst of saves = one refresh. */
const DEBOUNCE_MS = 300;

/** Fired on window after every live refresh; client widgets (e.g. the bell) reload on it. */
export const LIVE_EVENT = "live:change";

/**
 * Sidebar links prefetch whole pages, kept for at most this long (experimental.staleTimes.static
 * in next.config.ts). A page opened from such a copy may miss a change made after it was fetched,
 * so after a recent change the page is re-fetched right after opening.
 */
const PREFETCH_FRESH_MS = 30_000;

/**
 * Keeps the page up to date without F5: listens to /api/live and re-renders
 * the current page with fresh data when anyone saves something.
 * router.refresh() keeps scroll position, open menus and typed form input.
 * Hidden tabs drop the connection (browsers allow only ~6 per site) and
 * catch up when shown again.
 */
export function LiveRefresh() {
  const router = useRouter();
  const pathname = usePathname();
  const lastChangeAt = useRef(0);
  const firstPath = useRef(true);

  // Opened a page (maybe from a prefetched copy) soon after a change: load it fresh.
  useEffect(() => {
    if (firstPath.current) {
      firstPath.current = false;
      return;
    }
    if (Date.now() - lastChangeAt.current < PREFETCH_FRESH_MS) router.refresh();
  }, [pathname, router]);

  useEffect(() => {
    let source: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let wasHidden = false;

    const refresh = () => {
      lastChangeAt.current = Date.now();
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        router.refresh();
        window.dispatchEvent(new Event(LIVE_EVENT));
      }, DEBOUNCE_MS);
    };

    let retry: ReturnType<typeof setTimeout> | null = null;
    let lostConnection = false;

    const connect = () => {
      if (source) return;
      const es = new EventSource("/api/live");
      source = es;
      es.addEventListener("change", refresh);
      // Back after a drop: changes may have been missed meanwhile, so catch up once.
      es.onopen = () => {
        if (lostConnection) refresh();
        lostConnection = false;
      };
      es.onerror = () => {
        lostConnection = true;
        // The browser retries by itself only while readyState is CONNECTING. After an error
        // response (server restarting, 5xx) it gives up for good, so reconnect manually.
        if (es.readyState === EventSource.CLOSED && source === es) {
          source = null;
          if (retry) clearTimeout(retry);
          retry = setTimeout(() => {
            retry = null;
            if (document.visibilityState === "visible") connect();
          }, 5000);
        }
      };
    };
    const disconnect = () => {
      source?.close();
      source = null;
      if (retry) clearTimeout(retry);
      retry = null;
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        connect();
        if (wasHidden) refresh(); // catch up on anything missed while hidden
        wasHidden = false;
      } else {
        wasHidden = true;
        disconnect();
      }
    };

    if (document.visibilityState === "visible") connect();
    else wasHidden = true;
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [router]);

  return null;
}
