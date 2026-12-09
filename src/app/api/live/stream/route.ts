import { getLiveSnapshot } from "@/lib/engine";
import { sportsApi } from "@/services/sportsApi";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Server-Sent Events: empurra o snapshot ao vivo a cada 5s.
 * Funciona atrás de Nginx com proxy_buffering off (ver deploy/nginx.conf).
 */
export async function GET(request: Request) {
  const encoder = new TextEncoder();
  let interval: ReturnType<typeof setInterval> | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = async () => {
        try {
          // Ao vivo real (ESPN); fallback mock quando offline.
          const payload = await sportsApi.live().catch(() => getLiveSnapshot());
          controller.enqueue(encoder.encode(`event: live\ndata: ${JSON.stringify(payload)}\n\n`));
        } catch (error) {
          controller.enqueue(encoder.encode(`event: error\ndata: ${JSON.stringify({ message: String(error) })}\n\n`));
        }
      };

      controller.enqueue(encoder.encode(`retry: 4000\n\n`));
      send();

      interval = setInterval(send, 5000);
      heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          /* stream closed */
        }
      }, 15000);

      request.signal.addEventListener("abort", () => {
        if (interval) clearInterval(interval);
        if (heartbeat) clearInterval(heartbeat);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      });
    },
    cancel() {
      if (interval) clearInterval(interval);
      if (heartbeat) clearInterval(heartbeat);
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
