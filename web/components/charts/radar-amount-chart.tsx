"use client";

import { PolarAngleAxis, PolarGrid, Radar, RadarChart } from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import type { Unit } from "@/lib/format";
import { ValueTooltip } from "./chart-tooltip";
import { chartConfig, radarSeries, type RadarPoint } from "./series";


function short(label: string): string {
  return label.length > 16 ? `${label.slice(0, 15)}…` : label;
}

export function RadarAmountChart({ data, unit, ariaLabel }: { data: readonly RadarPoint[]; unit: Unit; ariaLabel: string }) {
  const series = radarSeries(data);
  return (
    <ChartContainer config={chartConfig(series)} className="mx-auto aspect-auto size-full" role="img" aria-label={ariaLabel}>
      <RadarChart data={[...data]} outerRadius="62%" margin={{ top: 8, right: 32, bottom: 8, left: 32 }}>
        <PolarGrid />
        <PolarAngleAxis dataKey="label" tickFormatter={short} tick={{ fontSize: 11 }} />
        <ValueTooltip unit={unit} />
        {series.some(item => item.key === "lastYear") ? (
          <Radar dataKey="lastYear" name="Last year" stroke="var(--color-lastYear)" strokeWidth={1.5} fill="var(--color-lastYear)" fillOpacity={0.08} />
        ) : null}
        <Radar dataKey="value" name="This period" stroke="var(--color-value)" strokeWidth={2} fill="var(--color-value)" fillOpacity={0.18} />
      </RadarChart>
    </ChartContainer>
  );
}
