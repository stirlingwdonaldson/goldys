import { describe, expect, it } from "vitest";
import type { LabourDay } from "@/lib/api/types";
import { labourBuckets, recordedSum, rosterBridge } from "./labour-analysis";
const day = (overrides: Partial<LabourDay> = {}): LabourDay => ({ date: "2026-11-30", department: "Bar", scheduledHours: 8, actualHours: 10, scheduledCost: 240, actualCost: 300, authoritativeSource: "TANDA", hasConflict: false, ...overrides });
describe("labour analysis", () => {
  it("preserves zero separately from missing and sums only observed values", () => {
    expect(recordedSum([], "actualHours")).toBeNull();
    expect(recordedSum([day({ actualHours: null })], "actualHours")).toBeNull();
    expect(recordedSum([day({ actualHours: 0 }), day({ actualHours: null })], "actualHours")).toBe(0);
  });
  it("fills missing dates and excludes the future roster from selected-period analysis", () => {
    const result = labourBuckets([day(), day({ date: "2026-12-03" })], "2026-11-30", "2026-12-02", "day");
    expect(result.map(row => row.actualHours)).toEqual([10, null, null]);
  });
  it("uses Monday weeks and clips edge buckets to the selected range", () => {
    const rows = [day({ date: "2026-11-29" }), day(), day({ date: "2026-12-01" })];
    expect(labourBuckets(rows, "2026-11-29", "2026-11-30", "week").map(row => [row.date, row.actualHours])).toEqual([["2026-11-23", 10], ["2026-11-30", 10]]);
  });
  it("bridges matching team-days only, including negative and zero changes", () => {
    const result = rosterBridge([day(), day({ department: "Kitchen", actualHours: 5 }), day({ department: "Floor", actualHours: null })]);
    expect(result.paired).toBe(2);
    expect(result.excluded).toBe(1);
    expect(result.points.map(point => point.hours)).toEqual([16, 2, -3, 15]);
    expect(result.points[2].range).toEqual([15, 18]);
    expect(rosterBridge([day({ actualHours: null })]).points).toEqual([]);
  });
});
