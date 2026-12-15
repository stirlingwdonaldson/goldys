"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { useQuery } from "@tanstack/react-query";
import { useApi } from "@/lib/demo-mode";
import type { StocktakeHeader, StocktakeLine } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OptionSelect } from "@/components/ui/option-select";
import { StatCard } from "@/components/data-display/stat-card";
import { DataQualifications } from "@/components/data-display/data-qualifications";
import { QueryRegion } from "@/components/states/query-region";
import { EmptyState } from "@/components/states/empty-state";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { currencyColumn, numberColumn } from "@/components/data-table/columns";
import { EMPTY, formatCurrency, formatDay, formatNumber } from "@/lib/format";
import { assessStocktakes, compareStocktakes, missingHint, NO_AREA, stocktakeAreas, type AreaSummary, type CountChange, type CountChangeStatus } from "@/lib/inventory/stock-wastage";
import { CompletenessBadge, CoverageBadge, LockBadge, previousStocktake, stocktakeName } from "./stocktake-explorer";

const VIEWS = [
  { value: "changes", label: "Changes" },
  { value: "areas", label: "By area" },
  { value: "lines", label: "All lines" },
] as const;
type View = (typeof VIEWS)[number]["value"];

const STATUS: Record<CountChangeStatus, { label: string; variant: "info" | "missing" | "conflict" | "outline" | "neutral" }> = {
  CHANGED: { label: "Changed", variant: "info" },
  UNCHANGED: { label: "Same", variant: "outline" },
  NEW: { label: "Not in earlier count", variant: "info" },
  NOT_COUNTED: { label: "Not counted this time", variant: "missing" },
  UNIT_CHANGED: { label: "Unit changed", variant: "conflict" },
  NO_IDENTITY: { label: "No stock code", variant: "missing" },
};

const STATUS_FILTERS = [
  { value: "differences", label: "Everything that differs" },
  { value: "all", label: "All items" },
  ...Object.entries(STATUS).map(([value, { label }]) => ({ value, label })),
];

function signed(v: number | null, format: (n: number) => string) {
  return v === null ? EMPTY : `${v > 0 ? "+" : ""}${format(v)}`;
}

function quantity(v: number | null, unit: string | null) {
  return v === null ? EMPTY : `${formatNumber(v, 3)}${unit ? ` ${unit}` : ""}`;
}

