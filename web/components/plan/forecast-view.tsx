"use client";

import { ChartCard } from "@/components/charts/chart-card";
import { forecastSeries, type ForecastPoint } from "@/components/charts/forecast-chart";
import { ForecastChart } from "@/components/charts/lazy-charts";
import { DeltaChip } from "@/components/metrics/delta-chip";
import { compare } from "@/components/metrics/delta";
import { MetricGrid } from "@/components/metrics/metric-grid";
import { MetricTile } from "@/components/metrics/metric-tile";
import { MissingValue } from "@/components/states/missing-value";
import { SectionCard } from "@/components/layout/section-card";
import { DataTable, type Column } from "@/components/tables/data-table";
import { formatValue } from "@/lib/format";
import { weekFigures, type ForecastWeek, type WeekFigures } from "@/lib/plan/forecast";
import { useUrlState } from "@/lib/url-state/hooks";
import { formatDay } from "@/lib/url-state/period";

const SCOPE_LABEL = { food: "Food sales", bev: "Bev sales", both: "Net sales" } as const;

function money(value: number | null, compact = true) {
  return value === null ? <MissingValue /> : formatValue(value, "currency", { compact });
}

const COLUMNS: Column<WeekFigures>[] = [
  {
    id: "week", header: "Week of", value: row => row.week,
    cell: row => row.coveredDays < 7
      ? <>{formatDay(row.week, false)} <span className="text-muted-foreground">({row.coveredDays} of 7 days)</span></>
      : formatDay(row.week, false),
  },
  { id: "target", header: "Target", numeric: true, value: row => row.target, cell: row => money(row.target) },
  { id: "forecast", header: "Forecast", numeric: true, value: row => row.forecast, cell: row => money(row.forecast) },
  {
    id: "range", header: "Likely range", numeric: true, sortable: false, value: row => row.low,
    cell: row => row.low === null || row.high === null ? <MissingValue reason="The range is for net sales only" />
      : `${formatValue(row.low, "currency", { compact: true })} to ${formatValue(row.high, "currency", { compact: true })}`,
  },
  {
    id: "delta", header: "vs target", numeric: true,
    value: row => row.coveredDays === 7 && row.forecast !== null && row.target !== null ? row.forecast - row.target : null,
    cell: row => row.coveredDays < 7 ? <MissingValue reason={`Only ${row.coveredDays} of 7 days are forecast`} />
      : row.forecast !== null && row.target !== null
      ? <DeltaChip size="sm" delta={compare({ actual: row.forecast, reference: row.target, unit: "currency", polarity: "higherIsBetter", format: { compact: true } })} />
      : <MissingValue reason={row.target === null ? "No target set" : undefined} />,
  },
];

export function forecastTotals(figures: readonly WeekFigures[]) {
  const covered = figures.filter(row => row.forecast !== null && row.coveredDays === 7);
  const sum = (pick: (row: WeekFigures) => number | null) =>
    covered.some(row => pick(row) === null) ? null : covered.reduce((total, row) => total + (pick(row) ?? 0), 0);
  return {
    covered,
    forecast: sum(row => row.forecast),
    target: sum(row => row.target),
    below: covered.filter(row => row.target !== null && row.forecast !== null
      && compare({ actual: row.forecast, reference: row.target, unit: "currency", polarity: "higherIsBetter" }).tone === "bad").length,
  };
}

export function ForecastView({ weeks, coveredTo, horizonDays }: { weeks: readonly ForecastWeek[]; coveredTo: string | null; horizonDays: number }) {
  const { scope } = useUrlState();
  const figures = weeks.map(week => weekFigures(week, scope));
  const totals = forecastTotals(figures);
  const uncovered = figures.length - totals.covered.length;
  const listed = figures.filter(row => row.coveredDays > 0);
  const points: ForecastPoint[] = figures.map(row => ({
    label: formatDay(row.week, false),
    ...(row.coveredDays === 7 ? row : { ...row, forecast: null, low: null, high: null }),
  }));
  const label = SCOPE_LABEL[scope];
  return (
    <div className="flex flex-col gap-4">
      <MetricGrid>
        <MetricTile size="md" label={`${label}, next ${totals.covered.length} weeks`} unit="currency" polarity="higherIsBetter"
          figure={totals.forecast === null ? { kind: "missing", reason: "No forecast for these weeks" } : { kind: "value", value: totals.forecast }}
          comparisons={[{ kind: "target", value: totals.target }]} />
        <MetricTile size="md" label="Weeks forecast below target" unit="count" polarity="lowerIsBetter"
          figure={{ kind: "value", value: totals.below }}
          note={`Of ${totals.covered.length} weeks with a forecast`} />
        <MetricTile size="md" label="Rest of the year" unit="currency" polarity="higherIsBetter"
          figure={uncovered === 0
            ? { kind: "value", value: totals.forecast ?? 0 }
            : { kind: "notYetAvailable", needs: `A forecast past ${coveredTo ? formatDay(coveredTo, false) : `${horizonDays} days`}. This forecast reaches ${horizonDays} days, so ${uncovered} weeks have target only.` }} />
      </MetricGrid>
      <ChartCard title={`${label} by week`} height="lg" legend={forecastSeries(points)}>
        <ForecastChart data={points} unit="currency" ariaLabel={`${label} forecast by week against target for the rest of the financial year`} />
      </ChartCard>
      <SectionCard title="Week by week" flush>
        <DataTable columns={COLUMNS} rows={listed} rowKey={row => row.week} caption={`${label} forecast by week`} density="compact" />
      </SectionCard>
    </div>
  );
}
