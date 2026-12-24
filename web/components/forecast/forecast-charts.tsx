"use client";

import { ChartCard } from "@/components/charts/chart-card";
import { MultiLineChart } from "@/components/charts/lazy-charts";
import { SERIES, type Series } from "@/components/charts/series";
import type { ForecastComparisonPoint } from "@/lib/api/types";
import { dayLabel } from "@/lib/url-state/period";

const PREDICTED: Series = { key: "predicted", label: "Predicted", color: "var(--chart-forecast)", style: "dashed" };
const TRIAL: Series = { key: "trial", label: "Trial model", color: "var(--chart-2)", style: "dashed" };

export function ComparisonChart({ points }: { points: readonly ForecastComparisonPoint[] }) {
  const data = points.map(point => ({ label: dayLabel(point.date), actual: point.actual, predicted: point.predictedMedian, trial: point.trialMedian }));
  const series = points.some(point => point.trialMedian !== null) ? [SERIES.actual, PREDICTED, TRIAL] : [SERIES.actual, PREDICTED];
  return (
    <ChartCard title="Predicted vs actual" description="The forecast's middle estimate against net sales as they came in. Days still to come have no actual yet."
      legend={series} height="lg" status={data.length ? undefined : { kind: "empty", message: "This run has no forecast days" }}>
      <MultiLineChart data={data} series={series} unit="currency" ariaLabel="Predicted and actual net sales for each forecast day" />
    </ChartCard>
  );
}
