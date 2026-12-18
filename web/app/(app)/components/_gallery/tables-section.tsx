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
import { RankedList } from "@/components/charts/ranked-list";
import { SectionCard } from "@/components/layout/section-card";
import { compare } from "@/components/metrics/delta";
import { DeltaChip } from "@/components/metrics/delta-chip";
import { MissingValue } from "@/components/states/missing-value";
import { DataTable, type Column, type Density } from "@/components/tables/data-table";
import { DocumentList } from "@/components/tables/document-list";
import { MatrixTable } from "@/components/tables/matrix-table";
import { RecordTabs } from "@/components/tables/record-tabs";
import { RecordSection, RecordList, RecordListItem, RecordTags } from "@/components/tables/record-section";
import { RecordSheet } from "@/components/tables/record-sheet";
import { useUrlSorting } from "@/components/tables/url-sorting";
import { formatValue } from "@/lib/format";
import { useOpenRecord, useUrlState } from "@/lib/url-state/hooks";
import { GallerySection, Specimen, SpecimenGrid } from "./gallery-section";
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

export function ShiftTable({ density = "comfortable", ownsSheet = true, framed = false }: { density?: Density; ownsSheet?: boolean; framed?: boolean }) {
  const { record, openRecord, closeRecord } = useOpenRecord();
  const open = SAMPLE_SHIFTS.find(shift => shift.id === record);
  return (
    <>
      <DataTable columns={SHIFT_COLUMNS} rows={SAMPLE_SHIFTS} rowKey={shift => shift.id} caption="Shifts, sample data"
        density={density} initialSort={{ column: "hours", direction: "desc" }}
        {...(framed ? { filter: { placeholder: "Filter staff", text: (shift: SampleShift) => shift.name }, columnMenu: true, pageSize: 3, noun: "shifts" } : {})}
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

function UrlSortedShiftTable() {
  const sorting = useUrlSorting({ column: "cost", direction: "desc" });
  return (
    <DataTable columns={SHIFT_COLUMNS} rows={SAMPLE_SHIFTS} rowKey={shift => shift.id} caption="Shifts sorted from the URL, sample data"
      density="compact" sorting={sorting} />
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
      description="DataTable (sortable on the page or from the URL, row opens a RecordSheet kept in the URL as ?record=; the wide size when the sheet holds its own table), RecordSection, RecordList and RecordTags for the sheet body, RecordTabs, a filter, extra controls, Columns menu with columns hidden by default, and Previous/Next pages (client or server-paged), RankedList, AreasAtAGlance, DocumentList and MatrixTable with totals. Missing cells show a dash, never 0; totals with a gap are marked incomplete.">
      <Specimen label="DataTable · sortable · click a row or its name to open the RecordSheet">
        <SectionCard title="Shifts over roster" flush><ShiftTable /></SectionCard>
      </Specimen>
      <Specimen label="DataTable · sort kept in the URL as ?sort=&dir= · a missing cost sorts last both ways, never as 0 · server-paged tables pass sorting.server so the API orders the rows">
        <SectionCard title="Shift cost" flush><UrlSortedShiftTable /></SectionCard>
      </Specimen>
      <Specimen label="RecordTabs · links kept in the URL, with a count · DataTable with filter, Columns menu and Previous/Next">
        <SectionCard title="Records">
          <div className="flex flex-col gap-4">
            <div>
              <RecordTabs label="Sample records" value="items" tabs={[
                { value: "rows", label: "Days", href: "/components#tables" },
                { value: "items", label: "Sale items", href: "/components#tables", count: 2920 },
                { value: "deleted", label: "Deleted orders", href: "/components#tables", count: 8 },
              ]} />
            </div>
            <ShiftTable framed ownsSheet={false} />
          </div>
        </SectionCard>
      </Specimen>
      <Specimen label="RecordSection, RecordList and RecordTags · the blocks inside a RecordSheet; a section can collapse">
        <SectionCard title="Recipe sheet body">
          <div className="flex flex-col gap-6">
            <RecordSection title="Ingredients">
              <RecordList>
                <RecordListItem label="Chicken breast 1kg" detail="0.29 kg · Vic Meat Co" value={formatValue(4.07, "currency", { cents: true })} />
                <RecordListItem label="Potatoes 10kg" detail="0.139 bag" value={<MissingValue reason="Not costed" />} />
              </RecordList>
            </RecordSection>
            <RecordSection title="Allergens" description="An unticked allergen doesn't mean it's absent.">
              <RecordTags names={["Gluten", "Milk", "Egg"]} empty="None ticked." />
              <RecordTags names={[]} empty="Not received from Cooking the Books." />
            </RecordSection>
            <RecordSection title="Capture history" collapsible defaultOpen={false}>
              <RecordList><RecordListItem label="Recipe and method" detail="CTB · /RecipeBook/GetRecipeByRecipeId" value="15 Dec 2026, 8:00pm" /></RecordList>
            </RecordSection>
          </div>
        </SectionCard>
      </Specimen>
      <Specimen label="RankedList · share with last year · the last row muted when it folds the rest">
        <SectionCard title="Category mix" description="Share of items sold, incl. GST.">
          <RankedList caption="Sample category mix" items={[
            { key: "beer", label: "Tap beer", value: 28.8, display: "28.8%", detail: "29.4% last year", href: "/components?record=s-101#tables", openLabel: "Open Tap beer (opens a sample shift)" },
            { key: "wine", label: "Wine", value: 11.7, display: "11.7%", detail: "11.5% last year" },
            { key: "parmas", label: "Parmas", value: 11.1, display: "11.1%", detail: "No last year" },
            { key: "other", label: "5 other categories", value: 17.3, display: "17.3%", detail: "17.1% last year", muted: true },
          ]} />
        </SectionCard>
      </Specimen>
      <Specimen label="AreasAtAGlance">
        <SectionCard title="Areas at a glance"><SampleAreas /></SectionCard>
      </Specimen>
      <Specimen label="DocumentList · source files a record links to, each opened or downloaded · missing and no-access states">
        <SpecimenGrid>
          <SectionCard title="Linked">
            <DocumentList title="Supplier PDFs" state={{ kind: "ok", documents: [
              { id: "a", name: "INV-1042.pdf", detail: "Linked Tue 6 Oct", openHref: "#tables", downloadHref: "#tables" },
              { id: "b", name: "INV-1042-resent.pdf", detail: "Linked Wed 7 Oct", openHref: "#tables", downloadHref: "#tables" },
            ] }} />
          </SectionCard>
          <div className="flex flex-col gap-4">
            <SectionCard title="Missing"><DocumentList title="Supplier PDF" state={{ kind: "missing", reason: "No PDF linked yet." }} /></SectionCard>
            <SectionCard title="Denied"><DocumentList title="Supplier PDF" state={{ kind: "denied", what: "this invoice's PDFs" }} /></SectionCard>
          </div>
        </SpecimenGrid>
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
