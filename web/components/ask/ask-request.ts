import { z } from "zod";
import type { AskInput } from "@/lib/api/types";
import { SCOPES, type Scope } from "@/lib/url-state/parsers";
import { parsePeriod, serializePeriod, type Period } from "@/lib/url-state/period";

export const ASK_CHAT_PATH = "/ask/chat";
export const MAX_QUESTION_LENGTH = 4000;

export interface AskContext {
  page: string;
  period: Period;
  scope: Scope;
}

export interface AskRequest {
  threadId: string;
  message: string;
  context: AskContext;
}

const requestSchema = z.object({
  threadId: z.uuid(),
  message: z.string().trim().min(1).max(MAX_QUESTION_LENGTH),
  context: z.object({
    page: z.string().startsWith("/").max(200),
    period: z.string().transform((value, ctx) => parsePeriod(value) ?? (ctx.addIssue({ code: "custom", message: "Invalid period" }), z.NEVER)),
    scope: z.enum(SCOPES),
  }),
});

export function askRequestBody(request: AskRequest): string {
  return JSON.stringify({ ...request, context: { ...request.context, period: serializePeriod(request.context.period) } });
}

export function parseAskRequest(body: unknown): AskRequest | null {
  const parsed = requestSchema.safeParse(body);
  return parsed.success ? parsed.data : null;
}

export function backendAskInput(request: AskRequest): AskInput {
  return { threadId: request.threadId, message: request.message };
}
