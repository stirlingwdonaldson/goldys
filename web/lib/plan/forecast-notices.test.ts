import { describe, expect, it } from "vitest";
import { demoForecastRuns, demoWeeklyTargets } from "@/lib/api/demo-reporting";
import { loadForecastView } from "./forecast";

const TODAY = "2026-12-16";

describe("forecast qualification notices", () => {
  it("keeps the shown run's notices", async () => {
    const view = await loadForecastView({
      listForecastRuns: async () => demoForecastRuns(TODAY),
      getWeeklyTargets: async week => demoWeeklyTargets(week, TODAY),
    }, 2027, TODAY);
    expect(view.kind === "ok" && view.runs.shown?.notices?.length).toBeGreaterThan(0);
  });
});
