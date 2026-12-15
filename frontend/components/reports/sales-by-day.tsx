"use client";

import { WidgetRenderer } from "@/components/widgets/widget-renderer";
import type { TimeSeriesWidget } from "@/components/widgets/types";
import type { SalesTrendPoint } from "@/lib/api";
import { toNumber } from "@/lib/format";

/** The Sales page's main chart: resolved net sales per day, with gaps where a day has no value. */
export function SalesByDayChart({ points }: { points: SalesTrendPoint[] }) {
  const widget: TimeSeriesWidget = {
    schemaVersion: 2,
    id: "sales-by-day",
    type: "time-series",
    title: "Net sales by day",
    description: "Ex GST, one figure per day after sources are reconciled. A gap is a day with no value, not zero.",
    series: [{ key: "total", label: "Net sales (ex GST)", points: points.map(p => ({ x: p.date, y: toNumber(p.total) })) }],
    yFormat: "currency",
  };
  return <WidgetRenderer widget={widget} />;
}
