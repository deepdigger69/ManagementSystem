"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Wait this long after a change before refreshing, so a burst of saves = one refresh. */
const DEBOUNCE_MS = 300;

/** Fired on window after every live refresh; client widgets (e.g. the bell) reload on it. */
export const LIVE_EVENT = "live:change";

/**
 * Keeps the page up to date without F5: listens to /api/live and re-renders
 * the current page with fresh data when anyone saves something.
 * router.refresh() keeps scroll position, open menus and typed form input.
 * Hidden tabs drop the connection (browsers allow only ~6 per site) and
 * catch up when shown again.
 */
export function LiveRefresh() {
  const router = useRouter();

  useEffect(() => {
    let source: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let wasHidden = false;

    const refresh = () => {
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
