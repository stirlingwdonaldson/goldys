"use client";

import { Line, LineChart, ReferenceLine, YAxis } from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import { cn } from "@/lib/utils";

export function Sparkline({ values, reference, ariaLabel, className }: {
  values: (number | null)[];
  reference?: number;
  ariaLabel: string;
  className?: string;
}) {
  const data = values.map((value, index) => ({ index, value }));
  return (
    <ChartContainer config={{ value: { label: "Value", color: "var(--chart-1)" } }} role="img" aria-label={ariaLabel}
      className={cn("aspect-auto h-8 w-24", className)}>
      <LineChart data={data} margin={{ top: 3, right: 3, bottom: 3, left: 3 }}>
        <YAxis hide domain={["dataMin", "dataMax"]} />
        {reference !== undefined ? <ReferenceLine y={reference} stroke="var(--chart-target)" strokeDasharray="3 3" /> : null}
        <Line dataKey="value" stroke="var(--color-value)" strokeWidth={1.75} dot={false} isAnimationActive={false} connectNulls={false} />
      </LineChart>
    </ChartContainer>
  );
}
