"use client";

import { MissingValue } from "@/components/states/missing-value";
import { StatusBadge } from "@/components/states/status-badge";
import { DataTable, type Column, type ServerPagination } from "@/components/tables/data-table";
import type { InvoiceSummary, RecipeCosting, SalesNature, StockCoverItem, StocktakeLine, WastageLine } from "@/lib/api/types";
import { formatValue, type Unit } from "@/lib/format";
import { reasonOf, type CountedStocktake, type ItemChange, type StockRow, type WastageGroupKind, type WastageRecord } from "@/lib/stock/stock";
import { useSaleSearch, useServerRecord } from "@/lib/url-state/hooks";
import { dayLabel, formatDay } from "@/lib/url-state/period";

const amountOf = new Intl.NumberFormat("en-AU", { maximumFractionDigits: 2 });

export function quantity(value: number | null, unit: string | null) {
  return value === null ? <MissingValue reason="No quantity counted" /> : `${amountOf.format(value)}${unit ? `\u00a0${unit}` : ""}`;
}

export function signedMoney(value: number | null, reason = "Needs a value on both counts") {
  if (value === null) return <MissingValue reason={reason} />;
  return `${value >= 0 ? "+" : "−"}${formatValue(Math.abs(value), "currency", { cents: true })}`;
}

export function figure(value: number | null | undefined, unit: Unit, reason?: string, cents = false) {
  return value == null ? <MissingValue reason={reason} /> : formatValue(value, unit, { cents });
}

function rowColumns(grain: "day" | "week"): Column<StockRow>[] {
  return [
    { id: "key", header: grain === "day" ? "Day" : "Week of", value: row => row.key, cell: row => grain === "day" ? dayLabel(row.key) : formatDay(row.key, false) },
    { id: "wastage", header: "Wastage", numeric: true, value: row => row.wastage, cell: row => figure(row.wastage, "currency", "Not recorded or not costed") },
    { id: "sales", header: "Net sales", numeric: true, value: row => row.sales, cell: row => figure(row.sales, "currency", "Sales missing") },
    { id: "percent", header: "Wastage %", numeric: true, value: row => row.percent, cell: row => (
      <span className="inline-flex items-center gap-2">
        {row.overLimit ? <StatusBadge status="outOfBand" label="Over limit" /> : null}
        {figure(row.percent, "percent", "Needs costed wastage and sales for every day")}
      </span>
    ) },
    { id: "limit", header: "Limit", numeric: true, value: row => row.limit, cell: row => figure(row.limit, "percent", "No limit set") },
  ];
}

export function StockRowsTable({ rows, grain }: { rows: readonly StockRow[]; grain: "day" | "week" }) {
  return <DataTable columns={rowColumns(grain)} rows={rows} rowKey={row => row.key} caption={grain === "day" ? "Wastage by day" : "Wastage by week"} density="compact"
    initialSort={{ column: "key", direction: "desc" }} columnMenu pageSize={grain === "day" ? 14 : 13} noun={grain === "day" ? "days" : "weeks"} />;
}

const WASTAGE_COLUMNS: Column<WastageRecord>[] = [
  { id: "date", header: "Day", value: row => row.date, cell: row => dayLabel(row.date) },
  { id: "lines", header: "Lines", numeric: true, value: row => row.lines.length },
  { id: "reasons", header: "Reasons", value: row => row.reasons.join(", ") },
  { id: "value", header: "Value", numeric: true, value: row => row.value, cell: row => (
    <span className="inline-flex items-center gap-2">
      {row.uncosted ? <StatusBadge status="partial" label={`${row.uncosted} not costed`} /> : null}
      {figure(row.value, "currency", "No line is costed")}
    </span>
  ) },
];

