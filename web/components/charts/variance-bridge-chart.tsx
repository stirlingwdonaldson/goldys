"use client";

import { Bar, CartesianGrid, Cell, ComposedChart, LabelList, XAxis, YAxis } from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import { formatValue, type Unit } from "@/lib/format";
import { bridgeBars, wrapLabel, type BridgeStep } from "./bridge";

function WrappedTick(props: { x?: number | string; y?: number | string; width?: number | string; visibleTicksCount?: number; payload?: { value: string } }) {
  const band = Number(props.width ?? 0) / Math.max(1, props.visibleTicksCount ?? 1);
  const lines = wrapLabel(String(props.payload?.value ?? ""), Math.max(1, Math.floor((band - 4) / 6)));
  return (
    <text x={props.x} y={props.y} textAnchor="middle" className="fill-muted-foreground text-[11px]">
      {lines.map((line, index) => <tspan key={line} x={props.x} dy={index === 0 ? 12 : 13}>{line}</tspan>)}
    </text>
  );
}

const FILL = { total: "var(--chart-1)", increase: "var(--good)", decrease: "var(--bad)" } as const;
const NEUTRAL_FILL = { ...FILL, increase: "var(--chart-5)", decrease: "var(--chart-5)" } as const;

export function VarianceBridgeChart({ start, steps, end, unit, ariaLabel, neutral = false }: {
  start: BridgeStep;
  steps: BridgeStep[];
  end: { label: string };
  unit: Unit;
  ariaLabel: string;
  neutral?: boolean;
}) {
  const fill = neutral ? NEUTRAL_FILL : FILL;
  const bars = bridgeBars({ start, steps, end });
  const low = Math.min(...bars.filter(bar => bar.kind !== "total").map(bar => bar.base), start.value, bars[bars.length - 1].value);
  const high = Math.max(...bars.map(bar => bar.base + bar.size));
  const pad = (high - low) * 0.25 || Math.abs(high) * 0.05;
  const floor = Math.max(0, low - pad);
  const data = bars.map(bar => ({
    ...bar,
    base: bar.kind === "total" ? floor : bar.base,
    size: bar.kind === "total" ? bar.size - floor : bar.size,
    text: bar.kind === "total"
      ? formatValue(bar.value, unit, { compact: true })
      : `${bar.value >= 0 ? "+" : "−"}${formatValue(Math.abs(bar.value), unit, { compact: true })}`,
  }));
  return (
    <ChartContainer config={{}} className="aspect-auto size-full" role="img" aria-label={ariaLabel}>
      <ComposedChart data={data} margin={{ top: 24, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} height={52} tick={<WrappedTick />} />
        <YAxis width={60} domain={[floor, high + pad * 0.4]} tickLine={false} axisLine={false} allowDataOverflow
          tickFormatter={value => formatValue(Number(value), unit, { compact: true })} />
        <Bar dataKey="base" stackId="bridge" fill="transparent" isAnimationActive={false} />
        <Bar dataKey="size" stackId="bridge" radius={4} maxBarSize={56}>
          {data.map(bar => <Cell key={bar.label} fill={fill[bar.kind]} />)}
          <LabelList dataKey="text" position="top" className="fill-foreground text-xs font-medium" />
        </Bar>
      </ComposedChart>
    </ChartContainer>
  );
}
