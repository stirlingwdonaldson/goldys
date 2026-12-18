import type { OpenTableEvent } from "@/lib/api/types";
import { getApi } from "@/lib/api/server";
import { isSameOrigin } from "@/lib/auth/session";
import { failure } from "../respond";

export async function GET(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  let events: AsyncIterable<OpenTableEvent>;
  try {
    events = await (await getApi()).watchOpenTableSession(request.signal);
  } catch (error) {
    return failure(error);
  }
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of events) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      } catch {
        if (request.signal.aborted) return;
      }
      if (!request.signal.aborted) controller.close();
    },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
