"use client";

import { ChartCard } from "@/components/charts/chart-card";
import { DailyBarsChart } from "@/components/charts/daily-bars-chart";
import { MixSplit } from "@/components/charts/mix-split";
import { SERIES } from "@/components/charts/series";
import { Sparkline } from "@/components/charts/sparkline";
import { StackedBarsChart } from "@/components/charts/stacked-bars-chart";
import { TrendChart } from "@/components/charts/trend-chart";
import { VarianceBridgeChart } from "@/components/charts/variance-bridge-chart";
import { compare } from "@/components/metrics/delta";
import { DeltaChip } from "@/components/metrics/delta-chip";
import { BandIndicator } from "@/components/metrics/band-indicator";
import { MetricTile } from "@/components/metrics/metric-tile";
import { MetricGrid } from "@/components/metrics/metric-grid";
import { SectionCard } from "@/components/layout/section-card";
import { formatValue } from "@/lib/format";
import { GallerySection, Specimen, SpecimenGrid } from "./gallery-section";
import { SAMPLE_BRIDGE, SAMPLE_DAILY, SAMPLE_FORECAST_TREND, SAMPLE_LABOUR_BY_DAY, SAMPLE_SPARKS, SAMPLE_TREND } from "./sample-data";

const LABOUR_SERIES = [
  { key: "boh", label: "BOH", color: "var(--chart-2)", style: "bar" },
  { key: "foh", label: "FOH", color: "var(--chart-4)", style: "bar" },
] as const;

const FOOD_BEV = [
  { label: "Food", value: 19_420, color: "var(--chart-food)" },
  { label: "Bev", value: 13_220, color: "var(--chart-bev)" },
];

export function ChartsSection() {
  return (
    <GallerySection id="charts" title="Charts"
      description="ChartCard with TrendChart, DailyBarsChart, VarianceBridgeChart, StackedBarsChart, MixSplit, Sparkline and BandIndicator. Built on shadcn Charts; pages never import the chart library.">
      <Specimen label="ChartCard height lg · TrendChart · actual vs target vs last year">
        <ChartCard title="Net sales by week" height="lg" legend={[SERIES.actual, SERIES.target, SERIES.lastYear]}
          headline={<span className="font-semibold">{formatValue(109_800, "currency")}</span>}>
          <TrendChart data={SAMPLE_TREND} unit="currency" ariaLabel="Net sales by week against target and last year" />
        </ChartCard>
      </Specimen>
      <SpecimenGrid>
        <Specimen label="TrendChart · with forecast">
          <ChartCard title="Net sales, recent and forecast" legend={[SERIES.actual, SERIES.target, SERIES.lastYear, SERIES.forecast]}>
            <TrendChart data={SAMPLE_FORECAST_TREND} unit="currency" ariaLabel="Net sales with the forecast for the next two weeks" />
          </ChartCard>
        </Specimen>
        <Specimen label="DailyBarsChart · target marks · a missing day">
          <ChartCard title="Net sales by day" legend={[SERIES.actual, { ...SERIES.target, style: "mark" }]}
            headline={<>
              <span className="font-semibold">{formatValue(95_620, "currency")}</span>
              <DeltaChip size="sm" delta={compare({ actual: 95_620, reference: 93_400, unit: "currency", polarity: "higherIsBetter", format: { compact: true } })} />
            </>}>
            <DailyBarsChart data={SAMPLE_DAILY} unit="currency" ariaLabel="Net sales by day against each day's target. Thursday has no data." />
          </ChartCard>
        </Specimen>
        <Specimen label="VarianceBridgeChart · target to date → actual">
          <ChartCard title="What moved">
            <VarianceBridgeChart {...SAMPLE_BRIDGE} unit="currency" ariaLabel="Bridge from target to date to actual: covers added $1.8k, spend per head took off $900, food versus bev mix added $240" />
          </ChartCard>
        </Specimen>
        <Specimen label="StackedBarsChart · labour cost by department">
          <ChartCard title="Labour cost by day" legend={LABOUR_SERIES}>
            <StackedBarsChart data={SAMPLE_LABOUR_BY_DAY} series={LABOUR_SERIES} unit="currency" ariaLabel="Labour cost by day, BOH and FOH stacked" />
          </ChartCard>
        </Specimen>
      </SpecimenGrid>
      <SpecimenGrid columns={3}>
        <Specimen label="MixSplit · Food/Bev">
          <SectionCard title="Food / Bev">
            <div className="flex flex-col gap-5">
              <MixSplit parts={FOOD_BEV} unit="currency" />
              <MixSplit parts={FOOD_BEV} unit="currency" size="sm" />
              <MixSplit parts={[FOOD_BEV[0], { ...FOOD_BEV[1], value: null }]} unit="currency" size="sm" />
            </div>
          </SectionCard>
        </Specimen>
        <Specimen label="BandIndicator · in, out, missing">
          <SectionCard title="Variance bands">
            <div className="flex flex-col gap-5">
              <BandIndicator label="Stock variance" value={0.6} band={{ min: -1, max: 1 }} unit="percent" />
              <BandIndicator label="Cash variance" value={-184} band={{ min: -50, max: 50 }} unit="currency" />
              <BandIndicator label="Wastage" value={null} band={{ min: 0, max: 2.5 }} unit="percent" size="sm" />
            </div>
          </SectionCard>
        </Specimen>
        <Specimen label="Sparkline · standalone, with a reference line, with a gap">
          <SectionCard title="Nine weeks">
            <ul className="flex flex-col gap-3 text-sm">
              <li className="flex items-center justify-between gap-3">Net sales <Sparkline values={SAMPLE_SPARKS.sales} ariaLabel="Net sales over nine weeks, rising" /></li>
              <li className="flex items-center justify-between gap-3">Labour % <Sparkline values={SAMPLE_SPARKS.labour} reference={30} ariaLabel="Labour percent over nine weeks against the 30% target, one week missing" /></li>
              <li className="flex items-center justify-between gap-3">Covers <Sparkline values={SAMPLE_SPARKS.covers} className="h-6 w-16" ariaLabel="Covers over nine weeks, rising" /></li>
            </ul>
          </SectionCard>
        </Specimen>
      </SpecimenGrid>
      <Specimen label="MetricTile with a Sparkline footer">
        <MetricGrid columns={3}>
          <MetricTile label="Net sales" unit="currency" polarity="higherIsBetter" figure={{ kind: "value", value: 109_800 }}
            comparisons={[{ kind: "target", value: 105_000 }]} size="md"
            footer={<Sparkline values={SAMPLE_SPARKS.sales} ariaLabel="Net sales over nine weeks" className="mt-auto h-10 w-full" />} />
          <MetricTile label="Labour %" unit="percent" polarity="lowerIsBetter" figure={{ kind: "value", value: 31.4 }}
            comparisons={[{ kind: "target", value: 30 }]} size="md"
            footer={<Sparkline values={SAMPLE_SPARKS.labour} reference={30} ariaLabel="Labour percent over nine weeks" className="mt-auto h-10 w-full" />} />
          <MetricTile label="Covers" unit="count" polarity="higherIsBetter" figure={{ kind: "value", value: 1284 }}
            comparisons={[{ kind: "lastYear", value: 1190 }]} size="md"
            footer={<Sparkline values={SAMPLE_SPARKS.covers} ariaLabel="Covers over nine weeks" className="mt-auto h-10 w-full" />} />
        </MetricGrid>
      </Specimen>
    </GallerySection>
  );
}
