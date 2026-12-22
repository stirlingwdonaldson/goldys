"use client";

import { MissingValue } from "@/components/states/missing-value";
import { StatusBadge } from "@/components/states/status-badge";
import { DataTable, type Column, type ServerPagination } from "@/components/tables/data-table";
import type { CogsSide, CogsStocktake, CogsWeek, CogsWeekStatus, InvoiceIngestFlag, InvoiceSummary, RecipeCosting, SalesNature, StockCoverItem, StocktakeLine, WastageLine } from "@/lib/api/types";
import { formatValue, type Unit } from "@/lib/format";
import { invoiceFlagDetail, invoiceFlagLabel } from "@/lib/stock/invoice-flags";
import { costSourceLabel, sellingPrice, type SellingPrice } from "@/lib/stock/recipes";
import { cogsFor, cogsWeekLabel, reasonOf, type CountedStocktake, type ItemChange, type StockRow, type WastageGroupKind, type WastageRecord } from "@/lib/stock/stock";
import { useSaleSearch, useServerRecord } from "@/lib/url-state/hooks";
import { dayLabel, formatDay } from "@/lib/url-state/period";
import type { Scope } from "@/lib/url-state/parsers";
import { formatWhen } from "@/lib/data/sources";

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

function checkColumns(today: string, openInvoice: (number: string) => void): Column<InvoiceIngestFlag>[] {
  return [
    { id: "kind", header: "Check", value: row => invoiceFlagLabel(row.flagType) },
    { id: "invoice", header: "Invoice", value: row => row.invoiceNumber, cell: row => row.invoiceNumber ? (
      <button type="button" onClick={() => openInvoice(row.invoiceNumber!)} aria-label={`Open invoice ${row.invoiceNumber}`}
        className="rounded-sm text-left font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">{row.invoiceNumber}</button>
    ) : <MissingValue reason="Not linked to an invoice" /> },
    { id: "pdf", header: "PDF", value: row => row.pdfFilename, cell: row => row.pdfFilename ? <span className="break-all">{row.pdfFilename}</span> : <MissingValue reason="No PDF named" /> },
    { id: "stockCode", header: "Stock code", value: row => row.stockCode, cell: row => row.stockCode ?? <MissingValue reason="Not for one line" /> },
    { id: "detail", header: "Detail", value: row => invoiceFlagDetail(row), cell: row => <span className="block min-w-48 max-w-96 whitespace-normal">{invoiceFlagDetail(row) ?? <MissingValue reason="No detail given" />}</span> },
    { id: "at", header: "Found", value: row => row.occurredAt, cell: row => formatWhen(row.occurredAt, today) },
  ];
}

