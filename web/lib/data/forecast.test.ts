import { describe, expect, it } from "vitest";
import type { BacktestRow, ForecastDiagnostics, ForecastRun } from "@/lib/api/types";
import {
  accuracyRows,
  baselineVerdict,
  comparisonSummary,
  datedRows,
  importanceItems,
  isRunId,
  loadForecastDiagnostics,
  residual,
  runRows,
  weekdayRows,
} from "./forecast";

const DIAGNOSTICS: ForecastDiagnostics = { reliable: true, beatsBaseline: true, warnings: [], validationMethod: "recursive-holdout-v1" };

function row(patch: Partial<BacktestRow>): BacktestRow {
  return {
    date: "2026-12-01", day: "Tuesday", actualNet: null, predictedNet: null, error: null, absPctError: null,
    actualFood: null, predictedFood: null, actualBev: null, predictedBev: null, baselineNet: null, ...patch,
  };
}

function run(id: string, createdAt: string, status: ForecastRun["status"] = "SUCCEEDED", diagnostics: ForecastDiagnostics | null = DIAGNOSTICS): ForecastRun {
  return {
    id, status, targetMetric: "sales.net", historyFrom: "2025-12-01", historyTo: "2026-12-16", horizonDays: 90, createdAt,
    series: status === "SUCCEEDED" ? [{ date: "2026-12-17", median: 9000, p10: 8000, p90: 10000, food: null, bev: null }] : null,
    errorMessage: null, diagnostics,
  };
}

describe("baselineVerdict", () => {
  it("never reads an unreported check as a pass", () => {
    expect(baselineVerdict(DIAGNOSTICS)).toBe("beats");
    expect(baselineVerdict({ ...DIAGNOSTICS, beatsBaseline: false })).toBe("behind");
    expect(baselineVerdict({ ...DIAGNOSTICS, beatsBaseline: null })).toBe("unknown");
    expect(baselineVerdict({ ...DIAGNOSTICS, validationMethod: null })).toBe("fitted");
    expect(baselineVerdict(null)).toBeNull();
  });
});

describe("accuracyRows", () => {
  it("keeps a missing score missing", () => {
    const rows = accuracyRows({ ...DIAGNOSTICS, holdoutNetXgboost: { mae: 600, rmse: 800, mape: 4.6, n: 72 }, cvNetBaseline: { mae: 900, rmse: null, mape: null, n: 215 } });
    expect(rows[0]).toMatchObject({ modelMae: 600, modelMape: 4.6, baselineMae: null, baselineMape: null, days: 72 });
    expect(rows[1]).toMatchObject({ modelMae: null, baselineMae: 900, baselineMape: null, days: 215 });
  });
});

describe("importanceItems", () => {
  it("ranks scored features by share and lists unscored ones apart", () => {
    const { items, unscored } = importanceItems({ ...DIAGNOSTICS, importance: [
      { feature: "is_friday", importance: 1 }, { feature: "booked_covers", importance: 3 }, { feature: "service_rain_mm", importance: null }, { feature: null, importance: 2 },
    ] });
    expect(items.map(item => [item.label, item.share])).toEqual([["Booked covers", 75], ["Is friday", 25]]);
    expect(unscored).toEqual(["Service rain mm"]);
  });
});

describe("backtest rows", () => {
  it("derive a residual only when both figures exist", () => {
    expect(residual(row({ error: -120 }))).toBe(-120);
    expect(residual(row({ actualNet: 1000, predictedNet: 900 }))).toBe(100);
    expect(residual(row({ predictedNet: 900 }))).toBeNull();
  });
  it("drop undated rows and sort by date", () => {
    expect(datedRows([row({ date: "2026-12-03" }), row({ date: null }), row({ date: "2026-12-02" })]).map(r => r.date)).toEqual(["2026-12-02", "2026-12-03"]);
  });
  it("order weekdays Monday first", () => {
    const rows = ["Sunday", "Monday", "Friday"].map(day => ({ day, n: 1, mae: 1, mape: 1, meanActual: 1, meanPredicted: 1 }));
    expect(weekdayRows([...rows, { ...rows[0], day: null }]).map(r => r.day)).toEqual(["Monday", "Friday", "Sunday"]);
  });
});

describe("comparisonSummary", () => {
  it("turns the fraction MAPE into a percent and counts days still to come", () => {
    expect(comparisonSummary({ runId: "a", mape: 0.0412, mae: 512, points: [
      { date: "2026-12-01", predictedMedian: 1, actual: 2 }, { date: "2026-12-02", predictedMedian: 1, actual: null },
    ] })).toEqual({ mapePercent: 4.12, mae: 512, compared: 1, awaiting: 1 });
  });
  it("leaves accuracy missing before any actual arrives", () => {
    expect(comparisonSummary({ runId: "a", mape: null, mae: null, points: [] })).toEqual({ mapePercent: null, mae: null, compared: 0, awaiting: 0 });
  });
});

describe("runRows", () => {
  it("lists newest first, marks the open run and gives no verdict to unfinished runs", () => {
    const rows = runRows([run("old", "2026-11-01T00:00:00Z"), run("new", "2026-12-01T00:00:00Z", "FAILED")], { kind: "error" }, "old", id => `/x?forecast=${id}`);
    expect(rows.map(r => [r.id, r.selected, r.verdict, r.metric])).toEqual([["new", false, null, "sales.net"], ["old", true, "beats", "sales.net"]]);
  });
});

describe("loadForecastDiagnostics", () => {
  const runs = [run("latest", "2026-12-16T19:00:00Z"), run("older", "2026-11-20T19:00:00Z")];
  const api = {
    listForecastRuns: async () => runs,
    listForecastMetrics: async () => [],
    getForecastRun: async (id: string) => runs.find(r => r.id === id)!,
    getForecastComparison: async (id: string) => ({ runId: id, mape: null, mae: null, points: [] }),
  };
  it("opens the latest finished run by default and a past run by id", async () => {
    expect((await loadForecastDiagnostics(api, "model", null)).selected).toEqual({ kind: "ok", value: runs[0] });
    const past = await loadForecastDiagnostics(api, "accuracy", "older");
    expect(past.selected).toEqual({ kind: "ok", value: runs[1] });
    expect(past.latestId).toBe("latest");
    expect(past.comparison).toEqual({ kind: "ok", value: { runId: "older", mape: null, mae: null, points: [] } });
  });
  it("ignores a malformed id and only compares on the accuracy tab", async () => {
    expect(isRunId("../etc")).toBe(false);
    const model = await loadForecastDiagnostics(api, "model", "../etc");
    expect(model.selected).toEqual({ kind: "ok", value: runs[0] });
    expect(model.comparison).toBeNull();
  });
});
