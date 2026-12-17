import { beforeEach, describe, expect, it } from "vitest";
import { demoSaveWeeklyTargets, demoWeeklyReport, demoWeeklyTargets, resetDemoTargets } from "@/lib/api/demo-reporting";
import { ApiError } from "@/lib/api/errors";
import type { Api } from "@/lib/api/types";
import { cellFor, fillValues, fyMondays, lastYearActuals, loadTargetGrid, saveWeeks, targetRow, toEntered, toStored } from "./targets";

const TODAY = "2026-12-16";
const api: Pick<Api, "getWeeklyTargets" | "saveWeeklyTargets" | "getWeeklyReport"> = {
  getWeeklyTargets: async week => demoWeeklyTargets(week, TODAY),
  saveWeeklyTargets: async edit => demoSaveWeeklyTargets(edit, TODAY),
  getWeeklyReport: async (from, weeks) => demoWeeklyReport(from, weeks, TODAY),
};
const value = (id: string, week: string) => demoWeeklyTargets(week, TODAY).find(target => target.id === id)?.value ?? null;

beforeEach(() => resetDemoTargets());

describe("fyMondays", () => {
  it("lists the Mondays of the financial year", () => {
    const weeks = fyMondays(2027);
    expect(weeks[0]).toBe("2026-07-06");
    expect(weeks.at(-1)).toBe("2027-06-28");
    expect(weeks).toHaveLength(52);
  });
});

describe("cellFor", () => {
  it("tells a week's own target from one carried forward", () => {
    const cogs = targetRow("food-cogs")!;
    expect(cellFor(cogs, "2026-07-06", demoWeeklyTargets("2026-07-06", TODAY))).toMatchObject({ values: [0.27], setThisWeek: true });
    expect(cellFor(cogs, "2026-07-13", demoWeeklyTargets("2026-07-13", TODAY))).toMatchObject({ values: [0.27], setThisWeek: false, setFrom: "2026-07-06" });
  });
});

describe("saveWeeks", () => {
  it("changes one week only, even when later weeks carry it forward", async () => {
    const cogs = targetRow("food-cogs")!;
    await saveWeeks(api, cogs, new Map([["2026-09-07", [0.3]]]));
    expect(value("food_cogs_target_percent", "2026-08-31")).toBe(0.27);
    expect(value("food_cogs_target_percent", "2026-09-07")).toBe(0.3);
    expect(value("food_cogs_target_percent", "2026-09-14")).toBe(0.27);
    expect(value("food_cogs_target_percent", "2027-03-01")).toBe(0.27);
  });

  it("keeps a band's minimum and maximum together", async () => {
    await saveWeeks(api, targetRow("food-variance")!, new Map([["2026-09-07", [-0.005, 0.005]]]));
    expect([value("food_variance_target_min", "2026-09-07"), value("food_variance_target_max", "2026-09-07")]).toEqual([-0.005, 0.005]);
    expect(value("food_variance_target_max", "2026-09-14")).toBe(0.0025);
  });
});

describe("fillValues", () => {
  const sales = targetRow("sales")!;
  const weeks = ["2026-09-07", "2026-09-14", "2026-09-21"];

  it("steps evenly from the first value to the last", () => {
    expect([...fillValues({ kind: "step", from: 100_000, to: 120_000 }, sales, weeks).values()]).toEqual([[100_000], [110_000], [120_000]]);
  });

  it("leaves a week unfilled when last year is missing, never zero", () => {
    const filled = fillValues({ kind: "lastYear", percent: 20 }, sales, weeks, [90_000, null, 100_000]);
    expect([...filled.entries()]).toEqual([["2026-09-07", [108_000]], ["2026-09-21", [120_000]]]);
  });

  it("enters percents as percents and stores fractions", () => {
    expect(toStored("percent", 0.25)).toBe(0.0025);
    expect(toEntered("percent", 0.0025)).toBe(0.25);
  });
});

describe("lastYearActuals", () => {
  it("reads last year's weeks 364 days back, across report chunks", async () => {
    const weeks = fyMondays(2027).slice(0, 20);
    const actuals = await lastYearActuals(api, targetRow("sales")!, weeks);
    expect(actuals).toHaveLength(20);
    expect(actuals.every(actual => typeof actual === "number")).toBe(true);
  });
});

describe("loadTargetGrid", () => {
  it("shows a denial as denied, not as an empty grid", async () => {
    const denied = { getWeeklyTargets: async () => { throw new ApiError("FORBIDDEN", "No", undefined, undefined, { status: 403 }); } };
    expect(await loadTargetGrid(denied, 2027)).toEqual({ kind: "denied" });
  });
});
