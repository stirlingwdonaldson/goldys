"use client";

import { Bar, CartesianGrid, Cell, ComposedChart, LabelList, XAxis, YAxis } from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import { formatValue, type Unit } from "@/lib/format";
import { bridgeBars, type BridgeStep } from "./bridge";

function WrappedTick(props: { x?: number | string; y?: number | string; payload?: { value: string } }) {
  const words = String(props.payload?.value ?? "").split(" ");
  const lines = words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : words;
  return (
    <text x={props.x} y={props.y} textAnchor="middle" className="fill-muted-foreground text-[11px]">
      {lines.map((line, index) => <tspan key={line} x={props.x} dy={index === 0 ? 12 : 13}>{line}</tspan>)}
    </text>
  );
}

const FILL = { total: "var(--chart-1)", increase: "var(--good)", decrease: "var(--bad)" } as const;

export function VarianceBridgeChart({ start, steps, end, unit, ariaLabel }: {
  start: BridgeStep;
  steps: BridgeStep[];
  end: { label: string };
  unit: Unit;
  ariaLabel: string;
}) {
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
        <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} height={36} tick={<WrappedTick />} />
        <YAxis width={60} domain={[floor, high + pad * 0.4]} tickLine={false} axisLine={false} allowDataOverflow
          tickFormatter={value => formatValue(Number(value), unit, { compact: true })} />
        <Bar dataKey="base" stackId="bridge" fill="transparent" isAnimationActive={false} />
        <Bar dataKey="size" stackId="bridge" radius={4} maxBarSize={56}>
          {data.map(bar => <Cell key={bar.label} fill={FILL[bar.kind]} />)}
          <LabelList dataKey="text" position="top" className="fill-foreground text-xs font-medium" />
        </Bar>
      </ComposedChart>
    </ChartContainer>
  );
}
