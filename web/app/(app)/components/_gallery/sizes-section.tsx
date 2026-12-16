"use client";

import { MetricGrid } from "@/components/metrics/metric-grid";
import { MetricTile } from "@/components/metrics/metric-tile";
import { SectionCard } from "@/components/layout/section-card";
import { MatrixTable } from "@/components/tables/matrix-table";
import { GallerySection, Specimen, SpecimenGrid } from "./gallery-section";
import { SAMPLE_HEADLINES, SAMPLE_MATRIX, SAMPLE_MATRIX_COLUMNS } from "./sample-data";
import { SampleAreas, ShiftTable } from "./tables-section";

export function SizesSection() {
  return (
    <GallerySection id="sizes" title="Sizes and densities"
      description="MetricTile lg / md / sm, and comfortable against compact tables and lists.">
      {(["lg", "md", "sm"] as const).map(size => (
        <Specimen key={size} label={`MetricTile size ${size}`}>
          <MetricGrid columns={3}>
            {SAMPLE_HEADLINES.map(metric => <MetricTile key={metric.label} {...metric} href={undefined} size={size} />)}
          </MetricGrid>
        </Specimen>
      ))}
      <SpecimenGrid>
        <Specimen label="DataTable density compact">
          <SectionCard title="Shifts over roster" flush><ShiftTable density="compact" ownsSheet={false} /></SectionCard>
        </Specimen>
        <Specimen label="AreasAtAGlance density compact">
          <SectionCard title="Areas at a glance"><SampleAreas density="compact" /></SectionCard>
        </Specimen>
      </SpecimenGrid>
      <Specimen label="MatrixTable density compact">
        <SectionCard title="Sales by category and day" flush>
          <MatrixTable columns={SAMPLE_MATRIX_COLUMNS} rows={SAMPLE_MATRIX} unit="currency" rowHeader="Category" density="compact"
            caption="Net sales by category and day, compact, sample data" />
        </SectionCard>
      </Specimen>
    </GallerySection>
  );
}
