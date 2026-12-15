import { describe, expect, it } from "vitest";
import type { StockCoverItem } from "@/lib/api";
import { runOuts } from "./stock-cover-runout";

const day = (date: string, deliveriesPacks = 0) => ({ date, forecastPacks: 1, lowPacks: 1, highPacks: 1, deliveriesPacks, expectedOnHandPacks: 1, shortfall: false });
const item = (stockCode: string, rank: number, firstShortfallDate: string | null, days = [day("2026-12-16")]) =>
  ({ stockCode, rank, firstShortfallDate, days, status: firstShortfallDate ? "SHORTFALL" : "OK" }) as unknown as StockCoverItem;

describe("runOuts", () => {
  it("orders shortfalls soonest first and tells whether a delivery arrives in time", () => {
    const rows = runOuts([
      item("OK", 1, null),
      item("LATE", 2, "2026-12-20", [day("2026-12-16"), day("2026-12-22", 2)]),
      item("SAVED", 3, "2026-12-19", [day("2026-12-16"), day("2026-12-18", 2)]),
      item("NONE", 4, "2026-12-17"),
    ]);
    expect(rows.map(r => [r.item.stockCode, r.beforeDelivery])).toEqual([["NONE", true], ["SAVED", false], ["LATE", true]]);
    expect(rows[0].nextDelivery).toBeNull();
  });
});
