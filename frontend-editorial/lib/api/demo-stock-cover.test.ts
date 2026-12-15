import { describe, expect, it } from "vitest";
import { demoApi } from "./demo";
import { demoStockCover } from "./demo-stock-cover";

const TODAY = new Date(2026, 11, 12, 9, 30);

describe("demo stock cover", () => {
  it("covers every status, relative to today, within the 14-day limit", () => {
    const result = demoStockCover(14, TODAY);
    expect(result.asOf).toBe("2026-12-12");
    expect(result.rankingTo).toBe("2026-12-11");
    expect(result.rankingFrom).toBe("2026-10-17");
    expect(result.maxHorizonDays).toBe(14);
    expect(result.items.length).toBeLessThanOrEqual(15);
    expect(new Set(result.items.map(i => i.status))).toEqual(new Set(["OK", "SHORTFALL", "SHORTFALL_OPEN_ORDER", "NO_COUNT", "NO_FORECAST"]));
    for (const item of result.items) {
      expect(item.days).toHaveLength(14);
      expect(item.days[0].date).toBe("2026-12-12");
      expect(item.firstShortfallDate).toBe(item.days.find(d => d.shortfall)?.date ?? null);
      if (item.status === "SHORTFALL_OPEN_ORDER") expect(item.openOrders.length).toBeGreaterThan(0);
      if (item.status === "SHORTFALL") expect(item.openOrders).toEqual([]);
    }
    expect(result.items.map(i => i.rank)).toEqual(result.items.map((_, i) => i + 1));
  });

  it("keeps missing evidence missing rather than zero", () => {
    const { items } = demoStockCover(14, TODAY);
    const noCount = items.find(i => i.status === "NO_COUNT")!;
    expect(noCount.countedPacks).toBeNull();
    expect(noCount.onHandTodayPacks).toBeNull();
    expect(noCount.days.every(d => d.expectedOnHandPacks === null && !d.shortfall)).toBe(true);
    const noForecast = items.find(i => i.status === "NO_FORECAST")!;
    expect(noForecast.days.every(d => d.forecastPacks === null && d.lowPacks === null && d.highPacks === null)).toBe(true);
    expect(noForecast.days[0].expectedOnHandPacks).toBe(noForecast.onHandTodayPacks);
    expect(items.some(i => i.supplierName === null)).toBe(true);
  });

  it("carries expected stock forward: start of day plus deliveries minus forecast", () => {
    const carlton = demoStockCover(14, TODAY).items[0];
    expect(carlton.description).toBe("Carlton Draught Keg");
    expect(carlton.saleItems.map(s => s.name.split(" - ")[0])).toEqual(["Pint", "Pot", "Jug"]);
    const [d0, d1] = carlton.days;
    expect(d1.expectedOnHandPacks).toBeCloseTo(d0.expectedOnHandPacks! + d0.deliveriesPacks - d0.forecastPacks!, 3);
  });

  it("rejects horizons outside 1–14 days like the backend", async () => {
    expect(() => demoStockCover(15, TODAY)).toThrow(/between 1 and 14/);
    expect(() => demoStockCover(0, TODAY)).toThrow();
    await expect(demoApi.getTopItemStockCover(7)).resolves.toMatchObject({ horizonDays: 7 });
  });
});
