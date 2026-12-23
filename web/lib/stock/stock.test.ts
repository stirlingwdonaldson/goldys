import { describe, expect, it, vi } from "vitest";
import { demoGaps, demoStockCover, demoUncostedWastageDay as demoUncostedDay, demoWeeklyReport } from "@/lib/api/demo-reporting";
import { createDemoStockApi } from "@/lib/api/demo-stock";
import type { ActualCogs, CogsWeek, StocktakeHeader, StocktakeLine, WastageLine } from "@/lib/api/types";
import type { SalesWindow } from "@/lib/sales/sales";
import { addDays } from "@/lib/url-state/period";
import { changeCounts, cogsHeadline, loadLatestCounted, comparisonFor, countStocktakes, filterChanges, loadStock, previousRange, rank, STOCK_SCOPE, stocktakeChanges, wastageGroup, wastageHeadline, wastagePeriod } from "./stock";

const TODAY = "2026-12-16";

function closedWeek(start: string): SalesWindow {
  return { start, end: addDays(start, 6), cutoff: addDays(start, 6), complete: true };
}

function take(date: string, lineCount: number, value: number | null): StocktakeHeader {
  return { sourceSystem: "CTB", stocktakeId: Number(date.replaceAll("-", "")), date, description: null, outletName: null, sourceTotalValue: value, partial: null, locked: false, lineCount, linesWithoutValue: 0, knownLineValue: value, areaCount: 3 };
}

function line(stockId: number | null, unit: string, quantity: number | null, value: number | null): StocktakeLine {
  return { sourceRecordRef: "x", lineId: 1, area: null, stockId, stockCode: null, productName: `Item ${stockId}`, supplierName: null, quantity, unit, unitCost: null, lineValue: value };
}

describe("wastage headline", () => {
  it("compares a closed week with its limit and keeps Food and Bev unsplit", () => {
    const start = demoGaps(TODAY).wastageOutOfBandWeek;
    const weeks = demoWeeklyReport(start, 1, TODAY).weeks;
    const headline = wastageHeadline(closedWeek(start), weeks, "both");
    expect(headline.figure).toMatchObject({ kind: "value" });
    expect(headline.figure.kind === "value" && headline.figure.value).toBeCloseTo(3.4, 1);
    expect(headline.comparisons).toEqual([{ kind: "target", value: 2.5 }]);
    expect(wastageHeadline(closedWeek(start), weeks, "food").figure).toEqual({ kind: "missing", reason: STOCK_SCOPE });
  });

  it("leaves out days that aren't complete and names them", () => {
    const day = demoUncostedDay(TODAY);
    const start = addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
    const headline = wastageHeadline(closedWeek(start), demoWeeklyReport(start, 1, TODAY).weeks, "both");
    expect(headline.figure).toMatchObject({ kind: "value", note: { kind: "partial" } });
  });

});

function cogsWeek(weekStart: string, cogs: number | null, netSales: number | null, missingReason: string | null = null, food: CogsWeek["food"] = null, status: CogsWeek["status"] = cogs === null ? "NO_COUNT" : "CLOSED"): CogsWeek {
  return {
    weekStart, weekEnd: addDays(weekStart, 6), opening: null, closing: null, purchasesExGst: null, invoices: 0,
    cogs, netSales, cogsPercent: cogs === null || netSales === null ? null : (cogs / netSales) * 100, status, missingReason, ctbCogs: null, ctbDifference: null,
    food, bev: null, otherGlPurchasesExGst: null, unclassifiedPurchasesExGst: null,
  };
}

function side(cogs: number, netSales: number | null): NonNullable<CogsWeek["food"]> {
  return { openingStock: 0, purchasesExGst: cogs, closingStock: 0, cogs, netSales, cogsPercent: netSales ? (cogs / netSales) * 100 : null };
}

function cogsOf(...weeks: CogsWeek[]): { kind: "ok"; value: ActualCogs } {
  return { kind: "ok", value: { from: weeks[0].weekStart, to: weeks[weeks.length - 1].weekEnd, weeks, basis: [] } };
}

