"use client";

import { useEffect, useRef, useState } from "react";

/** Full-screen wrapper: a soft light follows the mouse, and Parallax layers shift toward it. */
export function Spotlight({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef(0);

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${clientX - r.left}px`);
      el.style.setProperty("--my", `${clientY - r.top}px`);
      el.style.setProperty("--tx", `${((clientX - r.left) / r.width - 0.5).toFixed(3)}`);
      el.style.setProperty("--ty", `${((clientY - r.top) / r.height - 0.5).toFixed(3)}`);
    });
  };

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      className={`group/spot relative ${className}`}
      style={{ "--mx": "70%", "--my": "40%", "--tx": "0", "--ty": "0" } as React.CSSProperties}
    >
      <div
        className="pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-700 group-hover/spot:opacity-100"
        style={{ background: "radial-gradient(600px circle at var(--mx) var(--my), rgb(124 92 250 / 0.14), transparent 60%)" }}
        aria-hidden
      />
      {children}
    </div>
  );
}

/** Layer that shifts with the mouse (inside Spotlight). `depth` = how strongly. */
export function Parallax({ children, depth = 1, className = "" }: { children: React.ReactNode; depth?: number; className?: string }) {
  return (
    <div
      className={`transition-transform duration-500 ease-out will-change-transform ${className}`}
      style={{ transform: `translate3d(calc(var(--tx) * ${-24 * depth}px), calc(var(--ty) * ${-24 * depth}px), 0)` }}
    >
      {children}
    </div>
  );
}

/** Cycles through words with a soft blur-in. */
export function RotatingWord({ words, className = "" }: { words: string[]; className?: string }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % words.length), 2400);
    return () => clearInterval(t);
  }, [words.length]);
  return (
    <span className="relative inline-grid">
      {/* Reserve the width of the longest word so the line doesn't jump. */}
      <span className="invisible col-start-1 row-start-1" aria-hidden>
        {words.reduce((a, b) => (b.length > a.length ? b : a))}
      </span>
      <span key={i} className={`col-start-1 row-start-1 animate-word-in ${className}`} aria-hidden>
        {words[i]}
      </span>
      <span className="sr-only">{words.join(", ")}</span>
    </span>
  );
}
