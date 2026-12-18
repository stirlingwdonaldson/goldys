import { readChunks } from "@/lib/api/ask-schema";
import { openTableEventSchema, openTableStateSchema } from "@/lib/api/opentable";
import type { OpenTableEvent, OpenTableInput, OpenTableSessionState, OpenTableSyncMode } from "@/lib/api/types";

export const OPENTABLE_PATH = "/data/sources/opentable";

export type OpenTableProblem = "denied" | "unconfigured" | "failed";

export class OpenTableFailure extends Error {
  constructor(readonly problem: OpenTableProblem, readonly detail: string | null) {
    super(problem);
    this.name = "OpenTableFailure";
  }
}

async function fail(response: Response): Promise<never> {
  const body = await response.json().catch(() => null) as { code?: unknown; message?: unknown } | null;
  const code = body?.code;
  const problem: OpenTableProblem = response.status === 403 || code === "NOT_PERMITTED" ? "denied" : code === "NOT_CONFIGURED" ? "unconfigured" : "failed";
  throw new OpenTableFailure(problem, typeof body?.message === "string" ? body.message : null);
}

async function call(path: string, init: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(path, { ...init, credentials: "same-origin", cache: "no-store" });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new OpenTableFailure("failed", null);
  }
  return response.ok ? response : fail(response);
}

const JSON_HEADERS = { "Content-Type": "application/json" };

export async function getSession(): Promise<OpenTableSessionState> {
  return openTableStateSchema.parse(await (await call(OPENTABLE_PATH, {})).json());
}

export async function startSession(mode: OpenTableSyncMode): Promise<OpenTableSessionState> {
  const response = await call(OPENTABLE_PATH, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ mode }) });
  return openTableStateSchema.parse(await response.json());
}

export async function endSession(signOut: boolean): Promise<void> {
  await call(`${OPENTABLE_PATH}${signOut ? "?signOut=true" : ""}`, { method: "DELETE" });
}

export async function sendInput(input: OpenTableInput): Promise<void> {
  await call(`${OPENTABLE_PATH}/input`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(input) });
}

export async function* watchSession(signal: AbortSignal): AsyncGenerator<OpenTableEvent> {
  const response = await call(`${OPENTABLE_PATH}/stream`, { signal, headers: { Accept: "application/x-ndjson" } });
  if (!response.body) return;
  for await (const line of readChunks(response.body, /\r?\n/)) {
    const parsed = openTableEventSchema.safeParse(JSON.parse(line));
    if (parsed.success) yield parsed.data;
  }
}
