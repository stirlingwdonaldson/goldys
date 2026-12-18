"use client";

import { SelectControl } from "@/components/controls/select-control";
import { MissingValue } from "@/components/states/missing-value";
import { StatusBadge } from "@/components/states/status-badge";
import { DataTable, type Column, type ServerPagination } from "@/components/tables/data-table";
import { sortableBy, useServerSorting, useUrlSorting } from "@/components/tables/url-sorting";
import type { Amount, PaymentRow, RecordSort } from "@/lib/api/types";
import type { CashDay, Close } from "@/lib/cash/cash";
import { formatValue } from "@/lib/format";
import { amount } from "@/lib/sales/sales";
import { useRouter } from "next/navigation";
import { usePaymentTypeFilter, useSaleSearch, useUrlState } from "@/lib/url-state/hooks";
import { PAYMENT_SORTS } from "@/lib/url-state/record-sort";
import { dayLabel } from "@/lib/url-state/period";

function money(value: number | null, reason?: string) {
  return value === null ? <MissingValue reason={reason} /> : formatValue(value, "currency", { cents: true });
}

function signed(value: number | null, reason?: string) {
  if (value === null) return <MissingValue reason={reason} />;
  if (Math.abs(value) < 0.005) return formatValue(0, "currency", { cents: true });
  return `${value > 0 ? "+" : "−"}${formatValue(Math.abs(value), "currency", { cents: true })}`;
}

function variance(value: number | null, reason?: string) {
  return (
    <span className="inline-flex items-center gap-2">
      {value !== null && value <= -0.05 ? <StatusBadge status="offTarget" label="Short" /> : value !== null && value >= 0.05 ? <StatusBadge status="partial" label="Over" /> : null}
      {signed(value, reason)}
    </span>
  );
}

const DAY_COLUMNS: Column<CashDay>[] = [
  { id: "date", header: "Day", value: row => row.date, cell: row => dayLabel(row.date) },
  { id: "sales", header: "Sales rung", numeric: true, value: row => row.sales, cell: row => money(row.sales, "No sales recorded") },
  { id: "payments", header: "POS payments", numeric: true, value: row => row.payments, cell: row => money(row.payments, "No payments recorded") },
  { id: "difference", header: "Payments − sales", numeric: true, value: row => row.difference, cell: row => signed(row.difference, "Needs sales and payments") },
  { id: "counted", header: "Counted", numeric: true, value: row => row.counted, cell: row => money(row.counted, "No close dated this day") },
  { id: "recorded", header: "Recorded", numeric: true, value: row => row.recorded, cell: row => money(row.recorded, "No close dated this day") },
  { id: "variance", header: "Variance", numeric: true, value: row => row.variance, cell: row => variance(row.variance, "No close dated this day") },
];

export function CashDaysTable({ rows }: { rows: readonly CashDay[] }) {
  const sorting = useUrlSorting({ column: "date", direction: "desc" });
  return <DataTable columns={DAY_COLUMNS} rows={rows} rowKey={row => row.date} caption="Takings by day" density="compact"
    sorting={sorting} columnMenu pageSize={14} noun="days" />;
}

const CLOSE_COLUMNS: Column<Close>[] = [
  { id: "date", header: "Closed", value: row => row.date, cell: row => dayLabel(row.date) },
  { id: "number", header: "Close", value: row => row.number },
  { id: "counted", header: "Counted", numeric: true, value: row => row.counted, cell: row => money(row.counted) },
  { id: "recorded", header: "Recorded", numeric: true, value: row => row.recorded, cell: row => money(row.recorded) },
  { id: "variance", header: "Variance", numeric: true, value: row => row.variance, cell: row => variance(row.variance) },
];

export function ClosesTable({ rows }: { rows: readonly Close[] }) {
  const sorting = useUrlSorting({ column: "date", direction: "desc" });
  return <DataTable columns={CLOSE_COLUMNS} rows={rows} rowKey={row => `${row.date}-${row.number}`} caption="Register closes" density="compact"
    sorting={sorting} pageSize={15} noun="closes" />;
}

function cash(value: Amount) {
  return money(amount(value));
}

const PAYMENT_COLUMNS = sortableBy<PaymentRow>(PAYMENT_SORTS, [
  { id: "tradingDate", header: "Date", value: row => row.tradingDate, cell: row => dayLabel(row.tradingDate) },
  { id: "saleNumber", header: "Sale", value: row => row.saleNumber },
  { id: "paymentTypeName", header: "Payment type", value: row => row.paymentTypeName, cell: row => row.paymentTypeName ?? <MissingValue /> },
  { id: "lspayPaymentMode", header: "Payment mode", value: row => row.lspayPaymentMode ?? null, cell: row => row.lspayPaymentMode ?? "—" },
  { id: "reconciled", header: "Reconciled", value: row => row.reconciled ?? null, cell: row => row.reconciled ?? "—" },
  { id: "registerName", header: "Register", value: row => row.registerName, cell: row => row.registerName ?? "—" },
  { id: "staffName", header: "Staff", value: row => row.staffName, cell: row => row.staffName ?? "—" },
  { id: "customerName", header: "Customer", value: row => row.customerName, cell: row => row.customerName ?? "—" },
  { id: "paymentCount", header: "Count", numeric: true, value: row => row.paymentCount ?? null, cell: row => row.paymentCount ?? <MissingValue /> },
  { id: "amount", header: "Amount", numeric: true, value: row => amount(row.amount), cell: row => cash(row.amount) },
  { id: "tip", header: "Tip", numeric: true, value: row => amount(row.tip), cell: row => cash(row.tip) },
  { id: "surcharge", header: "Surcharge", numeric: true, value: row => amount(row.surcharge), cell: row => cash(row.surcharge) },
  { id: "tendered", header: "Tendered", numeric: true, value: row => amount(row.tendered ?? null), cell: row => cash(row.tendered ?? null) },
]);

const ALL = "all";

export function CashPaymentsTable({ rows, pagination, paymentTypes, sort }: { rows: readonly PaymentRow[]; pagination: ServerPagination; paymentTypes: readonly string[]; sort: RecordSort }) {
  const [paymentType, setPaymentType] = usePaymentTypeFilter();
  const [search, setSearch] = useSaleSearch();
  const sorting = useServerSorting(sort);
  const router = useRouter();
  const { hrefWithState } = useUrlState();
  const openSale = (saleNumber: string) => {
    const href = hrefWithState("/sales");
    router.push(`${href}${href.includes("?") ? "&" : "?"}record=${encodeURIComponent(saleNumber)}`);
  };
  const options = [{ value: ALL, label: "All payment types" }, ...paymentTypes.map(type => ({ value: type, label: type }))];
  return (
    <DataTable columns={PAYMENT_COLUMNS} rows={rows} rowKey={row => `${row.saleNumber}-${row.paymentTypeName}-${row.tradingDate}`} caption="Payments" density="compact"
      filter={{ placeholder: "Find a sale number", value: search, onChange: setSearch }}
      controls={<SelectControl id="payment-type" label="Payment type" hideLabel size="sm" options={options}
        value={paymentType ?? ALL} onValueChange={value => setPaymentType(value === ALL ? null : value)} />}
      sorting={sorting} columnMenu pagination={pagination} onOpenRow={row => openSale(row.saleNumber)} openLabel={row => `Open sale ${row.saleNumber}`} />
  );
}
