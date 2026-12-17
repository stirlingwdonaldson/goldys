import { askEventSchema, readChunks, type AskEvent } from "@/lib/api/ask-schema";
import { ASK_CHAT_PATH, askRequestBody, type AskRequest } from "./ask-request";

export type AskFailureKind = "denied" | "signedOut" | "unconfigured" | "failed";

export class AskFailure extends Error {
  constructor(readonly kind: AskFailureKind) {
    super(kind);
    this.name = "AskFailure";
  }
}

export function failureKind(status: number, code: unknown): AskFailureKind {
  if (status === 401 || code === "AUTH_REQUIRED") return "signedOut";
  if (status === 403 || code === "NOT_PERMITTED") return "denied";
  if (code === "NOT_CONFIGURED") return "unconfigured";
  return "failed";
}

export async function* streamAnswer(request: AskRequest, signal: AbortSignal): AsyncGenerator<AskEvent> {
  let response: Response;
  try {
    response = await fetch(ASK_CHAT_PATH, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/x-ndjson, application/json" },
      body: askRequestBody(request),
      credentials: "same-origin",
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new AskFailure("failed");
  }
  if (!response.ok || !response.body) {
    const body: unknown = await response.json().catch(() => null);
    throw new AskFailure(failureKind(response.status, (body as { code?: unknown } | null)?.code));
  }
  for await (const line of readChunks(response.body, /\r?\n/)) {
    const parsed = askEventSchema.safeParse(JSON.parse(line));
    yield parsed.success ? parsed.data : { type: "error", message: "Part of the answer couldn't be read." };
  }
}
