import { describe, expect, it, vi } from "vitest";
import {
  demoDataCompleteness,
  demoGaps,
  demoLabourPercent,
  demoLabourSummary,
  demoNetSales,
  demoStockCover,
  demoWeeklyReport,
} from "@/lib/api/demo-reporting";
import { createDemoCashApi } from "@/lib/api/demo-cash";
import { createDemoGuestsApi, demoReservationDay } from "@/lib/api/demo-guests";
import { createDemoStockApi } from "@/lib/api/demo-stock";
import type { ReportingApi } from "@/lib/api/types";
import { NO_FORECAST, NO_STOCKTAKE } from "@/lib/stock/cover";
import { addDays } from "@/lib/url-state/period";
import { homeWindow, loadHomeBriefing } from "./briefing";

const TODAY = "2026-12-16";
const MONDAY = "2026-12-14";

const api: ReportingApi = {
  ...createDemoStockApi(TODAY),
  ...createDemoCashApi(TODAY),
  ...createDemoGuestsApi(TODAY),
  getWeeklyReport: async (from, weeks) => demoWeeklyReport(from, weeks, TODAY),
  createWeeklyReportWorkbook: async () => { throw new Error("not used"); },
  downloadWeeklyReport: async () => { throw new Error("not used"); },
  getLabourSummary: async (from, to) => demoLabourSummary(from, to, TODAY),
  getLabourPercent: async (from, to) => demoLabourPercent(from, to, TODAY),
  getStaffShifts: async () => { throw new Error("unused"); },
  getDataCompleteness: async (from, to) => demoDataCompleteness(from, to, TODAY),
  getTopItemStockCover: async days => demoStockCover(days, TODAY),
  getReservationSummary: async date => demoReservationDay(date, TODAY),
  getWeeklyTargets: async () => [],
  listForecastRuns: async () => [],
  createForecastRun: async () => { throw new Error("unused"); },
  saveWeeklyTargets: async () => [],
  getTopSellers: async () => { throw new Error("unused"); },
  getSaleItemMix: async () => [],
  getDeletedSaleTotals: async () => [],
  listSaleItems: async () => { throw new Error("unused"); },
  listPayments: async () => { throw new Error("unused"); },
  listDeletedSales: async () => { throw new Error("unused"); },
};

describe("homeWindow", () => {
  it("judges any period up to yesterday and a closed period in full", () => {
    expect(homeWindow({ grain: "week", start: MONDAY }, TODAY)).toEqual({ start: MONDAY, end: "2026-12-20", cutoff: "2026-12-15", complete: false, current: true, weeks: [MONDAY] });
    expect(homeWindow({ grain: "week", start: MONDAY }, MONDAY).cutoff).toBeNull();
    expect(homeWindow({ grain: "week", start: "2026-12-07" }, TODAY)).toMatchObject({ cutoff: "2026-12-13", complete: true, current: false });
    expect(homeWindow({ grain: "month", month: "2026-11" }, TODAY)).toMatchObject({ start: "2026-11-01", end: "2026-11-30", cutoff: "2026-11-30", complete: true, weeks: ["2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"] });
  });
});

