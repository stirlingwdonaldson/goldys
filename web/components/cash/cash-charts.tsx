"use client";

import { ChartCard } from "@/components/charts/chart-card";
import type { Series } from "@/components/charts/series";
import { StackedBarsChart } from "@/components/charts/stacked-bars-chart";
import type { SectionStatus } from "@/components/states/section-status";
import { mixSeries } from "./mix-series";
import { formatDay, dayLabel } from "@/lib/url-state/period";

const VARIANCE: Series = { key: "variance", label: "Takings variance", color: "var(--chart-1)", style: "solid" };

export function TakingsVarianceChart({ weeks, from, status }: { weeks: readonly { week: string; variance: number | null }[]; from: string; status: SectionStatus }) {
  const data = weeks.map(week => ({ label: formatDay(week.week, false), variance: week.variance }));
  const gaps = data.some(point => point.variance === null) && data.some(point => point.variance !== null);
  const description = `Counted − recorded takings at each register close, summed by week, from ${formatDay(from, false)}. Below zero is short.${gaps ? " A gap is a week with no closes." : ""}`;
  const ready = status.kind !== "ready" || data.some(point => point.variance !== null)
    ? status : { kind: "empty" as const, message: "No register closes from Lightspeed in these weeks" };
  return (
    <ChartCard title="Takings variance by week" description={description} height="lg" status={ready}>
      <StackedBarsChart data={data} series={[VARIANCE]} unit="currency" ariaLabel={`Takings variance by week. ${description}`} />
    </ChartCard>
  );
}

export function PaymentMixChart({ days, tenders, amounts }: { days: readonly string[]; tenders: readonly string[]; amounts: readonly (number | null)[][] }) {
  const series = mixSeries(tenders);
  const data = days.map((day, row) => ({ label: dayLabel(day), ...Object.fromEntries(series.map((item, column) => [item.key, amounts[row][column]])) }));
  return <StackedBarsChart data={data} series={series} unit="currency" ariaLabel="POS payments by payment type each day" />;
}
