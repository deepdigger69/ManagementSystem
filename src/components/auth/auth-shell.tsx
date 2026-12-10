import Link from "next/link";
import { ArrowRight, type LucideIcon } from "lucide-react";
import { LogoMark, Orb, Ring } from "@/components/illustrations";
import { Parallax, Spotlight } from "./scene";

/** Deterministic starfield (same on server and client). */
const STARS = (() => {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  return Array.from({ length: 70 }, () => ({
    top: rand() * 62,
    left: rand() * 100,
    size: rand() < 0.15 ? 2 : 1,
    delay: rand() * 3,
  }));
})();

/**
 * Dark cinematic page used by sign in and sign up: aurora, stars, grid floor,
 * a mouse spotlight, a top bar and a footer. `story` is the left column, `children` the right.
 */
export function AuthShell({
  link,
  story,
  children,
  wide,
}: {
  link: { href: string; label: string };
  story: React.ReactNode;
  children: React.ReactNode;
  /** A long form: give the right column more room and keep the story pinned. */
  wide?: boolean;
}) {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#05061a] text-white">
      <Spotlight className="flex min-h-screen flex-col">
        <Backdrop />

        <header className="relative z-20 mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-6 sm:px-10">
          <Link href="/login" className="flex items-center gap-3">
            <LogoMark className="size-10" />
            <div className="leading-tight">
              <div className="text-[17px] font-bold tracking-tight">Management</div>
              <div className="text-xs text-slate-400">Team workspace</div>
            </div>
          </Link>
          <Link
            href={link.href}
            className="group inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-white backdrop-blur-md transition hover:border-white/30 hover:bg-white/10"
          >
            {link.label}
            <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
          </Link>
        </header>

        <div
          className={`relative z-10 mx-auto grid w-full max-w-7xl flex-1 gap-14 px-6 pt-4 pb-14 sm:px-10 lg:gap-10 ${
            wide ? "items-start lg:grid-cols-[0.8fr_1.2fr]" : "items-center lg:grid-cols-[1.05fr_1fr]"
          }`}
        >
          <section className={`max-w-xl ${wide ? "lg:sticky lg:top-10" : ""}`}>{story}</section>
          {children}
        </div>

        <footer className="relative z-10 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-6 pb-6 text-xs text-slate-500 sm:px-10">
          <span>© {new Date().getFullYear()} Management · Team workspace</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-emerald-400" /> Encrypted sessions · access approved by the owner
          </span>
        </footer>
      </Spotlight>
    </main>
  );
}

const ICON_SIZE = {
  sm: ["size-9 rounded-lg", "size-4"],
  md: ["size-11 rounded-xl", "size-5"],
  lg: ["size-14 rounded-2xl", "size-6"],
} as const;

/** A line icon on a frosted-glass tile with a soft brand glow. */
export function GlassIcon({ icon: Icon, size = "md", className = "" }: { icon: LucideIcon; size?: keyof typeof ICON_SIZE; className?: string }) {
  const [box, glyph] = ICON_SIZE[size];
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-white/12 bg-gradient-to-b from-white/[0.12] to-white/[0.03] shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_12px_30px_-12px_rgb(0_0_0/0.7)] backdrop-blur-md ${box} ${className}`}
    >
      <span className="absolute inset-0 bg-gradient-to-br from-brand-500/30 via-transparent to-fuchsia-500/15" aria-hidden />
      <Icon className={`relative text-brand-100 drop-shadow-[0_0_8px_rgb(167_139_250/0.6)] ${glyph}`} strokeWidth={1.75} />
    </span>
  );
}

/** Glass card with a slowly spinning gradient border. */
export function AuthCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className="animate-border-spin rounded-[30px] p-px shadow-[0_40px_120px_-30px_rgb(110_90_247/0.55)]"
      style={{
        background:
          "conic-gradient(from var(--border-angle), transparent 55%, #8c7dff 70%, #c4b5fd 78%, transparent 88%) border-box, linear-gradient(rgb(255 255 255 / 0.12), rgb(255 255 255 / 0.04)) border-box",
      }}
    >
      <div className={`rounded-[29px] bg-[#0b0c26]/85 p-8 backdrop-blur-2xl sm:p-10 ${className}`}>{children}</div>
    </div>
  );
}

