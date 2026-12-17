"use client";

import { ChartCard } from "@/components/charts/chart-card";
import { SERIES } from "@/components/charts/series";
import { TrendChart } from "@/components/charts/lazy-charts";
import type { TrendPoint } from "@/components/charts/trend-chart";
import type { SectionStatus } from "@/components/states/section-status";
import type { WastageWeek } from "@/lib/stock/stock";
import { formatDay } from "@/lib/url-state/period";

export function StockTrend({ weeks, from, status }: { weeks: readonly WastageWeek[]; from: string; status: SectionStatus }) {
  const data: TrendPoint[] = weeks.map(week => ({ label: formatDay(week.week, false), actual: week.percent, target: week.limit }));
  const legend = [{ ...SERIES.actual, label: "Wastage %" }, { ...SERIES.target, label: "Limit" }]
    .filter(series => data.some(point => point[series.key as keyof TrendPoint] != null));
  const gaps = data.some(point => point.actual === null) && data.some(point => point.actual !== null);
  const description = `Recorded wastage as a share of net sales, finished weeks from ${formatDay(from, false)}.${gaps ? " Gaps are weeks missing costed wastage or sales on a day." : ""}`;
  const ready = status.kind !== "ready" || data.some(point => point.actual !== null)
    ? status : { kind: "empty" as const, message: "No finished week has complete wastage and sales" };
  return (
    <ChartCard title="Wastage by week" description={description} height="lg" legend={legend.length > 1 ? legend : undefined} status={ready}>
      <TrendChart data={data} unit="percent" labels={{ actual: "Wastage %", target: "Limit" }} ariaLabel={`Wastage % by week against its limit. ${description}`} />
    </ChartCard>
  );
}
