import { z } from "zod";

const TRUST_STATES = ["VERIFIED", "RESOLVED_BY_RULE", "MANUALLY_OVERRIDDEN", "SINGLE_SOURCE", "CONFLICTED", "INCOMPLETE", "NOT_RECEIVED"] as const;
const FRESHNESS = ["FRESH", "STALE", "SOURCE_FAILURE", "UNKNOWN"] as const;

const provenanceSchema = z.object({
  metric: z.string(),
  range: z.object({ from: z.string(), to: z.string() }),
  dataFreshness: z.string().nullable(),
  missingPeriods: z.array(z.string()),
  trust: z.object({ state: z.enum(TRUST_STATES), freshness: z.enum(FRESHNESS) }).nullable().default(null),
});

export const askTraceSchema = z.array(z.object({
  tool: z.string(),
  description: z.string(),
  provenance: z.array(provenanceSchema),
}));

export const askAnswerSchema = z.object({
  widgets: z.array(z.unknown()),
  trace: askTraceSchema,
  asOf: z.string(),
  notices: z.array(z.string()),
  draft: z.object({ title: z.string() }).nullable().optional(),
});

const base = { id: z.string(), title: z.string(), description: z.string().nullable().optional() };
const seriesSchema = z.array(z.object({
  key: z.string(),
  label: z.string(),
  points: z.array(z.object({ x: z.string(), y: z.number().finite().nullable() })),
})).min(1);
const cell = z.union([z.string(), z.number().finite(), z.boolean(), z.null()]);

export const askWidgetSchema = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("stat"), value: z.number().finite().nullable(), format: z.string().nullable().optional(), hint: z.string().nullable().optional() }),
  z.object({ ...base, type: z.literal("chart"), kind: z.string(), series: seriesSchema, yFormat: z.string().nullable().optional(), stacked: z.boolean().default(false), horizontal: z.boolean().default(false) }),
  z.object({ ...base, type: z.literal("time-series"), series: seriesSchema, yFormat: z.string().nullable().optional() }),
  z.object({ ...base, type: z.literal("bar-chart"), series: seriesSchema, yFormat: z.string().nullable().optional(), stacked: z.boolean().default(false) }),
  z.object({ ...base, type: z.literal("table"), columns: z.array(z.object({ key: z.string(), label: z.string(), format: z.string().nullable().optional() })), rows: z.array(z.record(z.string(), cell)) }),
  z.object({ ...base, type: z.literal("ranked-list"), items: z.array(z.object({ label: z.string(), primary: z.string().nullable().optional(), secondary: z.string().nullable().optional(), badge: z.string().nullable().optional() })) }),
]);

export const askEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), delta: z.string() }),
  z.object({ type: z.literal("answer"), answer: askAnswerSchema }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);

export const askThreadSchema = z.object({
  id: z.string(),
  title: z.string(),
  messages: z.array(z.object({
    id: z.string(),
    role: z.enum(["user", "assistant"]),
    content: z.string(),
    toolTrace: askTraceSchema,
    createdAt: z.string(),
  })),
});

export type AskTrustState = (typeof TRUST_STATES)[number];
export type AskFreshness = (typeof FRESHNESS)[number];
export type AskTraceEntry = z.infer<typeof askTraceSchema>[number];
export type AskAnswer = z.infer<typeof askAnswerSchema>;
export type AskWidget = z.infer<typeof askWidgetSchema>;
export type AskEvent = z.infer<typeof askEventSchema>;
export type AskThread = z.infer<typeof askThreadSchema>;

export function parseAskWidget(value: unknown): AskWidget | null {
  const parsed = askWidgetSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function parseSseBlock(block: string): { event: string; data: string } {
  let event = "message";
  const data: string[] = [];
  for (const line of block.split(/\r?\n/)) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
  }
  return { event, data: data.join("\n") };
}

export function sseToAskEvent(block: string): AskEvent | null {
  const { event, data } = parseSseBlock(block);
  if (!data) return null;
  const payload: unknown = JSON.parse(data);
  if (event === "text") return askEventSchema.parse({ type: "text", delta: (payload as { delta?: unknown }).delta });
  if (event === "answer") return { type: "answer", answer: askAnswerSchema.parse(payload) };
  if (event === "error") return askEventSchema.parse({ type: "error", message: (payload as { message?: unknown }).message });
  return null;
}

export async function* readChunks(body: ReadableStream<Uint8Array>, separator: RegExp): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split(separator);
      buffer = parts.pop() ?? "";
      for (const part of parts) if (part.trim()) yield part;
    }
    buffer += decoder.decode();
    if (buffer.trim()) yield buffer;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function* readSseEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<AskEvent> {
  for await (const block of readChunks(body, /\r?\n\r?\n/)) {
    const event = sseToAskEvent(block);
    if (event) yield event;
  }
}
