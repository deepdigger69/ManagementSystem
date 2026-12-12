"use client";

import { createContext, useContext, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Send, Trash2, TriangleAlert, Users } from "lucide-react";
import { useFormAction } from "@/lib/use-form-action";
import type { FormState } from "@/lib/form";
import { FormMessage } from "@/components/form-message";

type FormAction = (prev: FormState, formData: FormData) => Promise<FormState>;

const chip =
  "inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1 text-sm text-slate-700 has-checked:border-brand-500 has-checked:bg-brand-50 has-checked:text-brand-800";

export function Composer({ action, types }: { action: FormAction; types: { id: string; name: string }[] }) {
  const [state, onSubmit, pending] = useFormAction(action, { resetOnSuccess: true });
  const [length, setLength] = useState(0);
  // Empty = everyone. Picking a type turns "Everyone" off; picking "Everyone" clears the types.
  const [audience, setAudience] = useState<string[]>([]);
  return (
    <form
      onSubmit={onSubmit}
      onReset={() => {
        setLength(0);
        setAudience([]);
      }}
      className="card mb-6"
      data-composer
    >
      <div className="space-y-3 p-5">
        <input name="title" maxLength={120} placeholder="Title (optional)" className="input" aria-label="Title" />
        <div>
          <textarea
            name="body"
            required
            maxLength={5000}
            rows={4}
            placeholder="Write a message for the team…"
            className="textarea"
            aria-label="Message"
            onChange={(e) => setLength(e.currentTarget.value.length)}
          />
          <p className="mt-1 text-right text-[11px] text-slate-400 tabular-nums">{length} / 5000</p>
        </div>
        <fieldset className="flex flex-wrap items-center gap-2" data-audience-picker>
          <legend className="sr-only">Who is this post for?</legend>
          <span className="mr-1 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600">
            <Users className="size-4" />
            For
          </span>
          <label className={chip}>
            <input
              type="checkbox"
              name="everyone"
              className="sr-only"
              checked={audience.length === 0}
              onChange={() => setAudience([])}
            />
            Everyone
          </label>
          {types.map((t) => (
            <label key={t.id} className={chip}>
              <input
                type="checkbox"
                name="audience"
                value={t.id}
                className="sr-only"
                checked={audience.includes(t.id)}
                onChange={(e) => {
                  const on = e.currentTarget.checked;
                  setAudience((a) => (on ? [...a, t.id] : a.filter((id) => id !== t.id)));
                }}
              />
              {t.name}
            </label>
          ))}
          <span className="text-xs text-slate-400">Admins see every post.</span>
        </fieldset>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-700 has-checked:border-amber-400 has-checked:bg-amber-50 has-checked:text-amber-900">
            <input type="checkbox" name="important" className="size-4 accent-amber-600" />
            <TriangleAlert className="size-4 text-amber-600" />
            Mark as important
          </label>
          <button className="btn-primary ml-auto" disabled={pending}>
            <Send className="size-4" />
            {pending ? "Posting…" : "Post"}
          </button>
        </div>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function DeleteAnnouncement({ id, action }: { id: string; action: (id: string) => Promise<FormState> }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <>
      <button
        type="button"
        className="btn-icon text-slate-400 hover:text-red-600"
        aria-label="Delete announcement"
        title="Delete"
        disabled={pending}
        onClick={() => {
          if (!confirm("Delete this announcement for everyone?")) return;
          start(async () => setError((await action(id))?.error));
        }}
      >
        <Trash2 className="size-4" />
      </button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </>
  );
}

const NewContext = createContext<Set<string>>(new Set());

/**
 * Remembers which posts were unread when the page opened (so they keep their "New" tag),
 * then marks them read, which clears the bell and the sidebar badge.
 */
export function SeenTracker({
  initialNew,
  markRead,
  children,
}: {
  initialNew: string[];
  markRead: () => Promise<void>;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [ids, setIds] = useState(() => new Set(initialNew));
  // Posts that arrive while the page is open (live refresh) are new too: keep their tag and mark them read.
  const [lastNew, setLastNew] = useState(initialNew);
  if (lastNew !== initialNew) {
    setLastNew(initialNew);
    if (initialNew.some((id) => !ids.has(id))) setIds(new Set([...ids, ...initialNew]));
  }
  const handled = useRef(new Set<string>());
  useEffect(() => {
    const fresh = [...ids].filter((id) => !handled.current.has(id));
    if (fresh.length === 0) return;
    fresh.forEach((id) => handled.current.add(id));
    // Refresh so the sidebar badge and the bell drop the count.
    markRead().then(() => router.refresh());
  }, [ids, markRead, router]);
  return <NewContext.Provider value={ids}>{children}</NewContext.Provider>;
}

export function NewTag({ id }: { id: string }) {
  const ids = useContext(NewContext);
  if (!ids.has(id)) return null;
  return (
    <span className="rounded-full bg-brand-600 px-1.5 py-px text-[10.5px] font-semibold text-white" data-new>
      New
    </span>
  );
}
