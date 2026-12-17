import { describe, expect, it } from "vitest";
import type { CompletenessSourceDay, ConnectorStatus } from "@/lib/api/types";
import { formatWhen, sourceIssues, summariseSources } from "./sources";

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

describe("formatWhen", () => {
  it("uses the venue's day", () => {
    expect(formatWhen("2026-12-16T19:30:00Z", "2026-12-17")).toBe("today 6:30am");
    expect(formatWhen("2026-12-15T19:30:00Z", "2026-12-17")).toBe("yesterday 6:30am");
  });
});
