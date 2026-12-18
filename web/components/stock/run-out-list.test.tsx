import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { demoStockCover } from "@/lib/api/demo-reporting";
import type { StockCoverForecast } from "@/lib/api/types";
import { coverCaveat, coverCheck, NO_FORECAST, NO_ITEMS, NO_STOCKTAKE } from "@/lib/stock/cover";
import { RunOutList } from "./run-out-list";

const TODAY = "2026-12-16";
const ALL_CLEAR = "Nothing looks short";

function render(forecast: StockCoverForecast) {
  return renderToStaticMarkup(<RunOutList check={coverCheck(forecast)} days={7} />);
}

describe("RunOutList", () => {
  it.each([
    ["stocktake", NO_STOCKTAKE, "NO_COUNT"],
    ["forecast", NO_FORECAST, "NO_FORECAST"],
  ] as const)("names the missing %s and never shows the all-clear", (gap, reason, status) => {
    const forecast = demoStockCover(7, TODAY, gap);
    const check = coverCheck(forecast);
    expect(check.allClear).toBe(false);
    expect(check.missing).toEqual([reason]);
    expect(check.short).toEqual([]);
    expect(check.unchecked.map(item => item.status)).toContain(status);
    expect(check.unchecked).toHaveLength(forecast.items.length);
    const html = render(forecast);
    expect(html).not.toContain(ALL_CLEAR);
    expect(html).toContain(reason.replaceAll("'", "&#x27;"));
    expect(html).toContain(`${forecast.items.length} items couldn&#x27;t be checked`);
  });

  it("counts and lists items it couldn't check alongside the ones that may run out", () => {
    const check = coverCheck(demoStockCover(7, TODAY));
    expect(check.short.map(item => item.description)).toEqual(["Pale ale keg", "Shoestring chips"]);
    expect(check.unchecked.map(item => item.description)).toEqual(["Limes"]);
    expect(coverCaveat(check)).toBe("1 item couldn't be checked for running out");
    const html = renderToStaticMarkup(<RunOutList check={check} days={7} />);
    expect(html).toContain("Limes");
    expect(html).toContain("Not in the last complete count");
  });

  it("shows the all-clear only when every item was checked and none is short", () => {
    const covered = demoStockCover(7, TODAY);
    const items = covered.items.map(item => ({ ...item, firstShortfallDate: null, status: "OK" as const }));
    expect(render({ ...covered, items })).toContain(`${ALL_CLEAR} in the next 7 days`);
    expect(coverCaveat(coverCheck({ ...covered, items }))).toBeNull();
    expect(coverCheck({ ...covered, items: [] }).missing).toEqual([NO_ITEMS]);
    expect(render({ ...covered, items: [] })).not.toContain(ALL_CLEAR);
  });
});
