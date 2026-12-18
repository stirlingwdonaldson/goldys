"use client";

import { ChartCard } from "@/components/charts/chart-card";
import { DailyBarsChart } from "@/components/charts/daily-bars-chart";
import { MixSplit } from "@/components/charts/mix-split";
import { MultiLineChart } from "@/components/charts/multi-line-chart";
import { RadarAmountChart } from "@/components/charts/radar-amount-chart";
import { RankedList } from "@/components/charts/ranked-list";
import { categoricalSeries, PART_COLORS, radarSeries, SERIES } from "@/components/charts/series";
import { TabbedCard } from "@/components/layout/tabbed-card";
import { Sparkline } from "@/components/charts/sparkline";
import { StackedBarsChart } from "@/components/charts/stacked-bars-chart";
import { BarsChart } from "@/components/charts/bars-chart";
import { SeriesAreaChart } from "@/components/charts/area-chart";
import { RadialBarsChart, SeriesRadarChart, ShareChart } from "@/components/charts/polar-charts";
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

const GALLERY_MIX = [
  { label: "Tap beer", value: 28_400, lastYear: 27_100 },
  { label: "Wine", value: 11_600, lastYear: 12_200 },
  { label: "Parmas", value: 11_000, lastYear: 10_100 },
  { label: "Steaks", value: 10_500, lastYear: 9_800 },
  { label: "Mains", value: 10_200, lastYear: null },
  { label: "Snacks", value: 4_900, lastYear: 4_600 },
];

const GALLERY_LINES = categoricalSeries(["Tap beer", "Wine", "Parmas", "Steaks"]);

const GALLERY_WEEK = ["Mon 7 Dec", "Tue 8 Dec", "Wed 9 Dec", "Thu 10 Dec", "Fri 11 Dec", "Sat 12 Dec", "Sun 13 Dec"].map((label, day) => ({
  label,
  s0: [1800, 2000, 2700, 3100, 5600, 8200, 4400][day],
  s1: [700, 800, 1100, 1200, 2300, 3400, 1800][day],
  s2: [690, 760, 1000, null, 2150, 3200, 1700][day],
  s3: [640, 700, 950, 1100, 2000, 3000, 1600][day],
}));

const GALLERY_TWO = categoricalSeries(["This week", "Last week"]);
const GALLERY_TWO_BARS = GALLERY_TWO.map(item => ({ ...item, style: "bar" as const }));
const GALLERY_CATEGORIES = GALLERY_MIX.slice(0, 4).map(row => ({ label: row.label, s0: row.value, s1: row.lastYear }));
const GALLERY_PARTS = GALLERY_MIX.slice(0, 5).map((row, index) => ({ key: `c${index}`, label: row.label, value: row.value, color: PART_COLORS[index] }));
const GALLERY_PART_LEGEND = GALLERY_PARTS.map(part => ({ key: part.key, label: part.label, color: part.color, style: "bar" as const }));

