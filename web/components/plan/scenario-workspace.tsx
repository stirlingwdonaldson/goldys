"use client";

import { ChartCard } from "@/components/charts/chart-card";
import { forecastSeries, type ForecastPoint } from "@/components/charts/forecast-chart";
import { ForecastChart } from "@/components/charts/lazy-charts";
import { SectionCard } from "@/components/layout/section-card";
import { compare } from "@/components/metrics/delta";
import { DeltaChip } from "@/components/metrics/delta-chip";
import { MetricGrid } from "@/components/metrics/metric-grid";
import { MetricTile } from "@/components/metrics/metric-tile";
import { MissingValue } from "@/components/states/missing-value";
import { Notice } from "@/components/states/notice";
import { DataTable, type Column } from "@/components/tables/data-table";
import { formatDifference, formatValue } from "@/lib/format";
import type { ForecastWeek } from "@/lib/plan/forecast";
import { applyScenario, describeScenario, scenarioTotals, type ScenarioWeek } from "@/lib/plan/scenario";
import { useScenario, useUrlState } from "@/lib/url-state/hooks";
import { formatDay } from "@/lib/url-state/period";
import { ScenarioLevers } from "./scenario-levers";

const SCOPE_LABEL = { food: "Food sales", bev: "Bev sales", both: "Net sales" } as const;

function money(value: number | null) {
  return value === null ? <MissingValue /> : formatValue(value, "currency", { compact: true });
}

const COLUMNS: Column<ScenarioWeek>[] = [
  { id: "week", header: "Week of", value: row => row.week, cell: row => formatDay(row.week, false) },
  { id: "target", header: "Target", numeric: true, value: row => row.target, cell: row => money(row.target) },
  { id: "forecast", header: "Forecast", numeric: true, value: row => row.forecast, cell: row => money(row.forecast) },
  { id: "scenario", header: "Scenario", numeric: true, value: row => row.scenario, cell: row => <span className="font-medium">{money(row.scenario)}</span> },
  {
    id: "change", header: "Change", numeric: true,
    value: row => row.scenario !== null && row.forecast !== null ? row.scenario - row.forecast : null,
    cell: row => row.scenario !== null && row.forecast !== null
      ? <span className="text-muted-foreground">{row.scenario === row.forecast ? "None" : `${row.scenario > row.forecast ? "+" : "−"}${formatDifference(Math.abs(row.scenario - row.forecast), "currency", { compact: true })}`}</span>
      : <MissingValue />,
  },
  {
    id: "delta", header: "vs target", numeric: true,
    value: row => row.scenario !== null && row.target !== null ? row.scenario - row.target : null,
    cell: row => row.scenario !== null && row.target !== null
      ? <DeltaChip size="sm" delta={compare({ actual: row.scenario, reference: row.target, unit: "currency", polarity: "higherIsBetter", format: { compact: true } })} />
      : <MissingValue reason={row.target === null ? "No target set" : undefined} />,
  },
];

export function ScenarioWorkspace({ weeks }: { weeks: readonly ForecastWeek[] }) {
  const { scope } = useUrlState();
  const { scenario, update, reset } = useScenario();
  const rows = applyScenario(weeks.filter(week => week.days !== null), scenario, scope);
  const totals = scenarioTotals(rows);
  const assumptions = describeScenario(scenario);
  const label = SCOPE_LABEL[scope];
  const points: ForecastPoint[] = rows.map(row => ({ label: formatDay(row.week, false), forecast: row.forecast, scenario: row.scenario, target: row.target }));
  return (
    <div className="@container">
      <div className="grid grid-cols-1 items-start gap-4 @2xl:grid-cols-[17rem_minmax(0,1fr)] @5xl:grid-cols-[20rem_minmax(0,1fr)]">
        <ScenarioLevers scenario={scenario} onChange={update} onReset={reset} />
        <div className="flex min-w-0 flex-col gap-4">
          <Notice tone="info">
            {assumptions.length ? assumptions.join(" · ") : "No changes yet. Set an assumption to see what it does to the forecast."}
          </Notice>
          <MetricGrid>
            <MetricTile size="md" label={`${label}, next ${totals?.weeks ?? 0} weeks`} unit="currency" polarity="higherIsBetter"
              figure={totals ? { kind: "value", value: totals.scenario } : { kind: "missing", reason: "No forecast for these weeks" }}
              comparisons={totals ? [{ kind: "target", value: totals.target }, { kind: "forecast", value: totals.forecast }] : []} />
            <MetricTile size="md" label="Labour %" unit="percent" polarity="lowerIsBetter"
              figure={{ kind: "notYetAvailable", needs: "Needs labour targets and a labour forecast" }} />
            <MetricTile size="md" label="Prime cost %" unit="percent" polarity="lowerIsBetter"
              figure={{ kind: "notYetAvailable", needs: "Needs stock valuation from Cooking the Books" }} />
          </MetricGrid>
          <ChartCard title={`${label} by week`} height="lg" legend={forecastSeries(points)}>
            <ForecastChart data={points} unit="currency" ariaLabel={`${label} by week: scenario against forecast and target`} />
          </ChartCard>
          <SectionCard title="Week by week" flush>
            <DataTable columns={COLUMNS} rows={rows} rowKey={row => row.week} caption={`${label} by week, scenario against forecast and target`} density="compact" />
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