export function WastageRecordsTable({ rows }: { rows: readonly WastageRecord[] }) {
  const { openRecord } = useServerRecord();
  return <DataTable columns={WASTAGE_COLUMNS} rows={rows} rowKey={row => String(row.id)} caption="Wastage records" density="compact"
    initialSort={{ column: "date", direction: "desc" }} pageSize={15} noun="records"
    filter={{ placeholder: "Filter by item or reason", text: row => `${row.reasons.join(" ")} ${row.lines.map(line => line.productName).join(" ")}` }}
    onOpenRow={row => openRecord(`w:${row.id}`)} openLabel={row => `Open wastage for ${dayLabel(row.date)}`} />;
}

function invoiceColumns(flagged: ReadonlySet<string>): Column<InvoiceSummary>[] {
  return [
    { id: "date", header: "Date", value: row => row.invoiceDate, cell: row => row.invoiceDate ? dayLabel(row.invoiceDate) : <MissingValue /> },
    { id: "supplier", header: "Supplier", value: row => row.supplierName },
    { id: "number", header: "Invoice", value: row => row.invoiceNumber, cell: row => (
      <span className="inline-flex items-center gap-2">{row.invoiceNumber}{flagged.has(row.invoiceNumber) ? <StatusBadge status="conflict" label="To check" /> : null}</span>
    ) },
    { id: "total", header: "Total incl. GST", numeric: true, value: row => row.totalAmount, cell: row => figure(row.totalAmount, "currency", "Total not captured", true) },
    { id: "pdf", header: "PDF", value: row => row.hasPdf ? 1 : 0, cell: row => row.hasPdf ? "Linked" : <MissingValue reason="No PDF linked" /> },
  ];
}

export function InvoicesTable({ rows, pagination, flagged }: { rows: readonly InvoiceSummary[]; pagination: ServerPagination; flagged: readonly string[] }) {
  const { openRecord } = useServerRecord();
  const [search, setSearch] = useSaleSearch();
  return <DataTable columns={invoiceColumns(new Set(flagged))} rows={rows} rowKey={row => row.invoiceNumber} caption="Invoices" density="compact"
    filter={{ placeholder: "Find a supplier or invoice number", value: search, onChange: setSearch }} columnMenu pagination={pagination}
    onOpenRow={row => openRecord(`i:${row.invoiceNumber}`)} openLabel={row => `Open invoice ${row.invoiceNumber}`} />;
}

const STOCKTAKE_COLUMNS: Column<CountedStocktake>[] = [
  { id: "date", header: "Counted", value: row => row.date, cell: row => dayLabel(row.date) },
  { id: "description", header: "Count", value: row => row.description, cell: row => (
    <span className="inline-flex items-center gap-2">{row.description ?? "Stocktake"}{row.complete ? null : <StatusBadge status="partial" label="Incomplete" />}</span>
  ) },
  { id: "lines", header: "Lines", numeric: true, value: row => row.lineCount },
  { id: "value", header: "Counted value", numeric: true, value: row => row.knownLineValue, cell: row => (
    <span className="inline-flex items-center gap-2">
      {row.linesWithoutValue ? <span className="text-xs text-muted-foreground">{row.linesWithoutValue} unvalued</span> : null}
      {figure(row.knownLineValue, "currency", "No line has a value")}
    </span>
  ) },
  { id: "change", header: "vs previous complete count", numeric: true, value: row => row.change, cell: row => row.change === null
    ? <MissingValue reason={row.complete ? "No earlier complete count in view" : "Only complete counts are compared"} />
    : `${row.change >= 0 ? "+" : "−"}${formatValue(Math.abs(row.change), "currency")}` },
];

export function StocktakesTable({ rows }: { rows: readonly CountedStocktake[] }) {
  const { openRecord } = useServerRecord();
  return <DataTable columns={STOCKTAKE_COLUMNS} rows={rows} rowKey={row => String(row.stocktakeId)} caption="Stocktakes" density="compact"
    initialSort={{ column: "date", direction: "desc" }} pageSize={12} noun="counts"
    onOpenRow={row => openRecord(`s:${row.stocktakeId}`)} openLabel={row => `Open the count on ${dayLabel(row.date)}`} />;
}

