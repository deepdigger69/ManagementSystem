import { useId } from "react";

/**
 * Hand-made 3D-style shapes (SVG): glossy orbs, isometric cubes, rings and the logo mark.
 * No external images: everything scales, themes and loads instantly.
 */

const ORB_COLORS = {
  violet: ["#c4b5fd", "#7c5cfa", "#3b1fa8"],
  blue: ["#bae6fd", "#3b82f6", "#1e3a8a"],
  pink: ["#fbcfe8", "#ec4899", "#831843"],
  amber: ["#fde68a", "#f59e0b", "#92400e"],
  mint: ["#a7f3d0", "#10b981", "#064e3b"],
} as const;
export type OrbColor = keyof typeof ORB_COLORS;

/** Glossy 3D sphere with a highlight and a soft contact shadow. */
export function Orb({ color = "violet", className = "" }: { color?: OrbColor; className?: string }) {
  const id = useId();
  const [light, mid, dark] = ORB_COLORS[color];
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <defs>
        <radialGradient id={`${id}b`} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor={light} />
          <stop offset="45%" stopColor={mid} />
          <stop offset="100%" stopColor={dark} />
        </radialGradient>
        <radialGradient id={`${id}h`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}r`} cx="50%" cy="100%" r="60%">
          <stop offset="0%" stopColor={light} stopOpacity="0.7" />
          <stop offset="100%" stopColor={light} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="46" fill={`url(#${id}b)`} />
      <ellipse cx="50" cy="86" rx="30" ry="9" fill={`url(#${id}r)`} />
      <ellipse cx="36" cy="30" rx="16" ry="11" fill={`url(#${id}h)`} transform="rotate(-30 36 30)" />
    </svg>
  );
}

/** Isometric cube with three shaded faces. */
export function Cube({ className = "", hue = "violet" }: { className?: string; hue?: "violet" | "blue" | "pink" }) {
  const id = useId();
  const faces = {
    violet: [["#a594ff", "#7c5cfa"], ["#5b43eb", "#3d2ca8"], ["#7c5cfa", "#4b34cf"]],
    blue: [["#93c5fd", "#3b82f6"], ["#2563eb", "#1e3a8a"], ["#3b82f6", "#1d4ed8"]],
    pink: [["#f9a8d4", "#ec4899"], ["#db2777", "#831843"], ["#ec4899", "#be185d"]],
  }[hue];
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <defs>
        {faces.map(([a, b], i) => (
          <linearGradient key={i} id={`${id}${i}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={a} />
            <stop offset="100%" stopColor={b} />
          </linearGradient>
        ))}
      </defs>
      <path d="M50 8 L90 30 L50 52 L10 30 Z" fill={`url(#${id}0)`} />
      <path d="M90 30 L90 74 L50 96 L50 52 Z" fill={`url(#${id}1)`} />
      <path d="M10 30 L50 52 L50 96 L10 74 Z" fill={`url(#${id}2)`} />
      <path d="M50 8 L90 30 L50 52 L10 30 Z" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="1" />
    </svg>
  );
}

/** Tilted 3D ring (torus seen at an angle). */
export function Ring({ className = "" }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fbcfe8" />
          <stop offset="40%" stopColor="#a78bfa" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="60" rx="44" ry="20" fill="none" stroke={`url(#${id})`} strokeWidth="14" transform="rotate(-25 60 60)" />
      <ellipse cx="60" cy="60" rx="44" ry="20" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="2" transform="rotate(-25 60 57)" />
    </svg>
  );
}

/** The logo mark: three stacked isometric layers. */
export function LogoMark({ className = "" }: { className?: string }) {
  const id = useId();
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 via-violet-600 to-fuchsia-600 shadow-glow ring-1 ring-white/20 ring-inset ${className}`}
    >
      <svg viewBox="0 0 32 32" className="size-[62%]" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0.55" />
          </linearGradient>
        </defs>
        <path d="M16 3 L28 9.5 L16 16 L4 9.5 Z" fill="#fff" />
        <path d="M4 15 L16 21.5 L28 15" fill="none" stroke={`url(#${id})`} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M4 21 L16 27.5 L28 21" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/** Soft glow blobs for dark hero areas. */
export function Glow({ className = "" }: { className?: string }) {
  return <div className={`pointer-events-none absolute rounded-full blur-3xl ${className}`} aria-hidden />;
}
