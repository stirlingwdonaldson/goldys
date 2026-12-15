import { describe, expect, it } from "vitest";
import type { WeeklyReportRow } from "@/lib/api/types";
import { formatWeekRange, weekOnWeek } from "./weekly-figures";

const row = (total: number | null, unit: WeeklyReportRow["unit"] = "AUD", status: WeeklyReportRow["status"] = "QUALIFIED"): WeeklyReportRow =>
  ({ id: "x", section: "s", label: "x", unit, days: [], total, status, notes: [] });

describe("weekly figures", () => {
  it("formats a Monday–Sunday week as a readable range", () => {
    expect(formatWeekRange("2026-12-07", "2026-12-13")).toBe("Mon 7 – Sun 13 Dec 2026");
    expect(formatWeekRange("2026-11-30", "2026-12-06")).toBe("Mon 30 Nov – Sun 6 Dec 2026");
    expect(formatWeekRange("2026-12-28", "2027-01-03")).toBe("Mon 28 Dec 2026 – Sun 3 Jan 2027");
  });

  it("compares weeks in words, coloured by whether the move is good", () => {
    expect(weekOnWeek(row(110), row(100), "up")).toEqual({ label: "Up 10% on the week before", direction: "up", tone: "good" });
    expect(weekOnWeek(row(90), row(100), "down")).toEqual({ label: "Down 10% on the week before", direction: "down", tone: "good" });
    expect(weekOnWeek(row(120), row(100), "down")?.tone).toBe("bad");
    expect(weekOnWeek(row(100.2), row(100), "up")?.label).toBe("Same as the week before");
    expect(weekOnWeek(row(4.7, "STARS"), row(4.5, "STARS"), "up")?.label).toBe("Up 0.2 stars on the week before");
  });

  it("never compares against a missing week or a zero base", () => {
    expect(weekOnWeek(row(100), undefined, "up")).toBeUndefined();
    expect(weekOnWeek(row(100), row(null), "up")).toBeUndefined();
    expect(weekOnWeek(row(100), row(50, "AUD", "UNAVAILABLE"), "up")).toBeUndefined();
    expect(weekOnWeek(row(null), row(100), "up")).toBeUndefined();
    expect(weekOnWeek(row(100), row(0), "up")).toBeUndefined();
  });
});
