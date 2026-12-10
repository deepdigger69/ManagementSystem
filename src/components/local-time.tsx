"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** Formats a time in the viewer's time zone (the server doesn't know it). Renders nothing on the server. */
export function LocalTime({ iso, options }: { iso: string; options: Intl.DateTimeFormatOptions }) {
  const isClient = useSyncExternalStore(noop, () => true, () => false);
  if (!isClient) return <span className="invisible">00:00</span>;
  return <>{new Date(iso).toLocaleString(undefined, options)}</>;
}
