import { describe, expect, it } from "vitest";
import type { StockCoverDay, StockCoverItem } from "@/lib/api";
import { buildStockCoverGraph, MAX_SIZE_NODES, stockCoverBalance } from "./stock-cover-graph";

const day = (date: string, forecast: number | null, onHand: number | null, deliveries = 0, shortfall = false): StockCoverDay => ({
  date, forecastPacks: forecast, lowPacks: forecast === null ? null : forecast * 0.8, highPacks: forecast === null ? null : forecast * 1.2,
  deliveriesPacks: deliveries, expectedOnHandPacks: onHand, shortfall,
});

const item = (overrides: Partial<StockCoverItem> = {}): StockCoverItem => ({
  rank: 1, stockCode: "CARL50", description: "Carlton Draught 50L", supplierName: "CUB",
  packSize: 50, packUnit: "l", volumeUsed: 1700, volumeUnit: "l",
  saleItems: [{ name: "Carlton Pint", serves: 2400 }, { name: "Carlton Pot", serves: 600 }, { name: "Carlton Jug", serves: 80 }],
  countedPacks: 6, receivedSinceCountPacks: 8, usedSinceCountPacks: 5.4, onHandTodayPacks: 8.6,
  days: [day("2026-12-12", 2.5, 8.6), day("2026-12-13", 3, 6.1), day("2026-12-14", 4, 3.1, 0, true), day("2026-12-15", 2, -0.9, 4, false)],
  firstShortfallDate: "2026-12-14", status: "SHORTFALL", openOrders: [],
  loss: { source: "MEASURED", lossPercent: 1.1, lossPerPack: 0.55, lossUnit: "l", measuredFrom: "2026-08-11", measuredTo: "2026-12-08",
    countedUsePacks: 270.6, pouredPacks: 267.6, note: null },
  ...overrides,
});

const node = (graph: ReturnType<typeof buildStockCoverGraph>, id: string) => graph.columns.flat().find(n => n.id === id)!;
const edge = (graph: ReturnType<typeof buildStockCoverGraph>, source: string, target: string) => graph.edges.find(e => e.source === source && e.target === target)!;

describe("stock cover flow graph", () => {
  it("finds the first shortfall day and the lowest end-of-day balance", () => {
    const balance = stockCoverBalance(item());
    expect(balance.shortfall).toEqual({ date: "2026-12-14", needs: 4, has: 3.1 });
    expect(balance.lowest?.date).toBe("2026-12-14");
    expect(balance.lowest?.packs).toBeCloseTo(-0.9);
  });

  it("carries the count, invoices and recipe use into stock on hand and the verdict", () => {
    const graph = buildStockCoverGraph(item(), 4, "2026-12-08");
    expect(graph.columns.map(c => c.length)).toEqual([3, 1, 3, 1, 2, 1]);
    expect(node(graph, "loss").data).toMatchObject({ title: "Measured loss", subtitle: "0.55 l per pack, 1.1%", detail: "270.6 vs 267.6 poured" });
    expect(edge(graph, "loss", "forecast").label).toBe("daily history");
    expect(edge(graph, "stocktake", "onHand").label).toBe("+6");
    expect(edge(graph, "received", "onHand").label).toBe("+8");
    expect(edge(graph, "loss", "onHand").label).toBe("−5.4 since count");
    expect(node(graph, "onHand").data.subtitle).toBe("8.6 packs");
    expect(node(graph, "forecast").data.subtitle).toBe("11.5 packs (median)");
    expect(node(graph, "deliveries").data.subtitle).toBe("4 packs");
    expect(edge(graph, "forecast", "verdict")).toMatchObject({ label: "−11.5", tone: "fail" });
    expect(node(graph, "verdict").data).toMatchObject({ title: "Shortfall", tone: "fail" });
    expect(node(graph, "verdict").data.subtitle).toBe("Short on Mon, 14 Dec");
    expect(node(graph, "verdict").data.detail).toBe("Needs 4, has 3.1 packs");
  });

  it("shows missing evidence as missing, not zero, and never adds open orders", () => {
    const graph = buildStockCoverGraph(item({
      countedPacks: null, receivedSinceCountPacks: null, usedSinceCountPacks: null, onHandTodayPacks: null,
      days: [day("2026-12-12", 2, null)], firstShortfallDate: null, status: "NO_COUNT",
      openOrders: [{ orderNo: "PO-1", orderDate: "2026-12-09", status: "NONE", total: 6963.66 }],
      loss: { source: "RECIPE", lossPercent: 3, lossPerPack: 1.5, lossUnit: "l", measuredFrom: null, measuredTo: null,
        countedUsePacks: null, pouredPacks: null, note: "Not counted under this stock code in both stocktakes" },
    }), 1, "2026-12-08");
    expect(node(graph, "stocktake").data).toMatchObject({ tone: "missing", subtitle: "Not in the count" });
    expect(node(graph, "loss").data).toMatchObject({ title: "Recipe allowance", subtitle: "1.5 l per pack, 3%", detail: "Not counted under this stock code in both stocktakes" });
    expect(node(graph, "onHand").data.subtitle).toBe("Unknown");
    expect(edge(graph, "onHand", "verdict")).toMatchObject({ label: "unknown", tone: "missing" });
    expect(edge(graph, "orders", "verdict")).toMatchObject({ label: "not added", tone: "missing" });
    expect(node(graph, "verdict").data).toMatchObject({ tone: "missing", subtitle: "Cannot be assessed" });
  });

  it("folds extra sale sizes into one node with their total", () => {
    const sales = Array.from({ length: MAX_SIZE_NODES + 2 }, (_, i) => ({ name: `Size ${i}`, serves: 10 }));
    const graph = buildStockCoverGraph(item({ saleItems: sales }), 4, null);
    expect(graph.columns[0]).toHaveLength(MAX_SIZE_NODES + 1);
    expect(node(graph, "size:more").data).toMatchObject({ title: "2 more sizes", subtitle: "20 sold" });
    expect(node(graph, "stocktake").data.title).toBe("Stocktake");
  });
});
