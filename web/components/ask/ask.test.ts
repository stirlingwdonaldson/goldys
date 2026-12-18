import { describe, expect, it } from "vitest";
import { readSseEvents, sseToAskEvent } from "@/lib/api/ask-schema";
import { createDemoAskApi } from "@/lib/api/demo-ask";
import { failureKind } from "./ask-client";
import { contextDifference } from "./ask-context";
import { askRequestBody, backendAskInput, parseAskRequest, type AskContext } from "./ask-request";
import { turnsFromThread } from "./ask-session";
import { answerBlocks } from "./answer-text";
import { instantLabel, trustIssues } from "./answer-trust";
import { widgetNumber, widgetUnit } from "./answer-widget";

const context: AskContext = { page: "/sales", period: { grain: "week", start: "2026-12-07" }, scope: "food" };
const threadId = "5d0f6a0e-4c3b-4a8e-9a43-0a6f0e1c2b11";

function stream(text: string): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream({ start(controller) { controller.enqueue(bytes.slice(0, 7)); controller.enqueue(bytes.slice(7)); controller.close(); } });
}

describe("Ask request", () => {
  it("round-trips the page context and drops it before the backend call", () => {
    const parsed = parseAskRequest(JSON.parse(askRequestBody({ threadId, message: " Why? ", context })));
    expect(parsed).toEqual({ threadId, message: "Why?", context });
    expect(backendAskInput(parsed!)).toEqual({ threadId, message: "Why?" });
  });
  it("rejects blank questions, bad periods and off-site pages", () => {
    const body = JSON.parse(askRequestBody({ threadId, message: "Why?", context }));
    expect(parseAskRequest({ ...body, message: "  " })).toBeNull();
    expect(parseAskRequest({ ...body, context: { ...body.context, period: "week:2026-12-08" } })).toBeNull();
    expect(parseAskRequest({ ...body, context: { ...body.context, page: "https://example.com" } })).toBeNull();
    expect(parseAskRequest({ ...body, threadId: "x" })).toBeNull();
  });
});

describe("Ask stream", () => {
  it("reads Java's server-sent events across chunk boundaries", async () => {
    const answer = { widgets: [], trace: [], asOf: "2026-12-15T00:00:00Z", notices: [] };
    const events = [];
    for await (const event of readSseEvents(stream(`event:text\ndata:{"delta":"Hi"}\n\nevent:answer\ndata:${JSON.stringify(answer)}\n\n`))) events.push(event);
    expect(events).toEqual([{ type: "text", delta: "Hi" }, { type: "answer", answer }]);
  });
  it("rejects malformed events", () => {
    expect(() => sseToAskEvent("event:text\ndata:{\"delta\":3}")).toThrow();
  });
  it("maps failures to visible states", () => {
    expect(failureKind(403, "NOT_PERMITTED")).toBe("denied");
    expect(failureKind(401, undefined)).toBe("signedOut");
    expect(failureKind(503, "NOT_CONFIGURED")).toBe("unconfigured");
    expect(failureKind(502, "NETWORK_ERROR")).toBe("failed");
  });
  it("streams the demo answer as text, then the answer", async () => {
    const events = [];
    for await (const event of await createDemoAskApi().askGoldys({ threadId, message: "labour last week?" })) events.push(event);
    expect(events.filter(event => event.type === "text").map(event => event.type === "text" ? event.delta : "").join("")).toContain("Labour was 31.2%");
    expect(events.at(-1)?.type).toBe("answer");
  });
});

describe("Ask answers", () => {
  it("splits text into paragraphs and lists", () => {
    expect(answerBlocks("Intro:\n- a\n- b\n\nEnd.")).toEqual([
      { kind: "paragraph", text: "Intro:" }, { kind: "list", items: ["a", "b"] }, { kind: "paragraph", text: "End." },
    ]);
  });
  it("surfaces missing days, incomplete data and conflicts", () => {
    const provenance = { metric: "labour.percent", range: { from: "2026-12-07", to: "2026-12-13" }, dataFreshness: null, missingPeriods: ["2026-12-10"], trust: { state: "CONFLICTED" as const, freshness: "STALE" as const } };
    expect(trustIssues([{ tool: "t", description: "d", provenance: [provenance] }])).toEqual([
      { kind: "conflict", text: "Labour percent: sources disagree" },
      { kind: "partial", text: "Labour percent: no data for Thu 10 Dec" },
      { kind: "partial", text: "Labour percent: source data is late" },
      { kind: "partial", text: "Labour percent: data freshness unknown" },
    ]);
  });
  it("shows unknown freshness and trust, and a known as-of time in venue time", () => {
    const provenance = { metric: "sales.net", range: { from: "2026-12-07", to: "2026-12-13" }, dataFreshness: "2026-12-15T02:10:00Z", missingPeriods: [], trust: null };
    expect(trustIssues([{ tool: "t", description: "d", provenance: [provenance] }])).toEqual([{ kind: "partial", text: "Sales net: trust state unknown" }]);
    expect(trustIssues([{ tool: "t", description: "d", provenance: [{ ...provenance, trust: { state: "VERIFIED" as const, freshness: "FRESH" as const } }] }])).toEqual([]);
    expect(instantLabel("2026-12-15T02:10:00Z")).toBe("Tue 15 Dec 1:10pm");
    expect(instantLabel(null)).toBeNull();
    expect(instantLabel("not a time")).toBeNull();
  });
  it("keeps percent widgets as ratios and unknown formats unformatted", () => {
    expect(widgetNumber(0.312, "percent")).toBeCloseTo(31.2);
    expect(widgetUnit("text")).toBeNull();
  });
  it("names only what differs from the context on screen", () => {
    expect(contextDifference(context, context, "2026-12-17")).toEqual([]);
    expect(contextDifference(context, { ...context, page: "/labour", scope: "both" }, "2026-12-17")).toEqual(["Sales & menu", "Food"]);
  });
  it("rebuilds turns from a saved conversation", () => {
    const turns = turnsFromThread({ id: threadId, title: "t", messages: [
      { id: "1", role: "user", content: "Q", toolTrace: [], createdAt: "2026-12-15T00:00:00Z" },
      { id: "2", role: "assistant", content: "A", toolTrace: [], createdAt: "2026-12-15T00:01:00Z" },
    ] });
    expect(turns).toHaveLength(1);
    expect(turns[0]).toMatchObject({ question: "Q", text: "A", status: "done", context: null });
  });
});
