import { describe, expect, it } from "vitest";
import { conflictRow, figureOf, parseRecordKey, recordKey, ruleLine } from "./conflicts";

describe("figureOf", () => {
  it("reads daily totals, product quantities and missing values without turning them into zero", () => {
    expect(figureOf({ source: "CTB", value: "1234.50" })).toMatchObject({ name: "Cooking the Books", amount: 1234.5, quantity: null, present: true });
    expect(figureOf({ source: "LIGHTSPEED", value: "38 × $1102.00" })).toMatchObject({ quantity: 38, amount: 1102, present: true });
    expect(figureOf({ source: "LIGHTSPEED", value: null })).toMatchObject({ amount: null, present: false });
  });
});

describe("conflictRow", () => {
  it("dates product rows from the exception id and leaves the gap missing when a source has nothing", () => {
    const row = conflictRow("product", { id: "2026-12-14:garlic bread", recordId: "garlic bread", entity: "garlic bread", field: "garlic bread",
      sources: [{ source: "LIGHTSPEED", value: "21 × $189.00" }, { source: "CTB", value: null }], status: "missing" });
    expect(row).toMatchObject({ key: "p:2026-12-14:garlic bread", date: "2026-12-14", product: "garlic bread", gap: null });
  });
});

describe("record keys", () => {
  it("round-trip and reject anything else", () => {
    expect(parseRecordKey(recordKey("daily", "2026-12-04"))).toEqual({ kind: "daily", date: "2026-12-04" });
    expect(parseRecordKey(recordKey("product", "2026-12-04", "pint: pale"))).toEqual({ kind: "product", date: "2026-12-04", product: "pint: pale" });
    expect(parseRecordKey("d:not-a-date")).toBeNull();
    expect(parseRecordKey("source:TANDA")).toBeNull();
  });
});

describe("ruleLine", () => {
  it("says a rule the way the owner would", () => {
    expect(ruleLine({ id: "1", entityType: "daily_sales", fieldKey: "daily_sales", strategy: "priority", sourcePriority: ["LIGHTSPEED", "CTB"], updatedAt: "", updatedBy: "" }))
      .toMatchObject({ subject: "Daily sales", rule: "Use Lightspeed, then Cooking the Books" });
    expect(ruleLine({ id: "2", entityType: "product_sales", fieldKey: "*", strategy: "manual", updatedAt: "", updatedBy: "" }))
      .toMatchObject({ subject: "Product sales, every item", rule: "Ask every time" });
    expect(ruleLine({ id: "3", entityType: "daily_sales", fieldKey: "daily_sales", strategy: "priority", sourcePriority: ["LIGHTSPEED", "CTB"], agreementTolerance: 50, flagDifferences: false, updatedAt: "", updatedBy: "" }).rule)
      .toBe("Use Lightspeed, then Cooking the Books; differences aren't flagged");
  });
});
