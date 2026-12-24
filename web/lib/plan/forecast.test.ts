import { describe, expect, it } from "vitest";
import type { ForecastDay, ForecastRun } from "@/lib/api/types";
import { addDays } from "@/lib/url-state/period";
import { forecastDrivers, forecastWeeks, isStale, loadForecastView, nextDays, pickRuns, upcomingWeeks, weekFigures } from "./forecast";
import { applyScenario, NO_CHANGE, scenarioDay, scenarioTotals } from "./scenario";

const day = (date: string, median = 1000): ForecastDay => ({ date, median, p10: median - 100, p90: median + 100, food: 400, bev: 500 });

function run(id: string, status: ForecastRun["status"], createdAt: string, series: ForecastDay[] | null = null): ForecastRun {
  return { id, status, targetMetric: "sales.net", historyFrom: "2025-12-01", historyTo: "2026-12-16", horizonDays: 90, createdAt, series, errorMessage: null };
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

  it("prefers the newest run that reaches the given date over a newer short one", () => {
    const short = [day("2026-12-18"), day("2026-12-19")];
    const picked = pickRuns([
      run("short", "SUCCEEDED", "2026-12-17T00:00:00Z", short),
      run("long", "SUCCEEDED", "2026-12-10T00:00:00Z", fullWeek),
    ], "2026-12-27");
    expect(picked.shown?.id).toBe("long");
    expect(pickRuns([run("short", "SUCCEEDED", "2026-12-17T00:00:00Z", short)], "2026-12-27").shown?.id).toBe("short");
  });

  it("reports a newer failure", () => {
    expect(pickRuns([run("bad", "FAILED", "2026-12-17T00:00:00Z")]).failed?.id).toBe("bad");
  });
});

describe("forecast weeks", () => {
  it("starts at next week", () => {
    expect(upcomingWeeks(2027, "2026-12-17")[0]).toBe(WEEK);
  });

  it("totals the days a partly covered week has and says how many", () => {
    const weeks = forecastWeeks(run("r", "SUCCEEDED", "x", [...fullWeek, day("2026-12-28"), day("2026-12-29")]), [WEEK, "2026-12-28", "2027-01-04"],
      [[{ id: "sales_target", value: 7500, effectiveFrom: WEEK, source: "s" }], [], []]);
    const { low, high, ...figures } = weekFigures(weeks[0], "both");
    expect(figures).toEqual({ week: WEEK, coveredDays: 7, target: 7500, forecast: 7000 });
    expect(low).toBeCloseTo(7000 - 1.5 * 100 * Math.sqrt(7));
    expect(high).toBeCloseTo(7000 + 1.5 * 100 * Math.sqrt(7));
    expect(weekFigures(weeks[1], "both")).toMatchObject({ coveredDays: 2, forecast: 2000, target: null });
    expect(weekFigures(weeks[2], "both")).toMatchObject({ coveredDays: 0, forecast: null });
    expect(weekFigures(weeks[0], "food")).toMatchObject({ forecast: 2800, low: null, high: null });
  });
});

describe("stale forecasts", () => {
  it("allows a missed morning but not two", () => {
    const shown = run("r", "SUCCEEDED", "x");
    expect(isStale(shown, "2026-12-19")).toBe(false);
    expect(isStale(shown, "2026-12-20")).toBe(true);
  });
});

describe("next 14 days", () => {
  const TODAY = "2026-12-18";
  const covered = Array.from({ length: 10 }, (_, index) => ({
    ...day(addDays(TODAY, index)), observedBookedCovers: 40, bookedCovers: 80, schoolHoliday: true, uniInSession: false,
  }));
  const noCovers = { ...day(addDays(TODAY, 2)), observedBookedCovers: null, bookedCovers: null };
  const series = [...covered.slice(0, 2), noCovers, ...covered.slice(3)];

  it("loads 14 days from today, leaving days the run doesn't reach not covered and missing covers missing", async () => {
    const api = {
      listForecastRuns: async () => [run("r", "SUCCEEDED", "2026-12-17T00:00:00Z", series)],
      getWeeklyTargets: async () => [],
    };
    const view = await loadForecastView(api, 2027, TODAY);
    if (view.kind !== "ok") throw new Error("expected a forecast");
    expect(view.days).toHaveLength(14);
    expect(view.days[0]).toMatchObject({ date: TODAY, forecast: { median: 1000, observedBookedCovers: 40, bookedCovers: 80 } });
    expect(view.days[2].forecast).toMatchObject({ median: 1000, observedBookedCovers: null, bookedCovers: null });
    expect(view.days.slice(10).every(entry => entry.forecast === null)).toBe(true);
    expect(view.days[13].date).toBe(addDays(TODAY, 13));
  });

  it("treats a day without a median as not covered rather than partial", () => {
    expect(nextDays([{ ...day("2026-12-18"), median: null }], "2026-12-18")[0].forecast).toBeNull();
  });

  it("lists the drivers that apply and leaves unrecorded drivers missing", () => {
    expect(forecastDrivers({ ...day(WEEK), publicHoliday: true, publicHolidayName: "Christmas Day", schoolHoliday: true, uniInSession: false, serviceTempMaxC: 31.4, serviceRainMm: 2.5 }))
      .toEqual(["Public holiday: Christmas Day", "School holidays", "31°, 2.5 mm rain"]);
    expect(forecastDrivers({ ...day(WEEK), publicHoliday: false, schoolHoliday: false })).toEqual([]);
    expect(forecastDrivers(day(WEEK))).toBeNull();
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
