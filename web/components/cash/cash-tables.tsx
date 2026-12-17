"use client";

import { SelectControl } from "@/components/controls/select-control";
import { MissingValue } from "@/components/states/missing-value";
import { StatusBadge } from "@/components/states/status-badge";
import { DataTable, type Column, type ServerPagination } from "@/components/tables/data-table";
import type { Amount, PaymentRow } from "@/lib/api/types";
import type { CashDay, Close } from "@/lib/cash/cash";
import { formatValue } from "@/lib/format";
import { amount } from "@/lib/sales/sales";
import { useRouter } from "next/navigation";
import { usePaymentTypeFilter, useUrlState } from "@/lib/url-state/hooks";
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
  return <DataTable columns={DAY_COLUMNS} rows={rows} rowKey={row => row.date} caption="Takings by day" density="compact"
    initialSort={{ column: "date", direction: "desc" }} columnMenu pageSize={14} noun="days" />;
}

const CLOSE_COLUMNS: Column<Close>[] = [
  { id: "date", header: "Closed", value: row => row.date, cell: row => dayLabel(row.date) },
  { id: "number", header: "Close", value: row => row.number },
  { id: "counted", header: "Counted", numeric: true, value: row => row.counted, cell: row => money(row.counted) },
  { id: "recorded", header: "Recorded", numeric: true, value: row => row.recorded, cell: row => money(row.recorded) },
  { id: "variance", header: "Variance", numeric: true, value: row => row.variance, cell: row => variance(row.variance) },
];

export function ClosesTable({ rows }: { rows: readonly Close[] }) {
  return <DataTable columns={CLOSE_COLUMNS} rows={rows} rowKey={row => `${row.date}-${row.number}`} caption="Register closes" density="compact"
    initialSort={{ column: "date", direction: "desc" }} pageSize={15} noun="closes" />;
}

function cash(value: Amount) {
  return money(amount(value));
}

const PAYMENT_COLUMNS: Column<PaymentRow>[] = [
  { id: "date", header: "Date", value: row => row.tradingDate, cell: row => dayLabel(row.tradingDate) },
  { id: "sale", header: "Sale", value: row => row.saleNumber },
  { id: "type", header: "Payment type", value: row => row.paymentTypeName, cell: row => row.paymentTypeName ?? <MissingValue /> },
  { id: "mode", header: "Payment mode", value: row => row.lspayPaymentMode ?? null, cell: row => row.lspayPaymentMode ?? "—" },
  { id: "reconciled", header: "Reconciled", value: row => row.reconciled ?? null, cell: row => row.reconciled ?? "—" },
  { id: "register", header: "Register", value: row => row.registerName, cell: row => row.registerName ?? "—" },
  { id: "staff", header: "Staff", value: row => row.staffName, cell: row => row.staffName ?? "—" },
  { id: "amount", header: "Amount", numeric: true, value: row => amount(row.amount), cell: row => cash(row.amount) },
  { id: "tip", header: "Tip", numeric: true, value: row => amount(row.tip), cell: row => cash(row.tip) },
  { id: "surcharge", header: "Surcharge", numeric: true, value: row => amount(row.surcharge), cell: row => cash(row.surcharge) },
  { id: "tendered", header: "Tendered", numeric: true, value: row => amount(row.tendered ?? null), cell: row => cash(row.tendered ?? null) },
];

const ALL = "all";

export function CashPaymentsTable({ rows, pagination, paymentTypes }: { rows: readonly PaymentRow[]; pagination: ServerPagination; paymentTypes: readonly string[] }) {
  const [paymentType, setPaymentType] = usePaymentTypeFilter();
  const router = useRouter();
  const { hrefWithState } = useUrlState();
  const openSale = (saleNumber: string) => {
    const href = hrefWithState("/sales");
    router.push(`${href}${href.includes("?") ? "&" : "?"}record=${encodeURIComponent(saleNumber)}`);
  };
  const options = [{ value: ALL, label: "All payment types" }, ...paymentTypes.map(type => ({ value: type, label: type }))];
  return (
    <div className="flex flex-col gap-4">
      <SelectControl id="payment-type" label="Payment type" hideLabel size="sm" options={options}
        value={paymentType ?? ALL} onValueChange={value => setPaymentType(value === ALL ? null : value)} />
      <DataTable columns={PAYMENT_COLUMNS} rows={rows} rowKey={row => `${row.saleNumber}-${row.paymentTypeName}-${row.tradingDate}`} caption="Payments" density="compact"
        columnMenu pagination={pagination} onOpenRow={row => openSale(row.saleNumber)} openLabel={row => `Open sale ${row.saleNumber}`} />
    </div>
  );
}