describe("COGS headline", () => {
  const window: SalesWindow = { start: "2026-11-30", end: "2026-12-13", cutoff: "2026-12-13", complete: true };

  it("is COGS over net sales across the closed weeks and names a week it can't close", () => {
    const headline = cogsHeadline(window, cogsOf(cogsWeek("2026-11-30", 3000, 10000), cogsWeek("2026-12-07", null, 9000, "No stocktake")), "both");
    expect(headline.figure).toEqual({ kind: "value", value: 30, note: { kind: "partial", text: "No stock count for the week of 7 Dec" } });
  });

  it("gives one week the same percentage as its table row", () => {
    const week = { ...cogsWeek("2026-12-07", 31049.9, 100000), cogsPercent: 31.05 };
    expect(cogsHeadline(window, cogsOf(week), "both").figure).toMatchObject({ kind: "value", value: 31.05 });
  });

  it("divides Food COGS by Food sales and needs every day's split", () => {
    const weeks = cogsOf(cogsWeek("2026-11-30", 3000, 10000, null, side(1200, 4000)), cogsWeek("2026-12-07", 2800, 9000, null, side(900, null)));
    const food = cogsHeadline(window, weeks, "food");
    expect(food.qualification).toBe("Food");
    expect(food.figure).toEqual({ kind: "value", value: 30, note: { kind: "partial", text: "Without the week of 7 Dec" } });
    expect(food.note).toContain("kitchen stock isn't counted");
    expect(cogsHeadline(window, cogsOf(cogsWeek("2026-11-30", 3000, 10000)), "bev").figure)
      .toEqual({ kind: "missing", reason: "Bev sales aren't split for every day of the week" });
  });

  it("shows the reason when no week closes", () => {
    const missing = cogsOf(cogsWeek("2026-11-30", null, 10000, "No stocktake from Mon 7 Dec to Wed 9 Dec to close the week"));
    expect(cogsHeadline(window, missing, "both").figure).toEqual({ kind: "missing", reason: "No stocktake from Mon 7 Dec to Wed 9 Dec to close the week" });
    expect(cogsHeadline(window, missing, "food").figure).toEqual({ kind: "missing", reason: "No stocktake from Mon 7 Dec to Wed 9 Dec to close the week" });
    expect(cogsHeadline(window, { kind: "denied" }, "both").figure).toEqual({ kind: "denied", what: "COGS" });
  });

  it("separates uncounted weeks from ones still waiting", () => {
    const month: SalesWindow = { start: "2026-11-30", end: "2026-12-27", cutoff: "2026-12-27", complete: true };
    const weeks = cogsOf(cogsWeek("2026-11-30", null, 9000, "No stocktake"), cogsWeek("2026-12-07", null, 9000, "No stocktake"),
      cogsWeek("2026-12-14", 3000, 10000), cogsWeek("2026-12-21", null, 9000, "Waiting", null, "WAITING_FOR_COUNT"));
    expect(cogsHeadline(month, weeks, "both").figure).toEqual({ kind: "value", value: 30, note: { kind: "partial",
      text: "No stock count for the weeks of 30 Nov, 7 Dec. Waiting for a stock count for the week of 21 Dec" } });
  });

  describe("while the newest week waits for its count", () => {
    const lastWeek: SalesWindow = { start: "2026-12-14", end: "2026-12-20", cutoff: "2026-12-20", complete: true };
    const waiting = cogsOf(cogsWeek("2026-12-14", null, 9000, "Waiting", null, "WAITING_FOR_COUNT"));
    const history = [cogsWeek("2026-11-30", 2500, 10000), cogsWeek("2026-12-07", 3000, 10000, null, side(1200, null))];
    const apiWith = (...weeks: CogsWeek[]) => ({ getActualCogs: vi.fn(async () => cogsOf(...weeks).value) });

    it("shows the latest counted week and names both weeks", async () => {
      const api = apiWith(...history);
      const latest = await loadLatestCounted(api, waiting, "2026-12-14", "both");
      expect(api.getActualCogs).toHaveBeenCalledWith("2026-10-19", "2026-12-13");
      expect(latest?.weekStart).toBe("2026-12-07");
      expect(cogsHeadline(lastWeek, waiting, "both", latest).figure).toEqual({ kind: "value", value: 30, note: { kind: "partial",
        text: "7 Dec – 13 Dec, the latest counted week. 14 Dec – 20 Dec is waiting for its stock count" } });
    });

    it("skips a week without the scope's sales and stays missing when there is none", async () => {
      expect(await loadLatestCounted(apiWith(...history), waiting, "2026-12-14", "food")).toBeNull();
      expect(cogsHeadline(lastWeek, waiting, "food", null).figure).toEqual({ kind: "missing", reason: "Waiting" });
    });

    it("never stands in for a week that had no count, or when the period has its own COGS", async () => {
      const api = apiWith(...history);
      expect(await loadLatestCounted(api, cogsOf(cogsWeek("2026-12-14", null, 9000, "No stocktake")), "2026-12-14", "both")).toBeNull();
      expect(await loadLatestCounted(api, cogsOf(history[1], waiting.value.weeks[0]), "2026-12-07", "both")).toBeNull();
      expect(api.getActualCogs).not.toHaveBeenCalled();
    });

    it("keeps the waiting reason when earlier weeks can't be loaded", async () => {
      const api = { getActualCogs: vi.fn(async () => { throw new Error("down"); }) };
      expect(await loadLatestCounted(api, waiting, "2026-12-14", "both")).toBeNull();
    });
  });

  it("waits for a week to finish", () => {
    const open: SalesWindow = { start: "2026-12-14", end: "2026-12-20", cutoff: "2026-12-16", complete: false };
    expect(cogsHeadline(open, cogsOf(cogsWeek("2026-12-14", null, null, "Waiting")), "both").figure.kind).toBe("missing");
  });
});

