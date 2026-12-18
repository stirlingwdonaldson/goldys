import { describe, expect, it } from "vitest";
import { demoStockCover, demoWeeklyReport } from "@/lib/api/demo-reporting";
import { createDemoStockApi } from "@/lib/api/demo-stock";
import { addDays, weekOf } from "@/lib/url-state/period";
import { supplierNotices } from "./notices";
import { loadStock } from "./stock";

const TODAY = "2026-12-16";

describe("stock qualification notices", () => {
  it("passes every section's backend notices through the loader", async () => {
    const stock = createDemoStockApi(TODAY);
    const api = { ...stock, getWeeklyReport: async (from: string, weeks: number) => demoWeeklyReport(from, weeks, TODAY), getTopItemStockCover: async (days: number) => demoStockCover(days, TODAY) };
    const start = addDays(weekOf(TODAY).start, -7);
    const to = addDays(start, 6);
    const model = await loadStock(api as never, { period: { grain: "week", start }, scope: "both", today: TODAY, tab: "stocktakes", page: 1, search: null, record: null });
    expect(model.notices.totals).toEqual((await stock.getInventorySummary(start, to)).notices);
    expect(model.notices.wastage).toEqual((await stock.getWastage(start, to)).notices);
    expect(model.notices.stocktakes).toEqual((await stock.getStocktakes(model.stocktakesFrom, to)).notices);
    expect(model.notices.suppliers.length).toBeGreaterThan(0);
    expect(model.cover.kind === "ok" && model.cover.value.notices.length).toBeGreaterThan(0);
  });

  it("passes a stocktake's line notices to its sheet", async () => {
    const stock = createDemoStockApi(TODAY);
    const api = { ...stock, getWeeklyReport: async (from: string, weeks: number) => demoWeeklyReport(from, weeks, TODAY), getTopItemStockCover: async (days: number) => demoStockCover(days, TODAY) };
    const period = { grain: "week" as const, start: addDays(weekOf(TODAY).start, -7) };
    const first = await loadStock(api as never, { period, scope: "both", today: TODAY, tab: "stocktakes", page: 1, search: null, record: null });
    const take = first.stocktakes.kind === "ok" ? first.stocktakes.value[0] : null;
    expect(take).not.toBeNull();
    const model = await loadStock(api as never, { period, scope: "both", today: TODAY, tab: "stocktakes", page: 1, search: null, record: `s:${take!.stocktakeId}` });
    expect(model.sheet?.kind === "stocktake" && model.sheet.notices).toEqual((await stock.getStocktakeLines(take!.stocktakeId)).notices);
  });

  it("shows a notice every supplier shares once and names the supplier for the rest", () => {
    expect(supplierNotices([
      { supplier: "A", lineTotal: 1, wetAmount: null, notices: ["Coverage unverified"] },
      { supplier: "B", lineTotal: 2, wetAmount: null, notices: ["Coverage unverified", "Incomplete: lines without amounts"] },
      { supplier: "C", lineTotal: null, wetAmount: null, notices: ["Coverage unverified"] },
    ])).toEqual(["Coverage unverified", "B: Incomplete: lines without amounts"]);
  });
});
