"use client";

import {
  RiDownloadLine,
  RiEditLine,
  RiFileCopyLine,
  RiDeleteBinLine,
  RiInformationLine,
  RiStickyNoteAddLine,
  RiTableLine,
  RiLineChartLine,
} from "@remixicon/react";
import { useState } from "react";
import { NeedsYouList, type NeedsYouItem } from "@/components/briefing/needs-you-list";
import { NoteDialog } from "@/components/briefing/note-dialog";
import { RestOfWeek } from "@/components/briefing/rest-of-week";
import { RunOutList } from "@/components/stock/run-out-list";
import { ActionMenu } from "@/components/controls/action-menu";
import { DateRangePicker } from "@/components/controls/date-range-picker";
import { Hint } from "@/components/controls/hint";
import { SegmentedControl } from "@/components/controls/segmented-control";
import { TimeSelect } from "@/components/controls/time-select";
import { SelectControl } from "@/components/controls/select-control";
import { CollapsibleSectionCard } from "@/components/layout/collapsible-section-card";
import { SectionCard } from "@/components/layout/section-card";
import { compare, compareToBand } from "@/components/metrics/delta";
import { EmptyState } from "@/components/states/empty-state";
import { RecordSheet } from "@/components/tables/record-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { coverCheck } from "@/lib/stock/cover";
import { periodFromRange, periodLabel, periodPresets, periodRange, venueToday, weekOf } from "@/lib/url-state/period";
import { useUrlState } from "@/lib/url-state/hooks";
import { GallerySection, Specimen, SpecimenGrid } from "./gallery-section";
import { SAMPLE_REST_OF_WEEK, SAMPLE_STOCK_COVER } from "./sample-data";

const BUTTON_VARIANTS = ["default", "outline", "secondary", "ghost", "destructive", "link"] as const;
const BUTTON_SIZES = ["xs", "sm", "default", "lg"] as const;
const ICON_SIZES = ["icon-xs", "icon-sm", "icon", "icon-lg"] as const;
const BADGE_VARIANTS = ["default", "secondary", "outline", "destructive", "ghost", "link"] as const;

const VIEW_OPTIONS = [
  { value: "chart", label: "Chart", icon: RiLineChartLine },
  { value: "table", label: "Table", icon: RiTableLine },
] as const;
const GRAIN_OPTIONS = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
] as const;
const DEPARTMENTS = [
  { value: "all", label: "All departments" },
  { value: "boh", label: "BOH" },
  { value: "foh", label: "FOH" },
] as const;

function sampleNeedsYou(hrefWithState: (path: string) => string): NeedsYouItem[] {
  return [
    { id: "stock", title: "Stock variance, Bev", detail: "Kegs counted short on Sunday; draught beer 2.3% against a ±1% band.", delta: compareToBand({ actual: 2.3, band: { min: -1, max: 1 }, unit: "percent" }), href: hrefWithState("/stock") },
    { id: "labour", title: "Labour over budget, FOH", detail: "Friday and Saturday ran 14 hours over roster.", delta: compare({ actual: 31.4, reference: 30, unit: "percent", polarity: "lowerIsBetter" }), href: hrefWithState("/labour") },
    { id: "conflict", title: "Tuesday sales conflict", detail: "Lightspeed and Cooking the Books differ by $412. This changes Net sales.", href: hrefWithState("/data/conflicts") },
  ];
}