describe("stocktakes", () => {
  it("treats a small or unvalued count as incomplete and measures change between complete counts", () => {
    const counted = countStocktakes([take("2026-11-01", 400, 40000), take("2026-11-08", 120, 1400), take("2026-11-15", 410, 0), take("2026-11-22", 405, 42000)]);
    expect(counted.map(item => [item.date, item.complete, item.change])).toEqual([
      ["2026-11-22", true, 2000],
      ["2026-11-15", false, null],
      ["2026-11-08", false, null],
      ["2026-11-01", true, null],
    ]);
  });

  it("never calls a count complete when its lines fall short of CTB's total", () => {
    const counted = countStocktakes([take("2026-11-01", 400, 40000), { ...take("2026-11-08", 400, 39000), sourceTotalValue: 60000 }, take("2026-11-15", 400, 41000)]);
    expect(counted.map(item => [item.complete, item.change])).toEqual([[true, 1000], [false, null], [true, null]]);
  });

  it("matches items by stock id and unit, never adding across units", () => {
    const changes = stocktakeChanges(
      [line(1, "kg", 6, 60), line(2, "kg", 3, 30), line(3, "each", 1, 5), line(null, "kg", 9, 9)],
      [line(1, "kg", 4, 40), line(2, "bag", 1, 30), line(4, "kg", 2, 8)],
    );
    expect(changes.map(change => [change.name, change.status, change.valueChange])).toEqual([
      ["Item 1", "changed", 20],
      ["Item 4", "gone", -8],
      ["Item 3", "new", 5],
      ["Item 2", "unit", null],
    ]);
  });
});

