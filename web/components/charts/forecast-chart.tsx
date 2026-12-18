"use client";

import { Area, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import { formatValue, type Unit } from "@/lib/format";
import { ValueTooltip } from "./chart-tooltip";
import { chartConfig, SERIES } from "./series";

export interface ForecastPoint {
  label: string;
  forecast: number | null;
  low?: number | null;
  high?: number | null;
  target?: number | null;
  scenario?: number | null;
}

export function forecastSeries(data: readonly ForecastPoint[]) {
  const has = (pick: (point: ForecastPoint) => unknown) => data.some(point => pick(point) != null);
  const withScenario = has(point => point.scenario);
  return [
    { ...SERIES.forecast, style: withScenario ? "dashed" as const : "solid" as const },
    ...(has(point => point.low) ? [SERIES.range] : []),
    ...(withScenario ? [SERIES.scenario] : []),
    ...(has(point => point.target) ? [SERIES.target] : []),
  ];
}

export function ForecastChart({ data, unit, ariaLabel }: { data: readonly ForecastPoint[]; unit: Unit; ariaLabel: string }) {
  const series = forecastSeries(data);
  const shown = new Set(series.map(item => item.key));
  const rows = data.map(point => ({
    ...point,
    range: point.low != null && point.high != null ? [point.low, point.high] : null,
  }));
  return (
    <ChartContainer config={chartConfig(series)} className="aspect-auto size-full" role="img" aria-label={ariaLabel}>
      <ComposedChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
        <YAxis width={60} domain={["auto", "auto"]} tickLine={false} axisLine={false} tickFormatter={value => formatValue(Number(value), unit, { compact: true })} />
        <ValueTooltip unit={unit} />
        {shown.has("range") ? (
          <Area dataKey="range" name="Likely range" stroke="none" fill="var(--color-range)" fillOpacity={0.16} activeDot={false} isAnimationActive={false} />
        ) : null}
        {shown.has("target") ? (
          <Line dataKey="target" name="Target" stroke="var(--color-target)" strokeWidth={1.5} strokeDasharray="5 4" dot={false} connectNulls={false} />
        ) : null}
        <Line dataKey="forecast" name="Forecast" stroke="var(--color-forecast)" strokeWidth={2} dot={false} activeDot={{ r: 4 }}
          strokeDasharray={shown.has("scenario") ? "2 3" : undefined} />
        {shown.has("scenario") ? (
          <Line dataKey="scenario" name="Scenario" stroke="var(--color-scenario)" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
        ) : null}
      </ComposedChart>
    </ChartContainer>
  );
}
