import { Boxes, ClipboardList, Droplets, PackageCheck, Scale, ShoppingCart, TrendingUp, Truck, Utensils } from "lucide-react";
import type { StockCoverItem } from "@/lib/api";
import type { ColumnGraph, FlowTone, StepNodeData } from "@/components/flow/types";
import { formatDay, formatNumber } from "@/lib/format";
import { forecastTotal, formatPacks, isShortfall, lossAmount, STOCK_COVER_STATUS } from "@/lib/inventory/stock-cover";

export const MAX_SIZE_NODES = 4;

type GraphNode = { id: string; data: StepNodeData };
type GraphEdge = ColumnGraph["edges"][number];

export interface StockCoverBalance {
  lowest: { date: string; packs: number } | null;
  shortfall: { date: string; needs: number; has: number } | null;
}

export function stockCoverBalance(item: Pick<StockCoverItem, "days">): StockCoverBalance {
  let lowest: StockCoverBalance["lowest"] = null;
  let shortfall: StockCoverBalance["shortfall"] = null;
  for (const day of item.days) {
    if (day.expectedOnHandPacks === null || day.forecastPacks === null) continue;
    const available = day.expectedOnHandPacks + day.deliveriesPacks;
    const endOfDay = available - day.forecastPacks;
    if (lowest === null || endOfDay < lowest.packs) lowest = { date: day.date, packs: endOfDay };
    if (day.shortfall && shortfall === null) shortfall = { date: day.date, needs: day.forecastPacks, has: available };
  }
  return { lowest, shortfall };
}

function signed(value: number | null, sign: "+" | "−"): string | undefined {
  return value === null ? undefined : `${sign}${formatPacks(Math.abs(value))}`;
}

function packs(value: number | null): string {
  return value === null ? "Unknown" : `${formatPacks(value)} packs`;
}

function sum(values: number[]): number {
  return Math.round(values.reduce((a, b) => a + b, 0) * 1000) / 1000;
}

