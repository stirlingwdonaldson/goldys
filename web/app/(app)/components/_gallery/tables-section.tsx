"use client";

import {
  RiMoneyDollarBoxLine,
  RiRestaurantLine,
  RiStackLine,
  RiTeamLine,
  RiTimeLine,
  RiUserHeartLine,
} from "@remixicon/react";
import { AreasAtAGlance, type AreaGlance } from "@/components/briefing/areas-at-a-glance";
import { SectionCard } from "@/components/layout/section-card";
import { compare } from "@/components/metrics/delta";
import { DeltaChip } from "@/components/metrics/delta-chip";
import { MissingValue } from "@/components/states/missing-value";
import { DataTable, type Column, type Density } from "@/components/tables/data-table";
import { MatrixTable } from "@/components/tables/matrix-table";
import { RecordSheet } from "@/components/tables/record-sheet";
import { formatValue } from "@/lib/format";
import { useOpenRecord, useUrlState } from "@/lib/url-state/hooks";
import { GallerySection, Specimen } from "./gallery-section";
import { SAMPLE_MATRIX, SAMPLE_MATRIX_COLUMNS, SAMPLE_SHIFTS, type SampleShift } from "./sample-data";

const SHIFT_COLUMNS: Column<SampleShift>[] = [
  { id: "name", header: "Staff", value: shift => shift.name },
  { id: "department", header: "Dept", value: shift => shift.department },
  { id: "day", header: "Day", value: shift => shift.day, sortable: false },
  { id: "hours", header: "Hours", numeric: true, value: shift => shift.hours, cell: shift => (
    <span className="inline-flex items-center gap-2">
      {formatValue(shift.hours, "hours")}
      <DeltaChip size="sm" delta={compare({ actual: shift.hours, reference: shift.rostered, unit: "hours", polarity: "lowerIsBetter" })} />
    </span>
  ) },
  { id: "cost", header: "Cost", numeric: true, value: shift => shift.cost, cell: shift => shift.cost === null
    ? <MissingValue reason="No pay rate from Tanda" /> : formatValue(shift.cost, "currency") },
];

export function ShiftTable({ density = "comfortable", ownsSheet = true }: { density?: Density; ownsSheet?: boolean }) {
  const { record, openRecord, closeRecord } = useOpenRecord();
  const open = SAMPLE_SHIFTS.find(shift => shift.id === record);
  return (
    <>
      <DataTable columns={SHIFT_COLUMNS} rows={SAMPLE_SHIFTS} rowKey={shift => shift.id} caption="Shifts, sample data"
        density={density} initialSort={{ column: "hours", direction: "desc" }}
        onOpenRow={shift => openRecord(shift.id)} openLabel={shift => `Open ${shift.name}'s shift on ${shift.day}`} />
      <RecordSheet open={ownsSheet && open !== undefined} onClose={closeRecord} title={open ? open.name : ""}
        description={open ? `${open.department} shift, ${open.day}` : undefined}
        fields={open ? [
          { label: "Rostered", value: formatValue(open.rostered, "hours") },
          { label: "Worked", value: formatValue(open.hours, "hours") },
          { label: "Difference", value: <DeltaChip size="sm" delta={compare({ actual: open.hours, reference: open.rostered, unit: "hours", polarity: "lowerIsBetter" })} /> },
          { label: "Cost", value: open.cost === null ? <MissingValue reason="No pay rate from Tanda" /> : formatValue(open.cost, "currency", { cents: true }) },
          { label: "Source", value: "Tanda" },
        ] : []} />
    </>
  );
}

export function SampleAreas({ density }: { density?: Density }) {
  const { hrefWithState } = useUrlState();
  const areas: AreaGlance[] = [
    { label: "Sales & menu", href: hrefWithState("/sales"), icon: RiRestaurantLine, figure: { label: "Net sales", value: "$32.6k" }, status: "onTarget" },
    { label: "Labour", href: hrefWithState("/labour"), icon: RiTimeLine, figure: { label: "Labour %", value: "31.4%" }, status: "offTarget" },
    { label: "Stock & COGS", href: hrefWithState("/stock"), icon: RiStackLine, figure: { label: "Stock variance", value: "2.3%" }, status: "outOfBand" },
    { label: "Cash & takings", href: hrefWithState("/cash"), icon: RiMoneyDollarBoxLine, status: "notYetAvailable" },
    { label: "Guests", href: hrefWithState("/guests"), icon: RiUserHeartLine, figure: { label: "Covers", value: "1,284" }, status: "partial" },
    { label: "Team", href: hrefWithState("/team"), icon: RiTeamLine, status: "underDevelopment" },
  ];
  return <AreasAtAGlance areas={areas} density={density} />;
}

export function TablesSection() {
  return (
    <GallerySection id="tables" title="Tables"
      description="DataTable (sortable, row opens a RecordSheet kept in the URL as ?record=), AreasAtAGlance and MatrixTable with totals. Missing cells show a dash, never 0; totals with a gap are marked incomplete.">
      <Specimen label="DataTable · sortable · click a row or its name to open the RecordSheet">
        <SectionCard title="Shifts over roster" flush><ShiftTable /></SectionCard>
      </Specimen>
      <Specimen label="AreasAtAGlance">
        <SectionCard title="Areas at a glance"><SampleAreas /></SectionCard>
      </Specimen>
      <Specimen label="MatrixTable · weekly matrix with row and column totals">
        <SectionCard title="Sales by category and day" flush>
          <MatrixTable columns={SAMPLE_MATRIX_COLUMNS} rows={SAMPLE_MATRIX} unit="currency" rowHeader="Category"
            caption="Net sales by category and day, sample data. Beer on Thursday has no data." />
        </SectionCard>
      </Specimen>
    </GallerySection>
  );
}
