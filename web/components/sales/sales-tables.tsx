"use client";

import { SelectControl } from "@/components/controls/select-control";
import { DeltaChip } from "@/components/metrics/delta-chip";
import { compare } from "@/components/metrics/delta";
import { MissingValue } from "@/components/states/missing-value";
import { DataTable, type Column, type ServerPagination } from "@/components/tables/data-table";
import { sortableBy, useServerSorting, useUrlSorting } from "@/components/tables/url-sorting";
import type { Amount, DeletedSaleRow, RecordSort, SaleItemRow } from "@/lib/api/types";
import { formatValue } from "@/lib/format";
import { amount, type SalesRow } from "@/lib/sales/sales";
import { useOpenSale, useSaleCategory, useSaleSearch } from "@/lib/url-state/hooks";
import { DELETED_SALE_SORTS, SALE_ITEM_SORTS } from "@/lib/url-state/record-sort";
import { dayLabel, formatDay } from "@/lib/url-state/period";

function money(value: number | null, options: { cents?: boolean } = {}) {
  return value === null ? <MissingValue /> : formatValue(value, "currency", options);
}

function cents(value: Amount) {
  return money(amount(value), { cents: true });
}

function text(value: string | null) {
  return value ?? <span className="text-muted-foreground">—</span>;
}

function versus(actual: number | null, reference: number | null, missing: string) {
  return actual !== null && reference !== null
    ? <DeltaChip size="sm" delta={compare({ actual, reference, unit: "currency", polarity: "higherIsBetter", format: { compact: true } })} />
    : <MissingValue reason={missing} />;
}

export function SalesRowsTable({ rows, grain, label }: { rows: readonly SalesRow[]; grain: "day" | "week"; label: string }) {
  const columns: Column<SalesRow>[] = [
    { id: "label", header: grain === "day" ? "Day" : "Week of", value: row => row.key, cell: row => grain === "day" ? dayLabel(row.key) : formatDay(row.key, false) },
    { id: "actual", header: label, numeric: true, value: row => row.actual, cell: row => money(row.actual) },
    { id: "food", header: "Food", numeric: true, value: row => row.food, cell: row => money(row.food) },
    { id: "bev", header: "Bev", numeric: true, value: row => row.bev, cell: row => money(row.bev) },
    ...(grain === "week" ? [
      { id: "target", header: "Target", numeric: true, value: (row: SalesRow) => row.target, cell: (row: SalesRow) => money(row.target) },
      { id: "vsTarget", header: "vs target", numeric: true, value: (row: SalesRow) => row.actual !== null && row.target !== null ? row.actual - row.target : null, cell: (row: SalesRow) => versus(row.actual, row.target, row.target === null ? "No target for this week" : "Sales missing") },
    ] : []),
    { id: "lastYear", header: "Last year", numeric: true, value: row => row.lastYear, cell: row => money(row.lastYear) },
    { id: "vsLastYear", header: "vs last year", numeric: true, value: row => row.actual !== null && row.lastYear !== null ? row.actual - row.lastYear : null, cell: row => versus(row.actual, row.lastYear, "Missing") },
  ];
  const sorting = useUrlSorting({ column: "label", direction: "desc" });
  return <DataTable columns={columns} rows={rows} rowKey={row => row.key} caption={`${label} by ${grain}`} density="compact" sorting={sorting}
    filter={{ placeholder: grain === "day" ? "Filter days, such as Sat" : "Filter weeks, such as Dec", text: row => grain === "day" ? dayLabel(row.key) : formatDay(row.key, false) }}
    columnMenu pageSize={10} noun={grain === "day" ? "days" : "weeks"} />;
}

const RECEIPT_ASSOCIATION: Record<string, string> = {
  MAPPING_MISSING: "Receipt mapping missing",
  SITE_UNOBSERVED: "Site not observed",
  MAPPING_CONFLICT: "Conflicting receipt mappings",
  RECEIPT_GROUP: "Receipt group; transaction unverified",
  LEGACY_RECEIPT_GROUP: "Prior receipt number; transaction unverified",
};

function association(value: string | null | undefined) {
  if (!value) return <MissingValue reason="No receipt association" />;
  return RECEIPT_ASSOCIATION[value] ?? "Association needs review";
}

