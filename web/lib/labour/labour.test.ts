import { describe, expect, it } from "vitest";
import type { LabourDay, LabourPercent, LabourSummary } from "@/lib/api/types";
import type { SalesWindow } from "@/lib/sales/sales";
import { dayRows, departmentOf, departmentRows, LABOUR_SCOPE, labourHeadlines, labourWeeks, rosterBridge, shiftIssue, tandaGaps } from "./labour";

const WEEK: SalesWindow = { start: "2026-12-07", end: "2026-12-13", cutoff: "2026-12-13", complete: true };

function day(date: string, department: string, worked: number | null, rostered: number | null, cost: number | null): LabourDay {
  return { date, department, actualHours: worked, scheduledHours: rostered, actualCost: cost, scheduledCost: rostered === null ? null : rostered * 30, authoritativeSource: "TANDA", hasConflict: false, incompleteShifts: 0, unapprovedShifts: 0, unapprovedHours: null };
}

function summary(patch: Partial<LabourSummary> = {}): LabourSummary {
  return {
    from: WEEK.start, to: WEEK.end, scheduledHours: 100, actualHours: 102, labourCost: 3000, variance: -2,
    hoursPerCover: 1, labourCostPerCover: 30, fohLabourCostPercent: 0.14, bohLabourCostPercent: 0.13, ...patch,
  };
}

function shares(patch: Partial<LabourPercent> = {}): LabourPercent {
  return {
    from: WEEK.start, to: WEEK.end, labourPercent: 0.3, fohPercent: 0.14, bohPercent: 0.13, wages: 3000, netSales: 10000,
    excludedDays: [], days: [], ...patch,
  };
}

const OK = { kind: "ok" as const, value: summary() };

describe("labour headlines", () => {
  it("shows every figure as not split under Food or Bev, without the target link", () => {
    const headlines = labourHeadlines({ window: WEEK, scope: "food", summary: OK, percent: { kind: "ok", value: shares() }, gaps: [] });
    expect(headlines.map(headline => headline.figure)).toEqual(Array(3).fill({ kind: "missing", reason: LABOUR_SCOPE }));
    expect(headlines[0].note).toBeUndefined();
  });

  it("shows Labour % from the labour-percent endpoint and names days left out of it", () => {
    const [percent] = labourHeadlines({ window: WEEK, scope: "both", summary: OK, percent: { kind: "ok", value: shares({ excludedDays: ["2026-12-10"] }) }, gaps: [] });
    expect(percent.figure).toEqual({ kind: "value", value: 30, note: { kind: "partial", text: "Without Thu 10 Dec" } });
    expect(percent.note).toEqual({ text: "No target set", href: "/plan/targets" });
  });

  it("marks wages partial and names the missing Tanda day, never a zero", () => {
    const [percent, wages] = labourHeadlines({ window: WEEK, scope: "both", summary: OK, percent: { kind: "ok", value: shares({ labourPercent: null }) }, gaps: ["2026-12-10"] });
    expect(percent.figure).toEqual({ kind: "missing", reason: "No day has both wages and net sales" });
    expect(wages.figure).toEqual({ kind: "value", value: 3000, note: { kind: "partial", text: "Wages: Thu 10 Dec missing" } });
  });

  it("says hours are over or under roster from worked less rostered", () => {
    const hoursNote = (patch: Partial<LabourSummary>) =>
      labourHeadlines({ window: WEEK, scope: "both", summary: { kind: "ok", value: summary(patch) }, percent: { kind: "ok", value: shares() }, gaps: [] })[2].note?.text;
    expect(hoursNote({ actualHours: 17.5, scheduledHours: 127.5, variance: 110 })).toBe("110\u00a0h under roster");
    expect(hoursNote({ actualHours: 102, scheduledHours: 100, variance: -2 })).toBe("2\u00a0h over roster");
  });

  it("marks every headline partial while shifts await approval", () => {
    const days = [{ ...day("2026-12-08", "2. Bar", 20, 20, 600), unapprovedShifts: 2 }, { ...day("2026-12-20", "2. Bar", 5, 5, 150), unapprovedShifts: 9 }];
    const sold = [{ date: "2026-12-08", wages: 600, fohWages: 600, bohWages: 0, netSales: 2000, unapprovedShifts: 2 }];
    const headlines = labourHeadlines({
      window: WEEK, scope: "both", summary: { kind: "ok", value: summary({ days }) },
      percent: { kind: "ok", value: shares({ days: sold }) }, gaps: ["2026-12-10"],
    });
    expect(headlines.map(headline => headline.figure.kind === "value" && headline.figure.note?.text)).toEqual([
      "2 shifts awaiting approval",
      "Wages: Thu 10 Dec missing · 2 shifts awaiting approval",
      "Wages: Thu 10 Dec missing · 2 shifts awaiting approval",
    ]);
  });

  it("shows the denied state for a 403", () => {
    const headlines = labourHeadlines({ window: WEEK, scope: "both", summary: { kind: "denied" }, percent: { kind: "denied" }, gaps: [] });
    expect(headlines.every(headline => headline.figure.kind === "denied")).toBe(true);
  });
});

