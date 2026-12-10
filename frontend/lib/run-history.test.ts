import { describe, expect, it } from "vitest";
import { aggregatePlatforms, datasetKey, datasetLabel, formatDurationSeconds, historyStatusToConnectorStatus } from "./run-history";
import type { RunHistoryConnectorSummary } from "./api/types";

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
    // CTB has one failing run, so its 60s mean remains 60s after weighting.
    expect(ctb?.meanFailureDurationSeconds).toBe(60);
    expect(platforms.find((p) => p.source === "TANDA")?.meanFailureDurationSeconds).toBe(120);
  });
});
