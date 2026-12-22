"use client";

import { MetricGrid } from "@/components/metrics/metric-grid";
import { MetricTile, type MetricTileProps } from "@/components/metrics/metric-tile";
import { ChartCard } from "@/components/charts/chart-card";
import { SectionCard } from "@/components/layout/section-card";
import { MissingValue } from "@/components/states/missing-value";
import { PageNotes } from "@/components/layout/page-notes";
import { StatusBadge, type StatusKind } from "@/components/states/status-badge";
import { TrustBadge } from "@/components/states/trust-badge";
import { TrustNote } from "@/components/states/trust-note";
import { UnderDevelopment } from "@/components/states/under-development";
import { LABOUR_METRIC_LABELS } from "@/lib/labour/labour";
import { noteGroups } from "@/lib/notes";
import { GallerySection, Specimen, SpecimenGrid } from "./gallery-section";

const BASE = { label: "Net sales", unit: "currency", polarity: "higherIsBetter", comparisons: [{ kind: "target", value: 31_500 }, { kind: "lastYear", value: 30_120 }] } as const;

const TILES: { name: string; tile: Omit<MetricTileProps, "size"> }[] = [
  { name: "partial", tile: { ...BASE, label: "Labour %", unit: "percent", polarity: "lowerIsBetter", comparisons: [{ kind: "target", value: 30 }], figure: { kind: "value", value: 31.4, note: { kind: "partial", text: "Wages: Thursday missing" } } } },
  { name: "conflict", tile: { ...BASE, figure: { kind: "value", value: 32_640, note: { kind: "conflict", text: "Lightspeed and Cooking the Books differ by $412 on Tuesday" } } } },
  { name: "missing value (never 0)", tile: { ...BASE, figure: { kind: "missing", reason: "No sales from Lightspeed since Monday" } } },
  { name: "not yet available", tile: { ...BASE, label: "Prime cost %", figure: { kind: "notYetAvailable", needs: "Needs stock valuation from Cooking the Books" } } },
  { name: "permission denied", tile: { ...BASE, label: "Labour %", figure: { kind: "denied", what: "labour figures" } } },
  { name: "loading", tile: { ...BASE, figure: { kind: "loading" } } },
];

const STATUSES: StatusKind[] = ["onTarget", "offTarget", "inBand", "outOfBand", "partial", "conflict", "missing", "waiting", "notYetAvailable", "underDevelopment", "denied", "verified", "singleSource", "resolvedByRule", "decidedByHand"];

const TRUST_STATES = ["VERIFIED", "SINGLE_SOURCE", "RESOLVED_BY_RULE", "MANUALLY_OVERRIDDEN", "CONFLICTED", "INCOMPLETE", "NOT_RECEIVED", null] as const;

export function TrustSection() {
  return (
    <GallerySection id="trust" title="Data-trust states"
      description="Figure states on MetricTile, SectionStatus on SectionCard and ChartCard, TrustNote, MissingValue, StatusBadge, TrustBadge and UnderDevelopment. Each state keeps the size of the real element.">
      <Specimen label="MetricTile figure states · size md">
        <MetricGrid columns={3}>
          {TILES.map(({ name, tile }) => (
            <div key={name} className="flex flex-col gap-1.5">
              <p className="font-mono text-xs text-muted-foreground">{name}</p>
              <MetricTile {...tile} size="md" />
            </div>
          ))}
        </MetricGrid>
      </Specimen>
      <SpecimenGrid columns={3}>
        <Specimen label="SectionCard · empty">
          <SectionCard title="Needs you" status={{ kind: "empty", message: "Nothing needs you" }}>{null}</SectionCard>
        </Specimen>
        <Specimen label="SectionCard · error">
          <SectionCard title="Rest of the week" status={{ kind: "error", what: "bookings", onRetry: () => undefined }}>{null}</SectionCard>
        </Specimen>
        <Specimen label="SectionCard · denied">
          <SectionCard title="Wages by department" status={{ kind: "denied", what: "wages" }}>{null}</SectionCard>
        </Specimen>
        <Specimen label="ChartCard · loading">
          <ChartCard title="Net sales trend" height="sm" status={{ kind: "loading" }}>{null}</ChartCard>
        </Specimen>
        <Specimen label="ChartCard · not yet available">
          <ChartCard title="Takings variance" height="sm" status={{ kind: "notYetAvailable", needs: "Needs a takings source, such as the till count sheet" }}>{null}</ChartCard>
        </Specimen>
        <Specimen label="ChartCard · empty">
          <ChartCard title="Wastage by category" height="sm" status={{ kind: "empty", message: "No wastage logged this week" }}>{null}</ChartCard>
        </Specimen>
      </SpecimenGrid>
      <SpecimenGrid>
        <Specimen label="UnderDevelopment · once, at the section">
          <UnderDevelopment title="Functions and events" description="The pipeline of enquiries, holds and confirmed functions." />
        </Specimen>
        <div className="flex flex-col gap-4">
          <Specimen label="TrustNote · partial / conflict">
            <TrustNote kind="partial">Wages: Thursday missing</TrustNote>
            <TrustNote kind="conflict">Lightspeed and Cooking the Books differ by $412</TrustNote>
          </Specimen>
          <Specimen label="PageNotes · every page's backend notices, collapsed at the foot of the page; a gap several metrics share is one line">
            <PageNotes groups={noteGroups([{ title: "How these are measured", notes: [
              "labour.actual_hours: Incomplete subtotal: 4 observed day(s), 2 unresolved day(s)",
              "labour.cost: Incomplete subtotal: 4 observed day(s), 2 unresolved day(s)",
              "Wages only; super and other employment costs excluded.",
            ] }], LABOUR_METRIC_LABELS)} />
          </Specimen>
          <Specimen label="MissingValue · inline">
            <p className="text-sm">Thursday beer sales <MissingValue reason="No data from Lightspeed for Thursday" /></p>
          </Specimen>
          <Specimen label="StatusBadge · every status">
            <div className="flex flex-wrap gap-2">{STATUSES.map(status => <StatusBadge key={status} status={status} />)}</div>
          </Specimen>
          <Specimen label="TrustBadge · every trust state, and unknown">
            <div className="flex flex-wrap gap-2">{TRUST_STATES.map(state => <TrustBadge key={state ?? "unknown"} state={state} />)}</div>
          </Specimen>
        </div>
      </SpecimenGrid>
    </GallerySection>
  );
}