export function ChartsSection() {
  return (
    <GallerySection id="charts" title="Charts"
      description="TabbedCard (List, Past week, Amount sold, kept in the URL) with MultiLineChart and RadarAmountChart; ChartCard with TrendChart, DailyBarsChart, VarianceBridgeChart, StackedBarsChart, BarsChart (grouped or stacked, upright or sideways), SeriesAreaChart, ShareChart (pie or donut), RadialBarsChart, SeriesRadarChart, MixSplit, Sparkline and BandIndicator. Built on shadcn Charts; pages never import the chart library.">
      <Specimen label="TabbedCard · RankedList · MultiLineChart (top 4, fixed colour order) · RadarAmountChart vs last year">
        <TabbedCard title="Category mix" viewKey="galleryMix" views={[
          { value: "list", label: "List", description: "Share of items sold, incl. GST.", content: <RankedList caption="Sample category mix" items={GALLERY_MIX.map(row => ({ key: row.label, label: row.label, value: row.value, display: formatValue(row.value, "currency") }))} /> },
          { value: "week", label: "Past week", chart: true, description: "Amount sold each day, incl. GST.", legend: GALLERY_LINES, content: <MultiLineChart data={GALLERY_WEEK} series={GALLERY_LINES} unit="currency" ariaLabel="Sample categories by day" /> },
          { value: "amount", label: "Amount sold", chart: true, description: "Total amount sold, against last year.", legend: radarSeries(GALLERY_MIX), content: <RadarAmountChart data={GALLERY_MIX} unit="currency" ariaLabel="Sample amount by category" /> },
        ]} />
      </Specimen>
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
        <Specimen label="VarianceBridgeChart · neutral, rostered → worked hours">
          <ChartCard title="Roster to worked">
            <VarianceBridgeChart start={{ label: "Rostered", value: 210 }} steps={[{ label: "FOH", value: -3.5 }, { label: "BOH", value: 4.25 }, { label: "Admin", value: 0.5 }]} end={{ label: "Worked" }}
              unit="hours" neutral ariaLabel="Bridge from rostered to worked hours: FOH took off 3.5 h, BOH added 4.3 h, Admin added 0.5 h" />
          </ChartCard>
        </Specimen>
        <Specimen label="StackedBarsChart · labour cost by department">
          <ChartCard title="Labour cost by day" legend={LABOUR_SERIES}>
            <StackedBarsChart data={SAMPLE_LABOUR_BY_DAY} series={LABOUR_SERIES} unit="currency" ariaLabel="Labour cost by day, BOH and FOH stacked" />
          </ChartCard>
        </Specimen>
        <Specimen label="BarsChart · grouped, not stacked">
          <ChartCard title="Category sales, week on week" legend={GALLERY_TWO_BARS}>
            <BarsChart data={GALLERY_CATEGORIES} series={GALLERY_TWO_BARS} unit="currency" ariaLabel="Category sales this week and last week, side by side" />
          </ChartCard>
        </Specimen>
        <Specimen label="BarsChart · horizontal">
          <ChartCard title="Category sales, sideways" legend={GALLERY_TWO_BARS}>
            <BarsChart data={GALLERY_CATEGORIES} series={GALLERY_TWO_BARS} unit="currency" horizontal ariaLabel="Category sales this week and last week, horizontal bars" />
          </ChartCard>
        </Specimen>
        <Specimen label="SeriesAreaChart · stacked">
          <ChartCard title="Labour cost by day, area" legend={LABOUR_SERIES}>
            <SeriesAreaChart data={SAMPLE_LABOUR_BY_DAY} series={LABOUR_SERIES} unit="currency" stacked ariaLabel="Labour cost by day, BOH and FOH stacked areas" />
          </ChartCard>
        </Specimen>
        <Specimen label="SeriesRadarChart · two series">
          <ChartCard title="Category sales, radar" legend={GALLERY_TWO}>
            <SeriesRadarChart data={GALLERY_CATEGORIES} series={GALLERY_TWO} unit="currency" ariaLabel="Category sales this week and last week, radar" />
          </ChartCard>
        </Specimen>
      </SpecimenGrid>
      <SpecimenGrid columns={3}>
        <Specimen label="ShareChart · pie">
          <ChartCard title="Share of sales" legend={GALLERY_PART_LEGEND}>
            <ShareChart parts={GALLERY_PARTS} unit="currency" ariaLabel="Share of sales by category, pie" />
          </ChartCard>
        </Specimen>
        <Specimen label="ShareChart · donut">
          <ChartCard title="Share of sales" legend={GALLERY_PART_LEGEND}>
            <ShareChart parts={GALLERY_PARTS} unit="currency" hole ariaLabel="Share of sales by category, donut" />
          </ChartCard>
        </Specimen>
        <Specimen label="RadialBarsChart · scale ends at the largest value">
          <ChartCard title="Category sales, radial" legend={GALLERY_PART_LEGEND}>
            <RadialBarsChart parts={GALLERY_PARTS} unit="currency" ariaLabel="Sales by category, radial bars" />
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
