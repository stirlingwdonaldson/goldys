import { describe, expect, it } from "vitest";
import { loadUrlState, withUrlState } from "./parsers";
import { parsePeriod, periodLabel, periodOptions, serializePeriod, weekOf, type Period } from "./period";

describe("period parser", () => {
  it.each<[string, Period]>([
    ["week:2026-12-07", { grain: "week", start: "2026-12-07" }],
    ["month:2026-02", { grain: "month", month: "2026-02" }],
    ["fy:2027", { grain: "fy", endYear: 2027 }],
  ])("round-trips %s", (value, period) => {
    expect(parsePeriod(value)).toEqual(period);
    expect(serializePeriod(period)).toBe(value);
  });

  it.each(["week:2026-12-08", "week:2026-02-30", "month:2026-13", "fy:27", "this-week", ""])(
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

describe("period options and labels", () => {
  const today = "2026-12-16";
  it("offers recent weeks, months and financial years ending 30 June", () => {
    const labels = periodOptions(today).map(period => periodLabel(period, today));
    expect(labels.slice(0, 3)).toEqual(["This week", "Last week", "Week of 30 Nov"]);
    expect(labels).toContain("December 2026");
    expect(labels).toContain("November 2026");
    expect(labels.slice(-2)).toEqual(["FY 2026/27", "FY 2025/26"]);
  });
  it("rolls the month back across a year", () => {
    expect(periodOptions("2027-01-05").map(p => periodLabel(p, "2027-01-05"))).toContain("December 2026");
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
