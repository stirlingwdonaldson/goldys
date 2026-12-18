import { describe, expect, it } from "vitest";
import { demoGaps, demoWeeklyReport } from "@/lib/api/demo-reporting";
import { demoDeletedSales, demoPayments, demoSaleItems } from "@/lib/api/demo-sales";
import { addDays } from "@/lib/url-state/period";
import { categoryShares, categoryTrend, chartWeeks, sellerTrend, trendDays, mixHeadline, salesBridge, salesHeadline, salesRows, salesWindow } from "./sales";

const TODAY = "2026-12-16";
const weeksFrom = (monday: string, count: number) => demoWeeklyReport(monday, count, TODAY).weeks;
const lastYearOf = (monday: string, count: number) => demoWeeklyReport(addDays(monday, -364), count, TODAY).weeks;

describe("salesWindow", () => {
  it("stops at yesterday and knows when the period is finished", () => {
    expect(salesWindow({ grain: "week", start: "2026-12-14" }, TODAY)).toEqual({ start: "2026-12-14", end: "2026-12-20", cutoff: "2026-12-15", complete: false });
    expect(salesWindow({ grain: "week", start: "2026-12-07" }, TODAY)).toMatchObject({ cutoff: "2026-12-13", complete: true });
    expect(salesWindow({ grain: "week", start: "2026-12-14" }, "2026-12-14").cutoff).toBeNull();
  });
});

describe("chartWeeks", () => {
  it("shows at least eight weeks, ending with the period", () => {
    const weeks = chartWeeks(salesWindow({ grain: "week", start: "2026-12-07" }, TODAY), TODAY);
    expect(weeks).toHaveLength(8);
    expect(weeks.at(-1)).toBe("2026-12-07");
  });
});

describe("salesHeadline", () => {
  it("compares a whole finished week with its target and last year", () => {
    const window = salesWindow({ grain: "week", start: "2026-12-07" }, TODAY);
    const headline = salesHeadline(window, weeksFrom("2026-12-07", 1), lastYearOf("2026-12-07", 1), "both");
    expect(headline.figure.kind).toBe("value");
    expect(headline.comparisons.map(comparison => comparison.kind)).toEqual(["target", "lastYear"]);
  });

  it("drops the target for a period that isn't whole weeks", () => {
    const window = salesWindow({ grain: "month", month: "2026-11" }, TODAY);
    const headline = salesHeadline(window, weeksFrom("2026-10-26", 6), lastYearOf("2026-10-26", 6), "both");
    expect(headline.comparisons.map(comparison => comparison.kind)).toEqual(["lastYear"]);
    expect(headline.note).toBe("Target covers whole, finished weeks only");
  });

  it("marks a missing day as partial and makes no comparison", () => {
    const gapWeek = demoGaps(TODAY).gapWeek;
    const window = salesWindow({ grain: "week", start: gapWeek }, TODAY);
    const headline = salesHeadline(window, weeksFrom(gapWeek, 1), lastYearOf(gapWeek, 1), "both");
    expect(headline.figure).toMatchObject({ kind: "value", note: { kind: "partial" } });
    expect(headline.comparisons).toEqual([]);
  });
});

describe("mixHeadline", () => {
  it("shares over the days that have figures and says which were left out", () => {
    const gapWeek = demoGaps(TODAY).gapWeek;
    const headline = mixHeadline(salesWindow({ grain: "week", start: gapWeek }, TODAY), weeksFrom(gapWeek, 1), lastYearOf(gapWeek, 1), "both");
    expect(headline.figure).toMatchObject({ kind: "value", note: { kind: "partial" } });
    if (headline.figure.kind === "value") expect(headline.figure.value).toBeCloseTo(42, 0);
  });
});

describe("salesBridge", () => {
  it("explains a finished week's gap by Food, Bev and the rest", () => {
    const bridge = salesBridge(salesWindow({ grain: "week", start: "2026-12-07" }, TODAY), weeksFrom("2026-12-07", 1), "both");
    expect(bridge.kind).toBe("bridge");
    if (bridge.kind === "bridge") {
      const explained = bridge.steps.reduce((sum, step) => sum + step.value, 0);
      expect(bridge.target + explained).toBeCloseTo(bridge.actual, 6);
    }
  });

  it("is not yet available while the period is under way", () => {
    expect(salesBridge(salesWindow({ grain: "week", start: "2026-12-14" }, TODAY), weeksFrom("2026-12-14", 1), "both").kind).toBe("notYetAvailable");
  });
});

