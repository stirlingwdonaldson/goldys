"use client";

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import { formatValue, type Unit } from "@/lib/format";
import { ValueTooltip } from "./chart-tooltip";
import { chartConfig, type Series } from "./series";

export type MultiLinePoint = { label: string } & Record<string, number | string | null>;

export function MultiLineChart({ data, series, unit, ariaLabel }: {
  data: readonly MultiLinePoint[];
  series: readonly Series[];
  unit: Unit;
  ariaLabel: string;
}) {
  return (
    <ChartContainer config={chartConfig(series)} className="aspect-auto size-full" role="img" aria-label={ariaLabel}>
      <LineChart data={[...data]} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={12} />
        <YAxis width={52} tickLine={false} axisLine={false} tickFormatter={value => formatValue(Number(value), unit, { compact: true })} />
        <ValueTooltip unit={unit} />
        {series.map(item => (
          <Line key={item.key} dataKey={item.key} name={item.label} stroke={`var(--color-${item.key})`} strokeWidth={2}
            dot={{ r: 2.5, fill: `var(--color-${item.key})`, strokeWidth: 0 }} activeDot={{ r: 4 }} />
        ))}
      </LineChart>
    </ChartContainer>
  );
}
