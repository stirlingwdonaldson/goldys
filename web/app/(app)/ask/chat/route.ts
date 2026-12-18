import { backendAskInput, parseAskRequest } from "@/components/ask/ask-request";
import { ApiError } from "@/lib/api";
import type { AskEvent } from "@/lib/api/types";
import { getApi } from "@/lib/api/server";
import { isSameOrigin } from "@/lib/auth/session";

function failure(code: string, message: string, status: number): Response {
  return Response.json({ code, message }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const ask = parseAskRequest(await request.json().catch(() => null));
  if (!ask) return failure("VALIDATION_FAILED", "Write a question to ask.", 400);

  let events: AsyncIterable<AskEvent>;
  try {
    events = await (await getApi()).askGoldys(backendAskInput(ask), request.signal);
  } catch (error) {
    if (error instanceof ApiError) return failure(error.code, error.message, error.status && error.status >= 400 ? error.status : 502);
    return failure("UNEXPECTED_STATUS", "Goldy's couldn't answer just now.", 502);
  }

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: AskEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      try {
        for await (const event of events) send(event);
      } catch {
        if (request.signal.aborted) return;
        send({ type: "error", message: "The answer stopped part way. Try again." });
      }
      if (!request.signal.aborted) controller.close();
    },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
