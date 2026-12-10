/** "12 / 40" with a bar; the dark tick marks where the person should be by today. */
export function Progress({
  actual,
  target,
  expected,
  compact,
  barOnly,
}: {
  actual: number;
  target: number;
  expected?: number;
  compact?: boolean;
  barOnly?: boolean;
}) {
  if (target <= 0) {
    return (
      <span className="text-[13px] text-slate-400">
        {actual} done · no target
      </span>
    );
  }
  const pct = Math.round((actual / target) * 100);
  const width = Math.min(100, pct);
  const behind = expected !== undefined && actual < expected * 0.95;
  const color =
    pct >= 100
      ? "bg-emerald-500"
      : behind
        ? actual < expected! * 0.75
          ? "bg-red-500"
          : "bg-amber-500"
        : "bg-brand-500";
  return (
    <div className="min-w-36">
      {!barOnly && (
        <div className="mb-1 flex items-baseline justify-between gap-2 text-[13px]">
          <span className="font-semibold text-slate-900 tabular-nums">
            {actual}
            <span className="font-normal text-slate-400"> / {target}</span>
          </span>
          {!compact && (
            <span className="text-xs text-slate-500 tabular-nums">{pct}%</span>
          )}
        </div>
      )}
      <div className="relative h-1.5 rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full ${color}`}
          style={{ width: `${width}%` }}
        />
        {expected !== undefined && expected > 0 && expected < target && (
          <span
            className="absolute -top-0.5 h-2.5 w-0.5 rounded-full bg-slate-700"
            style={{ left: `${(expected / target) * 100}%` }}
            title={`Expected by today: ${expected}`}
          />
        )}
      </div>
    </div>
  );
}
