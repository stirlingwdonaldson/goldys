"use client";

import type { ColumnDef } from "@tanstack/react-table";
import type { WastageLine } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatCard, type StatDelta } from "@/components/data-display/stat-card";
import { Section } from "@/components/layout/section";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { currencyColumn, dateColumn, numberColumn } from "@/components/data-table/columns";
import { BarChartWidgetView } from "@/components/widgets/bar-chart-widget";
import type { BarChartWidget } from "@/components/widgets/types";
import { EMPTY, formatCurrency, formatDay, formatNumber, formatPercent } from "@/lib/format";
import {
  groupWastage, missingHint, NO_REASON, SALES_NATURE_LABEL, sumKnown, wastageByWeek, wastageRecords,
  type WasteGroup, type WasteGrouping, type WasteRecord,
} from "@/lib/inventory/stock-wastage";

export const WASTAGE_VIEWS = [
  { value: "items", label: "By item" },
  { value: "reasons", label: "By reason" },
  { value: "weeks", label: "By week" },
  { value: "types", label: "Food and drinks" },
  { value: "records", label: "Records" },
  { value: "lines", label: "All lines" },
] as const;
export type WastageView = (typeof WASTAGE_VIEWS)[number]["value"];
export function isWastageView(value: string | null): value is WastageView {
  return WASTAGE_VIEWS.some(v => v.value === value);
}

const GROUPING: Partial<Record<WastageView, WasteGrouping>> = { items: "item", reasons: "reason", types: "type" };

export interface WastageItemRef { name: string; unit: string | null }

export function quantityLabel(quantity: number | null, unit: string | null) {
  if (quantity === null) return "Mixed units";
  return `${formatNumber(quantity, 3)} ${unit ?? "(no unit)"}`;
}


/** The same number of days immediately before `from`, for the period comparison. */
export function previousRange(from: string, to: string) {
  const day = 86_400_000;
  const start = Date.parse(`${from}T00:00:00Z`);
  const length = Math.round((Date.parse(`${to}T00:00:00Z`) - start) / day) + 1;
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  return { from: iso(start - length * day), to: iso(start - day), days: length };
}

/** Waste value against the previous period, in words; none when either side has no costed waste. */
export function wasteDelta(current: number | null, previous: number | null, days: number): StatDelta | undefined {
  if (current === null || previous === null || previous <= 0) return undefined;
  const change = (current - previous) / previous;
  const period = `the previous ${days} ${days === 1 ? "day" : "days"}`;
  if (Math.abs(change) < 0.005) return { label: `Same as ${period}`, direction: "flat", tone: "neutral" };
  return { label: `${change > 0 ? "Up" : "Down"} ${formatPercent(Math.abs(change))} on ${period}`, direction: change > 0 ? "up" : "down", tone: change > 0 ? "bad" : "good" };
}

export function WastageExplorer({ lines, previous, from, to, view, onViewChange, onOpenItem, onOpenRecord }: {
  lines: WastageLine[];
  /** Lines from the previous period of the same length, when loaded. */
  previous?: WastageLine[] | null;
  from: string;
  to: string;
  view: WastageView;
  onViewChange: (view: WastageView) => void;
  onOpenItem: (item: WastageItemRef) => void;
  onOpenRecord: (recordId: number) => void;
}) {
  const total = sumKnown(lines.map(l => l.lineValue));
  const records = wastageRecords(lines);
  const items = groupWastage(lines, "item");
  const reasons = groupWastage(lines, "reason");
  const weeks = wastageByWeek(lines, from, to);
  const recordedWeeks = weeks.filter(w => w.lines > 0);
  const chart: BarChartWidget = {
    schemaVersion: 2, id: "wastage-by-week", type: "bar-chart", title: "Waste value by week",
    description: `Weeks start Monday. ${recordedWeeks.length} of ${weeks.length} weeks have waste recorded; an empty week means nothing was recorded, not that nothing was wasted.`,
    yFormat: "currency",
    series: [{ key: "value", label: "Waste value", points: weeks.map(w => ({ x: w.week, y: w.value })) }],
  };
  const topItem = items.find(i => i.value !== null);
  const topReason = reasons.find(r => r.value !== null);
  const delta = previous ? wasteDelta(total.value, sumKnown(previous.map(l => l.lineValue)).value, previousRange(from, to).days) : undefined;

  return <div className="flex flex-col gap-8">
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Waste value" value={formatCurrency(total.value)} delta={delta} hint={missingHint(total.missing, "cost")} />
      <StatCard label="Main reason" value={topReason?.label ?? EMPTY}
        hint={topReason ? `${formatCurrency(topReason.value)}, ${formatPercent(topReason.share)} of waste value` : "No costed waste"} />
      <StatCard label="Costliest item" value={topItem?.label ?? EMPTY}
        hint={topItem ? `${formatCurrency(topItem.value)}, ${formatPercent(topItem.share)} of waste value, wasted ${topItem.lines} ${topItem.lines === 1 ? "time" : "times"}` : "No costed waste"} />
      <StatCard label="Wastage records" value={formatNumber(records.length)} hint={`${formatNumber(lines.length)} lines across ${recordedWeeks.length} ${recordedWeeks.length === 1 ? "week" : "weeks"}`} />
    </div>

    <Section card title={topReason ? `${topReason.label} was the main reason, ${formatPercent(topReason.share)} of waste value` : "Waste value by reason"}
      description="Each reason as recorded in Cooking the Books, largest first.">
      <WasteReasonBars reasons={reasons} />
    </Section>

    <Tabs value={view} onValueChange={value => { if (isWastageView(value)) onViewChange(value); }}>
      <TabsList aria-label="Wastage view">
        {WASTAGE_VIEWS.map(v => <TabsTrigger key={v.value} value={v.value}>{v.label}</TabsTrigger>)}
      </TabsList>
    </Tabs>

    {GROUPING[view] ? <GroupTable key={view} rows={groupWastage(lines, GROUPING[view]!)} by={GROUPING[view]!} onOpenItem={onOpenItem} /> : null}
    {view === "weeks" ? recordedWeeks.length > 0 ? <BarChartWidgetView widget={chart} /> : <p className="text-sm text-text-secondary">No week in this range has waste recorded.</p> : null}
    {view === "records" ? <RecordTable rows={records} onOpenRecord={onOpenRecord} /> : null}
    {view === "lines" ? <WastageLineTable lines={lines} onOpenRecord={onOpenRecord} onOpenItem={onOpenItem} /> : null}
  </div>;
}

