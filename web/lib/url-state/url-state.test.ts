import { describe, expect, it } from "vitest";
import { loadCashRecords, loadSalesRecords, loadUrlState, withSalesState, withUrlState } from "./parsers";
import { DEFAULT_RECORD_SORT, PAYMENT_SORTS, recordSort, SALE_ITEM_SORTS } from "./record-sort";
import { parsePeriod, periodFromRange, periodLabel, periodPresets, periodRange, rangeDays, serializePeriod, weekOf, type Period } from "./period";

describe("period parser", () => {
  it.each<[string, Period]>([
    ["week:2026-12-07", { grain: "week", start: "2026-12-07" }],
    ["month:2026-02", { grain: "month", month: "2026-02" }],
    ["fy:2027", { grain: "fy", endYear: 2027 }],
    ["range:2026-12-03..2026-12-16", { grain: "range", start: "2026-12-03", end: "2026-12-16" }],
  ])("round-trips %s", (value, period) => {
    expect(parsePeriod(value)).toEqual(period);
    expect(serializePeriod(period)).toBe(value);
  });

  it.each(["week:2026-12-08", "week:2026-02-30", "month:2026-13", "fy:27", "this-week", "", "range:2026-12-16..2026-12-03", "range:2026-12-01..2026-12-32"])(
    "rejects %j",
    value => expect(parsePeriod(value)).toBeNull(),
  );
});

describe("weeks", () => {
  it("run Monday to Sunday", () => {
    expect(weekOf("2026-12-16")).toEqual({ grain: "week", start: "2026-12-14" });
    expect(weekOf("2026-12-20")).toEqual({ grain: "week", start: "2026-12-14" });
    expect(weekOf("2026-12-21")).toEqual({ grain: "week", start: "2026-12-21" });
  });
});

describe("ranges", () => {
  it("collapse to the week, month or financial year they cover", () => {
    expect(periodFromRange({ start: "2026-12-07", end: "2026-12-13" })).toEqual({ grain: "week", start: "2026-12-07" });
    expect(periodFromRange({ start: "2026-02-01", end: "2026-02-28" })).toEqual({ grain: "month", month: "2026-02" });
    expect(periodFromRange({ start: "2026-07-01", end: "2027-06-30" })).toEqual({ grain: "fy", endYear: 2027 });
    expect(parsePeriod("range:2026-12-01..2026-12-31")).toEqual({ grain: "month", month: "2026-12" });
  });
  it("keep other spans as custom ranges", () => {
    expect(periodFromRange({ start: "2026-12-08", end: "2026-12-14" })).toEqual({ grain: "range", start: "2026-12-08", end: "2026-12-14" });
  });
  it("round-trip through their bounds", () => {
    for (const { period } of periodPresets("2026-12-16")) expect(periodFromRange(periodRange(period))).toEqual(period);
  });
  it("count days inclusively", () => {
    expect(rangeDays({ start: "2026-12-01", end: "2026-12-31" })).toBe(31);
    expect(rangeDays({ start: "2026-12-15", end: "2026-12-15" })).toBe(1);
  });
});

describe("presets and labels", () => {
  const today = "2026-12-16";
  it("follow the venue calendar: weeks from Monday, financial years ending 30 June", () => {
    expect(periodPresets(today).map(p => [p.label, periodRange(p.period)])).toEqual([
      ["Today", { start: "2026-12-16", end: "2026-12-16" }],
      ["Yesterday", { start: "2026-12-15", end: "2026-12-15" }],
      ["This week", { start: "2026-12-14", end: "2026-12-20" }],
      ["Last week", { start: "2026-12-07", end: "2026-12-13" }],
      ["This month", { start: "2026-12-01", end: "2026-12-31" }],
      ["Last month", { start: "2026-11-01", end: "2026-11-30" }],
      ["This financial year", { start: "2026-07-01", end: "2027-06-30" }],
      ["Last financial year", { start: "2025-07-01", end: "2026-06-30" }],
    ]);
  });
  it("roll the month back across a year", () => {
    expect(periodRange(periodPresets("2027-01-05")[5].period)).toEqual({ start: "2026-12-01", end: "2026-12-31" });
  });
  it("name presets, then fall back to dates", () => {
    expect(periodLabel({ grain: "week", start: "2026-12-07" }, today)).toBe("Last week");
    expect(periodLabel({ grain: "week", start: "2026-11-30" }, today)).toBe("Week of 30 Nov");
    expect(periodLabel({ grain: "fy", endYear: 2025 }, today)).toBe("FY 2024/25");
    expect(periodLabel({ grain: "range", start: "2026-12-03", end: "2026-12-03" }, today)).toBe("3 Dec 2026");
    expect(periodLabel({ grain: "range", start: "2026-12-03", end: "2026-12-10" }, today)).toBe("3–10 Dec 2026");
    expect(periodLabel({ grain: "range", start: "2026-11-23", end: "2026-12-10" }, today)).toBe("23 Nov – 10 Dec 2026");
    expect(periodLabel({ grain: "range", start: "2026-12-28", end: "2027-01-03" }, today)).toBe("28 Dec 2026 – 3 Jan 2027");
    expect(periodLabel({ grain: "month", month: "2026-09" }, today)).toBe("September 2026");
  });
});

describe("URL state", () => {
  it("reads period and scope from a copied URL", () => {
    expect(loadUrlState("https://goldys.example/sales?period=week%3A2026-12-07&scope=food")).toEqual({
      period: { grain: "week", start: "2026-12-07" },
      scope: "food",
    });
  });
  it("falls back to this week and Both for missing or invalid values", () => {
    expect(loadUrlState("https://goldys.example/?period=nonsense&scope=wine")).toEqual({ period: null, scope: "both" });
  });
  it("carries state onto links and leaves defaults out", () => {
    expect(withUrlState("/labour", { period: { grain: "month", month: "2026-11" }, scope: "bev" }))
      .toBe("/labour?period=month:2026-11&scope=bev");
    expect(withUrlState("/labour", { period: null, scope: "both" })).toBe("/labour");
  });
});

describe("record sort and filters", () => {
  it("keeps sort, direction and category in the sales URL and reads them back", () => {
    const href = withSalesState("/sales", { tab: "items", sort: "costIncTax", dir: "asc", category: "Tap beer" });
    const state = loadSalesRecords(new URLSearchParams(href.split("?")[1]));
    expect(state).toMatchObject({ tab: "items", sort: "costIncTax", dir: "asc", category: "Tap beer" });
    expect(recordSort(SALE_ITEM_SORTS, state.sort, state.dir)).toEqual({ field: "costIncTax", direction: "asc" });
  });

  it("falls back to newest first for a field the backend can't sort by, or a bad direction", () => {
    expect(recordSort(SALE_ITEM_SORTS, "staffName", "asc")).toEqual(DEFAULT_RECORD_SORT);
    expect(recordSort(SALE_ITEM_SORTS, null, "asc")).toEqual(DEFAULT_RECORD_SORT);
    const cash = loadCashRecords(new URLSearchParams("tab=payments&sort=paymentCount&dir=sideways&q=261207-001"));
    expect(cash.q).toBe("261207-001");
    expect(recordSort(PAYMENT_SORTS, cash.sort, cash.dir)).toEqual({ field: "paymentCount", direction: "desc" });
  });
});