export function StocktakeDetail({ stocktake, all, compareId, onCompareChange }: {
  stocktake: StocktakeHeader;
  all: StocktakeHeader[];
  compareId: number | null;
  onCompareChange: (id: number | null) => void;
}) {
  const api = useApi();
  const [view, setView] = useState<View>("changes");
  const assessment = assessStocktakes(all);
  const fallback = previousStocktake(all, stocktake, assessment);
  const compareWith = compareId === null ? fallback : all.find(s => s.stocktakeId === compareId && s.stocktakeId !== stocktake.stocktakeId) ?? fallback;
  const current = useQuery({ queryKey: ["getStocktakeLines", stocktake.stocktakeId], queryFn: ({ signal }) => api.getStocktakeLines(stocktake.stocktakeId, { signal }) });
  const previous = useQuery({ queryKey: ["getStocktakeLines", compareWith?.stocktakeId], enabled: compareWith !== null,
    queryFn: ({ signal }) => api.getStocktakeLines(compareWith!.stocktakeId, { signal }) });
  const options = all.filter(s => s.stocktakeId !== stocktake.stocktakeId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.stocktakeId - a.stocktakeId)
    .map(s => ({ value: String(s.stocktakeId), label: `${formatDay(s.date)} · ${stocktakeName(s)}${assessment.get(s.stocktakeId)?.complete ? "" : " (looks incomplete)"}` }));

  return <div className="flex flex-col gap-4 p-4">
    <div className="space-y-2 text-sm"><p className="text-muted-foreground">Compare missing counts and values with Cooking the Books. Correct the source count there, then refresh collection to bring the evidence into Goldy’s.</p><Button asChild variant="outline"><Link href="/data-health#invoice-recovery">Refresh stocktake collection</Link></Button></div>
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <CompletenessBadge assessment={assessment.get(stocktake.stocktakeId)} /><CoverageBadge partial={stocktake.partial} /><LockBadge locked={stocktake.locked} />
      {stocktake.outletName ? <span className="text-muted-foreground">{stocktake.outletName}</span> : null}
    </div>
    <div className="grid gap-4 sm:grid-cols-3">
      <StatCard label="Counted value" value={formatCurrency(stocktake.knownLineValue)}
        hint={missingHint(stocktake.linesWithoutValue, "value")} />
      <StatCard label="CTB total" value={formatCurrency(stocktake.sourceTotalValue)}
        hint={stocktake.sourceTotalValue === null ? "Not reported by the source" : stocktake.knownLineValue !== null && Math.abs(stocktake.sourceTotalValue - stocktake.knownLineValue) >= 0.01 ? `Differs from counted lines by ${formatCurrency(stocktake.sourceTotalValue - stocktake.knownLineValue)}` : "Matches the counted lines"} />
      <StatCard label="Lines counted" value={formatNumber(stocktake.lineCount)} hint={`${stocktake.areaCount} areas`} />
    </div>

    <Tabs value={view} onValueChange={value => setView(value as View)}>
      <TabsList aria-label="Stocktake view">{VIEWS.map(v => <TabsTrigger key={v.value} value={v.value}>{v.label}</TabsTrigger>)}</TabsList>
    </Tabs>

    <QueryRegion query={current} subject="count lines">
      {current.data ? <DataQualifications label="Count lines" notices={current.data.notices}>
        {current.data.lines.length === 0
          ? <EmptyState title="No count lines" description="This stocktake has a header but no count lines have been collected for it." />
          : view === "areas" ? <AreaTable rows={stocktakeAreas(current.data.lines)} />
          : view === "lines" ? <CountLineTable lines={current.data.lines} />
          : <>
            <OptionSelect label="Compare with" className="w-80" value={compareWith ? String(compareWith.stocktakeId) : ""}
              options={options} onChange={value => onCompareChange(Number(value))} />
            {compareWith === null
              ? <EmptyState title="Nothing to compare with" description="There is no other stocktake in the selected range. Widen the range on the page to compare with an earlier count." />
              : <QueryRegion query={previous} subject="earlier count lines">
                {previous.data ? <ChangeTable rows={compareStocktakes(current.data.lines, previous.data.lines)} against={compareWith} againstComplete={assessment.get(compareWith.stocktakeId)?.complete === true} /> : null}
              </QueryRegion>}
          </>}
      </DataQualifications> : null}
    </QueryRegion>
  </div>;
}

