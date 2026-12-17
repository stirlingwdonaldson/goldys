"use client";

import { DeltaChip } from "@/components/metrics/delta-chip";
import { compare } from "@/components/metrics/delta";
import { MissingValue } from "@/components/states/missing-value";
import { DataTable, type Column, type ServerPagination } from "@/components/tables/data-table";
import type { Amount, DeletedSaleRow, PaymentRow, SaleItemRow } from "@/lib/api/types";
import { formatValue } from "@/lib/format";
import { amount, type SalesRow } from "@/lib/sales/sales";
import { useOpenSale, useSaleSearch } from "@/lib/url-state/hooks";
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
  return <DataTable columns={columns} rows={rows} rowKey={row => row.key} caption={`${label} by ${grain}`} density="compact" initialSort={{ column: "label", direction: "desc" }}
    filter={{ placeholder: grain === "day" ? "Filter days, such as Sat" : "Filter weeks, such as Dec", text: row => grain === "day" ? dayLabel(row.key) : formatDay(row.key, false) }}
    columnMenu pageSize={10} noun={grain === "day" ? "days" : "weeks"} />;
}

function unsorted<T>(columns: Column<T>[]): Column<T>[] {
  return columns.map(column => ({ ...column, sortable: false }));
}

const ITEM_COLUMNS = unsorted<SaleItemRow>([
  { id: "date", header: "Day", value: row => row.tradingDate, cell: row => dayLabel(row.tradingDate) },
  { id: "sale", header: "Sale", value: row => row.saleNumber, cell: row => text(row.saleNumber) },
  { id: "item", header: "Item", value: row => row.itemName, cell: row => text(row.itemName) },
  { id: "category", header: "Category", value: row => row.categoryName, cell: row => text(row.categoryName) },
  { id: "quantity", header: "Qty", numeric: true, value: row => row.quantitySold, cell: row => row.quantitySold ?? <MissingValue /> },
  { id: "amount", header: "Amount incl. GST", numeric: true, value: row => amount(row.amount), cell: row => cents(row.amount) },
  { id: "staff", header: "Staff", value: row => row.staffName, cell: row => text(row.staffName) },
]);

const PAYMENT_COLUMNS = unsorted<PaymentRow>([
  { id: "date", header: "Day", value: row => row.tradingDate, cell: row => dayLabel(row.tradingDate) },
  { id: "sale", header: "Sale", value: row => row.saleNumber, cell: row => row.saleNumber },
  { id: "type", header: "Type", value: row => row.paymentTypeName, cell: row => text(row.paymentTypeName) },
  { id: "amount", header: "Amount", numeric: true, value: row => amount(row.amount), cell: row => cents(row.amount) },
  { id: "tip", header: "Tip", numeric: true, value: row => amount(row.tip), cell: row => cents(row.tip) },
  { id: "register", header: "Register", value: row => row.registerName, cell: row => text(row.registerName) },
  { id: "staff", header: "Staff", value: row => row.staffName, cell: row => text(row.staffName) },
]);

const DELETED_COLUMNS = unsorted<DeletedSaleRow>([
  { id: "date", header: "Day", value: row => row.tradingDate, cell: row => dayLabel(row.tradingDate) },
  { id: "sale", header: "Sale", value: row => row.saleNumber, cell: row => row.saleNumber },
  { id: "amount", header: "Amount incl. GST", numeric: true, value: row => amount(row.totalIncTax), cell: row => cents(row.totalIncTax) },
  { id: "staff", header: "Rung up by", value: row => row.staffName, cell: row => text(row.staffName) },
  { id: "deletedBy", header: "Deleted by", value: row => row.deletedByStaffName, cell: row => text(row.deletedByStaffName) },
  { id: "note", header: "Note", value: row => row.note, cell: row => text(row.note) },
]);

function useServerTable(pagination: ServerPagination) {
  const [search, setSearch] = useSaleSearch();
  return { filter: { placeholder: "Find a sale number", value: search, onChange: setSearch }, columnMenu: true, pagination };
}

export function SaleItemsTable({ rows, pagination }: { rows: readonly SaleItemRow[]; pagination: ServerPagination }) {
  const { openSale } = useOpenSale();
  return <DataTable {...useServerTable(pagination)} columns={ITEM_COLUMNS} rows={rows} rowKey={row => row.receiptLineId} caption="Sale items" density="compact"
    onOpenRow={row => row.saleNumber && openSale(row.saleNumber)} openLabel={row => `Open sale ${row.saleNumber ?? ""}`} />;
}

export function PaymentsTable({ rows, pagination }: { rows: readonly PaymentRow[]; pagination: ServerPagination }) {
  const { openSale } = useOpenSale();
  return <DataTable {...useServerTable(pagination)} columns={PAYMENT_COLUMNS} rows={rows} rowKey={row => `${row.saleNumber}-${row.paymentTypeName}-${row.amount}`} caption="Payments" density="compact"
    onOpenRow={row => openSale(row.saleNumber)} openLabel={row => `Open sale ${row.saleNumber}`} />;
}

export function DeletedOrdersTable({ rows, pagination }: { rows: readonly DeletedSaleRow[]; pagination: ServerPagination }) {
  const { openSale } = useOpenSale();
  return <DataTable {...useServerTable(pagination)} columns={DELETED_COLUMNS} rows={rows} rowKey={row => row.saleNumber} caption="Deleted orders" density="compact"
    onOpenRow={row => openSale(row.saleNumber)} openLabel={row => `Open deleted order ${row.saleNumber}`} />;
}
