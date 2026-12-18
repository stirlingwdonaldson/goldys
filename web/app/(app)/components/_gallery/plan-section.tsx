"use client";

import { useState } from "react";
import { ChartCard } from "@/components/charts/chart-card";
import { ForecastChart, forecastSeries, type ForecastPoint } from "@/components/charts/forecast-chart";
import { UnitInput } from "@/components/controls/unit-input";
import { WeekdayPicker } from "@/components/controls/weekday-picker";
import { FillFromRule } from "@/components/plan/fill-from-rule";
import { ForecastDays } from "@/components/plan/forecast-days";
import { ScenarioLevers } from "@/components/plan/scenario-levers";
import { Notice } from "@/components/states/notice";
import { TargetGrid } from "@/components/plan/target-grid";
import { TargetsNotice } from "@/components/plan/targets-notice";
import { Card } from "@/components/ui/card";
import { nextDays } from "@/lib/plan/forecast";
import { NO_CHANGE, type Scenario } from "@/lib/plan/scenario";
import { buildGrid, PENDING_TARGET_ROWS } from "@/lib/plan/targets";
import { formatDay } from "@/lib/url-state/period";
import type { WeeklyTarget } from "@/lib/api/types";
import { addDays } from "@/lib/url-state/period";
import { TARGETS_RESULTS } from "@/lib/url-state/parsers";
import { GallerySection, Specimen, SpecimenGrid } from "./gallery-section";

const WEEKS = Array.from({ length: 10 }, (_, index) => addDays("2026-11-02", index * 7));

function sampleTargets(week: string, index: number): WeeklyTarget[] {
  const target = (id: string, value: number, effectiveFrom: string): WeeklyTarget => ({ id, value, effectiveFrom, source: "Sample" });
  const salesFrom = index >= 4 && index <= 6 ? WEEKS[3] : week;
  const sales = 96_000 + (index >= 4 && index <= 6 ? 3 : index) * 1_500;
  return [
    target("sales_target", sales, salesFrom),
    target("food_target", Math.round(sales * 0.42), salesFrom),
    target("beverage_target", Math.round(sales * 0.55), salesFrom),
    target("food_cogs_target_percent", index === 6 ? 0.3 : 0.27, index === 6 ? week : "2026-07-06"),
    target("beverage_cogs_target_percent", 0.22, "2026-07-06"),
    target("total_wastage_target_percent", 0.003, "2026-07-06"),
    target("food_wastage_target_percent", 0.005, "2026-07-06"),
    target("food_variance_target_min", -0.0025, "2026-07-06"),
    target("food_variance_target_max", 0.0025, "2026-07-06"),
    target("beverage_variance_target_min", -0.0025, "2026-07-06"),
    target("beverage_variance_target_max", 0.005, "2026-07-06"),
  ];
}

const GRID = buildGrid(2027, WEEKS, WEEKS.map(sampleTargets));

const FORECAST: ForecastPoint[] = Array.from({ length: 16 }, (_, index) => {
  const forecast = index < 10 ? 98_000 + Math.round(Math.sin(index) * 3_000) + index * 400 : null;
  const spread = 6_000 + index * 600;
  return {
    label: formatDay(addDays("2026-12-21", index * 7), false),
    forecast,
    low: forecast === null ? null : forecast - spread,
    high: forecast === null ? null : forecast + spread,
    target: index === 12 ? null : 96_000 + index * 500,
  };
});

const DAYS = nextDays(Array.from({ length: 10 }, (_, index) => {
  const date = addDays("2026-12-18", index);
  const median = 12_000 + index * 900;
  return {
    date, median, p10: median - 1_400, p90: median + 1_600, food: Math.round(median * 0.42), bev: Math.round(median * 0.55),
    observedBookedCovers: index === 2 ? null : 60 - index * 4, bookedCovers: index === 2 ? null : 90 + index,
    publicHoliday: date === "2026-12-25", publicHolidayName: date === "2026-12-25" ? "Christmas Day" : null,
    schoolHoliday: true, uniInSession: false,
    serviceTempMaxC: index < 5 ? 28 + index : null, serviceRainMm: index < 5 ? index * 0.8 : null,
    ...(index === 4 ? { publicHoliday: null, publicHolidayName: null, schoolHoliday: null, uniInSession: null, serviceTempMaxC: null, serviceRainMm: null } : {}),
  };
}), "2026-12-18");

