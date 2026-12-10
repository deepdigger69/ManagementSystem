import type { LucideIcon } from "lucide-react";

const SIZES = {
  xs: ["size-8 rounded-[10px]", "size-4"],
  sm: ["size-10 rounded-xl", "size-[18px]"],
  md: ["size-12 rounded-xl", "size-5"],
  lg: ["size-14 rounded-2xl", "size-6"],
  xl: ["size-20 rounded-[22px]", "size-9"],
  "2xl": ["size-24 rounded-[26px]", "size-11"],
} as const;

/** Solid tiles for white cards: a deep gradient with a white line icon. */
const TONES = {
  brand: "from-brand-500 to-violet-600 shadow-brand-600/30",
  green: "from-emerald-500 to-teal-600 shadow-emerald-600/30",
  violet: "from-violet-500 to-fuchsia-600 shadow-violet-600/30",
  amber: "from-amber-500 to-orange-600 shadow-orange-600/30",
  sky: "from-sky-500 to-blue-600 shadow-blue-600/30",
  slate: "from-slate-600 to-slate-800 shadow-slate-800/30",
};
export type IconTone = keyof typeof TONES;

/**
 * A line icon on a tile. `glass` = frosted white glass for colored/dark backgrounds;
 * `solid` = gradient tile for light backgrounds.
 */
export function IconTile({
  icon: Icon,
  size = "md",
  variant = "solid",
  tone = "brand",
  className = "",
}: {
  icon: LucideIcon;
  size?: keyof typeof SIZES;
  variant?: "solid" | "glass";
  tone?: IconTone;
  className?: string;
}) {
  const [box, glyph] = SIZES[size];
  const look =
    variant === "glass"
      ? "border border-white/30 bg-gradient-to-b from-white/30 to-white/10 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_18px_40px_-14px_rgb(0_0_0/0.45)] backdrop-blur-md"
      : `bg-gradient-to-br text-white shadow-lg ring-1 ring-white/20 ring-inset ${TONES[tone]}`;
  return (
    <span className={`relative flex shrink-0 items-center justify-center overflow-hidden ${box} ${look} ${className}`} aria-hidden>
      {/* top sheen */}
      <span className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent" />
      <Icon className={`relative ${glyph}`} strokeWidth={1.75} />
    </span>
  );
}