function ChangeTable({ rows, against, againstComplete }: { rows: CountChange[]; against: StocktakeHeader; againstComplete: boolean }) {
  const [filter, setFilter] = useState("differences");
  const visible = rows.filter(r => filter === "all" || (filter === "differences" ? r.status !== "UNCHANGED" : r.status === filter));
  const counts = rows.reduce<Partial<Record<CountChangeStatus, number>>>((c, r) => ({ ...c, [r.status]: (c[r.status] ?? 0) + 1 }), {});
  const columns: ColumnDef<CountChange>[] = [
    { id: "item", accessorFn: r => `${r.productName} ${r.stockCode ?? ""}`, header: ({ column }) => <DataTableColumnHeader column={column} title="Item" />, meta: { title: "Item" }, enableHiding: false,
      cell: ({ row: { original: r } }) => <div className="flex flex-col"><span>{r.productName}</span><span className="text-xs text-muted-foreground">{r.stockCode ?? "No stock code"} · {r.areas.join(", ")}</span></div> },
    { id: "previous", accessorFn: r => r.previousQuantity, header: "Before", meta: { title: "Before", align: "right" },
      cell: ({ row: { original: r } }) => <span className="tabular-nums">{quantity(r.previousQuantity, r.unit)}</span> },
    { id: "current", accessorFn: r => r.currentQuantity, header: "Now", meta: { title: "Now", align: "right" },
      cell: ({ row: { original: r } }) => <span className="tabular-nums">{quantity(r.currentQuantity, r.unit)}</span> },
    { id: "quantityChange", accessorFn: r => r.quantityChange, header: ({ column }) => <DataTableColumnHeader column={column} title="Change" />, meta: { title: "Change", align: "right" },
      cell: ({ row: { original: r } }) => <span className="tabular-nums">{signed(r.quantityChange, n => formatNumber(n, 3))}</span> },
    { id: "valueChange", accessorFn: r => r.valueChange, header: ({ column }) => <DataTableColumnHeader column={column} title="Value change" />, meta: { title: "Value change", align: "right" },
      cell: ({ row: { original: r } }) => <span className="tabular-nums">{signed(r.valueChange, n => formatCurrency(n))}</span> },
    { id: "status", accessorFn: r => STATUS[r.status].label, header: "Status", meta: { title: "Status" },
      cell: ({ row: { original: r } }) => <Badge variant={STATUS[r.status].variant}>{STATUS[r.status].label}</Badge> },
  ];
  return <div className="flex flex-col gap-3">
    <p className="text-sm text-muted-foreground">
      Against {formatDay(against.date)} ({stocktakeName(against)}). Items are matched by CTB stock id or code and unit, never by name; an item counted in several areas is added up per unit.
      {againstComplete ? "" : " The earlier count looks incomplete, so items it missed show as not in the earlier count and value changes may be overstated."}
    </p>
    <div className="flex flex-wrap gap-2 text-sm">
      {(Object.keys(STATUS) as CountChangeStatus[]).filter(s => counts[s]).map(s => <Badge key={s} variant={STATUS[s].variant}>{STATUS[s].label}: {counts[s]}</Badge>)}
    </div>
    <OptionSelect label="Show" className="w-64" value={filter} options={STATUS_FILTERS} onChange={setFilter} />
    <DataTable key={filter} columns={columns} data={visible} getRowId={r => r.key} filterColumn="item" filterPlaceholder="Filter by item or code"
      emptyMessage={filter === "differences" ? "Every matched item has the same count." : "No items in this group."} />
  </div>;
}

function AreaTable({ rows }: { rows: AreaSummary[] }) {
  const columns: ColumnDef<AreaSummary>[] = [
    { id: "area", accessorFn: r => r.area, header: "Area", meta: { title: "Area" }, enableHiding: false,
      cell: ({ row }) => <span className={row.original.area === NO_AREA ? "text-muted-foreground" : undefined}>{row.original.area}</span> },
    numberColumn("lines", "Lines", r => r.lines),
    currencyColumn("value", "Counted value", r => r.value),
    numberColumn("missingValue", "Lines without value", r => r.missingValue),
  ];
  return <DataTable columns={columns} data={rows} getRowId={r => r.area} pageSize={false} initialSorting={[{ id: "value", desc: true }]} />;
}

function CountLineTable({ lines }: { lines: StocktakeLine[] }) {
  const columns: ColumnDef<StocktakeLine>[] = [
    { id: "area", accessorFn: r => r.area?.trim() || NO_AREA, header: ({ column }) => <DataTableColumnHeader column={column} title="Area" />, meta: { title: "Area" } },
    { id: "item", accessorFn: r => `${r.productName} ${r.stockCode ?? ""}`, header: ({ column }) => <DataTableColumnHeader column={column} title="Item" />, meta: { title: "Item" }, enableHiding: false,
      cell: ({ row: { original: r } }) => <div className="flex flex-col"><span>{r.productName}</span><span className="text-xs text-muted-foreground">{r.stockCode ?? "No stock code"}</span></div> },
    { id: "quantity", accessorFn: r => r.quantity, header: "Count", meta: { title: "Count", align: "right" },
      cell: ({ row: { original: r } }) => <span className="tabular-nums">{quantity(r.quantity, r.unit)}</span> },
    currencyColumn("unitCost", "Unit cost", r => r.unitCost),
    currencyColumn("lineValue", "Value", r => r.lineValue),
    { id: "supplier", accessorFn: r => r.supplierName ?? EMPTY, header: "Supplier", meta: { title: "Supplier" } },
  ];
  return <DataTable columns={columns} data={lines} getRowId={r => r.sourceRecordRef} filterColumn="item" filterPlaceholder="Filter by item or code" />;
}
