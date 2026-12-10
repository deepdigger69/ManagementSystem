"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CircleAlert, CircleCheck, TriangleAlert, X } from "lucide-react";

type Tone = "success" | "error" | "warning";
type Toast = { id: number; tone: Tone; message: string };

const STYLES: Record<Tone, { icon: typeof CircleCheck; className: string }> = {
  success: { icon: CircleCheck, className: "text-emerald-600" },
  error: { icon: CircleAlert, className: "text-red-600" },
  warning: { icon: TriangleAlert, className: "text-amber-600" },
};

/** Tiny toast system: `const { toast, toasts } = useToasts()` then render `toasts`. */
export function useToasts() {
  const [items, setItems] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setItems((list) => list.filter((t) => t.id !== id));
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  const toast = useCallback(
    (tone: Tone, message: string) => {
      const id = nextId.current++;
      setItems((list) => [...list.slice(-3), { id, tone, message }]);
      timers.current.set(id, setTimeout(() => dismiss(id), tone === "error" ? 6000 : 3500));
    },
    [dismiss],
  );

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach(clearTimeout);
  }, []);

  const toasts = (
    <div className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-80 flex-col gap-2" aria-live="polite">
      {items.map((t) => {
        const { icon: Icon, className } = STYLES[t.tone];
        return (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-lg shadow-slate-900/10"
          >
            <Icon className={`mt-0.5 size-4 shrink-0 ${className}`} />
            <p className="flex-1 text-slate-700">{t.message}</p>
            <button onClick={() => dismiss(t.id)} className="text-slate-400 hover:text-slate-600" aria-label="Dismiss">
              <X className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );

  return { toast, toasts };
}
