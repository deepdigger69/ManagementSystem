import { PRESENCE_DOT, PRESENCE_LABEL, type Presence } from "@/lib/presence";

const COLORS = [
  "bg-blue-100 text-blue-700",
  "bg-emerald-100 text-emerald-700",
  "bg-violet-100 text-violet-700",
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-700",
  "bg-cyan-100 text-cyan-700",
  "bg-indigo-100 text-indigo-700",
  "bg-teal-100 text-teal-700",
];

function initials(name: string) {
  const parts = name.trim().split(/[\s._-]+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function colorFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}

const SIZES = {
  xs: "size-5 text-[9px]",
  sm: "size-7 text-[11px]",
  md: "size-9 text-xs",
  lg: "size-12 text-sm",
};

const DOT_SIZES = { xs: "size-2", sm: "size-2.5", md: "size-3", lg: "size-3.5" };

/**
 * Initials avatar with a stable color per person.
 * `status` adds a presence dot (green Active, amber Sleep, gray Passive);
 * `dotRing` is the color of the gap around it, to match the background.
 */
export function Avatar({
  name,
  size = "md",
  className = "",
  status,
  dotRing = "ring-white",
}: {
  name: string;
  size?: keyof typeof SIZES;
  className?: string;
  status?: Presence;
  dotRing?: string;
}) {
  const face = (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${SIZES[size]} ${colorFor(name)} ${status ? "" : className}`}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
  if (!status) return face;
  return (
    <span className={`relative inline-flex shrink-0 ${className}`} title={PRESENCE_LABEL[status]}>
      {face}
      <span
        className={`absolute -right-px -bottom-px rounded-full ring-2 ${dotRing} ${DOT_SIZES[size]} ${PRESENCE_DOT[status]}`}
        data-presence-dot={status}
      />
    </span>
  );
}
