import { formatShortDay } from "@/lib/format";
import type { CSSProperties } from "react";

export const STATUS_SERIES_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
];

export const SERIES_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
];

const tooltipContent: CSSProperties = {
  borderRadius: 10,
  border: "1px solid var(--color-border)",
  boxShadow: "0 4px 16px rgba(23,23,26,0.08)",
  fontSize: 12,
  padding: "8px 10px",
};

export const CHART_TOOLTIP_PROPS = {
  contentStyle: tooltipContent,
  labelStyle: { color: "var(--color-muted-foreground)", marginBottom: 2 },
  cursor: { stroke: "var(--color-border)" },
};

export function compactAxis(value: number, format?: string | null): string {
  const abs = Math.abs(value);
  const short =
    abs >= 1_000_000 ? `${+(value / 1_000_000).toFixed(1)}m` : abs >= 1_000 ? `${+(value / 1_000).toFixed(1)}k` : `${value}`;
  if (format === "currency") return `$${short}`;
  if (format === "percent") return `${short}%`;
  return short;
}

export const formatXTick = formatShortDay;

export const AXIS_TICK = { fontSize: 11, fill: "var(--color-muted-foreground)" };
