import { describe, expect, it } from "vitest";
import { demoDataCompleteness } from "./api/demo-data-completeness";
import { cadenceLabel, completenessRows, parseCellKey, recoveryPath, statusCounts } from "./data-completeness";

describe("data completeness helpers", () => {
  it("parses only well-formed source-day keys from the URL", () => {
    expect(parseCellKey("OPENTABLE:2026-12-03")).toEqual({ source: "OPENTABLE", date: "2026-12-03" });
    expect(parseCellKey("opentable:2026-12-03")).toBeNull();
    expect(parseCellKey("CTB:2026-12")).toBeNull();
    expect(parseCellKey(null)).toBeNull();
  });

  it("states that a failure without a recovery path stays an open gap", () => {
    const issue = { type: "UNCLASSIFIED_SOURCE_FAILURE", connectorName: "ctb-revenue", runs: 1, latestRunId: "r" };
    expect(recoveryPath({ ...issue, failureClass: "NON_RECOVERABLE" })).toMatch(/No known recovery path/);
    expect(recoveryPath({ ...issue, type: "OPENTABLE_SIGN_IN_NEEDED", failureClass: "RECOVERABLE" })).toMatch(/Sign in from Data health/);
  });

  it("orders the four sources first and keeps every day for each", () => {
    const data = demoDataCompleteness({ from: "2026-11-20", to: "2026-12-03" }, new Date(2026, 11, 4, 10));
    const rows = completenessRows(data);
    expect(rows.map((r) => r.source)).toEqual(["LIGHTSPEED", "CTB", "TANDA", "OPENTABLE"]);
    expect(rows.every((r) => r.days.size === 14)).toBe(true);
  });

  it("names expected cadences", () => {
    expect(cadenceLabel(60)).toBe("hourly");
    expect(cadenceLabel(1440)).toBe("daily");
    expect(cadenceLabel(180)).toBe("every 3 hours");
  });
});

describe("demo completeness fixture", () => {
  const data = demoDataCompleteness({ from: "2026-11-20", to: "2026-12-03" }, new Date(2026, 11, 4, 10));

  it("exercises the failed, missing, held, not-expected and empty states", () => {
    const counts = statusCounts(data);
    expect(counts.FAILED).toBeGreaterThan(0);
    expect(counts.MISSING).toBeGreaterThan(0);
    expect(counts.NEEDS_REVIEW).toBeGreaterThan(0);
    expect(counts.NOT_EXPECTED).toBeGreaterThan(0);
    expect(counts.EMPTY).toBeGreaterThan(0);
  });

  it("keeps Tanda before 23 November out of the expectation and OpenTable missing after its last capture", () => {
    expect(data.days.find((d) => d.source === "TANDA" && d.date === "2026-11-22")?.status).toBe("NOT_EXPECTED");
    const opentable = data.sources.find((s) => s.source === "OPENTABLE");
    expect(opentable).toMatchObject({ signInNeeded: true, stale: true, capturedThrough: "2026-11-30" });
    expect(data.days.find((d) => d.source === "OPENTABLE" && d.date === "2026-12-02")?.status).toBe("MISSING");
  });

  it("includes a sales conflict and a day where CTB is missing rather than zero", () => {
    expect(data.salesAgreement.some((a) => a.conflict)).toBe(true);
    const ctbMissing = data.salesAgreement.find((a) => a.ctb === null);
    expect(ctbMissing?.difference).toBeNull();
    expect(ctbMissing?.conflict).toBe(false);
  });
});
