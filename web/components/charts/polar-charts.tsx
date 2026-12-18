"use client";

import { Cell, Pie, PieChart, PolarAngleAxis, PolarGrid, Radar, RadarChart, RadialBar, RadialBarChart } from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import type { Unit } from "@/lib/format";
import { ValueTooltip } from "./chart-tooltip";
import { chartConfig, type Series } from "./series";

export interface CategoryValue {
  key: string;
  label: string;
  value: number;
  color: string;
}

function categoryConfig(parts: readonly CategoryValue[]) {
  return chartConfig(parts.map(part => ({ key: part.key, label: part.label, color: part.color, style: "bar" as const })));
}

function short(label: string): string {
  return label.length > 16 ? `${label.slice(0, 15)}…` : label;
}

export function ShareChart({ parts, unit, ariaLabel, hole = false }: {
  parts: readonly CategoryValue[];
  unit: Unit;
  ariaLabel: string;
  hole?: boolean;
}) {
  return (
    <ChartContainer config={categoryConfig(parts)} className="mx-auto aspect-auto size-full" role="img" aria-label={ariaLabel}>
      <PieChart>
        <ValueTooltip unit={unit} />
        <Pie data={[...parts]} dataKey="value" nameKey="label" innerRadius={hole ? "55%" : 0} outerRadius="90%" stroke="var(--card)" strokeWidth={1}>
          {parts.map(part => <Cell key={part.key} fill={part.color} />)}
        </Pie>
      </PieChart>
    </ChartContainer>
  );
}

export function RadialBarsChart({ parts, unit, ariaLabel }: {
  parts: readonly CategoryValue[];
  unit: Unit;
  ariaLabel: string;
}) {
  const data = parts.map(part => ({ ...part, name: part.label, fill: part.color }));
  const largest = Math.max(0, ...parts.map(part => part.value));
  return (
    <ChartContainer config={categoryConfig(parts)} className="mx-auto aspect-auto size-full" role="img" aria-label={ariaLabel}>
      <RadialBarChart data={data} innerRadius="22%" outerRadius="95%" startAngle={90} endAngle={-270}>
        <PolarAngleAxis type="number" domain={[0, largest]} tick={false} />
        <ValueTooltip unit={unit} />
        <RadialBar dataKey="value" background={{ fill: "var(--muted)" }} />
      </RadialBarChart>
    </ChartContainer>
  );
}

export type SeriesRadarPoint = { label: string } & Record<string, number | string | null>;

export function SeriesRadarChart({ data, series, unit, ariaLabel }: {
  data: readonly SeriesRadarPoint[];
  series: readonly Series[];
  unit: Unit;
  ariaLabel: string;
}) {
  return (
    <ChartContainer config={chartConfig(series)} className="mx-auto aspect-auto size-full" role="img" aria-label={ariaLabel}>
      <RadarChart data={[...data]} outerRadius="62%" margin={{ top: 8, right: 32, bottom: 8, left: 32 }}>
        <PolarGrid />
        <PolarAngleAxis dataKey="label" tickFormatter={short} tick={{ fontSize: 11 }} />
        <ValueTooltip unit={unit} />
        {series.map(item => (
          <Radar key={item.key} dataKey={item.key} name={item.label} stroke={`var(--color-${item.key})`} strokeWidth={2}
            fill={`var(--color-${item.key})`} fillOpacity={0.12} />
        ))}
      </RadarChart>
    </ChartContainer>
  );
}