/** Ranked bars of waste value by reason; reasons without a cost stay listed with a dash. */
export function WasteReasonBars({ reasons, limit = 6 }: { reasons: WasteGroup[]; limit?: number }) {
  const shown = reasons.slice(0, limit);
  const rest = reasons.length - shown.length;
  return <div className="flex flex-col gap-4">
    <ul className="flex flex-col gap-4">
      {shown.map(r => <li key={r.key} className="grid grid-cols-[minmax(8rem,14rem)_1fr_10rem] items-center gap-4 text-sm">
        <span className={r.label === NO_REASON ? "text-text-secondary" : "text-text-primary"}>{r.label}</span>
        <span className="h-2 overflow-hidden rounded-full bg-background-tertiary-default" aria-hidden="true">
          <span className="block h-full rounded-full bg-chart-1" style={{ width: `${Math.max(0, Math.min(1, r.share ?? 0)) * 100}%` }} />
        </span>
        <span className="whitespace-nowrap text-right tabular-nums">{formatCurrency(r.value)} <span className="text-text-secondary">({formatPercent(r.share)})</span></span>
      </li>)}
    </ul>
    {rest > 0 ? <p className="text-sm text-text-secondary">{rest} more {rest === 1 ? "reason" : "reasons"} in the By reason tab.</p> : null}
  </div>;
}

function itemRef(row: WasteGroup): WastageItemRef {
  return { name: row.label, unit: row.unit };
}

function GroupTable({ rows, by, onOpenItem }: { rows: WasteGroup[]; by: WasteGrouping; onOpenItem: (item: WastageItemRef) => void }) {
  const title = by === "item" ? "Item" : by === "reason" ? "Reason" : "Type";
  const columns: ColumnDef<WasteGroup>[] = [
    {
      id: "label", accessorFn: r => r.label, enableHiding: false, meta: { title },
      header: ({ column }) => <DataTableColumnHeader column={column} title={title} />,
      cell: ({ row: { original: r } }) => by === "item"
        ? <Button variant="link" className="h-auto p-0 text-left" aria-label={`View waste history for ${r.label}${r.unit ? ` in ${r.unit}` : ""}`} onClick={() => onOpenItem(itemRef(r))}>{r.label}</Button>
        : <span className={r.label === NO_REASON || r.label === SALES_NATURE_LABEL.UNKNOWN ? "text-muted-foreground" : undefined}>{r.label}</span>,
    },
    currencyColumn("value", "Value", r => r.value),
    { id: "share", accessorFn: r => r.share, header: ({ column }) => <DataTableColumnHeader column={column} title="Share" />, meta: { title: "Share", align: "right" },
      cell: ({ row }) => <span className="tabular-nums">{formatPercent(row.original.share)}</span> },
    numberColumn("lines", "Times wasted", r => r.lines),
    ...(by === "item" ? [{ id: "quantity", header: "Quantity", meta: { title: "Quantity", align: "right" as const },
      cell: ({ row }: { row: { original: WasteGroup } }) => <span className="tabular-nums">{quantityLabel(row.original.quantity, row.original.unit)}</span> }] : []),
    numberColumn("missingValue", "Without cost", r => r.missingValue),
    dateColumn("lastDate", "Last wasted"),
  ];
  return <DataTable columns={columns} data={rows} getRowId={r => r.key}
    filterColumn="label" filterPlaceholder={`Filter ${title.toLowerCase()}s`}
    initialSorting={[{ id: "value", desc: true }]}
    onRowClick={by === "item" ? r => onOpenItem(itemRef(r)) : undefined}
    emptyMessage="No waste recorded in this range." />;
}