export function buildStockCoverGraph(item: StockCoverItem, horizonDays: number, stocktakeDate: string | null): ColumnGraph {
  const edges: GraphEdge[] = [];
  const counted = item.countedPacks !== null;

  const shown = item.saleItems.slice(0, MAX_SIZE_NODES);
  const hidden = item.saleItems.slice(MAX_SIZE_NODES);
  const sizes: GraphNode[] = shown.map((sale, i) => ({
    id: `size:${i}`,
    data: { title: sale.name, subtitle: `${formatNumber(sale.serves)} sold`, icon: Utensils, tone: "neutral" },
  }));
  if (hidden.length)
    sizes.push({
      id: "size:more",
      data: {
        title: `${hidden.length} more ${hidden.length === 1 ? "size" : "sizes"}`,
        subtitle: `${formatNumber(sum(hidden.map(s => s.serves)))} sold`,
        icon: Utensils,
        tone: "neutral",
      },
    });
  if (!sizes.length)
    sizes.push({ id: "size:none", data: { title: "No linked sale items", icon: Utensils, tone: "missing" } });

  const usage: GraphNode = {
    id: "usage",
    data: {
      title: "Sales combined",
      subtitle: item.volumeUsed === null ? "Volume unknown" : `${formatNumber(item.volumeUsed, 1)} ${item.volumeUnit ?? ""} used`.trim(),
      detail: item.packSize !== null && item.packUnit ? `1 pack = ${formatNumber(item.packSize, 3)} ${item.packUnit}` : undefined,
      icon: ShoppingCart,
      tone: "info",
    },
  };
  for (const size of sizes) edges.push({ source: size.id, target: "usage", tone: size.data.tone === "missing" ? "missing" : "neutral" });

  const measured = item.loss.source === "MEASURED";
  const loss: GraphNode = {
    id: "loss",
    data: {
      title: measured ? "Measured loss" : "Recipe allowance",
      subtitle: lossAmount(item.loss) ?? "Unknown",
      detail: measured
        ? item.loss.countedUsePacks !== null && item.loss.pouredPacks !== null
          ? `${formatPacks(item.loss.countedUsePacks)} vs ${formatPacks(item.loss.pouredPacks)} poured`
          : undefined
        : item.loss.note ?? "From Cooking the Books usable %",
      icon: Droplets,
      tone: measured ? "info" : "neutral",
    },
  };
  edges.push({ source: "usage", target: "loss", label: "poured", tone: "neutral" });

  const stocktake: GraphNode = {
    id: "stocktake",
    data: {
      title: stocktakeDate ? `Counted ${formatDay(stocktakeDate)}` : "Stocktake",
      subtitle: counted ? packs(item.countedPacks) : "Not in the count",
      icon: ClipboardList,
      tone: counted ? "neutral" : "missing",
    },
  };
  const received: GraphNode = {
    id: "received",
    data: { title: "Invoiced since count", subtitle: packs(item.receivedSinceCountPacks), icon: Truck, tone: item.receivedSinceCountPacks === null ? "missing" : "neutral" },
  };

  const onHandTone: FlowTone = item.onHandTodayPacks === null ? "missing" : item.onHandTodayPacks < 0 ? "warn" : "neutral";
  const onHand: GraphNode = {
    id: "onHand",
    data: {
      title: "On hand today",
      subtitle: packs(item.onHandTodayPacks),
      detail: item.onHandTodayPacks !== null && item.onHandTodayPacks < 0 ? "Negative: evidence has a gap" : "Count + invoices − use",
      icon: Boxes,
      tone: onHandTone,
      emphasis: true,
    },
  };
  edges.push(
    { source: "stocktake", target: "onHand", label: signed(item.countedPacks, "+") ?? "unknown", tone: counted ? "neutral" : "missing" },
    { source: "received", target: "onHand", label: signed(item.receivedSinceCountPacks, "+") ?? "unknown", tone: item.receivedSinceCountPacks === null ? "missing" : "neutral" },
    { source: "loss", target: "onHand", label: item.usedSinceCountPacks === null ? "unknown" : `${signed(item.usedSinceCountPacks, "−")} since count`, tone: item.usedSinceCountPacks === null ? "missing" : "neutral" },
  );

  const total = forecastTotal(item);
  const lows = item.days.map(d => d.lowPacks);
  const highs = item.days.map(d => d.highPacks);
  const range = lows.every(v => v !== null) && highs.every(v => v !== null) && item.days.length
    ? `Range ${formatPacks(sum(lows as number[]))}–${formatPacks(sum(highs as number[]))}`
    : undefined;
  const forecast: GraphNode = {
    id: "forecast",
    data: {
      title: `Forecast, ${horizonDays} ${horizonDays === 1 ? "day" : "days"}`,
      subtitle: total === null ? "No forecast" : `${formatPacks(total)} packs (median)`,
      detail: range,
      icon: TrendingUp,
      tone: total === null ? "missing" : "info",
    },
  };
  edges.push({ source: "loss", target: "forecast", label: "daily history", tone: total === null ? "missing" : "info" });

  const deliveries = sum(item.days.map(d => d.deliveriesPacks));
  const dated = item.days.filter(d => d.deliveriesPacks > 0);
  const delivery: GraphNode = {
    id: "deliveries",
    data: {
      title: "Deliveries due",
      subtitle: `${formatPacks(deliveries)} packs`,
      detail: dated.length ? dated.map(d => formatDay(d.date)).join(", ") : "None dated ahead",
      icon: PackageCheck,
      tone: "neutral",
    },
  };

  const nextColumn: GraphNode[] = [forecast, delivery];
  if (item.openOrders.length) {
    const [first] = item.openOrders;
    nextColumn.push({
      id: "orders",
      data: {
        title: item.openOrders.length === 1 ? "Open order" : `${item.openOrders.length} open orders`,
        subtitle: `${item.supplierName ?? "Supplier"}, ${formatDay(first.orderDate)}`,
        detail: "Qty unknown, not added",
        icon: ShoppingCart,
        tone: "missing",
      },
    });
  }

  const balance = stockCoverBalance(item);
  const status = STOCK_COVER_STATUS[item.status];
  const verdictTone: FlowTone = isShortfall(item.status) ? (item.status === "SHORTFALL" ? "fail" : "warn") : item.status === "OK" ? "ok" : "missing";
  const verdict: GraphNode = {
    id: "verdict",
    data: {
      title: status.label,
      subtitle: balance.shortfall
        ? `Short on ${formatDay(balance.shortfall.date)}`
        : balance.lowest
          ? `Lowest ${formatPacks(balance.lowest.packs)}, ${formatDay(balance.lowest.date)}`
          : "Cannot be assessed",
      detail: balance.shortfall
        ? `Needs ${formatPacks(balance.shortfall.needs)}, has ${formatPacks(balance.shortfall.has)} packs`
        : item.status === "OK" ? `Enough for ${horizonDays} days` : status.description,
      icon: Scale,
      tone: verdictTone,
      emphasis: true,
    },
  };
  edges.push(
    { source: "onHand", target: "verdict", label: item.onHandTodayPacks === null ? "unknown" : formatPacks(item.onHandTodayPacks), tone: onHandTone === "warn" ? "warn" : onHandTone },
    { source: "forecast", target: "verdict", label: signed(total, "−") ?? "no forecast", tone: total === null ? "missing" : verdictTone === "fail" ? "fail" : "info" },
    { source: "deliveries", target: "verdict", label: signed(deliveries, "+"), tone: "neutral" },
  );
  if (item.openOrders.length) edges.push({ source: "orders", target: "verdict", label: "not added", tone: "missing" });

  return {
    columns: [sizes, [usage], [loss, stocktake, received], [onHand], nextColumn, [verdict]],
    edges,
  };
}
