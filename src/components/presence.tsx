"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { HEARTBEAT_MS, PRESENCE_DOT, PRESENCE_LABEL, SLEEP_AFTER_MS, type Presence } from "@/lib/presence";

const PresenceContext = createContext<Presence>("active");

/** The signed-in user's own status, as this tab sees it. */
export function useOwnPresence() {
  return useContext(PresenceContext);
}

const ACTIVITY_EVENTS = ["mousemove", "mousedown", "keydown", "wheel", "touchstart", "scroll"] as const;

/**
 * Watches for activity in this tab and reports it to the server:
 * a heartbeat every minute, and right away when the user comes back from Sleep.
 */
export function PresenceTracker({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Presence>("active");
  const lastActivity = useRef(0);
  const lastBeat = useRef(0);

  useEffect(() => {
    lastActivity.current = Date.now();
    const beat = () => {
      lastBeat.current = Date.now();
      fetch("/api/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idleMs: Date.now() - lastActivity.current }),
        keepalive: true,
      }).catch(() => {});
    };
    const tick = () => {
      const idle = Date.now() - lastActivity.current;
      setStatus(idle > SLEEP_AFTER_MS ? "sleep" : "active");
      if (Date.now() - lastBeat.current >= HEARTBEAT_MS) beat();
    };
    const onActivity = () => {
      const wasAsleep = Date.now() - lastActivity.current > SLEEP_AFTER_MS;
      lastActivity.current = Date.now();
      if (wasAsleep) {
        setStatus("active");
        beat();
      }
    };
    const onVisible = () => document.visibilityState === "visible" && onActivity();

    beat();
    const timer = setInterval(tick, 15_000);
    for (const e of ACTIVITY_EVENTS) window.addEventListener(e, onActivity, { passive: true, capture: true });
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      for (const e of ACTIVITY_EVENTS) window.removeEventListener(e, onActivity, { capture: true });
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return <PresenceContext.Provider value={status}>{children}</PresenceContext.Provider>;
}

/** Small colored dot + label, e.g. "● Active". */
export function PresenceLabel({ status, className = "" }: { status: Presence; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`} data-presence={status}>
      <span className={`size-1.5 rounded-full ${PRESENCE_DOT[status]}`} aria-hidden />
      {PRESENCE_LABEL[status]}
    </span>
  );
}