function RecordTable({ rows, onOpenRecord }: { rows: WasteRecord[]; onOpenRecord: (id: number) => void }) {
  const columns: ColumnDef<WasteRecord>[] = [
    dateColumn("date"),
    { id: "record", accessorFn: r => String(r.recordId), header: "Record", meta: { title: "Record" }, enableHiding: false,
      cell: ({ row: { original: r } }) => <Button variant="link" className="h-auto p-0" aria-label={`View wastage record ${r.recordId}`} onClick={() => onOpenRecord(r.recordId)}>#{r.recordId}</Button> },
    { id: "items", accessorFn: r => r.items.join(", "), header: "Items", meta: { title: "Items" },
      cell: ({ row: { original: r } }) => <span>{r.items.slice(0, 3).join(", ")}{r.items.length > 3 ? ` +${r.items.length - 3} more` : ""}</span> },
    { id: "reasons", accessorFn: r => r.reasons.join(", "), header: "Reasons", meta: { title: "Reasons" } },
    numberColumn("lines", "Lines", r => r.lines),
    currencyColumn("value", "Value", r => r.value),
    numberColumn("missingValue", "Without cost", r => r.missingValue),
  ];
  return <DataTable columns={columns} data={rows} getRowId={r => String(r.recordId)}
    filterColumn="items" filterPlaceholder="Filter by item"
    onRowClick={r => onOpenRecord(r.recordId)} emptyMessage="No wastage records in this range." />;
}

export function WastageLineTable({ lines, onOpenRecord, onOpenItem, showRecord = true }: {
  lines: WastageLine[]; onOpenRecord?: (id: number) => void; onOpenItem?: (item: WastageItemRef) => void; showRecord?: boolean;
}) {
  const columns: ColumnDef<WastageLine>[] = [
    dateColumn("date"),
    { id: "product", accessorFn: r => r.productName, header: ({ column }) => <DataTableColumnHeader column={column} title="Item" />, meta: { title: "Item" }, enableHiding: false,
      cell: ({ row: { original: r } }) => onOpenItem
        ? <Button variant="link" className="h-auto p-0 text-left" aria-label={`View waste history for ${r.productName}${r.unit ? ` in ${r.unit}` : ""}`} onClick={() => onOpenItem({ name: r.productName, unit: r.unit })}>{r.productName}</Button>
        : r.productName },
    { id: "quantity", accessorFn: r => r.quantity, header: "Quantity", meta: { title: "Quantity", align: "right" },
      cell: ({ row: { original: r } }) => <span className="tabular-nums">{quantityLabel(r.quantity, r.unit)}{r.unitSize ? ` (${r.unitSize})` : ""}</span> },
    currencyColumn("unitCost", "Unit cost", r => r.unitCost),
    currencyColumn("lineValue", "Value", r => r.lineValue),
    { id: "reason", accessorFn: r => r.reason?.trim() || NO_REASON, header: "Reason", meta: { title: "Reason" } },
    { id: "type", accessorFn: r => SALES_NATURE_LABEL[r.salesNature], header: "Type", meta: { title: "Type" } },
    { id: "supplier", accessorFn: r => r.supplierName ?? EMPTY, header: "Supplier", meta: { title: "Supplier" } },
    ...(showRecord && onOpenRecord ? [{ id: "record", accessorFn: (r: WastageLine) => String(r.wastageRecordId), header: "Record", meta: { title: "Record" },
      cell: ({ row: { original: r } }: { row: { original: WastageLine } }) => <Button variant="link" className="h-auto p-0" aria-label={`View wastage record ${r.wastageRecordId}`} onClick={() => onOpenRecord(r.wastageRecordId)}>#{r.wastageRecordId}</Button> }] : []),
  ];
  return <DataTable columns={columns} data={lines} getRowId={r => `${r.sourceSystem}:${r.sourceRecordRef}`}
    filterColumn="product" filterPlaceholder="Filter by item" emptyMessage="No waste lines." />;
}

export function wastageSummaryLine(lines: WastageLine[]) {
  const sum = sumKnown(lines.map(l => l.lineValue));
  const first = lines.reduce<string | null>((d, l) => (d === null || l.date < d ? l.date : d), null);
  const last = lines.reduce<string | null>((d, l) => (d === null || l.date > d ? l.date : d), null);
  return { value: sum.value, missing: sum.missing, first: first ? formatDay(first) : EMPTY, last: last ? formatDay(last) : EMPTY };
}
