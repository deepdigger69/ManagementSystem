"use client";

import { useEffect, useRef, useState } from "react";
import { BarChart3, Table2 } from "lucide-react";

export type Series = { name: string; color: string };
export type Point = { key: string; values: number[] };
type Bucket = "day" | "week" | "month";

const INK = { primary: "#0f172a", secondary: "#64748b", grid: "#eef0f3", axis: "#cbd5e1" };
const PAD = { top: 8, right: 8, bottom: 24, left: 32 };

/** Round axis maximum and 3–5 ticks: 0, 5, 10… */
function niceTicks(max: number) {
  if (max <= 0) return [0, 1];
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  // Counts: whole-number steps only.
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw);
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}

const d = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
function tickLabel(key: string, bucket: Bucket) {
  const opts: Intl.DateTimeFormatOptions =
    bucket === "month" ? { month: "short", timeZone: "UTC" } : { month: "short", day: "numeric", timeZone: "UTC" };
  return d(key).toLocaleDateString("en-US", opts);
}
export function bucketTitle(key: string, bucket: Bucket) {
  if (bucket === "month") return d(key).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const day = d(key).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  return bucket === "week" ? `Week of ${day}` : day;
}

/** Bar top with 4px rounded corners, flat on the baseline. */
function barPath(x: number, y: number, w: number, h: number, round: boolean) {
  const r = round ? Math.min(4, w / 2, h) : 0;
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/**
 * Columns over time, one series or stacked. Hover a column for the numbers;
 * "Table" shows the same data as a table.
 */
export function ColumnChart({
  data,
  series,
  bucket,
  height = 220,
  unit,
}: {
  data: Point[];
  series: Series[];
  bucket: Bucket;
  height?: number;
  unit: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const totals = data.map((p) => p.values.reduce((a, b) => a + b, 0));
  const ticks = niceTicks(Math.max(0, ...totals));
  const top = ticks[ticks.length - 1];
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const slot = data.length ? plotW / data.length : 0;
  const barW = Math.max(2, Math.min(28, slot * 0.62));
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(1, Math.floor(plotW / 56))));
  const total = totals.reduce((a, b) => a + b, 0);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        {series.length > 1 &&
          series.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1.5 text-xs text-slate-600">
              <span className="size-2.5 rounded-sm" style={{ background: s.color }} />
              {s.name}
            </span>
          ))}
        <button
          type="button"
          onClick={() => setTable((t) => !t)}
          className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        >
          {table ? <BarChart3 className="size-3.5" /> : <Table2 className="size-3.5" />}
          {table ? "Chart" : "Table"}
        </button>
      </div>

      {table ? (
        <div className="max-h-[260px] overflow-auto rounded-lg border border-slate-200">
          <table className="w-full text-[13px]">
            <thead className="sticky top-0 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-3 py-2 text-left font-medium">{bucket === "day" ? "Day" : bucket === "week" ? "Week" : "Month"}</th>
                {series.length > 1 && series.map((s) => <th key={s.name} className="px-3 py-2 text-right font-medium">{s.name}</th>)}
                <th className="px-3 py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((p, i) => (
                <tr key={p.key}>
                  <td className="px-3 py-1.5 text-slate-600">{bucketTitle(p.key, bucket)}</td>
                  {series.length > 1 && p.values.map((v, j) => <td key={j} className="px-3 py-1.5 text-right tabular-nums">{v}</td>)}
                  <td className="px-3 py-1.5 text-right font-medium tabular-nums">{totals[i]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={ref} className="relative" style={{ height }} onMouseLeave={() => setHover(null)}>
          {width > 0 && (
            <svg width={width} height={height} role="img" aria-label={`${total} ${unit} in this period`}>
              {ticks.map((t) => (
                <g key={t}>
                  <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? INK.axis : INK.grid} />
                  <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={INK.secondary} className="tabular-nums">
                    {t}
                  </text>
                </g>
              ))}
              {data.map((p, i) => {
                const cx = PAD.left + slot * i + slot / 2;
                let acc = 0;
                const last = p.values.reduce((li, v, j) => (v > 0 ? j : li), -1);
                return (
                  <g key={p.key}>
                    {hover === i && <rect x={cx - slot / 2} y={PAD.top} width={slot} height={plotH} fill="#f1f5f9" />}
                    {p.values.map((v, j) => {
                      if (!v) return null;
                      const y0 = y(acc);
                      acc += v;
                      const y1 = y(acc);
                      // 2px surface gap between stacked segments
                      const h = Math.max(1, y0 - y1 - (j === last ? 0 : 2));
                      return <path key={j} d={barPath(cx - barW / 2, y1 + (j === last ? 0 : 2), barW, h, j === last)} fill={series[j].color} />;
                    })}
                    {i % labelEvery === 0 && (
                      <text x={cx} y={height - 6} textAnchor="middle" fontSize={11} fill={INK.secondary}>
                        {tickLabel(p.key, bucket)}
                      </text>
                    )}
                    <rect
                      x={cx - slot / 2}
                      y={PAD.top}
                      width={slot}
                      height={plotH}
                      fill="transparent"
                      onMouseEnter={() => setHover(i)}
                    />
                  </g>
                );
              })}
            </svg>
          )}
          {hover !== null && data[hover] && (
            <div
              className="pointer-events-none absolute z-10 min-w-36 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg"
              style={{
                left: Math.min(Math.max(0, PAD.left + slot * hover + slot / 2 - 72), Math.max(0, width - 160)),
                top: Math.max(0, y(totals[hover]) - 12 - (series.length > 1 ? 30 + series.length * 18 : 48)),
              }}
            >
              <div className="font-medium text-slate-900">{bucketTitle(data[hover].key, bucket)}</div>
              {series.length > 1 &&
                series.map((s, j) => (
                  <div key={s.name} className="mt-1 flex items-center gap-2 text-slate-600">
                    <span className="size-2 rounded-sm" style={{ background: s.color }} />
                    <span className="flex-1">{s.name}</span>
                    <span className="font-medium text-slate-900 tabular-nums">{data[hover].values[j]}</span>
                  </div>
                ))}
              <div className="mt-1 flex justify-between gap-4 text-slate-600">
                <span>{series.length > 1 ? "Total" : series[0].name}</span>
                <span className="font-semibold text-slate-900 tabular-nums">{totals[hover]}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
