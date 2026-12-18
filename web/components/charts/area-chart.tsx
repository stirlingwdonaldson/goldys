"use client";

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import { formatValue, type Unit } from "@/lib/format";
import { ValueTooltip } from "./chart-tooltip";
import { chartConfig, type Series } from "./series";

export type AreaPoint = { label: string } & Record<string, number | string | null>;

export function SeriesAreaChart({ data, series, unit, ariaLabel, stacked = false }: {
  data: readonly AreaPoint[];
  series: readonly Series[];
  unit: Unit;
  ariaLabel: string;
  stacked?: boolean;
}) {
  return (
    <ChartContainer config={chartConfig(series)} className="aspect-auto size-full" role="img" aria-label={ariaLabel}>
      <AreaChart data={[...data]} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={12} />
        <YAxis width={52} tickLine={false} axisLine={false} tickFormatter={value => formatValue(Number(value), unit, { compact: true })} />
        <ValueTooltip unit={unit} />
        {series.map(item => (
          <Area key={item.key} dataKey={item.key} name={item.label} type="linear" stackId={stacked ? "stack" : undefined}
            stroke={`var(--color-${item.key})`} strokeWidth={2} fill={`var(--color-${item.key})`} fillOpacity={stacked ? 0.35 : 0.12}
            connectNulls={false} />
        ))}
      </AreaChart>
    </ChartContainer>
  );
}
