import type { ChartConfig } from "@/components/ui/chart";

export type SeriesStyle = "solid" | "dashed" | "faint" | "bar" | "mark";

export interface Series {
  key: string;
  label: string;
  color: string;
  style: SeriesStyle;
}

export const SERIES = {
  actual: { key: "actual", label: "Actual", color: "var(--chart-1)", style: "solid" },
  target: { key: "target", label: "Target", color: "var(--chart-target)", style: "dashed" },
  lastYear: { key: "lastYear", label: "Last year", color: "var(--chart-last-year)", style: "faint" },
  forecast: { key: "forecast", label: "Forecast", color: "var(--chart-forecast)", style: "dashed" },
  food: { key: "food", label: "Food", color: "var(--chart-food)", style: "bar" },
  bev: { key: "bev", label: "Bev", color: "var(--chart-bev)", style: "bar" },
} as const satisfies Record<string, Series>;

export function chartConfig(series: readonly Series[]): ChartConfig {
  return Object.fromEntries(series.map(item => [item.key, { label: item.label, color: item.color }]));
}
