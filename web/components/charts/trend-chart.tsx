"use client";

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import { formatValue, type Unit } from "@/lib/format";
import { ValueTooltip } from "./chart-tooltip";
import { chartConfig, SERIES } from "./series";

export interface TrendPoint {
  label: string;
  actual: number | null;
  target?: number | null;
  lastYear?: number | null;
  forecast?: number | null;
}

function loneDot(data: readonly TrendPoint[]) {
  return function LoneDot({ cx, cy, index }: { cx?: number; cy?: number; index?: number }) {
    const at = index ?? -1;
    const lone = data[at]?.actual != null && data[at - 1]?.actual == null && data[at + 1]?.actual == null;
    return lone && cx !== undefined && cy !== undefined
      ? <circle key={at} cx={cx} cy={cy} r={3.5} fill="var(--color-actual)" />
      : <g key={at} />;
  };
}

export type TrendLabels = Partial<Record<"actual" | "target" | "lastYear" | "forecast", string>>;

export function TrendChart({ data, unit, ariaLabel, labels = {} }: { data: TrendPoint[]; unit: Unit; ariaLabel: string; labels?: TrendLabels }) {
  const series = [SERIES.actual, SERIES.target, SERIES.lastYear, SERIES.forecast]
    .filter(item => data.some(point => point[item.key] != null))
    .map(item => ({ ...item, label: labels[item.key] ?? item.label }));
  return (
    <ChartContainer config={chartConfig(series)} className="aspect-auto size-full" role="img" aria-label={ariaLabel}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
        <YAxis width={60} domain={["auto", "auto"]} tickLine={false} axisLine={false} tickFormatter={value => formatValue(Number(value), unit, { compact: true })} />
        <ValueTooltip unit={unit} />
        {series.some(item => item.key === "lastYear") ? (
          <Line dataKey="lastYear" name={labels.lastYear ?? SERIES.lastYear.label} stroke="var(--color-lastYear)" strokeWidth={1.5} dot={false} />
        ) : null}
        {series.some(item => item.key === "target") ? (
          <Line dataKey="target" name={labels.target ?? SERIES.target.label} stroke="var(--color-target)" strokeWidth={1.5} strokeDasharray="5 4" dot={false} />
        ) : null}
        {series.some(item => item.key === "forecast") ? (
          <Line dataKey="forecast" name={labels.forecast ?? SERIES.forecast.label} stroke="var(--color-forecast)" strokeWidth={2} strokeDasharray="2 3" dot={false} />
        ) : null}
        <Line dataKey="actual" name={labels.actual ?? SERIES.actual.label} stroke="var(--color-actual)" strokeWidth={2.5} dot={loneDot(data)} activeDot={{ r: 4 }} />
      </LineChart>
    </ChartContainer>
  );
}
