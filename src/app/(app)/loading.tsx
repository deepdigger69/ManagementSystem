/**
 * Shown the moment a sidebar link is clicked, while the next page loads on the server.
 * Next.js prefetches this, so the click responds instantly instead of the old page
 * sitting there until the new one arrives. The sidebar and header stay as they are.
 */
export default function Loading() {
  return (
    <div className="animate-pulse" role="status" aria-label="Loading">
      <div className="mb-8 h-36 rounded-[28px] bg-gradient-to-br from-brand-200/70 via-brand-100/60 to-fuchsia-100/60 sm:h-40" />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl border border-slate-200/70 bg-white/70" />
        ))}
      </div>
      <div className="space-y-3 rounded-2xl border border-slate-200/70 bg-white/70 p-5">
        <div className="h-4 w-1/3 rounded bg-slate-200/80" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-9 rounded-lg bg-slate-100" />
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