const SCENARIO: ForecastPoint[] = FORECAST.slice(0, 10).map(point => ({
  label: point.label, forecast: point.forecast, target: point.target, scenario: point.forecast === null ? null : Math.round(point.forecast * 1.06),
}));

function LeversSpecimen() {
  const [scenario, setScenario] = useState<Scenario>({ ...NO_CHANGE, foodPrice: 5, trafficDays: [4, 5], traffic: 10 });
  return <ScenarioLevers scenario={scenario} onChange={change => setScenario(current => ({ ...current, ...change }))} onReset={() => setScenario(NO_CHANGE)} />;
}

function ControlsSpecimen() {
  const [days, setDays] = useState<number[]>([4, 5]);
  return (
    <div className="flex max-w-72 flex-col gap-4">
      <UnitInput id="gallery-unit-currency" label="Spend a head" unit="currency" defaultValue={36} required={false} />
      <UnitInput id="gallery-unit-percent" label="Food prices" unit="percent" description="Description under the field." required={false} />
      <WeekdayPicker id="gallery-weekdays" label="On" value={days} onValueChange={setDays} />
    </div>
  );
}

export function PlanSection() {
  return (
    <GallerySection id="plan" title="Plan"
      description="ForecastChart, ForecastDays (with ForecastDrivers), ScenarioLevers, UnitInput, WeekdayPicker, Notice, TargetGrid (weeks across, metrics down; a cell opens its editor and saves that week only; grey cells carry forward; missing shows as —), FillFromRule and TargetsNotice.">
      <Specimen label="TargetGrid · Bev wastage has no target · sales carried forward through 30 Nov–14 Dec · Food COGS set for 14 Dec only">
        <Card className="py-4">
          <TargetGrid grid={GRID} pending={PENDING_TARGET_ROWS.slice(0, 2)} currentWeek={WEEKS[5]} returnPath="/components" />
        </Card>
      </Specimen>
      <Specimen label="FillFromRule · same value, step, or last year ±% (sales rows only)">
        <div><FillFromRule weeks={WEEKS} initialFrom={WEEKS[0]} returnPath="/components" /></div>
      </Specimen>
      <Specimen label="ChartCard · ForecastChart · forecast with its likely range against target; weeks past the forecast keep the target only">
        <ChartCard title="Net sales by week" height="lg" legend={forecastSeries(FORECAST)}>
          <ForecastChart data={FORECAST} unit="currency" ariaLabel="Sample forecast against target" />
        </ChartCard>
      </Specimen>
      <Specimen label="ForecastDays · next 14 days: the third day has no covers, the fifth no drivers, the last four aren't covered by the run">
        <ForecastDays days={DAYS} madeOn="17 Dec" />
      </Specimen>
      <Specimen label="ForecastChart · with a scenario: the scenario is solid, the forecast turns dotted">
        <ChartCard title="Net sales by week" legend={forecastSeries(SCENARIO)}>
          <ForecastChart data={SCENARIO} unit="currency" ariaLabel="Sample scenario against forecast and target" />
        </ChartCard>
      </Specimen>
      <SpecimenGrid>
        <Specimen label="ScenarioLevers · local sample state">
          <LeversSpecimen />
        </Specimen>
        <Specimen label="UnitInput ($, %) · WeekdayPicker">
          <ControlsSpecimen />
        </Specimen>
      </SpecimenGrid>
      <Specimen label="Notice · good, info, caution, bad">
        <div className="flex flex-col gap-2">
          <Notice tone="good">Forecast update started. It appears here when it&apos;s ready.</Notice>
          <Notice tone="info">A newer forecast is being made. This is the one from 16 Dec until it&apos;s ready.</Notice>
          <Notice tone="caution">This forecast doesn&apos;t yet beat a simple average of recent weeks, so treat it as rough.</Notice>
          <Notice tone="bad">Not updated. The server couldn&apos;t start a forecast; try again.</Notice>
        </div>
      </Specimen>
      <Specimen label="TargetsNotice · every result">
        <div className="flex flex-col gap-2">
          {TARGETS_RESULTS.map(result => <TargetsNotice key={result} result={result} />)}
        </div>
      </Specimen>
    </GallerySection>
  );
}
