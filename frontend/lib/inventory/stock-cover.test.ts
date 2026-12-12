import { describe, expect, it } from "vitest";
import { forecastTotal, HORIZON_OPTIONS, isShortfall, lossSummary, packLabel, parseHorizon, saleItemLabel, shortfallCount, STOCK_COVER_STATUS } from "./stock-cover";
import type { StockCoverDay } from "@/lib/api";

const day = (forecastPacks: number | null): StockCoverDay => ({ date: "2026-12-12", forecastPacks, lowPacks: null, highPacks: null, deliveriesPacks: 0, expectedOnHandPacks: null, shortfall: false });

describe("stock cover logic", () => {
  it("explains measured loss and the recipe fallback with its reason", () => {
    expect(lossSummary({ source: "MEASURED", lossPercent: 1.1, lossPerPack: 0.55, lossUnit: "l", measuredFrom: "2026-08-11", measuredTo: "2026-12-08", countedUsePacks: 270.6, pouredPacks: 267.6, note: null }))
      .toBe("Loss 0.55 l per pack, 1.1%, measured between the Tue, 11 Aug and Tue, 8 Dec stocktakes: 270.6 packs used against 267.6 poured.");
    expect(lossSummary({ source: "RECIPE", lossPercent: 3, lossPerPack: 1.5, lossUnit: "l", measuredFrom: null, measuredTo: null, countedUsePacks: null, pouredPacks: null, note: "Too little was sold between the stocktakes to measure loss" }))
      .toBe("Loss 1.5 l per pack, 3%, from the Cooking the Books recipe allowance. Not measured: Too little was sold between the stocktakes to measure loss.");
    expect(lossSummary({ source: "RECIPE", lossPercent: null, lossPerPack: null, lossUnit: null, measuredFrom: null, measuredTo: null, countedUsePacks: null, pouredPacks: null, note: null }))
      .toBe("Loss unknown, from the Cooking the Books recipe allowance.");
  });


  it("never accepts a horizon beyond 14 days", () => {
    expect(parseHorizon(null)).toBe(14);
    expect(parseHorizon("7")).toBe(7);
    expect(parseHorizon("1")).toBe(1);
    for (const bad of ["0", "15", "30", "7.5", "abc", ""]) expect(parseHorizon(bad)).toBe(14);
    expect(HORIZON_OPTIONS.map(o => o.value)).toEqual(Array.from({ length: 14 }, (_, i) => String(i + 1)));
  });

  it("totals the forecast only when every day has one", () => {
    expect(forecastTotal({ days: [day(1.2), day(0.35), day(0.05)] })).toBe(1.6);
    expect(forecastTotal({ days: [day(1.2), day(null)] })).toBeNull();
    expect(forecastTotal({ days: [] })).toBeNull();
  });

  it("flags both shortfall states and labels every status", () => {
    expect(isShortfall("SHORTFALL")).toBe(true);
    expect(isShortfall("SHORTFALL_OPEN_ORDER")).toBe(true);
    expect(isShortfall("NO_COUNT")).toBe(false);
    expect(shortfallCount([{ status: "OK" }, { status: "SHORTFALL" }, { status: "SHORTFALL_OPEN_ORDER" }, { status: "NO_FORECAST" }])).toBe(2);
    expect(STOCK_COVER_STATUS.SHORTFALL_OPEN_ORDER.description).toMatch(/does not say what or how much/);
    expect(STOCK_COVER_STATUS.SHORTFALL.variant).toBe("failed");
    expect(STOCK_COVER_STATUS.SHORTFALL_OPEN_ORDER.variant).toBe("conflict");
  });

  it("describes packs and sale sizes, leaving missing pack size missing", () => {
    expect(packLabel({ packSize: 50, packUnit: "l" })).toBe("50 l per pack");
    expect(packLabel({ packSize: 0.7, packUnit: "l" })).toBe("0.7 l per pack");
    expect(packLabel({ packSize: null, packUnit: "l" })).toBeNull();
    expect(saleItemLabel({ name: "Pint - Carlton Draught", serves: 10229 })).toBe("Pint - Carlton Draught (10,229 serves)");
  });
});
