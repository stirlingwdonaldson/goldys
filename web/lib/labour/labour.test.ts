import { describe, expect, it } from "vitest";
import type { LabourDay, LabourSummary } from "@/lib/api/types";
import type { SalesWindow } from "@/lib/sales/sales";
import { dayRows, departmentOf, departmentRows, LABOUR_SCOPE, labourHeadlines, labourWeeks, labourWeeksFromDays, rosterBridge } from "./labour";

const WEEK: SalesWindow = { start: "2026-12-07", end: "2026-12-13", cutoff: "2026-12-13", complete: true };

function day(date: string, department: string, worked: number | null, rostered: number | null, cost: number | null): LabourDay {
  return { date, department, actualHours: worked, scheduledHours: rostered, actualCost: cost, scheduledCost: rostered === null ? null : rostered * 30, authoritativeSource: "TANDA", hasConflict: false };
}

function summary(patch: Partial<LabourSummary> = {}): LabourSummary {
  return {
    from: WEEK.start, to: WEEK.end, scheduledHours: 100, actualHours: 102, labourCost: 3000, variance: 2,
    hoursPerCover: 1, labourCostPerCover: 30, fohLabourCostPercent: 0.14, bohLabourCostPercent: 0.13, labourPercent: 0.3, ...patch,
  };
}

describe("labour headlines", () => {
  it("shows every figure as not split under Food or Bev, without the target link", () => {
    const headlines = labourHeadlines({ window: WEEK, scope: "food", summary: { kind: "ok", value: summary() }, gaps: [] });
    expect(headlines.map(headline => headline.figure)).toEqual(Array(3).fill({ kind: "missing", reason: LABOUR_SCOPE }));
    expect(headlines[0].note).toBeUndefined();
  });

  it("says Labour % is not yet available when the summary doesn't send it", () => {
    const [percent] = labourHeadlines({ window: WEEK, scope: "both", summary: { kind: "ok", value: summary({ labourPercent: undefined }) }, gaps: [] });
    expect(percent.figure.kind).toBe("notYetAvailable");
    expect(percent.note).toEqual({ text: "No target set", href: "/plan/targets" });
  });

  it("marks wages partial and names the missing Tanda day, never a zero", () => {
    const [percent, wages] = labourHeadlines({ window: WEEK, scope: "both", summary: { kind: "ok", value: summary({ labourPercent: null }) }, gaps: ["2026-12-10"] });
    expect(percent.figure).toEqual({ kind: "missing", reason: "Wages: Thu 10 Dec missing" });
    expect(wages.figure).toEqual({ kind: "value", value: 3000, note: { kind: "partial", text: "Wages: Thu 10 Dec missing" } });
  });

  it("shows the denied state for a 403", () => {
    const headlines = labourHeadlines({ window: WEEK, scope: "both", summary: { kind: "denied" }, gaps: [] });
    expect(headlines.every(headline => headline.figure.kind === "denied")).toBe(true);
  });
});

describe("labour breakdown", () => {
  const days = [
    day("2026-12-07", "2. Bar", 10, 9, 300),
    day("2026-12-07", "6. Kitchen", 8, 10, 280),
    day("2026-12-07", "8. Admin", 2, 2, 70),
    day("2026-12-08", "2. Bar", null, 9, null),
  ];

  it("puts teams outside FOH and BOH in Admin", () => {
    expect(["1. FOH Managers", "7. KP", "8. Admin"].map(departmentOf)).toEqual(["FOH", "BOH", "Admin"]);
  });

  it("gives Admin the share of sales left after FOH and BOH", () => {
    const rows = departmentRows(days, summary());
    expect(rows.find(row => row.name === "Admin")?.percentOfSales).toBeCloseTo(3);
    expect(departmentRows(days, summary({ labourPercent: null })).find(row => row.name === "Admin")?.percentOfSales).toBeNull();
  });

  it("bridges rostered to worked hours on team-days that have both", () => {
    expect(rosterBridge(days)).toEqual({
      start: { label: "Rostered", value: 21 },
      steps: [{ label: "FOH", value: 1 }, { label: "BOH", value: -2 }, { label: "Admin", value: 0 }],
      paired: 3,
      left: 1,
    });
  });

  it("keeps a day with no Tanda record as missing, not zero", () => {
    const rows = dayRows(days, "2026-12-07", "2026-12-09");
    expect(rows[2]).toMatchObject({ date: "2026-12-09", wages: null, workedHours: null, rosteredHours: null });
  });

  it("blanks a week's wages and hours when Tanda missed a day in it", () => {
    const weeks = labourWeeks(["2026-11-30", "2026-12-07"], [{ kind: "ok", value: summary() }, { kind: "ok", value: summary() }], ["2026-12-03"]);
    expect(weeks.kind === "ok" && weeks.value.map(week => week.wages)).toEqual([null, 3000]);
  });

  it("builds each chart week from one summary's days", () => {
    const span = summary({ labourPercent: undefined, days: [...days, day("2026-12-01", "2. Bar", 5, 5, 150), day("2026-12-03", "2. Bar", 4, 4, 120)] });
    const weeks = labourWeeksFromDays(["2026-11-30", "2026-12-07"], span, ["2026-12-03"]);
    expect(weeks.map(week => [week.wages, week.workedHours, week.rosteredHours])).toEqual([[null, null, 9], [650, 20, 30]]);
    expect(weeks.every(week => week.labourPercent === null)).toBe(true);
  });
});