describe("tanda gaps", () => {
  it("doesn't call a day missing because one of its syncs failed", () => {
    const failed = (date: string, records: number) => ({
      source: "TANDA", date, status: "FAILED" as const, reason: "Open failure: TANDA_VALIDATION_FAILED.",
      datasets: [{ dataset: "labour", records, expected: true, missing: records === 0 }],
    });
    const report = { from: WEEK.start, to: WEEK.end, timezone: "Australia/Melbourne", generatedAt: "", sources: [], salesAgreement: [], days: [failed("2026-12-08", 41), failed("2026-12-09", 0)] };
    expect(tandaGaps(report, WEEK.start, WEEK.end)).toEqual(["2026-12-09"]);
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
    const rows = departmentRows(days, shares());
    expect(rows.find(row => row.name === "Admin")?.percentOfSales).toBeCloseTo(3);
    expect(departmentRows(days, shares({ labourPercent: null })).find(row => row.name === "Admin")?.percentOfSales).toBeNull();
  });

  it("bridges rostered to worked hours on team-days that have both", () => {
    expect(rosterBridge(days)).toEqual({
      start: { label: "Rostered", value: 21 },
      steps: [{ label: "FOH", value: 1 }, { label: "BOH", value: -2 }, { label: "Admin", value: 0 }],
      paired: 3,
      left: 1,
    });
  });

  it("counts shifts awaiting approval and names their days once", () => {
    const pending = [{ ...days[0], unapprovedShifts: 3, unapprovedHours: 12.5 }, { ...days[1], unapprovedShifts: 2 }, days[2]];
    expect(shiftIssue(pending, row => row.unapprovedShifts)).toEqual({ shifts: 5, dates: ["2026-12-07"] });
    expect(dayRows(pending, "2026-12-07", "2026-12-07")[0]).toMatchObject({ unapproved: 5, unapprovedHours: 12.5 });
    expect(shiftIssue(days, row => row.unapprovedShifts)).toEqual({ shifts: 0, dates: [] });
  });

  it("keeps a day with no Tanda record as missing, not zero", () => {
    const rows = dayRows(days, "2026-12-07", "2026-12-09");
    expect(rows[2]).toMatchObject({ date: "2026-12-09", wages: null, workedHours: null, rosteredHours: null });
  });

  it("builds each chart week from one summary's days and blanks a week Tanda missed a day of", () => {
    const span = summary({ days: [...days, day("2026-12-01", "2. Bar", 5, 5, 150), day("2026-12-03", "2. Bar", 4, 4, 120)] });
    const weeks = labourWeeks(["2026-11-30", "2026-12-07"], span, null, ["2026-12-03"]);
    expect(weeks.map(week => [week.wages, week.workedHours, week.rosteredHours])).toEqual([[null, null, 9], [650, 20, 30]]);
  });

  it("gives a week Labour % only when every day has both wages and net sales", () => {
    const week = (from: string, missing: string | null) => Array.from({ length: 7 }, (_, index) => {
      const date = `2026-12-${String(Number(from.slice(8)) + index).padStart(2, "0")}`;
      return { date, wages: date === missing ? null : 300, fohWages: 150, bohWages: 120, netSales: 1000, unapprovedShifts: 0 };
    });
    const percent = shares({ days: [...week("2026-12-07", null), ...week("2026-12-14", "2026-12-16")] });
    expect(labourWeeks(["2026-12-07", "2026-12-14"], summary(), percent, []).map(row => row.labourPercent)).toEqual([30, null]);
  });
});