describe("loadHomeBriefing", () => {
  it("compares an unfinished week with last year to date, never the full-week target", async () => {
    const model = await loadHomeBriefing(api, { period: { grain: "week", start: MONDAY }, scope: "both", today: TODAY });
    const [sales, labour, prime] = model.verdict;
    expect(sales.figure).toEqual({ kind: "value", value: demoNetSales(MONDAY, TODAY)! + demoNetSales("2026-12-15", TODAY)!, note: undefined });
    expect(sales.comparisons.map(c => c.kind)).toEqual(["lastYear"]);
    expect(labour.figure.kind).toBe("value");
    expect(labour.comparisons).toEqual([]);
    expect(prime.figure.kind).toBe("notYetAvailable");
    expect(model.whatMoved.kind).toBe("notYetAvailable");
    expect(model.restOfWeek?.days.map(d => d.date)).toEqual([TODAY, "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
    expect(model.restOfWeek?.mayRunOut).toEqual(["Pale ale keg", "Shoestring chips"]);
    expect(model.restOfWeek?.stockCaveat).toBe("1 item couldn't be checked for running out");
  });

  it.each(["stocktake", "forecast"] as const)("never calls the rest of the week safe from stock with no %s", async gap => {
    const model = await loadHomeBriefing({ ...api, getTopItemStockCover: async days => demoStockCover(days, TODAY, gap) }, { period: { grain: "week", start: MONDAY }, scope: "both", today: TODAY });
    const rest = model.restOfWeek;
    expect(rest?.mayRunOut).toEqual([]);
    expect(rest?.stockCaveat).toBe(gap === "stocktake" ? NO_STOCKTAKE : NO_FORECAST);
  });

  it("says stock cover wasn't checked when it fails to load", async () => {
    const model = await loadHomeBriefing({ ...api, getTopItemStockCover: async () => { throw new Error("down"); } }, { period: { grain: "week", start: MONDAY }, scope: "both", today: TODAY });
    expect(model.restOfWeek?.stockCaveat).toMatch(/couldn't be loaded/);
  });

  it("marks gaps and conflicts without counting a missing day as zero", async () => {
    const start = demoGaps(TODAY).gapWeek;
    const model = await loadHomeBriefing(api, { period: { grain: "week", start }, scope: "both", today: TODAY });
    const [sales, labour] = model.verdict;
    expect(sales.figure).toMatchObject({ kind: "value", note: { kind: "partial", text: "Sales: Wed missing" } });
    expect(labour.figure).toMatchObject({ kind: "value", note: { kind: "partial", text: "Without Wed and Thu" } });
    expect(sales.comparisons.map(c => c.kind)).toEqual(["lastYear"]);
    expect(sales.note).toEqual({ text: "Target needs every day's sales" });
    expect(model.whatMoved).toMatchObject({ kind: "missing", reason: expect.stringContaining("missing, so the gap to target can't be explained yet") });
    expect(model.needsYou.map(item => item.title)).toEqual(["Sales sources disagree on Fri"]);
    expect(model.restOfWeek).toBeNull();
  });

  it("flags a closed week whose wastage is over its limit", async () => {
    const start = demoGaps(TODAY).wastageOutOfBandWeek;
    const model = await loadHomeBriefing(api, { period: { grain: "week", start }, scope: "both", today: TODAY });
    expect(model.needsYou.map(item => item.title)).toEqual(["Wastage is over its limit"]);
  });

  it("explains a closed week's gap to target by Food and Bev", async () => {
    const start = addDays(MONDAY, -7);
    const model = await loadHomeBriefing(api, { period: { grain: "week", start }, scope: "both", today: TODAY });
    if (model.whatMoved.kind !== "bridge") throw new Error("expected a bridge");
    const { target, actual, steps } = model.whatMoved;
    expect(steps.map(step => step.label).slice(0, 2)).toEqual(["Food", "Bev"]);
    expect(target + steps.reduce((sum, step) => sum + step.value, 0)).toBeCloseTo(actual, 0);
    expect(model.verdict[0].comparisons.map(c => c.kind)).toEqual(["target", "lastYear"]);
  });

  it("sums takings variance over last week's register closes for Areas at a glance", async () => {
    const model = await loadHomeBriefing(api, { period: { grain: "week", start: addDays(MONDAY, -7) }, scope: "both", today: TODAY });
    expect(model.areas.takingsVariance).toBeLessThan(-40);
  });

  it("keeps Labour % to Both", async () => {
    const model = await loadHomeBriefing(api, { period: { grain: "week", start: MONDAY }, scope: "food", today: TODAY });
    expect(model.verdict[1].figure).toEqual({ kind: "missing", reason: "Labour isn't split by Food and Bev" });
  });

  it("loads a week's bookings and last year's with one range call each", async () => {
    const getReservationDays = vi.fn(api.getReservationDays);
    const getReservationSummary = vi.fn(api.getReservationSummary);
    await loadHomeBriefing({ ...api, getReservationDays, getReservationSummary }, { period: { grain: "week", start: MONDAY }, scope: "both", today: TODAY });
    expect(getReservationSummary).not.toHaveBeenCalled();
    expect(getReservationDays.mock.calls).toEqual([[MONDAY, "2026-12-20"], [addDays(MONDAY, -364), addDays("2026-12-20", -364)]]);
  });

  it("keeps a day without a reservation summary missing rather than zero", async () => {
    const getReservationDays = async (from: string, to: string) => (await api.getReservationDays(from, to)).filter(day => day.date !== "2026-12-18");
    const model = await loadHomeBriefing({ ...api, getReservationDays }, { period: { grain: "week", start: MONDAY }, scope: "both", today: TODAY });
    expect(model.restOfWeek?.days.find(day => day.date === "2026-12-18")?.booked).toBeNull();
    expect(model.areas.bookedCovers).toBeNull();
  });

  it("briefs a month, a custom range and a financial year like a week", async () => {
    for (const period of [
      { grain: "month", month: "2026-11" },
      { grain: "range", start: "2026-11-05", end: "2026-11-19" },
      { grain: "fy", endYear: 2027 },
    ] as const) {
      const model = await loadHomeBriefing(api, { period, scope: "both", today: TODAY });
      expect(model.verdict[0].figure.kind).toBe("value");
      const labour = model.verdict[1].figure;
      expect(labour.kind === "value" || (labour.kind === "missing" && labour.reason.startsWith("Wages: "))).toBe(true);
      expect(model.areas.foodShare).not.toBeNull();
    }
  });

  it("sums a month's sales over every day and compares last year day for day", async () => {
    const model = await loadHomeBriefing(api, { period: { grain: "month", month: "2026-10" }, scope: "both", today: TODAY });
    const days = Array.from({ length: 31 }, (_, index) => addDays("2026-10-01", index));
    const expected = days.reduce((sum, day) => sum + (demoNetSales(day, TODAY) ?? 0), 0);
    expect(model.verdict[0].figure).toMatchObject({ kind: "value", value: expected });
    expect(model.verdict[0].comparisons.map(c => c.kind)).toEqual(["lastYear"]);
    expect(model.verdict[0].note).toEqual({ text: "Target covers whole weeks only" });
    expect(model.restOfWeek).toBeNull();
  });

  it("flags every week in a range whose wastage is over its limit", async () => {
    const week = demoGaps(TODAY).wastageOutOfBandWeek;
    const model = await loadHomeBriefing(api, { period: { grain: "range", start: addDays(week, -7), end: addDays(week, 13) }, scope: "both", today: TODAY });
    expect(model.needsYou.filter(item => item.area === "stock").map(item => item.id)).toEqual([`wastage-${week}`]);
  });

  it("loads a financial year's sales in a few report requests", async () => {
    const getWeeklyReport = vi.fn(api.getWeeklyReport);
    await loadHomeBriefing({ ...api, getWeeklyReport }, { period: { grain: "fy", endYear: 2026 }, scope: "both", today: TODAY });
    expect(getWeeklyReport.mock.calls.length).toBeLessThanOrEqual(12);
  });
});
