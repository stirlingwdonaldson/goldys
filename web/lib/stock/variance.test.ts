import { describe, expect, it } from "vitest";
import { demoStockVariance } from "@/lib/api/demo-stock";
import type { StockVarianceGroup, StockVariancePeriod } from "@/lib/api/types";
import { largestItems, newestFirst, varianceRange, varianceTile, varianceTiles } from "./variance";

const group = (patch: Partial<StockVarianceGroup>): StockVarianceGroup => ({
  key: "BEV", variance: 50, under: -150, over: 200, openingValue: 900, closingValue: 800, itemsCounted: 20, itemsNotCounted: 4,
  itemsCountedOnce: 0, itemsWithoutSales: 0, varianceWithoutSales: 0, missingReason: null, largest: [], ...patch,
});
const period = (...groups: StockVarianceGroup[]): StockVariancePeriod => ({
  openingStocktakeId: 1, openingDate: "2026-12-08", closingStocktakeId: 2, closingDate: "2026-12-15", recordedAt: "2026-12-15T18:00:00Z", missingReason: null, groups,
});

describe("stock variance", () => {
  it("shows losses, gains and how much was counted", () => {
    const tile = varianceTile(period(group({ itemsCountedOnce: 3 })), "BEV");
    expect(tile.figure).toEqual({ kind: "value", value: 50, note: undefined });
    expect(tile.direction).toBe("More than expected");
    expect(tile.note).toBe("$150 short, $200 over. 20 of 24 items counted, 3 in only one of the two counts");
  });

  it("warns that keg variance isn't loss when CTB has no sales", () => {
    const tile = varianceTile(period(group({ key: "KEGS", variance: -900, itemsCounted: 5, itemsWithoutSales: 4 })), "KEGS");
    expect(tile.figure.kind === "value" && tile.figure.note?.text).toContain("Don't read this as loss. CTB has no sales for 4 of 5 kegs");
    expect(tile.direction).toBe("Less than expected");
  });

  it("keeps a missing group and an unfetched period missing, never zero", () => {
    const food = group({ key: "FOOD", variance: null, under: null, over: null, missingReason: "Only 1 of 9 items were counted" });
    expect(varianceTile(period(food), "FOOD").figure).toEqual({ kind: "missing", reason: "Only 1 of 9 items were counted" });
    const waiting = { ...period(), missingReason: "Not brought in yet" };
    expect(varianceTiles(waiting, "both").every(tile => tile.figure.kind === "missing" && tile.figure.reason === "Not brought in yet")).toBe(true);
  });

  it("follows the Food and Bev filter", () => {
    expect(varianceTiles(period(group({})), "both").map(tile => tile.key)).toEqual(["BEV", "KEGS", "FOOD"]);
    expect(varianceTiles(period(group({})), "food").map(tile => tile.key)).toEqual(["FOOD"]);
  });

  it("looks back far enough to find two counts, within the server's limit", () => {
    expect(varianceRange("2026-12-21", "2026-12-27", "2026-12-24")).toEqual({ from: "2026-11-19", to: "2026-12-24" });
    expect(varianceRange("2024-01-01", "2026-12-31", "2026-12-24").from).toBe("2025-11-19");
  });

  it("has demo periods with a figure, a missing group and a skipped count", () => {
    const demo = demoStockVariance("2026-11-19", "2026-12-24", "2026-12-24");
    const [latest] = newestFirst(demo);
    expect(varianceTile(latest, "BEV").figure.kind).toBe("value");
    expect(varianceTile(latest, "FOOD").figure.kind).toBe("missing");
    expect(largestItems(latest, "both")[0].group).toBe("BEV");
    expect(demoStockVariance("2026-10-01", "2026-12-24", "2026-12-24").skippedStocktakes).toHaveLength(1);
  });
});
