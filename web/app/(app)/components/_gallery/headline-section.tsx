"use client";

import { compare, compareToBand } from "@/components/metrics/delta";
import { DeltaChip } from "@/components/metrics/delta-chip";
import { MetricGrid } from "@/components/metrics/metric-grid";
import { LastWeekRow } from "@/components/briefing/last-week-row";
import { MetricTile } from "@/components/metrics/metric-tile";
import { PeriodComparison } from "@/components/metrics/period-comparison";
import { ProjectedLanding } from "@/components/metrics/projected-landing";
import { VerdictBlock } from "@/components/metrics/verdict-block";
import { useUrlState } from "@/lib/url-state/hooks";
import { GallerySection, Specimen, SpecimenGrid } from "./gallery-section";
import { SAMPLE_HEADLINES, SAMPLE_SECONDARY } from "./sample-data";

const CHIPS = [
  { label: "good · higher is better", delta: compare({ actual: 32_640, reference: 31_500, unit: "currency", polarity: "higherIsBetter", format: { compact: true } }) },
  { label: "bad · higher is better", delta: compare({ actual: 29_800, reference: 31_500, unit: "currency", polarity: "higherIsBetter", format: { compact: true } }) },
  { label: "good · lower is better", delta: compare({ actual: 28.6, reference: 30, unit: "percent", polarity: "lowerIsBetter" }) },
  { label: "bad · lower is better", delta: compare({ actual: 31.4, reference: 30, unit: "percent", polarity: "lowerIsBetter" }) },
  { label: "flat (inside tolerance)", delta: compare({ actual: 30.02, reference: 30, unit: "percent", polarity: "lowerIsBetter" }) },
  { label: "neutral polarity", delta: compare({ actual: 1284, reference: 1260, unit: "count", polarity: "neutral" }) },
  { label: "in band", delta: compareToBand({ actual: 0.6, band: { min: -1, max: 1 }, unit: "percent" }) },
  { label: "out of band", delta: compareToBand({ actual: 2.3, band: { min: -1, max: 1 }, unit: "percent" }) },
];

export function HeadlineSection() {
  const { hrefWithState } = useUrlState();
  const withState = <T extends { href?: string }>(metric: T) => ({ ...metric, href: metric.href ? hrefWithState(metric.href) : undefined });
  return (
    <GallerySection id="verdict" title="Verdict and headline"
      description="VerdictBlock, MetricTile, MetricGrid, DeltaChip and ProjectedLanding. Comparisons run target, then last year, then forecast; the first one present is primary.">
      <Specimen label="VerdictBlock · size lg · with ProjectedLanding">
        <VerdictBlock metrics={SAMPLE_HEADLINES.map(withState)}
          projection={<ProjectedLanding projected={107_400} reference={105_000} referenceLabel="target" unit="currency" polarity="higherIsBetter" />} />
      </Specimen>
      <Specimen label="MetricGrid columns=5 · MetricTile size md · Covers has no target, so last year leads">
        <MetricGrid columns={5}>
          {[...SAMPLE_HEADLINES, ...SAMPLE_SECONDARY].map(metric => <MetricTile key={metric.label} {...withState(metric)} size="md" />)}
        </MetricGrid>
      </Specimen>
      <Specimen label="DeltaChip · tone from polarity, always ▲/▼/● plus a word">
        <div className="flex flex-col gap-3">
          {(["default", "sm"] as const).map(size => (
            <div key={size} className="flex flex-wrap gap-2">
              {CHIPS.map(chip => <DeltaChip key={chip.label} delta={chip.delta} size={size} />)}
            </div>
          ))}
        </div>
      </Specimen>
      <Specimen label="PeriodComparison · a figure against the same stretch of the previous period; a missing side stays missing">
        <div className="flex flex-col gap-3">
          <PeriodComparison label="Wastage at cost" unit="currency" polarity="lowerIsBetter" against="for 1 Dec to 7 Dec"
            figure={{ kind: "value", value: 1240, note: { kind: "partial", text: "Without 1 uncosted line" } }} previous={{ kind: "value", value: 1105 }} />
          <PeriodComparison label="Value at cost" unit="currency" polarity="lowerIsBetter" against="for 1 Dec to 7 Dec"
            figure={{ kind: "value", value: 86 }} previous={{ kind: "missing", reason: "No costed wastage recorded" }} />
        </div>
      </Specimen>
      <Specimen label="MetricTile updatedAt · hover or focus the tile for its freshness">
        <MetricGrid columns={3}>
          <MetricTile {...withState(SAMPLE_HEADLINES[0])} size="lg" updatedAt="9:40am" />
        </MetricGrid>
      </Specimen>
      <Specimen label="LastWeekRow · the closed week as one compact row, with its own action">
        <LastWeekRow headlines={SAMPLE_HEADLINES.map(withState)}
          action={<span className="text-sm text-muted-foreground">Download</span>} />
      </Specimen>
      <SpecimenGrid>
        <Specimen label="ProjectedLanding · ahead">
          <ProjectedLanding projected={107_400} reference={105_000} referenceLabel="target" unit="currency" polarity="higherIsBetter" />
        </Specimen>
        <Specimen label="ProjectedLanding · behind, against last year">
          <ProjectedLanding projected={98_900} reference={101_300} referenceLabel="last year" unit="currency" polarity="higherIsBetter" />
        </Specimen>
      </SpecimenGrid>
    </GallerySection>
  );
}
