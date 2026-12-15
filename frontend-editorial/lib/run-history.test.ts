import { describe, expect, it } from "vitest";
import { aggregatePlatforms, ALL_SOURCES, datasetKey, datasetLabel, formatDurationSeconds, historyStatusToConnectorStatus, runDayCoverage, sourcesWithRuns } from "./run-history";
import { sourceIdentity } from "./sources";
import type { RunHistoryConnectorSummary, RunHistorySourceDaily } from "./api/types";

describe("datasetKey and datasetLabel", () => {
  it("collapses dataset windows while keeping the delivery family", () => {
    expect(datasetKey("sale-items:2026-12-01")).toBe("sale-items");
    expect(datasetKey("ctb-wastage-detail#42")).toBe("ctb-wastage-detail");
    expect(datasetLabel("ctb-wastage")).toBe("Wastage");
    expect(datasetLabel("ctb-stocktakes")).toBe("Stocktakes");
    expect(datasetLabel("sale-items:2026-12-01")).toBe("Sale items");
    expect(datasetLabel("UNSCOPED")).toBe("Not attributed");
  });
});

describe("historyStatusToConnectorStatus", () => {
  it("maps recorded outcomes onto the shared connector vocabulary", () => {
    expect(historyStatusToConnectorStatus("SUCCESS")).toBe("success");
    expect(historyStatusToConnectorStatus("NO_NEW_DATA")).toBe("no_new_data");
    expect(historyStatusToConnectorStatus("PARTIAL")).toBe("partial");
    expect(historyStatusToConnectorStatus("FAILED")).toBe("failed");
  });
});

describe("formatDurationSeconds", () => {
  it("keeps missing durations missing", () => {
    expect(formatDurationSeconds(null)).toBe("—");
    expect(formatDurationSeconds(42)).toBe("42s");
    expect(formatDurationSeconds(7 * 60)).toBe("7m");
    expect(formatDurationSeconds(90 * 60)).toBe("1.5h");
  });
});

function connector(overrides: Partial<RunHistoryConnectorSummary> & { source: string; connectorName: string }): RunHistoryConnectorSummary {
  return {
    total: 0,
    success: 0,
    partial: 0,
    failed: 0,
    noNewData: 0,
    running: 0,
    withNotes: 0,
    lastRunAt: null,
    lastFailureAt: null,
    meanDurationSeconds: null,
    meanFailureDurationSeconds: null,
    ...overrides,
  };
}

describe("aggregatePlatforms", () => {
  it("rolls connector rows up and weights failure duration by failing runs", () => {
    const platforms = aggregatePlatforms([
      connector({ source: "CTB", connectorName: "ctb-revenue", total: 10, success: 6, partial: 2, failed: 1, noNewData: 1, lastRunAt: "2026-12-10T10:00:00Z", lastFailureAt: "2026-12-09T10:00:00Z", meanFailureDurationSeconds: 60 }),
      connector({ source: "CTB", connectorName: "ctb-sftp", total: 4, success: 4, meanFailureDurationSeconds: null }),
      connector({ source: "TANDA", connectorName: "tanda-api", total: 3, failed: 3, lastFailureAt: "2026-12-08T10:00:00Z", meanFailureDurationSeconds: 120 }),
    ]);
    const ctb = platforms.find((p) => p.source === "CTB");
    expect(ctb).toMatchObject({ total: 14, success: 10, partial: 2, failed: 1, noNewData: 1, lastFailureAt: "2026-12-09T10:00:00Z" });
    expect(ctb?.meanFailureDurationSeconds).toBe(60);
    expect(platforms.find((p) => p.source === "TANDA")?.meanFailureDurationSeconds).toBe(120);
  });
});

describe("runDayCoverage", () => {
  const daily: RunHistorySourceDaily = {
    zone: "Australia/Melbourne",
    firstDate: "2026-12-01",
    lastDate: "2026-12-04",
    days: [
      { source: "CTB", date: "2026-12-01", success: 1, partial: 0, failed: 1, noNewData: 0, running: 0 },
      { source: "LIGHTSPEED", date: "2026-12-01", success: 0, partial: 1, failed: 0, noNewData: 0, running: 0 },
      { source: "LIGHTSPEED", date: "2026-12-02", success: 0, partial: 2, failed: 0, noNewData: 0, running: 0 },
      { source: "CTB", date: "2026-12-03", success: 2, partial: 0, failed: 0, noNewData: 1, running: 0 },
    ],
  };
  const byDate = (source: string) => Object.fromEntries(runDayCoverage(daily, source).days.map(day => [day.date, day]));

  it("overlays every source on the worst outcome and sums their errors", () => {
    const all = byDate(ALL_SOURCES);
    expect(all["2026-12-01"]).toMatchObject({ status: "missing", count: 2 });
    expect(all["2026-12-01"].detail).toEqual(["Cooking the Books · 2 runs: 1 failed, 1 succeeded", "Lightspeed · 1 run: 1 partial"]);
    expect(all["2026-12-02"]).toMatchObject({ status: "partial", count: 2 });
    expect(all["2026-12-03"]).toMatchObject({ status: "clean", count: 0 });
    expect(all["2026-12-04"]).toMatchObject({ status: "idle", count: 0 });
  });

  it("keeps each source's own days, marking days without its runs as no runs", () => {
    const lightspeed = byDate("LIGHTSPEED");
    expect(lightspeed["2026-12-01"]).toMatchObject({ status: "partial", count: 1, detail: ["1 run: 1 partial"] });
    expect(lightspeed["2026-12-03"].status).toBe("idle");
    expect(sourcesWithRuns(daily)).toEqual(["CTB", "LIGHTSPEED"].sort((a, b) => sourceIdentity(a).label.localeCompare(sourceIdentity(b).label)));
  });
});
