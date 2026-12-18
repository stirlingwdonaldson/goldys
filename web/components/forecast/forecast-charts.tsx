"use client";

import { ChartCard } from "@/components/charts/chart-card";
import { MultiLineChart, StackedBarsChart } from "@/components/charts/lazy-charts";
import { SERIES, type Series } from "@/components/charts/series";
import type { BacktestRow, ForecastComparisonPoint, WeekdayError } from "@/lib/api/types";
import { residual } from "@/lib/data/forecast";
import { formatValue } from "@/lib/format";
import { dayLabel } from "@/lib/url-state/period";

const PREDICTED: Series = { key: "predicted", label: "Predicted", color: "var(--chart-forecast)", style: "dashed" };
const BASELINE: Series = { key: "baseline", label: "Baseline", color: "var(--chart-last-year)", style: "faint" };
const RESIDUAL: Series = { key: "residual", label: "Actual − predicted", color: "var(--chart-1)", style: "bar" };
const WEEKDAY_MAE: Series = { key: "mae", label: "Average miss", color: "var(--chart-2)", style: "bar" };

const EMPTY = { kind: "empty", message: "This run has no backtest days" } as const;

export function BacktestChart({ rows, description }: { rows: readonly (BacktestRow & { date: string })[]; description: string }) {
  const data = rows.map(row => ({ label: dayLabel(row.date), actual: row.actualNet, predicted: row.predictedNet, baseline: row.baselineNet }));
  const series = [SERIES.actual, PREDICTED, BASELINE];
  return (
    <ChartCard title="Actual vs predicted" description={description} legend={series} height="lg" status={data.length ? undefined : EMPTY}>
      <MultiLineChart data={data} series={series} unit="currency" ariaLabel={`Net sales each backtest day: actual, predicted and baseline. ${description}`} />
    </ChartCard>
  );
}

export function ResidualChart({ rows, mean, spread }: { rows: readonly (BacktestRow & { date: string })[]; mean: number | null; spread: number | null }) {
  const data = rows.map(row => ({ label: dayLabel(row.date), residual: residual(row) }));
  const description = "Above zero, the day sold more than predicted; below zero, less. A gap is a day with no actual.";
  const headline = mean === null ? null : (
    <span className="text-sm text-muted-foreground">
      Average {formatValue(mean, "currency")}{spread === null ? "" : `, typically within ±${formatValue(spread, "currency")}`}
    </span>
  );
  return (
    <ChartCard title="Residuals" description={description} headline={headline} status={data.length ? undefined : EMPTY}>
      <StackedBarsChart data={data} series={[RESIDUAL]} unit="currency" ariaLabel={`Actual minus predicted net sales each backtest day. ${description}`} />
    </ChartCard>
  );
}

export function WeekdayErrorChart({ rows }: { rows: readonly (WeekdayError & { day: string })[] }) {
  const data = rows.map(row => ({ label: row.day.slice(0, 3), mae: row.mae }));
  return (
    <ChartCard title="Error by weekday" description="Average miss in dollars for each day of the week, where the model is weakest."
      status={data.length ? undefined : { kind: "empty", message: "No weekday breakdown for this run" }}>
      <StackedBarsChart data={data} series={[WEEKDAY_MAE]} unit="currency" ariaLabel="Average miss in net sales by weekday" />
    </ChartCard>
  );
}

export function ComparisonChart({ points }: { points: readonly ForecastComparisonPoint[] }) {
  const data = points.map(point => ({ label: dayLabel(point.date), actual: point.actual, predicted: point.predictedMedian }));
  const series = [SERIES.actual, PREDICTED];
  return (
    <ChartCard title="Predicted vs actual" description="The forecast's middle estimate against net sales as they came in. Days still to come have no actual yet."
      legend={series} height="lg" status={data.length ? undefined : { kind: "empty", message: "This run has no forecast days" }}>
      <MultiLineChart data={data} series={series} unit="currency" ariaLabel="Predicted and actual net sales for each forecast day" />
    </ChartCard>
  );
}
