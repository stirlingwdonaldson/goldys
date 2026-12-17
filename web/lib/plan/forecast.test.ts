import { describe, expect, it } from "vitest";
import type { ForecastDay, ForecastRun } from "@/lib/api/types";
import { addDays } from "@/lib/url-state/period";
import { forecastWeeks, pickRuns, upcomingWeeks, weekFigures } from "./forecast";
import { applyScenario, NO_CHANGE, scenarioDay, scenarioTotals } from "./scenario";

const day = (date: string, median = 1000): ForecastDay => ({ date, median, p10: median - 100, p90: median + 100, food: 400, bev: 500 });

function run(id: string, status: ForecastRun["status"], createdAt: string, series: ForecastDay[] | null = null): ForecastRun {
  return { id, status, targetMetric: "sales.net", historyFrom: "2025-12-01", historyTo: "2026-12-16", horizonDays: 90, createdAt, series, errorMessage: null, diagnostics: null };
}

const WEEK = "2026-12-21";
const fullWeek = Array.from({ length: 7 }, (_, index) => day(addDays(WEEK, index)));

describe("pickRuns", () => {
  it("shows the newest finished run and reports a newer one still running", () => {
    const picked = pickRuns([
      run("old", "SUCCEEDED", "2026-12-01T00:00:00Z", fullWeek),
      run("new", "RUNNING", "2026-12-17T00:00:00Z"),
      run("mid", "SUCCEEDED", "2026-12-10T00:00:00Z", fullWeek),
    ]);
    expect(picked.shown?.id).toBe("mid");
    expect(picked.pending?.id).toBe("new");
    expect(picked.failed).toBeNull();
  });

  it("reports a newer failure", () => {
    expect(pickRuns([run("bad", "FAILED", "2026-12-17T00:00:00Z")]).failed?.id).toBe("bad");
  });
});

describe("forecast weeks", () => {
  it("starts at next week", () => {
    expect(upcomingWeeks(2027, "2026-12-17")[0]).toBe(WEEK);
  });

  it("leaves a week the forecast only partly covers missing, never partial", () => {
    const weeks = forecastWeeks(run("r", "SUCCEEDED", "x", [...fullWeek, day("2026-12-28")]), [WEEK, "2026-12-28"],
      [[{ id: "sales_target", value: 7500, effectiveFrom: WEEK, source: "s" }], []]);
    expect(weekFigures(weeks[0], "both")).toEqual({ week: WEEK, target: 7500, forecast: 7000, low: 6300, high: 7700 });
    expect(weekFigures(weeks[1], "both")).toMatchObject({ forecast: null, target: null });
    expect(weekFigures(weeks[0], "food")).toMatchObject({ forecast: 2800, low: null, high: null });
  });
});

describe("scenarios", () => {
  const weeks = forecastWeeks(run("r", "SUCCEEDED", "x", fullWeek), [WEEK], [[]]);

  it("changes nothing with no levers", () => {
    expect(applyScenario(weeks, NO_CHANGE, "both")[0]).toMatchObject({ forecast: 7000, scenario: 7000 });
  });

  it("raises food prices with a volume drop-off and keeps other sales on volume only", () => {
    expect(scenarioDay(day(WEEK), 0, { ...NO_CHANGE, foodPrice: 10, dropOff: 5 }, "both")).toBeCloseTo(400 * 1.1 * 0.95 + 500 * 0.95 + 100 * 0.95);
  });

  it("applies traffic only on the chosen days and adds a session split by the day's mix", () => {
    const scenario = { ...NO_CHANGE, traffic: 20, trafficDays: [4], sessionDay: 2, sessionCovers: 50, sessionSpend: 36 };
    expect(applyScenario(weeks, scenario, "both")[0].scenario).toBeCloseTo(7000 + 200 + 1800);
    expect(scenarioDay(day(WEEK), 2, scenario, "food")).toBeCloseTo(400 + 1800 * 400 / 900);
  });

  it("totals only weeks with a forecast and drops the target when one week has none", () => {
    const totals = scenarioTotals([
      { week: "a", target: 100, forecast: 90, scenario: 95 },
      { week: "b", target: null, forecast: 80, scenario: 85 },
      { week: "c", target: 100, forecast: null, scenario: null },
    ]);
    expect(totals).toEqual({ weeks: 2, forecast: 170, scenario: 180, target: null });
  });
});
