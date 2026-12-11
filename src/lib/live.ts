import "server-only";
import { EventEmitter } from "node:events";

/**
 * Live updates: every database write calls notifyChange(); every open page
 * listens on /api/live (Server-Sent Events) and refreshes itself.
 * One emitter per server process, kept on globalThis so hot reloads reuse it.
 */
type LiveState = { emitter: EventEmitter; pending: Set<string>; timer: ReturnType<typeof setTimeout> | null };

const g = globalThis as unknown as { __live?: LiveState };
const state: LiveState = (g.__live ??= { emitter: new EventEmitter(), pending: new Set(), timer: null });
state.emitter.setMaxListeners(0); // one listener per open tab

/** How long to gather writes before telling the pages (one save often writes several rows). */
const BATCH_MS = 150;

export function notifyChange(model: string) {
  state.pending.add(model);
  if (state.timer) return;
  state.timer = setTimeout(() => {
    const models = [...state.pending];
    state.pending.clear();
    state.timer = null;
    state.emitter.emit("change", models);
  }, BATCH_MS);
}

export function onChange(listener: (models: string[]) => void) {
  state.emitter.on("change", listener);
  return () => void state.emitter.off("change", listener);
}
