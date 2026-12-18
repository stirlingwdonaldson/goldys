import type { ChartConfig } from "@/components/ui/chart";

export type SeriesStyle = "solid" | "dashed" | "faint" | "bar" | "mark" | "band";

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
  scenario: { key: "scenario", label: "Scenario", color: "var(--chart-1)", style: "solid" },
  range: { key: "range", label: "Likely range", color: "var(--chart-forecast)", style: "band" },
  food: { key: "food", label: "Food", color: "var(--chart-food)", style: "bar" },
  bev: { key: "bev", label: "Bev", color: "var(--chart-bev)", style: "bar" },
} as const satisfies Record<string, Series>;

export function chartConfig(series: readonly Series[]): ChartConfig {
  return Object.fromEntries(series.map(item => [item.key, { label: item.label, color: item.color }]));
}

export const CATEGORICAL = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"] as const;

export const PART_COLORS = [...CATEGORICAL, "var(--chart-5)"] as const;

export function categoricalSeries(labels: readonly string[]): Series[] {
  return labels.slice(0, CATEGORICAL.length).map((label, index) => ({ key: `s${index}`, label, color: CATEGORICAL[index], style: "solid" }));
}

export interface RadarPoint {
  label: string;
  value: number | null;
  lastYear?: number | null;
}

const RADAR_VALUE: Series = { key: "value", label: "This period", color: "var(--chart-1)", style: "solid" };

export function radarSeries(data: readonly RadarPoint[]): Series[] {
  return data.some(point => point.lastYear != null) ? [RADAR_VALUE, SERIES.lastYear] : [RADAR_VALUE];
}
