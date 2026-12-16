import "server-only";
import { bus } from "./events";

/**
 * Server-Sent Events stream. `load` is re-run whenever `channel` fires and on a
 * slow heartbeat (covers multi-instance deployments); a message is only sent
 * when the payload actually changed.
 */
export function sse(req: Request, channel: string, load: () => Promise<unknown>, heartbeatMs = 4000) {
  const encoder = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    async start(controller) {
      let last = "";
      let closed = false;
      const push = async () => {
        if (closed) return;
        try {
          const json = JSON.stringify(await load());
          if (json !== last) { last = json; controller.enqueue(encoder.encode(`data: ${json}\n\n`)); }
          else controller.enqueue(encoder.encode(`: keep-alive\n\n`));
        } catch { /* transient */ }
      };
      const timer = setInterval(push, heartbeatMs);
      bus.on(channel, push);
      cleanup = () => { closed = true; clearInterval(timer); bus.off(channel, push); try { controller.close(); } catch { /* already closed */ } };
      req.signal.addEventListener("abort", cleanup);
      await push();
    },
    cancel() { cleanup(); },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" } });
}
