"use client";

import { Bar, CartesianGrid, Cell, ComposedChart, ErrorBar, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { StockCoverDay } from "@/lib/api";
import { AXIS_TICK, CHART_TOOLTIP_PROPS, formatXTick } from "@/components/widgets/chart-style";
import { formatPacks } from "@/lib/inventory/stock-cover";

export function StockCoverChart({ days, title }: { days: StockCoverDay[]; title: string }) {
  const data = days.map(d => ({
    ...d,
    range: d.forecastPacks === null || d.lowPacks === null || d.highPacks === null ? null : [d.forecastPacks - d.lowPacks, d.highPacks - d.forecastPacks],
  }));
  return <div role="img" aria-label={`${title}: forecast use against expected stock on hand. The table below lists every value.`} className="h-56 w-full">
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--color-border)" />
        <XAxis dataKey="date" tick={AXIS_TICK} tickLine={false} axisLine={false} minTickGap={12} tickFormatter={formatXTick} />
        <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} width={44} tickFormatter={(v: number) => formatPacks(v)} />
        <Tooltip {...CHART_TOOLTIP_PROPS} labelFormatter={formatXTick} formatter={(v: unknown) => (typeof v === "number" ? `${formatPacks(v)} packs` : String(v))} />
        <Legend />
        <Bar dataKey="forecastPacks" name="Forecast use" fill="var(--color-chart-5)" radius={[3, 3, 0, 0]} maxBarSize={28}>
          {data.map(d => <Cell key={d.date} fill={d.shortfall ? "var(--color-destructive)" : "var(--color-chart-5)"} />)}
          <ErrorBar dataKey="range" width={4} stroke="var(--color-muted-foreground)" />
        </Bar>
        <Bar dataKey="deliveriesPacks" name="Invoiced deliveries" fill="var(--color-chart-4)" radius={[3, 3, 0, 0]} maxBarSize={28} />
        <Line type="stepAfter" dataKey="expectedOnHandPacks" name="Expected on hand (start of day)" stroke="var(--color-foreground)" strokeWidth={2} dot={false} connectNulls={false} />
      </ComposedChart>
    </ResponsiveContainer>
  </div>;
}