export function ListsSection() {
  const { hrefWithState } = useUrlState();
  const [notes, setNotes] = useState<Record<string, string>>({ labour: "Two functions on Saturday; extra floor staff agreed." });
  const items = sampleNeedsYou(hrefWithState).map(item => ({ ...item, note: notes[item.id] }));
  return (
    <GallerySection id="lists" title="Lists" description="NeedsYouList (Open and Add a note, with NoteDialog; notes are optional; past its limit, and N more expands in place with ?needs=all), its empty state, RestOfWeek (labour column only when rostered hours are given), and RunOutList (the all-clear only when every item was checked; a missing stocktake or forecast is named and unchecked items are listed).">
      <Specimen label="NeedsYouList">
        <SectionCard title="Needs you">
          <NeedsYouList items={items} onSaveNote={(id, note) => setNotes(current => ({ ...current, [id]: note }))} />
        </SectionCard>
      </Specimen>
      <SpecimenGrid>
        <Specimen label="NeedsYouList · empty">
          <SectionCard title="Needs you"><NeedsYouList items={[]} onSaveNote={() => undefined} /></SectionCard>
        </Specimen>
        <Specimen label="RestOfWeek · Sunday bookings missing">
          <SectionCard title="Rest of the week" flush><RestOfWeek days={SAMPLE_REST_OF_WEEK} /></SectionCard>
        </Specimen>
        <Specimen label="RestOfWeek · booked covers only, labour not yet available">
          <SectionCard title="Rest of the week" flush>
            <RestOfWeek days={SAMPLE_REST_OF_WEEK.map(({ day, bookings, bookingsLastYear }) => ({ day, bookings, bookingsLastYear }))} />
          </SectionCard>
        </Specimen>
        <Specimen label="RunOutList · some short, one item couldn't be checked">
          <SectionCard title="May run out"><RunOutList check={coverCheck(SAMPLE_STOCK_COVER)} days={7} /></SectionCard>
        </Specimen>
        <Specimen label="RunOutList · no complete stocktake">
          <SectionCard title="May run out"><RunOutList check={coverCheck({ ...SAMPLE_STOCK_COVER, stocktakeId: null, stocktakeDate: null, items: SAMPLE_STOCK_COVER.items.map(item => ({ ...item, onHandTodayPacks: null, firstShortfallDate: null, status: "NO_COUNT" as const })) })} days={7} /></SectionCard>
        </Specimen>
        <Specimen label="RunOutList · no usage forecast">
          <SectionCard title="May run out"><RunOutList check={coverCheck({ ...SAMPLE_STOCK_COVER, modelVersion: null, items: SAMPLE_STOCK_COVER.items.map(item => ({ ...item, firstShortfallDate: null, status: item.status === "NO_COUNT" ? "NO_COUNT" as const : "NO_FORECAST" as const })) })} days={7} /></SectionCard>
        </Specimen>
        <Specimen label="RunOutList · every item checked and covered">
          <SectionCard title="May run out"><RunOutList check={{ short: [], unchecked: [], missing: [], allClear: true }} days={7} /></SectionCard>
        </Specimen>
        <Specimen label="NeedsYouList · more than the limit, no notes yet · and N more expands (?needs=all)">
          <SectionCard title="Needs you">
            <NeedsYouList limit={2} items={sampleNeedsYou(hrefWithState)} />
          </SectionCard>
        </Specimen>
      </SpecimenGrid>
    </GallerySection>
  );
}

function SamplePeriodPicker() {
  const today = venueToday();
  const [period, setPeriod] = useState(() => weekOf(today));
  return (
    <DateRangePicker ariaLabel="Sample period" label={periodLabel(period, today)} value={periodRange(period)}
      presets={periodPresets(today).map(preset => ({ label: preset.label, range: periodRange(preset.period) }))}
      onChange={range => setPeriod(periodFromRange(range) as ReturnType<typeof weekOf>)} />
  );
}