export function InvoiceChecksTable({ rows, today }: { rows: readonly InvoiceIngestFlag[]; today: string }) {
  const { openRecord } = useServerRecord();
  return <DataTable columns={checkColumns(today, number => openRecord(`i:${number}`))} rows={rows}
    rowKey={row => `${row.flagType}:${row.invoiceNumber ?? ""}:${row.pdfFilename ?? ""}:${row.stockCode ?? ""}:${row.occurredAt}`}
    caption="Invoice checks" density="compact" initialSort={{ column: "at", direction: "desc" }} pageSize={10} noun="checks" />;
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

function countedFor(count: CogsStocktake, scope: Scope): number | null {
  if (scope === "food") return count.food;
  if (scope === "bev") return count.bev;
  return count.food === null || count.bev === null ? count.value : count.food + count.bev;
}

const COGS_STATUS: Record<Exclude<CogsWeekStatus, "CLOSED">, { badge: React.ReactNode; count: string }> = {
  WAITING_FOR_COUNT: { badge: <StatusBadge status="waiting" label="Waiting for count" />, count: "Waiting for the stock count" },
  NO_COUNT: { badge: <StatusBadge status="missing" label="No stock count" />, count: "No full stock count" },
  INCOMPLETE: { badge: <StatusBadge status="missing" label="Can't close" />, count: "No full stock count" },
};

function stockCell(count: CogsStocktake | null, row: CogsWeek, scope: Scope, today: string) {
  if (!count) return <MissingValue reason={row.status === "CLOSED" ? undefined : COGS_STATUS[row.status].count} />;
  const value = countedFor(count, scope);
  return (
    <span className="inline-flex flex-col items-end">
      {value === null ? <MissingValue reason="The count isn't split by Food and Bev" /> : formatValue(value, "currency", { cents: true })}
      <span className="text-xs text-muted-foreground">{count.date === today ? "Counted today, may still change" : `Counted ${dayLabel(count.date)}`}</span>
    </span>
  );
}

function sideOf(row: CogsWeek, scope: Scope): CogsSide | null {
  return scope === "food" ? row.food : scope === "bev" ? row.bev : null;
}

function purchasesFor(row: CogsWeek, scope: Scope): number | null {
  return scope === "both" ? row.purchasesExGst : sideOf(row, scope)?.purchasesExGst ?? null;
}

function leftOut(row: CogsWeek): string | null {
  const parts = [
    row.otherGlPurchasesExGst ? `${formatValue(row.otherGlPurchasesExGst, "currency")} other accounts` : null,
    row.unclassifiedPurchasesExGst ? `${formatValue(row.unclassifiedPurchasesExGst, "currency")} no GL code` : null,
  ].filter(Boolean);
  return parts.length ? `Leaves out ${parts.join(", ")}` : null;
}

function sideCell(side: CogsSide | null, missing: string) {
  if (!side) return <MissingValue reason={missing} />;
  return (
    <span className="inline-flex flex-col items-end">
      {formatValue(side.cogs, "currency", { cents: true })}
      <span className="text-xs text-muted-foreground">
        {side.cogsPercent === null ? "No split sales" : `${formatValue(side.cogsPercent, "percent")} of sales`}
      </span>
    </span>
  );
}

function cogsColumns(scope: Scope, today: string, latestCounted: string | null): Column<CogsWeek>[] {
  const percent = (row: CogsWeek) => scope === "both" ? row.cogsPercent : sideOf(row, scope)?.cogsPercent ?? null;
  return [
    { id: "week", header: "Week", value: row => row.weekStart, cell: row => (
      <span className="inline-flex flex-col gap-1">
        <span>{cogsWeekLabel(row)}</span>
        {row.weekStart === latestCounted ? <span className="text-xs text-muted-foreground">Latest counted week</span> : null}
        {row.missingReason ? <span className="max-w-64 text-xs whitespace-normal text-muted-foreground">{row.missingReason}</span> : null}
      </span>
    ) },
    { id: "opening", header: "Opening stock", numeric: true, value: row => row.opening ? countedFor(row.opening, scope) : null, cell: row => stockCell(row.opening, row, scope, today) },
    { id: "purchases", header: "Purchases ex GST", numeric: true, value: row => purchasesFor(row, scope), cell: row => {
      const value = purchasesFor(row, scope);
      if (value === null) return <MissingValue reason={row.purchasesExGst === null ? "Purchases aren't complete for the week" : "No COGS for the week"} />;
      const excluded = scope === "both" ? leftOut(row) : null;
      return (
        <span className="inline-flex flex-col items-end">
          {formatValue(value, "currency", { cents: true })}
          <span className="text-xs text-muted-foreground">{row.invoices} {row.invoices === 1 ? "invoice" : "invoices"}</span>
          {excluded ? <span className="max-w-48 text-xs whitespace-normal text-muted-foreground">{excluded}</span> : null}
        </span>
      );
    } },
    { id: "closing", header: "Closing stock", numeric: true, value: row => row.closing ? countedFor(row.closing, scope) : null, cell: row => stockCell(row.closing, row, scope, today) },
    { id: "cogs", header: "COGS", numeric: true, value: row => cogsFor(row, scope).cogs, cell: row => {
      const value = cogsFor(row, scope).cogs;
      return value === null ? COGS_STATUS[row.status === "CLOSED" ? "INCOMPLETE" : row.status].badge : formatValue(value, "currency", { cents: true });
    } },
    { id: "percent", header: "COGS %", numeric: true, value: percent, cell: row => figure(percent(row), "percent",
      cogsFor(row, scope).cogs === null ? "No COGS for the week" : scope === "both" ? "Net sales are incomplete for the week" : "Sales aren't split for every day of the week") },
    ...(scope === "both" ? [
      { id: "food", header: "Food COGS", numeric: true, value: (row: CogsWeek) => row.food?.cogs ?? null, cell: (row: CogsWeek) => sideCell(row.food, "No COGS for the week") },
      { id: "bev", header: "Bev COGS", numeric: true, value: (row: CogsWeek) => row.bev?.cogs ?? null, cell: (row: CogsWeek) => sideCell(row.bev, "No COGS for the week") },
      { id: "ctb", header: "CTB Food P&L COGS", numeric: true, value: (row: CogsWeek) => row.ctbCogs, cell: (row: CogsWeek) => figure(row.ctbCogs, "currency", "No CTB figure for the week", true) },
      { id: "difference", header: "Ours − CTB", numeric: true, value: (row: CogsWeek) => row.ctbDifference, cell: (row: CogsWeek) => signedMoney(row.ctbDifference, "Needs both figures") },
    ] satisfies Column<CogsWeek>[] : []),
  ];
}

export function CogsWeeksTable({ rows, scope, today, latestCounted }: { rows: readonly CogsWeek[]; scope: Scope; today: string; latestCounted: CogsWeek | null }) {
  const caption = scope === "food" ? "Food COGS by week" : scope === "bev" ? "Bev COGS by week" : "COGS by week";
  return <DataTable columns={cogsColumns(scope, today, latestCounted?.weekStart ?? null)} rows={latestCounted ? [...rows, latestCounted] : rows} rowKey={row => row.weekStart} caption={caption} density="compact"
    initialSort={{ column: "week", direction: "desc" }} pageSize={12} noun="weeks" />;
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

function priceValue(price: SellingPrice) {
  return price.kind === "none" ? null : price.price;
}

function SellingPriceCell({ price }: { price: SellingPrice }) {
  if (price.kind === "none") return <StatusBadge status="missing" label="No price matched" />;
  if (price.kind === "menu") return formatValue(price.price, "currency", { cents: true });
  return (
    <span className="inline-flex flex-col items-end">
      {formatValue(price.price, "currency", { cents: true })}
      <span className="text-xs text-muted-foreground">{price.date ? `Last sold ${dayLabel(price.date)}` : "Last sold, date not recorded"}</span>
    </span>
  );
}

const RECIPE_COLUMNS: Column<RecipeCosting>[] = [
  { id: "name", header: "Recipe", value: row => row.name, cell: row => (
    <span className="inline-flex items-center gap-2">{row.name ?? "Unnamed recipe"}{row.stale ? <StatusBadge status="partial" label="Costing overdue" /> : null}</span>
  ) },
  { id: "folder", header: "Folder", value: row => row.folder, cell: row => row.folder ?? <MissingValue /> },
  { id: "cost", header: "Cost a portion", numeric: true, value: row => row.costPerPortion, cell: row => figure(row.costPerPortion, "currency", "Not costed", true) },
  { id: "portion", header: "Portion", value: row => row.portionSize, cell: row => row.portionSize ?? <MissingValue reason="Not recorded" /> },
  { id: "costSource", header: "Cost source", value: costSourceLabel, cell: row => costSourceLabel(row) ?? <MissingValue reason="Not recorded" /> },
  { id: "price", header: "Selling price", numeric: true, value: row => priceValue(sellingPrice(row)), cell: row => <SellingPriceCell price={sellingPrice(row)} /> },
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
