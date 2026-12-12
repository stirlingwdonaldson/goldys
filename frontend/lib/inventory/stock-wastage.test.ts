import { describe, expect, it } from "vitest";
import type { StocktakeLine, WastageLine } from "@/lib/api";
import { assessStocktakes, compareStocktakes, groupWastage, NO_REASON, stocktakeAreas, sumKnown, wastageByWeek, wastageRecords, weekStart } from "./stock-wastage";

function waste(over: Partial<WastageLine>): WastageLine {
  return {
    sourceSystem: "CTB", sourceRecordRef: "w", wastageRecordId: 1, lineId: 1, date: "2026-12-09",
    productName: "chips", recipeId: null, supplierName: null, quantity: 1, unit: "kilograms", unitSize: null,
    unitCost: 2, lineValue: 2, reason: "Expired", salesNature: "FOOD", ...over,
  };
}

function count(over: Partial<StocktakeLine>): StocktakeLine {
  return {
    sourceRecordRef: "s", lineId: 1, area: "Cool room", stockId: 1, stockCode: "A", productName: "brisket",
    supplierName: null, quantity: 1, unit: "kilograms", unitCost: 10, lineValue: 10, ...over,
  };
}

describe("sumKnown", () => {
  it("keeps an all-missing total missing rather than zero", () => {
    expect(sumKnown([null, null])).toEqual({ value: null, missing: 2 });
    expect(sumKnown([])).toEqual({ value: null, missing: 0 });
    expect(sumKnown([0, null, 1.5])).toEqual({ value: 1.5, missing: 1 });
  });
});

describe("wastage", () => {
  it("buckets by Monday week and leaves weeks without records empty, not zero", () => {
    expect(weekStart("2026-12-13")).toBe("2026-12-07");
    expect(weekStart("2026-12-07")).toBe("2026-12-07");
    const weeks = wastageByWeek([waste({ date: "2026-12-09", lineValue: 3 }), waste({ date: "2026-12-10", lineValue: null })], "2026-11-30", "2026-12-12");
    expect(weeks).toEqual([
      { week: "2026-11-30", value: null, lines: 0, missing: 0 },
      { week: "2026-12-07", value: 3, lines: 2, missing: 1 },
    ]);
  });

  it("never adds quantities across units and labels missing reasons", () => {
    const lines = [
      waste({ productName: "oil", unit: "litres", quantity: 2, lineValue: 4, reason: null }),
      waste({ productName: "oil", unit: "litres", quantity: 3, lineValue: 6, reason: " " }),
      waste({ productName: "oil", unit: "drums", quantity: 1, lineValue: 60, wastageRecordId: 2 }),
    ];
    const items = groupWastage(lines, "item");
    expect(items.map(i => [i.label, i.unit, i.quantity])).toEqual([["oil", "drums", 1], ["oil", "litres", 5]]);
    const reasons = groupWastage(lines, "reason");
    expect(reasons.find(r => r.label === NO_REASON)?.lines).toBe(1);
    expect(reasons.find(r => r.label === "Expired")?.share).toBeCloseTo(60 / 70);
    const types = groupWastage(lines, "type");
    expect(types).toHaveLength(1);
    expect(types[0]).toMatchObject({ label: "Food", records: 2, quantity: null, unit: null });
  });

  it("summarises records newest first with their reasons", () => {
    const records = wastageRecords([
      waste({ wastageRecordId: 5, date: "2026-12-01" }),
      waste({ wastageRecordId: 6, date: "2026-12-02", lineValue: null, reason: null }),
      waste({ wastageRecordId: 6, date: "2026-12-02", lineId: 2 }),
    ]);
    expect(records.map(r => r.recordId)).toEqual([6, 5]);
    expect(records[0]).toMatchObject({ lines: 2, value: 2, missingValue: 1, reasons: [NO_REASON, "Expired"] });
  });
});

describe("stocktakes", () => {
  it("groups areas and keeps unvalued lines visible", () => {
    expect(stocktakeAreas([count({ lineValue: null }), count({ area: null, lineValue: 5 })]))
      .toEqual([{ area: "No area recorded", lines: 1, value: 5, missingValue: 0 }, { area: "Cool room", lines: 1, value: null, missingValue: 1 }]);
  });

  it("matches on stock identity and unit, never on name", () => {
    const previous = [
      count({ stockId: 1, quantity: 4, lineValue: 40 }),
      count({ stockId: 2, stockCode: "OIL", productName: "oil", unit: "drums", quantity: 2, lineValue: 120 }),
      count({ stockId: 3, productName: "flour", quantity: 10, lineValue: 14 }),
      count({ stockId: null, stockCode: null, productName: "relish", sourceRecordRef: "p-relish" }),
    ];
    const current = [
      count({ stockId: 1, quantity: 2, lineValue: 20 }),
      count({ stockId: 1, area: "Freezer", quantity: 1, lineValue: 10 }),
      count({ stockId: 2, stockCode: "OIL", productName: "oil", unit: "litres", quantity: 30, lineValue: 93 }),
      count({ stockId: 4, productName: "flour", quantity: 10, lineValue: 14 }),
      count({ stockId: null, stockCode: null, productName: "relish", sourceRecordRef: "c-relish" }),
    ];
    const rows = compareStocktakes(current, previous);
    const status = (name: string, unit?: string) => rows.filter(r => r.productName === name && (!unit || r.unit === unit)).map(r => r.status);
    expect(rows.find(r => r.key === "id:1|kilograms")).toMatchObject({
      status: "CHANGED", previousQuantity: 4, currentQuantity: 3, quantityChange: -1, valueChange: -10, areas: ["Cool room", "Freezer"],
    });
    expect(status("oil")).toEqual(["UNIT_CHANGED", "UNIT_CHANGED"]);
    expect(status("flour").sort()).toEqual(["NEW", "NOT_COUNTED"]);
    expect(status("relish")).toEqual(["NO_IDENTITY", "NO_IDENTITY"]);
  });

  it("leaves an item's total unknown when any of its counts lacks a quantity", () => {
    const rows = compareStocktakes([count({ quantity: null }), count({ area: "Freezer", quantity: 2 })], [count({ quantity: 2 })]);
    expect(rows[0]).toMatchObject({ status: "CHANGED", currentQuantity: null, quantityChange: null });
  });
});

describe("assessStocktakes", () => {
  const take = (stocktakeId: number, lineCount: number, knownLineValue: number | null) => ({ stocktakeId, lineCount, knownLineValue });

  it("judges completeness from lines and value against the typical count, not the source flag", () => {
    const result = assessStocktakes([
      take(1, 470, 42_000), take(2, 476, 38_000), take(3, 148, 15_900),
      take(4, 467, 1_405), take(5, 417, 0), take(6, 455, 46_000), take(7, 0, null),
    ]);
    expect(result.get(1)).toEqual({ complete: true, gaps: [] });
    expect(result.get(6)?.complete).toBe(true);
    expect(result.get(3)?.gaps).toEqual(["FEW_LINES", "LOW_VALUE"]);
    expect(result.get(4)?.gaps).toEqual(["LOW_VALUE"]);
    expect(result.get(5)?.gaps).toEqual(["NO_VALUE"]);
    expect(result.get(7)?.gaps).toEqual(["NO_LINES", "NO_VALUE"]);
  });

  it("accepts a lone valued count when there is nothing to compare it with", () => {
    expect(assessStocktakes([take(1, 10, 500)]).get(1)?.complete).toBe(true);
  });
});
