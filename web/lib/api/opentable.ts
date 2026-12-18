import { z } from "zod";
import { parseSseBlock, readChunks } from "./ask-schema";
import type { OpenTableEvent, OpenTableInput } from "./types";

const stateSchema = z.object({
  state: z.enum(["DISCONNECTED", "LOGIN_REQUIRED", "SYNCING", "DONE", "FAILED"]),
  mode: z.enum(["INCREMENTAL", "FULL"]),
  runStatus: z.string().nullable(),
  detail: z.string().nullable(),
  at: z.string(),
});

const frameSchema = z.object({ jpegBase64: z.string(), width: z.number().positive(), height: z.number().positive() });

export const openTableEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("state"), state: stateSchema }),
  z.object({ type: z.literal("frame"), frame: frameSchema }),
]);

export const openTableStateSchema = stateSchema;

const point = { x: z.number().finite(), y: z.number().finite() };
const MAX_TEXT = 256;

export const openTableInputSchema: z.ZodType<OpenTableInput> = z.discriminatedUnion("type", [
  z.object({ type: z.literal("mouse"), action: z.enum(["down", "up", "move"]), ...point,
    button: z.enum(["none", "left", "middle", "right"]).optional(), clickCount: z.number().int().min(0).max(3).optional() }),
  z.object({ type: z.literal("wheel"), ...point, deltaX: z.number().finite(), deltaY: z.number().finite() }),
  z.object({ type: z.literal("key"), action: z.enum(["down", "up"]), key: z.string().min(1).max(32), modifiers: z.number().int().min(0).max(15).optional() }),
  z.object({ type: z.literal("text"), text: z.string().min(1).max(MAX_TEXT) }),
]);

export const OPENTABLE_TEXT_CHUNK = MAX_TEXT;

export function sseToOpenTableEvent(block: string): OpenTableEvent | null {
  const { event, data } = parseSseBlock(block);
  if (!data || (event !== "state" && event !== "frame")) return null;
  const parsed = openTableEventSchema.safeParse(event === "state" ? { type: "state", state: JSON.parse(data) } : { type: "frame", frame: JSON.parse(data) });
  return parsed.success ? parsed.data : null;
}

export async function* readOpenTableSse(body: ReadableStream<Uint8Array>): AsyncGenerator<OpenTableEvent> {
  for await (const block of readChunks(body, /\r?\n\r?\n/)) {
    const event = sseToOpenTableEvent(block);
    if (event) yield event;
  }
}
