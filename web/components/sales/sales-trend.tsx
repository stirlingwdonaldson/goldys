"use client";

import { ChartCard } from "@/components/charts/chart-card";
import { SERIES } from "@/components/charts/series";
import { TrendChart } from "@/components/charts/lazy-charts";
import type { TrendPoint } from "@/components/charts/trend-chart";
import type { SectionStatus } from "@/components/states/section-status";
import type { WeekPoint } from "@/lib/sales/sales";
import { formatDay } from "@/lib/url-state/period";

export function SalesTrend({ title, description, points, status }: {
  title: string;
  description: string;
  points: readonly WeekPoint[];
  status?: SectionStatus;
}) {
  const data: TrendPoint[] = points.map(point => ({ label: formatDay(point.week, false), actual: point.actual, target: point.target, lastYear: point.lastYear }));
  const legend = [SERIES.actual, SERIES.target, SERIES.lastYear].filter(series => data.some(point => point[series.key as keyof TrendPoint] != null));
  return (
    <ChartCard title={title} description={description} height="lg" legend={legend} status={status}>
      <TrendChart data={data} unit="currency" ariaLabel={`${title}, ${description}`} />
    </ChartCard>
  );
}
