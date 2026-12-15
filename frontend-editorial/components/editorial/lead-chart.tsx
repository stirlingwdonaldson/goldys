"use client";

import { Area, AreaChart, CartesianGrid, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS_TICK, CHART_TOOLTIP_PROPS, compactAxis, formatXTick } from "@/components/widgets/chart-style";
import { formatCurrency, formatDay } from "@/lib/format";

export interface LeadChartPoint {
  date: string;
  value: number | null;
}

/**
 * The front page's lead graphic: one series, gaps left as gaps, the best day annotated.
 * Editorial treatment: no box, a baseline rule, light horizontal gridlines only.
 */
export function LeadChart({ points, label, height = 260 }: { points: LeadChartPoint[]; label: string; height?: number }) {
  const known = points.filter((p): p is { date: string; value: number } => p.value !== null);
  const best = known.reduce<(typeof known)[number] | null>((top, p) => (top === null || p.value > top.value ? p : top), null);
  const missing = points.length - known.length;

  return (
    <figure className="flex flex-col gap-2">
      <div style={{ height }} role="img" aria-label={`${label}. ${known.length} of ${points.length} days have values.${best ? ` Best day ${formatDay(best.date)}, ${formatCurrency(best.value)}.` : ""}`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 24, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="lead-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="hsl(var(--chart-1))" stopOpacity={0.28} />
                <stop offset="100%" stopColor="hsl(var(--chart-5))" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="lead-stroke" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="hsl(var(--chart-5))" />
                <stop offset="100%" stopColor="hsl(var(--chart-1))" />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="hsl(var(--foreground) / 0.06)" />
            <XAxis dataKey="date" tick={AXIS_TICK} tickFormatter={formatXTick} axisLine={false} tickLine={false} minTickGap={24} />
            <YAxis tick={AXIS_TICK} tickFormatter={(v: number) => compactAxis(v, "currency")} axisLine={false} tickLine={false} width={48} />
            <Tooltip {...CHART_TOOLTIP_PROPS} labelFormatter={(d: string) => formatDay(d)} formatter={(v) => [typeof v === "number" ? formatCurrency(v) : "Unavailable", label]} />
            <Area type="monotone" dataKey="value" stroke="url(#lead-stroke)" strokeWidth={2.5} fill="url(#lead-fill)" connectNulls={false} isAnimationActive={false} dot={false} />
            {best ? (
              <ReferenceDot
                x={best.date}
                y={best.value}
                r={4}
                fill="white"
                stroke="hsl(var(--chart-1))"
                strokeWidth={2}
                label={{ value: `Best: ${formatCurrency(best.value)}`, position: "top", fontSize: 11, fill: "hsl(var(--foreground))", fontFamily: "var(--font-geist-sans)" }}
              />
            ) : null}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="text-xs text-muted-foreground">
        {label}. {missing > 0 ? `${missing} of ${points.length} days have no value and are left as gaps, not zero.` : `All ${points.length} days have values.`}
      </figcaption>
    </figure>
  );
}