const COVER_STATUS: Record<StockCoverItem["status"], { order: number; badge: React.ReactNode }> = {
  SHORTFALL: { order: 0, badge: <StatusBadge status="offTarget" label="May run out" /> },
  SHORTFALL_OPEN_ORDER: { order: 1, badge: <StatusBadge status="partial" label="May run out; on order" /> },
  NO_COUNT: { order: 2, badge: <StatusBadge status="missing" label="No recent count" /> },
  NO_FORECAST: { order: 3, badge: <StatusBadge status="missing" label="No forecast" /> },
  OK: { order: 4, badge: <StatusBadge status="onTarget" label="Covered" /> },
};

const COVER_COLUMNS: Column<StockCoverItem>[] = [
  { id: "status", header: "Status", value: row => COVER_STATUS[row.status].order, cell: row => COVER_STATUS[row.status].badge },
  { id: "item", header: "Item", value: row => row.description },
  { id: "supplier", header: "Supplier", value: row => row.supplierName, cell: row => row.supplierName ?? <MissingValue /> },
  { id: "onHand", header: "On hand (packs)", numeric: true, value: row => row.onHandTodayPacks, cell: row => figure(row.onHandTodayPacks, "count", "No recent count") },
  { id: "shortfall", header: "Runs short", value: row => row.firstShortfallDate, cell: row => row.firstShortfallDate ? dayLabel(row.firstShortfallDate) : "—" },
];

export function StockCoverTable({ rows }: { rows: readonly StockCoverItem[] }) {
  return <DataTable columns={COVER_COLUMNS} rows={rows} rowKey={row => row.stockCode} caption="Stock cover" density="compact"
    initialSort={{ column: "status", direction: "asc" }} pageSize={15} noun="items"
    filter={{ placeholder: "Filter items or suppliers", text: row => `${row.description} ${row.supplierName ?? ""}` }} />;
}

const RECIPE_COLUMNS: Column<RecipeCosting>[] = [
  { id: "name", header: "Recipe", value: row => row.name, cell: row => (
    <span className="inline-flex items-center gap-2">{row.name ?? "Unnamed recipe"}{row.stale ? <StatusBadge status="partial" label="Costing overdue" /> : null}</span>
  ) },
  { id: "folder", header: "Folder", value: row => row.folder, cell: row => row.folder ?? <MissingValue /> },
  { id: "cost", header: "Cost a portion", numeric: true, value: row => row.costPerPortion, cell: row => figure(row.costPerPortion, "currency", "Not costed", true) },
  { id: "price", header: "Menu price", numeric: true, value: row => row.menuPrice, cell: row => figure(row.menuPrice, "currency", row.menuState === "NOT_ON_MENU" ? "Not on the menu" : "No price found", true) },
  { id: "gp", header: "GP %", numeric: true, value: row => row.gpPercent, cell: row => figure(row.gpPercent, "percent", "Needs a cost and a price") },
];

export function RecipesTable({ rows }: { rows: readonly RecipeCosting[] }) {
  const { openRecord } = useServerRecord();
  return <DataTable columns={RECIPE_COLUMNS} rows={rows} rowKey={row => String(row.recipeId)} caption="Recipes" density="compact"
    initialSort={{ column: "name", direction: "asc" }} pageSize={15} noun="recipes" columnMenu
    filter={{ placeholder: "Filter recipes or folders", text: row => `${row.name ?? ""} ${row.folder ?? ""}` }}
    onOpenRow={row => openRecord(`r:${row.recipeId}`)} openLabel={row => `Open ${row.name ?? "recipe"}`} />;
}

const CHANGE_STATUS: Record<ItemChange["status"], string> = {
  changed: "Changed",
  same: "Unchanged",
  new: "New this count",
  gone: "Not counted",
  unit: "Different unit, not compared",
};

