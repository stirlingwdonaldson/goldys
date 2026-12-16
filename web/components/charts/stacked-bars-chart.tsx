"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import { formatValue, type Unit } from "@/lib/format";
import { ValueTooltip } from "./chart-tooltip";
import { chartConfig, type Series } from "./series";

export function StackedBarsChart({ data, series, unit, ariaLabel }: {
  data: ({ label: string } & Record<string, number | string | null>)[];
  series: readonly Series[];
  unit: Unit;
  ariaLabel: string;
}) {
  return (
    <ChartContainer config={chartConfig(series)} className="aspect-auto size-full" role="img" aria-label={ariaLabel}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis width={60} tickLine={false} axisLine={false} tickFormatter={value => formatValue(Number(value), unit, { compact: true })} />
        <ValueTooltip unit={unit} />
        {series.map((item, index) => (
          <Bar key={item.key} dataKey={item.key} name={item.label} stackId="stack" fill={`var(--color-${item.key})`}
            stroke="var(--card)" strokeWidth={1}
            radius={index === series.length - 1 ? [6, 6, 0, 0] : 0} maxBarSize={40} />
        ))}
      </BarChart>
    </ChartContainer>
  );
}