describe("categoryShares", () => {
  it("sorts by amount and compares each share with last year", () => {
    const row = (categoryName: string, amount: number | string | null) => ({ tradingDate: "2026-12-01", categoryName, quantity: 1, amount, hasConflict: false });
    const shares = categoryShares([row("Wine", 25), row("Tap beer", "75"), row("Snacks", null)], [row("Tap beer", 50), row("Wine", 50)]);
    expect(shares.map(share => [share.name, share.share, share.lastYearShare])).toEqual([["Tap beer", 75, 50], ["Wine", 25, 50]]);
  });
});

describe("salesRows", () => {
  it("lists days for short periods and weeks for long ones", () => {
    expect(salesRows(salesWindow({ grain: "week", start: "2026-12-07" }, TODAY), weeksFrom("2026-12-07", 1), [], "both").grain).toBe("day");
    expect(salesRows(salesWindow({ grain: "fy", endYear: 2027 }, TODAY), [], [], "both").grain).toBe("week");
  });
});

describe("demo sale records", () => {
  it("pages through the same rows the totals count, and a sale's payment matches its items", () => {
    const filter = { from: "2026-12-07", to: "2026-12-13" };
    const first = demoSaleItems(filter, 0, 50, TODAY);
    const last = demoSaleItems(filter, Math.floor((first.total - 1) / 50), 50, TODAY);
    expect(last.items.length).toBe(first.total - Math.floor((first.total - 1) / 50) * 50);
    const sale = first.items[0].saleNumber!;
    const items = demoSaleItems({ ...filter, saleNumber: sale }, 0, 50, TODAY).items;
    const payment = demoPayments({ ...filter, saleNumber: sale }, 0, 50, TODAY).items[0];
    expect(Number(payment.amount)).toBeCloseTo(items.reduce((sum, item) => sum + Number(item.amount), 0), 2);
  });
});

describe("demo sale record sorting and filters", () => {
  const filter = { from: "2026-12-07", to: "2026-12-13" };
  it("filters sale items by category and sorts a missing cost last both ways, never as 0", () => {
    const beer = demoSaleItems({ ...filter, category: "Tap beer" }, 0, 5000, TODAY);
    expect(beer.total).toBeGreaterThan(0);
    expect(beer.items.every(row => row.categoryName === "Tap beer")).toBe(true);
    for (const direction of ["asc", "desc"] as const) {
      const costs = demoSaleItems(filter, 0, 100000, TODAY, { field: "costIncTax", direction }).items.map(row => row.costIncTax ?? null);
      const firstMissing = costs.indexOf(null);
      expect(firstMissing).toBeGreaterThan(0);
      expect(costs.slice(firstMissing).every(cost => cost === null)).toBe(true);
      const known = costs.slice(0, firstMissing) as number[];
      expect(known).toEqual([...known].sort((a, b) => direction === "asc" ? a - b : b - a));
    }
  });

  it("sorts payments and deleted orders across pages, not page by page", () => {
    const all = demoPayments(filter, 0, 100000, TODAY, { field: "amount", direction: "asc" });
    const second = demoPayments(filter, 1, 10, TODAY, { field: "amount", direction: "asc" });
    expect(second.total).toBe(all.total);
    expect(second.items).toEqual(all.items.slice(10, 20));
    const deleted = demoDeletedSales(filter, 0, 50, TODAY, { field: "totalIncTax", direction: "desc" }).items.map(row => Number(row.totalIncTax));
    expect(deleted).toEqual([...deleted].sort((a, b) => b - a));
  });
});

describe("past-week trends", () => {
  it("covers the seven days to the last finished day and leaves a missing day missing", () => {
    const days = trendDays(salesWindow({ grain: "week", start: "2026-12-14" }, TODAY));
    expect(days).toEqual(["2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15"]);
    const seller = (name: string, quantitySold: number) => ({ name, quantitySold, amount: 1, hasConflict: false });
    const trend = sellerTrend(days.slice(0, 2), [seller("Pot", 9), seller("Pint", 5)], [[seller("Pot", 4), seller("Pint", 2)], [seller("Pot", 5)]]);
    expect(trend.series).toEqual([{ name: "Pot", values: [4, 5] }, { name: "Pint", values: [2, null] }]);
    const mix = categoryTrend(["2026-12-09", "2026-12-10"], [{ name: "Wine", amount: 1, share: 100, lastYearAmount: null, lastYearShare: null }],
      [{ tradingDate: "2026-12-09", categoryName: "Wine", quantity: 1, amount: "30.5", hasConflict: false }]);
    expect(mix.series[0].values).toEqual([30.5, null]);
  });
});