const ITEM_COLUMNS = sortableBy<SaleItemRow>(SALE_ITEM_SORTS, [
  { id: "tradingDate", header: "Day", value: row => row.tradingDate, cell: row => dayLabel(row.tradingDate) },
  { id: "closed", header: "Closed", value: row => row.saleClosedTenMinuteTime?.slice(0, 5) ?? null,
    cell: row => row.saleClosedTenMinuteTime ? row.saleClosedTenMinuteTime.slice(0, 5) : <MissingValue reason="No sale-closed time" /> },
  { id: "saleNumber", header: "Sale", value: row => row.saleNumber, cell: row => text(row.saleNumber) },
  { id: "receiptLineId", header: "Receipt line", defaultHidden: true, value: row => row.receiptLineId },
  { id: "receiptAssociation", header: "Receipt association", defaultHidden: true, value: row => row.receiptAssociation ?? null, cell: row => association(row.receiptAssociation) },
  { id: "itemName", header: "Item", value: row => row.itemName, cell: row => text(row.itemName) },
  { id: "productNumber", header: "Product no.", value: row => row.productNumber ?? null, cell: row => text(row.productNumber ?? null) },
  { id: "sku", header: "SKU", defaultHidden: true, value: row => row.sku ?? null, cell: row => text(row.sku ?? null) },
  { id: "categoryName", header: "Category", value: row => row.categoryName, cell: row => text(row.categoryName) },
  { id: "orderType", header: "Order type", value: row => row.orderType, cell: row => text(row.orderType) },
  { id: "quantitySold", header: "Qty", numeric: true, value: row => row.quantitySold, cell: row => row.quantitySold ?? <MissingValue /> },
  { id: "soldPriceIncTax", header: "Sold price", numeric: true, value: row => amount(row.soldPriceIncTax), cell: row => cents(row.soldPriceIncTax) },
  { id: "costIncTax", header: "POS cost", numeric: true, value: row => amount(row.costIncTax ?? null), cell: row => money(amount(row.costIncTax ?? null), { cents: true }) },
  { id: "amount", header: "Amount incl. GST", numeric: true, value: row => amount(row.amount), cell: row => cents(row.amount) },
  { id: "staffName", header: "Staff", value: row => row.staffName, cell: row => text(row.staffName) },
]);

const DELETED_COLUMNS = sortableBy<DeletedSaleRow>(DELETED_SALE_SORTS, [
  { id: "tradingDate", header: "Day", value: row => row.tradingDate, cell: row => dayLabel(row.tradingDate) },
  { id: "saleNumber", header: "Sale", value: row => row.saleNumber, cell: row => row.saleNumber },
  { id: "orderType", header: "Type", value: row => row.orderType, cell: row => text(row.orderType) },
  { id: "tableNumber", header: "Table", value: row => row.tableNumber, cell: row => text(row.tableNumber) },
  { id: "totalIncTax", header: "Total incl. GST", numeric: true, value: row => amount(row.totalIncTax), cell: row => cents(row.totalIncTax) },
  { id: "totalExTax", header: "Total ex GST", numeric: true, value: row => amount(row.totalExTax), cell: row => cents(row.totalExTax) },
  { id: "totalTax", header: "GST", numeric: true, value: row => amount(row.totalTax ?? null), cell: row => cents(row.totalTax ?? null) },
  { id: "totalCost", header: "Cost", numeric: true, value: row => amount(row.totalCost ?? null), cell: row => cents(row.totalCost ?? null) },
  { id: "staffName", header: "Rung up by", value: row => row.staffName, cell: row => text(row.staffName) },
  { id: "deletedByStaffName", header: "Deleted by", value: row => row.deletedByStaffName, cell: row => text(row.deletedByStaffName) },
  { id: "deletedRegisterName", header: "Deleted register", value: row => row.deletedRegisterName ?? null, cell: row => text(row.deletedRegisterName ?? null) },
  { id: "note", header: "Note", value: row => row.note, cell: row => text(row.note) },
]);

function useServerTable(pagination: ServerPagination, sort: RecordSort) {
  const [search, setSearch] = useSaleSearch();
  return { filter: { placeholder: "Find a sale number", value: search, onChange: setSearch }, columnMenu: true, pagination, sorting: useServerSorting(sort) };
}

const ALL = "all";

export function SaleItemsTable({ rows, pagination, sort, categories }: { rows: readonly SaleItemRow[]; pagination: ServerPagination; sort: RecordSort; categories: readonly string[] }) {
  const { openSale } = useOpenSale();
  const [category, setCategory] = useSaleCategory();
  const options = [{ value: ALL, label: "All categories" }, ...categories.map(name => ({ value: name, label: name }))];
  return <DataTable {...useServerTable(pagination, sort)} columns={ITEM_COLUMNS} rows={rows} rowKey={row => row.receiptLineId} caption="Sale items" density="compact"
    controls={<SelectControl id="sale-category" label="Category" hideLabel size="sm" options={options}
      value={category ?? ALL} onValueChange={value => setCategory(value === ALL ? null : value)} />}
    onOpenRow={row => row.saleNumber && openSale(row.saleNumber)} openLabel={row => `Open sale ${row.saleNumber ?? ""}`} />;
}

export function DeletedOrdersTable({ rows, pagination, sort }: { rows: readonly DeletedSaleRow[]; pagination: ServerPagination; sort: RecordSort }) {
  const { openSale } = useOpenSale();
  return <DataTable {...useServerTable(pagination, sort)} columns={DELETED_COLUMNS} rows={rows} rowKey={row => row.saleNumber} caption="Deleted orders" density="compact"
    onOpenRow={row => openSale(row.saleNumber)} openLabel={row => `Open deleted order ${row.saleNumber}`} />;
}
