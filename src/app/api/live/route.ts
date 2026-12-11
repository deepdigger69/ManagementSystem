import { getCurrentUser } from "@/lib/auth";
import { onChange } from "@/lib/live";

/** Keeps proxies and the browser from dropping an idle connection. */
const PING_MS = 25_000;

/**
 * Server-Sent Events: an open page keeps this connection and gets a "change"
 * event whenever data is saved, then refreshes itself (see LiveRefresh).
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };
      send("retry: 3000\n\n"); // reconnect after 3 s if the server restarts
      const off = onChange((models) => send(`event: change\ndata: ${JSON.stringify(models)}\n\n`));
      const ping = setInterval(() => send(": ping\n\n"), PING_MS);
      cleanup = () => {
        off();
        clearInterval(ping);
        try {
          controller.close();
        } catch {}
      };
      request.signal.addEventListener("abort", () => cleanup());
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
