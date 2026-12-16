"use client";

import { Bar, ComposedChart, Scatter, XAxis, YAxis } from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import type { Unit } from "@/lib/format";
import { ValueTooltip } from "./chart-tooltip";
import { chartConfig, SERIES } from "./series";

export interface DailyBar {
  label: string;
  actual: number | null;
  target: number | null;
}

function TargetMark(props: { cx?: number; cy?: number }) {
  if (props.cx == null || props.cy == null) return null;
  return (
    <g>
      <line x1={props.cx - 26} x2={props.cx + 26} y1={props.cy} y2={props.cy} stroke="var(--color-target)" strokeWidth={2.5} strokeLinecap="round" />
    </g>
  );
}

function DayTick(props: { x?: number | string; y?: number | string; payload?: { value: string; index: number }; data: DailyBar[] }) {
  const missing = props.payload ? props.data[props.payload.index]?.actual === null : false;
  return (
    <g transform={`translate(${props.x},${props.y})`}>
      <text dy={12} textAnchor="middle" className="fill-muted-foreground">{props.payload?.value}</text>
      {missing ? <text dy={26} textAnchor="middle" className="fill-caution text-[10px]">No data</text> : null}
    </g>
  );
}

export function DailyBarsChart({ data, unit, ariaLabel }: { data: DailyBar[]; unit: Unit; ariaLabel: string }) {
  return (
    <ChartContainer config={chartConfig([SERIES.actual, { ...SERIES.target, style: "mark" }])} className="aspect-auto size-full" role="img" aria-label={ariaLabel}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
        <XAxis dataKey="label" tickLine={false} axisLine={false} height={36} interval={0} tick={<DayTick data={data} />} />
        <YAxis hide domain={[0, "auto"]} />
        <ValueTooltip unit={unit} />
        <Bar dataKey="actual" name="Actual" fill="var(--color-actual)" radius={[4, 4, 0, 0]} maxBarSize={40} />
        <Scatter dataKey="target" name="Target" fill="var(--color-target)" shape={<TargetMark />} />
      </ComposedChart>
    </ChartContainer>
  );
}
