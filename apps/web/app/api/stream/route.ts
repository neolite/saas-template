import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth";
import { createRedisClient } from "@/lib/redis";

export async function GET(request: NextRequest) {
  let user: { id: number };
  try {
    const auth = await requireAuth();
    user = auth.user;
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Unauthorized", { status: 401 });
  }

  const channel = `job:status:${user.id}`;

  const stream = new ReadableStream({
    start(controller) {
      const subscriber = createRedisClient();

      const encode = (data: string) =>
        new TextEncoder().encode(`data: ${data}\n\n`);

      controller.enqueue(new TextEncoder().encode(": ping\n\n"));

      subscriber.subscribe(channel, (err) => {
        if (err) {
          controller.error(err);
          subscriber.disconnect();
        }
      });

      subscriber.on("message", (_ch: string, message: string) => {
        try {
          controller.enqueue(encode(message));
        } catch {
          // controller already closed
        }
      });

      const keepAlive = setInterval(() => {
        try {
          controller.enqueue(new TextEncoder().encode(": ping\n\n"));
        } catch {
          clearInterval(keepAlive);
        }
      }, 25_000);

      request.signal.addEventListener("abort", () => {
        clearInterval(keepAlive);
        subscriber
          .unsubscribe(channel)
          .finally(() => subscriber.disconnect());
        try {
          controller.close();
        } catch {}
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
