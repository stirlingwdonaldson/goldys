import { describe, expect, it } from "vitest";
import type { SourceFreshness } from "@/lib/api";
import type { SourceGroup } from "@/lib/sources";
import { formatRecentTime } from "@/lib/format";
import { sourceVerdict } from "./source-verdict";

const now = new Date("2026-12-16T09:00:00+11:00");

function group(patch: Partial<SourceGroup>): SourceGroup {
  return { source: "LIGHTSPEED", connectors: [], status: "success", lastRunAt: "2026-12-04T11:00:00+11:00",
    failureCount: 0, failure: null, runnable: true, syncable: false, ...patch };
}

function fresh(patch: Partial<SourceFreshness>): SourceFreshness {
  return { source: "LIGHTSPEED", lastRunAt: null, lastSuccessAt: null, expectedEveryMinutes: 1440,
    stale: false, signInNeeded: false, capturedThrough: null, ...patch };
}

describe("sourceVerdict", () => {
  it("says a working source is working and when data last arrived", () => {
    const verdict = sourceVerdict(group({}), null, now);
    expect(verdict).toMatchObject({ tone: "good", next: null });
    expect(verdict.summary).toBe(`Working. Last data ${formatRecentTime("2026-12-04T11:00:00+11:00", now)}.`);
  });

  it("tells the user to set up a source that has never run", () => {
    const verdict = sourceVerdict(group({ source: "OPENTABLE", status: "never_run", lastRunAt: null, syncable: true }), null, now);
    expect(verdict.summary).toBe("Never run. No data received yet.");
    expect(verdict.next).toMatch(/^Set up: Sign in with Sync OpenTable/);
  });

  it("does not invent last data for a failed run", () => {
    const verdict = sourceVerdict(group({ status: "failed" }), null, now);
    expect(verdict.tone).toBe("failed");
    expect(verdict.summary).toContain("No data received yet.");
    expect(verdict.next).toMatch(/run it again/);
  });

  it("prefers the freshness read for sign-in and lateness", () => {
    expect(sourceVerdict(group({ status: "never_run", lastRunAt: null }), fresh({ signInNeeded: true, lastSuccessAt: "2026-12-12T10:00:00+11:00" }), now).summary)
      .toBe(`Sign-in needed. Last data ${formatRecentTime("2026-12-12T10:00:00+11:00", now)}.`);
    expect(sourceVerdict(group({}), fresh({ stale: true, lastSuccessAt: "2026-12-12T10:00:00+11:00" }), now))
      .toMatchObject({ tone: "attention", next: "Expected daily. Check its run history for the cause." });
  });
});
