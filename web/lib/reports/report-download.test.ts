import { describe, expect, it } from "vitest";
import { reportDownload } from "./report-download";

describe("reportDownload", () => {
  it("downloads a week as itself", () => {
    expect(reportDownload({ grain: "week", start: "2026-12-14" })).toEqual({ from: "2026-12-14", weeks: 1 });
  });

  it("downloads the whole weeks that overlap a month", () => {
    expect(reportDownload({ grain: "month", month: "2026-12" })).toEqual({ from: "2026-11-30", weeks: 5 });
    expect(reportDownload({ grain: "month", month: "2026-02" })).toEqual({ from: "2026-01-26", weeks: 5 });
  });

  it("widens a range of days to the weeks around it", () => {
    expect(reportDownload({ grain: "range", start: "2026-12-18", end: "2026-12-18" })).toEqual({ from: "2026-12-14", weeks: 1 });
    expect(reportDownload({ grain: "range", start: "2026-12-13", end: "2026-12-14" })).toEqual({ from: "2026-12-07", weeks: 2 });
  });

  it("allows 13 weeks and disables longer periods with the reason", () => {
    expect(reportDownload({ grain: "range", start: "2026-09-21", end: "2026-12-20" })).toEqual({ from: "2026-09-21", weeks: 13 });
    const long = reportDownload({ grain: "range", start: "2026-09-21", end: "2026-12-21" });
    expect(long).toEqual({ unavailable: expect.stringContaining("up to 13 weeks and this period spans 14") });
    expect(reportDownload({ grain: "fy", endYear: 2027 })).toHaveProperty("unavailable");
  });
});
