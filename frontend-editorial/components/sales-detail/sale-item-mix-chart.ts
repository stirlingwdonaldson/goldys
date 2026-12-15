import { toNumber } from "@/lib/format";
import type { SaleItemMix } from "@/lib/api/types";
import type { BarChartWidget, SeriesPoint } from "@/components/widgets/types";

export function buildSaleItemMixWidget(mix: SaleItemMix[]): BarChartWidget {
  const order: string[] = [];
  const pointsByCategory = new Map<string, SeriesPoint[]>();

  for (const entry of mix) {
    const name = entry.categoryName;
    let points = pointsByCategory.get(name);
    if (!points) {
      points = [];
      pointsByCategory.set(name, points);
      order.push(name);
    }
    points.push({ x: entry.tradingDate, y: toNumber(entry.amount) });
  }

  return {
    schemaVersion: 2,
    id: "sale-item-mix",
    type: "bar-chart",
    title: "Sale item mix",
    description: "Resolved sale-item amounts per day, by category.",
    series: order.map((name) => ({
      key: name,
      label: name,
      points: pointsByCategory.get(name) ?? [],
    })),
    stacked: true,
    yFormat: "currency",
  };
}