export function ActionsSection() {
  const [view, setView] = useState<"chart" | "table">("chart");
  const [grain, setGrain] = useState<"day" | "week" | "month">("week");
  const [department, setDepartment] = useState<"all" | "boh" | "foh">("all");
  const [opensAt, setOpensAt] = useState("12:00");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  return (
    <GallerySection id="actions" title="Actions and controls"
      description="Stock primitives used directly (Button, Badge, Tabs, Input, Switch, Checkbox) and Goldy's controls: SegmentedControl, SelectControl, TimeSelect, DateRangePicker, Hint, ActionMenu, RecordSheet, NoteDialog, EmptyState.">
      <Specimen label="Button · every variant × size">
        <div className="flex flex-col gap-3 overflow-x-auto">
          {BUTTON_VARIANTS.map(variant => (
            <div key={variant} className="flex flex-wrap items-center gap-2">
              {BUTTON_SIZES.map(size => (
                <Button key={size} variant={variant} size={size}>
                  <RiDownloadLine data-icon="inline-start" />
                  {variant === "default" ? "Download report" : `${variant} ${size}`}
                </Button>
              ))}
              {ICON_SIZES.map(size => (
                <Button key={size} variant={variant} size={size} aria-label={`Edit, ${variant} ${size}`}><RiEditLine /></Button>
              ))}
              <Button variant={variant} disabled>Disabled</Button>
            </div>
          ))}
        </div>
      </Specimen>
      <SpecimenGrid>
        <Specimen label="Badge · stock variants">
          <div className="flex flex-wrap gap-2">{BADGE_VARIANTS.map(variant => <Badge key={variant} variant={variant}>{variant}</Badge>)}</div>
        </Specimen>
        <Specimen label="SegmentedControl · sm, default, lg">
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl ariaLabel="Grain, small" size="sm" options={GRAIN_OPTIONS} value={grain} onValueChange={setGrain} />
            <SegmentedControl ariaLabel="Grain" options={GRAIN_OPTIONS} value={grain} onValueChange={setGrain} />
            <SegmentedControl ariaLabel="View" size="lg" options={VIEW_OPTIONS} value={view} onValueChange={setView} />
          </div>
        </Specimen>
        <Specimen label="Tabs · default and line">
          <div className="flex flex-col gap-3">
            <Tabs defaultValue="targets">
              <TabsList>
                <TabsTrigger value="targets">Targets</TabsTrigger>
                <TabsTrigger value="scenarios">Scenarios</TabsTrigger>
                <TabsTrigger value="forecast">Forecast</TabsTrigger>
              </TabsList>
              <TabsContent value="targets" className="pt-2 text-sm text-muted-foreground">Weekly targets for FY27.</TabsContent>
              <TabsContent value="scenarios" className="pt-2 text-sm text-muted-foreground">Two saved scenarios.</TabsContent>
              <TabsContent value="forecast" className="pt-2 text-sm text-muted-foreground">Forecast to 30 June.</TabsContent>
            </Tabs>
            <Tabs defaultValue="food">
              <TabsList variant="line">
                <TabsTrigger value="food">Food</TabsTrigger>
                <TabsTrigger value="bev">Bev</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </Specimen>
        <Specimen label="SelectControl · default and sm with hidden label">
          <div className="flex flex-wrap items-end gap-4">
            <SelectControl id="sample-department" label="Department" options={DEPARTMENTS} value={department} onValueChange={setDepartment}
              description="Filters the labour table." />
            <SelectControl id="sample-department-sm" label="Department" hideLabel size="sm" options={DEPARTMENTS} value={department} onValueChange={setDepartment} />
          </div>
        </Specimen>
        <Specimen label="TimeSelect · 15-minute steps, keeps a saved time between steps">
          <div className="flex flex-wrap gap-4">
            <TimeSelect name="sample-opens" label="Opens" value={opensAt} onValueChange={setOpensAt} className="w-36" />
            <TimeSelect name="sample-closes" label="Closes" value="01:20" onValueChange={() => undefined} className="w-36" />
          </div>
        </Specimen>
        <Specimen label="CollapsibleSectionCard · collapsed by default">
          <CollapsibleSectionCard title="Venue" summary="Address and opening hours">
            <p className="text-sm">Rarely changed settings sit here, folded away.</p>
          </CollapsibleSectionCard>
        </Specimen>
        <Specimen label="DateRangePicker · local sample state, venue calendar presets">
          <SamplePeriodPicker />
        </Specimen>
        <Specimen label="Hint (tooltip) · ActionMenu (dropdown)">
          <div className="flex flex-wrap items-center gap-2">
            <Hint content="Target split by last year's day-of-week shape">
              <Button variant="ghost" size="icon-sm" aria-label="How the target to date is worked out"><RiInformationLine /></Button>
            </Hint>
            <Hint content="Exports this week to date" side="bottom">
              <Button variant="outline" size="sm"><RiDownloadLine data-icon="inline-start" />Download</Button>
            </Hint>
            <ActionMenu label="Row actions" actions={[
              { label: "Add a note", icon: RiStickyNoteAddLine, onSelect: () => setDialogOpen(true) },
              { label: "Copy link", icon: RiFileCopyLine, onSelect: () => undefined },
              { label: "Remove target", icon: RiDeleteBinLine, onSelect: () => undefined, destructive: true },
            ]} />
            <ActionMenu label="Export" display="button" actions={[
              { label: "PDF report", onSelect: () => undefined },
              { label: "CSV of rows", onSelect: () => undefined },
            ]} />
          </div>
        </Specimen>
        <Specimen label="RecordSheet · NoteDialog">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setSheetOpen(true)}>Open a record sheet</Button>
            <Button variant="outline" onClick={() => setDialogOpen(true)}>Open the note dialog</Button>
          </div>
          <RecordSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Invoice 48213" description="Carlton & United Breweries, 14 Dec"
            fields={[
              { label: "Category", value: "Beer, draught" },
              { label: "Amount", value: "$4,812.60" },
              { label: "Source", value: "Cooking the Books" },
            ]} />
          <NoteDialog open={dialogOpen} onOpenChange={setDialogOpen} subject="Labour over budget, FOH" onSave={() => undefined} />
        </Specimen>
      </SpecimenGrid>
      <SpecimenGrid>
        <Specimen label="Form fields · Input, Textarea, Switch, Checkbox, error">
          <FieldGroup className="max-w-md">
            <Field>
              <FieldLabel htmlFor="sample-target">Weekly sales target</FieldLabel>
              <Input id="sample-target" inputMode="decimal" defaultValue="105,000" />
              <FieldDescription>Applies to the week of 15 December.</FieldDescription>
            </Field>
            <Field data-invalid>
              <FieldLabel htmlFor="sample-band">Cash variance band</FieldLabel>
              <Input id="sample-band" aria-invalid defaultValue="-50 to abc" />
              <FieldError>Enter two amounts, such as −50 to 50.</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="sample-reason">Reason</FieldLabel>
              <Textarea id="sample-reason" placeholder="Why this target changed" />
            </Field>
            <Field orientation="horizontal">
              <Switch id="sample-switch" defaultChecked />
              <FieldLabel htmlFor="sample-switch" className="font-normal">Include notes in the report</FieldLabel>
            </Field>
            <Field orientation="horizontal">
              <Checkbox id="sample-check" />
              <FieldLabel htmlFor="sample-check" className="font-normal">Apply to the rest of the financial year</FieldLabel>
            </Field>
          </FieldGroup>
        </Specimen>
        <div className="flex flex-col gap-4">
          <Specimen label="EmptyState">
            <SectionCard title="Notes this week">
              <EmptyState message="No notes yet">
                <Button variant="outline" size="sm" onClick={() => setDialogOpen(true)}>Add a note</Button>
              </EmptyState>
            </SectionCard>
          </Specimen>
          <Specimen label="Skeleton · tile, chart, rows">
            <div className="flex flex-col gap-3" aria-hidden>
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
              {[0, 1, 2].map(row => <Skeleton key={row} className="h-6 w-full" />)}
            </div>
          </Specimen>
        </div>
      </SpecimenGrid>
    </GallerySection>
  );
}
