import { describe, expect, it } from "vitest";
import { createDemoReportingApi, demoStaffShifts } from "@/lib/api/demo-reporting";
import { ApiError } from "@/lib/api/errors";
import type { StaffShift } from "@/lib/api/types";
import { loadLabour } from "./labour";
import { breakSummary, matchesFilter, pendingSentence, pendingTotals, personName, shiftSpan, shiftState, versusRoster } from "./shifts";

const TODAY = "2026-12-16";
const PERIOD = { grain: "week" as const, start: "2026-12-14" };

function shift(patch: Partial<StaffShift> = {}): StaffShift {
  return {
    id: "1", date: "2026-12-15", status: "APPROVED", onLeave: false, staffRef: "tanda:42", staffName: "Alex Demo", department: "2. Bar",
    start: "2026-12-15T05:00:00Z", end: "2026-12-15T11:30:00Z", hours: 6, paidBreakMinutes: 0, unpaidBreakMinutes: 30, breaks: [],
    rosteredStart: null, rosteredEnd: null, rosteredHours: null, ...patch,
  };
}

describe("shift labels", () => {
  it("shows venue time and names what is missing", () => {
    expect(shiftSpan("2026-12-15T05:00:00Z", "2026-12-15T11:30:00Z")).toBe("4:00 pm – 10:30 pm");
    expect(shiftSpan("2026-12-15T05:00:00Z", null)).toBe("4:00 pm – no finish");
    expect(shiftSpan(null, null)).toBeNull();
  });

  it("falls back to the Tanda ID when there is no name", () => {
    expect(personName(shift({ staffName: null }))).toBe("Tanda ID 42");
    expect(personName(shift({ staffName: null, staffRef: null }))).toBe("Unassigned");
  });

  it("keeps blank Tanda rows apart from shifts awaiting approval", () => {
    const blank = shift({ status: "PENDING", start: null, end: null, hours: null });
    expect(shiftState(blank)).toBe("No times");
    expect(matchesFilter(blank, "pending")).toBe(false);
    expect(matchesFilter(shift({ status: "PENDING", end: null }), "pending")).toBe(true);
    expect(matchesFilter(shift({ onLeave: true }), "approved")).toBe(false);
  });

  it("never turns unknown breaks or an unmatched roster into zero", () => {
    expect(breakSummary(shift({ paidBreakMinutes: null, unpaidBreakMinutes: null }))).toBeNull();
    expect(breakSummary(shift({ paidBreakMinutes: 10 }))).toBe("30 min unpaid, 10 min paid");
    expect(versusRoster(shift())).toBeNull();
    expect(versusRoster(shift({ rosteredHours: 8 }))).toBe(-2);
  });

  it("states how many shifts wait, their hours and any without a finish", () => {
    const pending = pendingTotals([
      { date: "2026-12-15", department: "2. Bar", shifts: 15, hours: 106.1, openShifts: 0 },
      { date: "2026-12-15", department: "7. KP", shifts: 1, hours: null, openShifts: 1 },
    ]);
    expect(pendingSentence(pending)).toBe("16 shifts (106.1 h, 1 without a finish time) are awaiting approval in Tanda, so wages and hours leave them out.");
  });
});

describe("loading shifts", () => {
  it("asks for named shifts only when the tab or a day is open", async () => {
    const asked: string[][] = [];
    const base = createDemoReportingApi();
    const api = { ...base, getStaffShifts: async (from: string, to: string) => { asked.push([from, to]); return demoStaffShifts(from, to, TODAY); } } as never;
    await loadLabour(api, { period: PERIOD, scope: "both", today: TODAY });
    expect(asked).toEqual([]);
    const model = await loadLabour(api, { period: PERIOD, scope: "both", today: TODAY, shifts: true, record: "2026-12-17" });
    expect(asked).toEqual([["2026-12-14", "2026-12-15"], ["2026-12-17", "2026-12-17"]]);
    expect(model.shifts?.kind === "ok" && model.shifts.value.every(row => row.status !== "ROSTERED")).toBe(true);
    expect(model.daySheet?.shifts.kind === "ok" && model.daySheet.shifts.value.every(row => row.status === "ROSTERED")).toBe(true);
  });

  it("denies named shifts without hiding the rest of the page", async () => {
    const api = { ...createDemoReportingApi(), getStaffShifts: async () => { throw new ApiError("NOT_PERMITTED", "Not permitted", undefined, undefined, { status: 403, kind: "http" }); } } as never;
    const model = await loadLabour(api, { period: PERIOD, scope: "both", today: TODAY, shifts: true });
    expect(model.shifts).toEqual({ kind: "denied" });
    expect(model.days.kind).toBe("ok");
  });
});