const CHANGE_COLUMNS: Column<ItemChange>[] = [
  { id: "name", header: "Item", value: row => row.name },
  { id: "before", header: "Before", numeric: true, value: row => row.before, cell: row => row.status === "new" ? "—" : quantity(row.before, row.unit) },
  { id: "now", header: "Now", numeric: true, value: row => row.now, cell: row => row.status === "gone" ? "—" : quantity(row.now, row.unit) },
  { id: "status", header: "Status", value: row => CHANGE_STATUS[row.status] },
  { id: "valueChange", header: "Value change", numeric: true, value: row => row.valueChange,
    cell: row => signedMoney(row.valueChange, row.status === "unit" ? "Counted in a different unit" : "Needs a value on both counts") },
];

export function StocktakeChangesTable({ rows, search, onSearch }: { rows: readonly ItemChange[]; search: string; onSearch: (value: string) => void }) {
  return <DataTable columns={CHANGE_COLUMNS} rows={rows} rowKey={row => row.key} caption="Item changes between the two counts" density="compact"
    pageSize={20} noun="items" filter={{ placeholder: "Find an item", value: search, onChange: onSearch }} />;
}

const COUNT_LINE_COLUMNS: Column<StocktakeLine>[] = [
  { id: "name", header: "Item", value: row => row.productName },
  { id: "area", header: "Area", value: row => row.area, cell: row => row.area ?? <MissingValue reason="No area" /> },
  { id: "quantity", header: "Counted", numeric: true, value: row => row.quantity, cell: row => quantity(row.quantity, row.unit) },
  { id: "value", header: "Value", numeric: true, value: row => row.lineValue, cell: row => figure(row.lineValue, "currency", "No value on this line", true) },
];

export function StocktakeLinesTable({ rows, search, onSearch }: { rows: readonly StocktakeLine[]; search: string; onSearch: (value: string) => void }) {
  return <DataTable columns={COUNT_LINE_COLUMNS} rows={rows} rowKey={row => `${row.lineId}-${row.sourceRecordRef}`} caption="Count lines" density="compact"
    pageSize={20} noun="lines" filter={{ placeholder: "Find an item", value: search, onChange: onSearch }} />;
}

const NATURE: Record<SalesNature, string | null> = { FOOD: "Food", BEVERAGE: "Bev", OTHER: "Other", UNKNOWN: null };

function wastageLineColumns(kind: WastageGroupKind): Column<WastageLine>[] {
  return [
    { id: "date", header: "Day", value: row => row.date, cell: row => dayLabel(row.date) },
    kind === "item"
      ? { id: "reason", header: "Reason", value: row => reasonOf(row) }
      : { id: "item", header: "Item", value: row => row.productName },
    { id: "type", header: "Type", value: row => NATURE[row.salesNature], cell: row => NATURE[row.salesNature] ?? <MissingValue reason="Type unknown" /> },
    { id: "supplier", header: "Supplier", value: row => row.supplierName, cell: row => row.supplierName ?? <MissingValue reason="No supplier recorded" /> },
    { id: "quantity", header: "Quantity", numeric: true, value: row => row.quantity, cell: row => quantity(row.quantity, row.unit) },
    { id: "value", header: "Value", numeric: true, value: row => row.lineValue, cell: row => figure(row.lineValue, "currency", "Not costed", true) },
  ];
}

export function WastageLinesTable({ rows, kind }: { rows: readonly WastageLine[]; kind: WastageGroupKind }) {
  const { openRecord } = useServerRecord();
  return <DataTable columns={wastageLineColumns(kind)} rows={rows} rowKey={row => `${row.wastageRecordId}-${row.lineId}`} caption="Wastage lines" density="compact"
    initialSort={{ column: "date", direction: "desc" }} pageSize={15} noun="lines"
    onOpenRow={row => openRecord(`w:${row.wastageRecordId}`)} openLabel={row => `Open the wastage record for ${dayLabel(row.date)}`} />;
}
