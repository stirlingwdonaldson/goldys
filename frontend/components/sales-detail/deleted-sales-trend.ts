import { toNumber } from "@/lib/format";
import type { DeletedSaleDay } from "@/lib/api/types";
import type { BarChartWidget, TimeSeriesWidget } from "@/components/widgets/types";

export function buildDeletedSalesTrend(totals: DeletedSaleDay[]): {
  count: BarChartWidget;
  value: TimeSeriesWidget;
} {
  const empty = totals.length === 0;
  return {
    count: {
      schemaVersion: 2,
      id: "deleted-sales-count",
      type: "bar-chart",
      title: "Deleted orders per day",
      description: "Number of resolved deleted orders each day.",
      series: empty
        ? []
        : [
            {
              key: "count",
              label: "Deleted orders",
              points: totals.map((t) => ({ x: t.tradingDate, y: t.count })),
            },
          ],
      yFormat: "number",
    },
    value: {
      schemaVersion: 2,
      id: "deleted-sales-value",
      type: "time-series",
      title: "Deleted value per day",
      description: "Value inc tax of the resolved deleted orders each day.",
      series: empty
        ? []
        : [
            {
              key: "totalIncTax",
              label: "Value inc tax",
              points: totals.map((t) => ({ x: t.tradingDate, y: toNumber(t.totalIncTax) })),
            },
          ],
      yFormat: "currency",
    },
  };
}
