import { describe, expect, it } from "vitest";
import type { CompletenessSourceDay, ConnectorStatus, SourceFreshness } from "@/lib/api/types";
import { sourceSheetView } from "./sheets";
import { formatWhen, heldReason, sourceIssues, summariseSources } from "./sources";

const connector = (source: string, status: ConnectorStatus["status"], extra: Partial<ConnectorStatus> = {}): ConnectorStatus =>
  ({ source, connectorName: `${source.toLowerCase()}-api`, lastRunAt: "2026-12-15T19:00:00Z", status, failureCount: 0, runnable: false, ...extra });

const missing = (source: string, date: string): CompletenessSourceDay => ({ source, date, status: "MISSING", reason: "No data received" });

describe("summariseSources", () => {
  it("orders known sources first and never counts a failed run as a delivery", () => {
    const sources = summariseSources([connector("OPENTABLE", "success"), connector("TANDA", "failed"), connector("LIGHTSPEED", "success")], []);
    expect(sources.map(source => source.code)).toEqual(["LIGHTSPEED", "TANDA", "OPENTABLE"]);
    expect(sources[1]).toMatchObject({ state: "failing", lastDelivered: null });
  });

  it("names missing days and keeps healthy sources quiet", () => {
    const sources = summariseSources([connector("LIGHTSPEED", "success"), connector("CTB", "success")], [missing("LIGHTSPEED", "2026-12-03")]);
    const issues = sourceIssues(sources, iso => iso);
    expect(issues).toHaveLength(1);
    expect(issues[0].title).toBe("Lightspeed didn't send Thu 3 Dec");
  });

  it("lists a failing source's missing days too, failures first", () => {
    const sources = summariseSources([connector("CTB", "partial"), connector("TANDA", "failed")], [missing("TANDA", "2026-12-03")]);
    expect(sourceIssues(sources, iso => iso).map(issue => issue.state)).toEqual(["failing", "gaps", "held"]);
  });

  it("says a source that has never run hasn't sent anything", () => {
    const issues = sourceIssues(summariseSources([connector("OPENTABLE", "never_run", { lastRunAt: null })], []), iso => iso);
    expect(issues).toEqual([expect.objectContaining({ state: "nothing", title: "OpenTable hasn't sent anything yet" })]);
  });
});

const fresh = (source: string, extra: Partial<SourceFreshness> = {}): SourceFreshness =>
  ({ source, lastRunAt: "2026-12-15T19:00:00Z", lastSuccessAt: "2026-12-15T19:00:00Z", stale: false, signInNeeded: false, capturedThrough: "2026-12-15", ...extra });

describe("summariseSources with freshness and held days", () => {
  it("puts a source that needs sign-in first and says what to do, instead of a bare failure", () => {
    const sources = summariseSources([connector("TANDA", "failed"), connector("OPENTABLE", "failed")], [],
      [fresh("OPENTABLE", { signInNeeded: true, stale: true, lastSuccessAt: "2026-12-12T18:45:00Z" })]);
    expect(sources[1]).toMatchObject({ code: "OPENTABLE", state: "signIn", lastDelivered: "2026-12-12T18:45:00Z" });
    const issues = sourceIssues(sources, iso => iso);
    expect(issues.map(issue => `${issue.source}:${issue.state}`)).toEqual(["OPENTABLE:signIn", "TANDA:failing"]);
    expect(issues[0]).toMatchObject({ title: "OpenTable needs you to sign in again", detail: expect.stringContaining("Sync OpenTable") });
  });

  it("shows a stale source as late with its last successful load", () => {
    const sources = summariseSources([connector("CTB", "success")], [], [fresh("CTB", { stale: true, lastSuccessAt: "2026-12-12T20:00:00Z" })]);
    expect(sources[0]).toMatchObject({ state: "late", lastDelivered: "2026-12-12T20:00:00Z" });
    expect(sourceIssues(sources, iso => `at ${iso}`)).toEqual([expect.objectContaining({ state: "late", title: "Cooking the Books is late. It last delivered at 2026-12-12T20:00:00Z" })]);
  });

  it("makes held days partial and names their reason", () => {
    const held: CompletenessSourceDay = { source: "CTB", date: "2026-12-14", status: "NEEDS_REVIEW", reason: "Held or needs review: INVOICE_IDENTITY_WITHHELD." };
    const sources = summariseSources([connector("CTB", "success")], [held]);
    expect(sources[0]).toMatchObject({ state: "held", heldDays: [{ date: "2026-12-14", reason: "Held an invoice until its supplier is confirmed" }] });
    expect(sourceIssues(sources, iso => iso)).toEqual([expect.objectContaining({ state: "held", title: "Cooking the Books held Mon 14 Dec for a check",
      detail: "Held an invoice until its supplier is confirmed. Wastage and invoice purchases for that day are partial until someone checks." })]);
  });

  it("stays quiet when freshness is fine and claims nothing without it", () => {
    expect(summariseSources([connector("CTB", "success")], [], [fresh("CTB")])[0].state).toBe("ok");
    expect(summariseSources([connector("CTB", "success")], [])[0]).toMatchObject({ state: "ok", late: false, signInNeeded: false });
  });
});

describe("heldReason", () => {
  it("names each held type and passes other reasons through", () => {
    expect(heldReason("Held or needs review: CONNECTOR_SCHEMA_MISMATCH, INVOICE_IDENTITY_WITHHELD.")).toBe("Sent data in a shape Goldy's doesn't read; Held an invoice until its supplier is confirmed");
    expect(heldReason("Waiting on the supplier")).toBe("Waiting on the supplier");
  });
});

describe("formatWhen", () => {
  it("uses the venue's day", () => {
    expect(formatWhen("2026-12-16T19:30:00Z", "2026-12-17")).toBe("today 6:30am");
    expect(formatWhen("2026-12-15T19:30:00Z", "2026-12-17")).toBe("yesterday 6:30am");
  });
});

describe("sourceSheetView", () => {
  it("tells the owner how to sign OpenTable in, and doesn't also call it late", () => {
    const [source] = summariseSources([connector("OPENTABLE", "failed")], [], [fresh("OPENTABLE", { signInNeeded: true, stale: true })]);
    const view = sourceSheetView({ source, failures: { kind: "ok", value: [] } }, iso => iso, "/data/sources");
    expect(view.problems.map(problem => problem.id)).toEqual(["sign-in"]);
    expect(view.problems[0].link).toEqual({ href: "/classic/data-health", label: "Open Data health in the classic app" });
  });
});