/** Aurora, stars, a 3D grid floor and grain. */
function Backdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div className="absolute -top-1/4 -left-1/4 size-[60vw] animate-aurora rounded-full bg-brand-600/30 blur-[140px]" />
      <div className="absolute top-[10%] -right-1/4 size-[50vw] animate-aurora rounded-full bg-fuchsia-600/20 blur-[140px] [animation-delay:-6s]" />
      <div className="absolute -bottom-1/3 left-1/4 size-[55vw] animate-aurora rounded-full bg-sky-500/20 blur-[140px] [animation-delay:-12s]" />

      {STARS.map((s, i) => (
        <span
          key={i}
          className="absolute animate-twinkle rounded-full bg-white"
          style={{ top: `${s.top}%`, left: `${s.left}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s` }}
        />
      ))}

      <div className="absolute inset-x-0 bottom-0 h-[46vh] [perspective:520px]">
        <div
          className="absolute inset-x-[-50%] bottom-0 h-[200%] origin-bottom animate-grid-flow [mask-image:linear-gradient(to_top,black_10%,transparent_75%)] [transform:rotateX(68deg)]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgb(140 125 255 / 0.28) 1px, transparent 1px), linear-gradient(to bottom, rgb(140 125 255 / 0.28) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
          }}
        />
      </div>
      <div className="absolute inset-x-0 bottom-[46vh] h-px bg-gradient-to-r from-transparent via-brand-400/50 to-transparent" />
      <div className="absolute inset-x-0 bottom-[42vh] mx-auto h-24 w-2/3 rounded-full bg-brand-500/25 blur-3xl" />

      <div
        className="absolute inset-0 opacity-[0.05] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")",
        }}
      />
    </div>
  );
}

const RX = 330;
const RY = 120;
const ORBIT_SECONDS = 36;

/** A glowing planet behind the card; with `orbit`, glass icon tiles travel a tilted ring around it. */
export function OrbitScene({ orbit }: { orbit?: LucideIcon[] }) {
  return (
    <div className="pointer-events-none absolute inset-0 hidden items-center justify-center sm:flex" aria-hidden>
      <Parallax depth={1.2} className="absolute -top-20 -right-20">
        <div className="relative size-48">
          <div className="absolute inset-0 rounded-full bg-brand-500/40 blur-3xl" />
          <Orb color="violet" className="relative size-48" />
          <Ring className="absolute -inset-10 size-[17rem] opacity-90" />
        </div>
      </Parallax>
      <Parallax depth={1.6} className="absolute -bottom-10 -left-16">
        <Orb color="blue" className="size-20 animate-float-slow" />
      </Parallax>

      {orbit && (
        <div className="absolute top-1/2 left-1/2 -translate-1/2" style={{ width: RX * 2, height: RY * 2 }}>
          <svg className="absolute inset-0 size-full overflow-visible" viewBox={`0 0 ${RX * 2} ${RY * 2}`}>
            <ellipse cx={RX} cy={RY} rx={RX} ry={RY} fill="none" stroke="rgb(255 255 255 / 0.12)" strokeDasharray="2 8" strokeLinecap="round" />
          </svg>
          {orbit.map((icon, i) => (
            <div
              key={i}
              className="absolute top-0 left-0 animate-orbit-path"
              style={{
                offsetPath: `path("M 0 ${RY} A ${RX} ${RY} 0 1 0 ${RX * 2} ${RY} A ${RX} ${RY} 0 1 0 0 ${RY}")`,
                offsetRotate: "0deg",
                animationDelay: `${(-ORBIT_SECONDS / orbit.length) * i}s`,
                animationDuration: `${ORBIT_SECONDS}s`,
              }}
            >
              <GlassIcon icon={icon} size="lg" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
