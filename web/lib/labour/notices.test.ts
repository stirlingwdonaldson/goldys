import { describe, expect, it } from "vitest";
import { createDemoReportingApi } from "@/lib/api/demo-reporting";
import { addDays, weekOf } from "@/lib/url-state/period";
import { loadLabour } from "./labour";

const TODAY = "2026-12-16";

describe("labour qualification notices", () => {
  it("passes the summary's notices through the loader", async () => {
    const api = createDemoReportingApi();
    const start = addDays(weekOf(TODAY).start, -7);
    const model = await loadLabour(api as never, { period: { grain: "week", start }, scope: "both", today: TODAY });
    const summary = await api.getLabourSummary(start, addDays(start, 6));
    expect(summary.notices?.length).toBeGreaterThan(0);
    expect(model.notices).toEqual(summary.notices);
  });
});
