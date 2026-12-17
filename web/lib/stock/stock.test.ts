import { describe, expect, it } from "vitest";
import { demoGaps, demoStockCover, demoUncostedWastageDay as demoUncostedDay, demoWeeklyReport } from "@/lib/api/demo-reporting";
import { createDemoStockApi } from "@/lib/api/demo-stock";
import type { StocktakeHeader, StocktakeLine } from "@/lib/api/types";
import type { SalesWindow } from "@/lib/sales/sales";
import { addDays } from "@/lib/url-state/period";
import { cogsHeadline, countStocktakes, loadStock, rank, STOCK_SCOPE, stocktakeChanges, wastageHeadline } from "./stock";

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

  it("never shows COGS as a number", () => {
    expect(cogsHeadline("both").figure.kind).toBe("notYetAvailable");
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
});
