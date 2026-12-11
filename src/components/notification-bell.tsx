"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellRing, CalendarClock, CheckCheck } from "lucide-react";
import { useToasts } from "@/components/ui/toast";
import { LIVE_EVENT } from "@/components/live-refresh";

type Item = { id: string; title: string; body: string | null; link: string | null; readAt: string | null; createdAt: string };

const POLL_MS = 60 * 1000;

function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/**
 * Header bell. Polls the server every minute (which also fires due interview
 * reminders), shows a toast and a desktop notification for new ones.
 */
export function NotificationBell() {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [desktop, setDesktop] = useState<NotificationPermission | "unsupported">("unsupported");
  const seen = useRef<Set<string> | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const { toast, toasts } = useToasts();

  const load = useCallback(async () => {
    const res = await fetch("/api/notifications", { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return;
    const data = (await res.json()) as { unread: number; items: Item[] };
    setItems(data.items);
    setUnread(data.unread);

    // Alert only for notifications that arrived after the page was opened.
    if (seen.current) {
      const fresh = data.items.filter((n) => !n.readAt && !seen.current!.has(n.id));
      for (const n of fresh.slice(0, 3)) {
        toast("warning", n.title);
        if ("Notification" in window && Notification.permission === "granted") {
          const d = new Notification(n.title, { body: n.body ?? undefined, tag: n.id });
          d.onclick = () => {
            window.focus();
            if (n.link) router.push(n.link);
          };
        }
      }
    }
    seen.current = new Set(data.items.map((n) => n.id));
  }, [router, toast]);

  useEffect(() => {
    // Initial load + polling; the first fetch runs in a timeout so no state is set synchronously in the effect.
    const first = setTimeout(load, 0);
    const timer = setInterval(load, POLL_MS);
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    window.addEventListener(LIVE_EVENT, onFocus);
    return () => {
      window.removeEventListener(LIVE_EVENT, onFocus);
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function markRead(body: { ids: string[] } | { all: true }) {
    await fetch("/api/notifications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    load();
  }

  function openItem(n: Item) {
    setOpen(false);
    if (!n.readAt) markRead({ ids: [n.id] });
    if (n.link) router.push(n.link);
  }

  async function enableDesktop() {
    const p = await Notification.requestPermission();
    setDesktop(p);
    if (p === "granted") new Notification("Desktop alerts are on", { body: "You'll be reminded 1 day and 1 hour before each interview." });
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => {
          setOpen((o) => !o);
          setDesktop("Notification" in window ? Notification.permission : "unsupported");
        }}
        className="btn-icon relative"
        aria-label={unread ? `Notifications (${unread} unread)` : "Notifications"}
        aria-expanded={open}
      >
        {unread ? <BellRing /> : <Bell />}
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white ring-2 ring-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[22rem] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg shadow-slate-900/10">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <span className="text-sm font-semibold">Notifications</span>
            {unread > 0 && (
              <button className="flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline" onClick={() => markRead({ all: true })}>
                <CheckCheck className="size-3.5" /> Mark all read
              </button>
            )}
          </div>

          {desktop === "default" && (
            <div className="flex items-center gap-3 border-b border-slate-100 bg-brand-50/50 px-4 py-2.5 text-[13px] text-slate-600">
              <span className="flex-1">Get interview reminders even when this tab is in the background.</span>
              <button className="btn-primary btn-sm shrink-0" onClick={enableDesktop}>Enable</button>
            </div>
          )}

          {items.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-500">
              <Bell className="mx-auto mb-2 size-6 text-slate-300" />
              No notifications yet
            </div>
          ) : (
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <button onClick={() => openItem(n)} className={`flex w-full gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${n.readAt ? "" : "bg-brand-50/30"}`}>
                    <span className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg ${n.readAt ? "bg-slate-100 text-slate-400" : "bg-brand-100 text-brand-700"}`}>
                      <CalendarClock className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm ${n.readAt ? "text-slate-600" : "font-medium text-slate-900"}`}>{n.title}</span>
                      {n.body && <span className="block truncate text-xs text-slate-500">{n.body}</span>}
                      <span className="mt-0.5 block text-[11px] text-slate-400">{timeAgo(n.createdAt)}</span>
                    </span>
                    {!n.readAt && <span className="mt-2 size-2 shrink-0 rounded-full bg-brand-500" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {toasts}
    </div>
  );
}
