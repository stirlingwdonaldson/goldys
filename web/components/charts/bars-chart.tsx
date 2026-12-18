"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import { formatValue, type Unit } from "@/lib/format";
import { ValueTooltip } from "./chart-tooltip";
import { chartConfig, type Series } from "./series";

export type BarsPoint = { label: string } & Record<string, number | string | null>;

function short(label: string): string {
  return label.length > 18 ? `${label.slice(0, 17)}…` : label;
}

export function BarsChart({ data, series, unit, ariaLabel, stacked = false, horizontal = false }: {
  data: readonly BarsPoint[];
  series: readonly Series[];
  unit: Unit;
  ariaLabel: string;
  stacked?: boolean;
  horizontal?: boolean;
}) {
  const valueTick = (value: unknown) => formatValue(Number(value), unit, { compact: true });
  const end = horizontal ? [0, 6, 6, 0] as [number, number, number, number] : [6, 6, 0, 0] as [number, number, number, number];
  return (
    <ChartContainer config={chartConfig(series)} className="aspect-auto size-full" role="img" aria-label={ariaLabel}>
      <BarChart data={[...data]} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={horizontal} horizontal={!horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" tickLine={false} axisLine={false} tickMargin={8} tickFormatter={valueTick} />
            <YAxis type="category" dataKey="label" width={110} tickLine={false} axisLine={false} tickFormatter={short} />
          </>
        ) : (
          <>
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis width={60} tickLine={false} axisLine={false} tickFormatter={valueTick} />
          </>
        )}
        <ValueTooltip unit={unit} />
        {series.map((item, index) => (
          <Bar key={item.key} dataKey={item.key} name={item.label} stackId={stacked ? "stack" : undefined} fill={`var(--color-${item.key})`}
            stroke={stacked ? "var(--card)" : undefined} strokeWidth={stacked ? 1 : 0}
            radius={!stacked || index === series.length - 1 ? end : 0} maxBarSize={stacked ? 40 : 24} />
        ))}
      </BarChart>
    </ChartContainer>
  );
}