describe("stocktake comparison", () => {
  const counted = countStocktakes([take("2026-11-01", 400, 40000), take("2026-11-08", 120, 1400), take("2026-11-15", 410, 41000), take("2026-11-22", 405, 42000)]);
  const index = (date: string) => counted.findIndex(item => item.date === date);

  it("offers only earlier complete counts and defaults to the latest of them", () => {
    const { previous, options } = comparisonFor(counted, index("2026-11-22"), null);
    expect(options.map(item => item.date)).toEqual(["2026-11-15", "2026-11-01"]);
    expect(previous?.date).toBe("2026-11-15");
  });

  it("uses the chosen count, and ignores one that isn't an offered complete count", () => {
    expect(comparisonFor(counted, index("2026-11-22"), 20261101).previous?.date).toBe("2026-11-01");
    expect(comparisonFor(counted, index("2026-11-22"), 20261108).previous?.date).toBe("2026-11-15");
    expect(comparisonFor(counted, index("2026-11-22"), 20261129).previous?.date).toBe("2026-11-15");
  });

  it("never compares an incomplete count, or the earliest complete one", () => {
    expect(comparisonFor(counted, index("2026-11-08"), 20261101)).toEqual({ previous: null, options: [] });
    expect(comparisonFor(counted, index("2026-11-01"), null)).toEqual({ previous: null, options: [] });
  });

  it("filters the change table by status and item name, counting each status", () => {
    const changes = stocktakeChanges(
      [line(1, "kg", 6, 60), line(2, "kg", 3, 30), line(3, "each", 1, 5), line(5, "kg", 2, 20)],
      [line(1, "kg", 4, 40), line(2, "bag", 1, 30), line(4, "kg", 2, 8), line(5, "kg", 2, 20)],
    );
    expect(changeCounts(changes)).toEqual({ changes: 4, changed: 1, new: 1, gone: 1, unit: 1, all: 5 });
    expect(filterChanges(changes, "changes", "").map(change => change.name)).not.toContain("Item 5");
    expect(filterChanges(changes, "all", "").map(change => change.name)).toContain("Item 5");
    expect(filterChanges(changes, "gone", "").map(change => change.name)).toEqual(["Item 4"]);
    expect(filterChanges(changes, "all", " item 3 ").map(change => change.name)).toEqual(["Item 3"]);
  });
});

function waste(date: string, productName: string, reason: string | null, quantity: number, lineValue: number | null, unit = "kg"): WastageLine {
  return { sourceSystem: "CTB", sourceRecordRef: "x", wastageRecordId: 1, lineId: 1, date, productName, recipeId: null, supplierName: null, quantity, unit, unitSize: null, unitCost: null, lineValue, reason, salesNature: "FOOD" };
}

describe("wastage history", () => {
  it("compares with the same stretch of the previous period", () => {
    expect(previousRange("2026-12-08", "2026-12-14", "2026-12-14")).toEqual({ from: "2026-12-01", to: "2026-12-07", days: 7 });
    expect(previousRange("2026-12-15", "2026-12-21", "2026-12-17")).toEqual({ from: "2026-12-08", to: "2026-12-10", days: 3 });
    expect(previousRange("2026-12-01", "2026-12-31", "2026-12-10")).toEqual({ from: "2026-10-31", to: "2026-11-09", days: 10 });
  });

  it("totals an item's lines, keeps units apart and leaves an unrecorded previous period missing", () => {
    const lines = [waste("2026-12-02", "Chips", "Spoiled", 2, 10), waste("2026-12-03", "Chips", null, 1, null), waste("2026-12-04", "Chips", "Spoiled", 3, 6, "each"), waste("2026-12-04", "Fish", "Spoiled", 1, 9)];
    const group = wastageGroup(lines, { kind: "ok", value: [waste("2026-11-25", "Fish", "Spoiled", 1, 4)] }, "item", "Chips")!;
    expect(group.lines.map(line => line.date)).toEqual(["2026-12-04", "2026-12-03", "2026-12-02"]);
    expect([group.value, group.uncosted]).toEqual([16, 1]);
    expect(group.quantities).toEqual([{ unit: "each", quantity: 3 }, { unit: "kg", quantity: 3 }]);
    expect(group.previous).toEqual({ kind: "ok", value: null });
    expect(wastageGroup(lines, { kind: "ok", value: [] }, "reason", "No reason recorded")!.lines).toHaveLength(1);
    expect(wastageGroup(lines, { kind: "ok", value: [] }, "item", "Peas")).toBeNull();
  });

  it("carries a failed or denied previous period instead of treating it as zero", () => {
    const range = previousRange("2026-12-08", "2026-12-14", "2026-12-14");
    expect(wastagePeriod([waste("2026-12-09", "Fish", "Spoiled", 1, 9)], { kind: "denied" }, range)).toEqual({ value: 9, uncosted: 0, previous: { kind: "denied" }, range });
    expect(wastagePeriod([waste("2026-12-09", "Fish", "Spoiled", 1, null)], { kind: "ok", value: [waste("2026-12-02", "Fish", "Spoiled", 1, 5)] }, range))
      .toEqual({ value: null, uncosted: 1, previous: { kind: "ok", value: 5 }, range });
  });
});

describe("wastage drivers", () => {
  it("ranks by known value and counts lines without a cost instead of treating them as zero", async () => {
    const api = createDemoStockApi(TODAY);
    const day = demoUncostedDay(TODAY);
    const { lines } = await api.getWastage(day, day);
    const ranked = rank(lines, row => row.reason ?? "No reason recorded");
    expect(ranked.reduce((sum, row) => sum + row.uncosted, 0)).toBe(1);
    expect(ranked.every((row, index) => index === 0 || ranked[index - 1].value >= row.value)).toBe(true);
  });
});

describe("loadStock", () => {
  it("opens an invoice from an old by-id link and lists the over-limit week", async () => {
    const api = { ...createDemoStockApi(TODAY), getWeeklyReport: async (from: string, weeks: number) => demoWeeklyReport(from, weeks, TODAY), getTopItemStockCover: async (days: number) => demoStockCover(days, TODAY) };
    const start = demoGaps(TODAY).wastageOutOfBandWeek;
    const list = await api.listInvoices({ from: start, to: addDays(start, 6) }, 0, 1);
    const invoice = list.items[0];
    const model = await loadStock(api as never, {
      period: { grain: "week", start }, scope: "both", today: TODAY, tab: "invoices", page: 1, search: null, record: `iid:${invoice.invoiceId}`,
    });
    expect(model.overLimit).toEqual([start]);
    expect(model.sheet?.kind === "invoice" && model.sheet.invoice.kind === "ok" && model.sheet.invoice.value.invoiceNumber).toBe(invoice.invoiceNumber);
    expect(model.headlines.map(headline => headline.label)).toEqual(["Wastage %", "COGS %", "Invoice purchases"]);
  });

  it("opens a stocktake against the chosen count, and an item's wastage history", async () => {
    const api = { ...createDemoStockApi(TODAY), getWeeklyReport: async (from: string, weeks: number) => demoWeeklyReport(from, weeks, TODAY), getTopItemStockCover: async (days: number) => demoStockCover(days, TODAY) };
    const start = demoGaps(TODAY).wastageOutOfBandWeek;
    const base = { period: { grain: "week" as const, start }, scope: "both" as const, today: TODAY, tab: "stocktakes" as const, page: 1, search: null };
    const first = await loadStock(api as never, { ...base, record: null });
    const takes = first.stocktakes.kind === "ok" ? first.stocktakes.value : [];
    const at = takes.findIndex(take => take.complete && takes.slice(takes.indexOf(take) + 1).filter(other => other.complete).length >= 2);
    const older = takes.slice(at + 1).filter(other => other.complete)[1];
    const model = await loadStock(api as never, { ...base, record: `s:${takes[at].stocktakeId}`, compare: older.stocktakeId });
    expect(model.sheet?.kind === "stocktake" && model.sheet.previous?.stocktakeId).toBe(older.stocktakeId);
    expect(model.wastagePeriod?.kind).toBe("ok");
    const item = first.items.kind === "ok" ? first.items.value[0].name : "";
    const sheet = (await loadStock(api as never, { ...base, record: `wi:${item}` })).sheet;
    expect(sheet?.kind === "wastageGroup" && sheet.group.lines.every(line => line.productName === item)).toBe(true);
    expect(sheet?.kind === "wastageGroup" && sheet.range).toEqual(previousRange(start, addDays(start, 6), addDays(start, 6)));
  });
});
