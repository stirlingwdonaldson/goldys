"use client";

import { MissingValue } from "@/components/states/missing-value";
import { RecordSheet, type RecordField } from "@/components/tables/record-sheet";
import { formatValue } from "@/lib/format";
import { amount, type SaleRecord } from "@/lib/sales/sales";
import { useOpenSale } from "@/lib/url-state/hooks";
import { dayLabel } from "@/lib/url-state/period";

function money(value: number | null) {
  return value === null ? <MissingValue /> : formatValue(value, "currency", { cents: true });
}

function total(values: (number | null)[]): number | null {
  return values.some(value => value === null) ? null : values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
}

export function SaleSheet({ record }: { record: SaleRecord | null }) {
  const { sale, closeSale } = useOpenSale();
  const open = Boolean(sale && record && record.saleNumber === sale);
  if (!record) return <RecordSheet open={false} onClose={closeSale} title="" fields={[]} />;
  const date = record.items[0]?.tradingDate ?? record.payments[0]?.tradingDate ?? record.deleted?.tradingDate ?? null;
  const rungUp = total(record.items.map(item => amount(item.amount)));
  const paid = total(record.payments.map(payment => amount(payment.amount)));
  const fields: RecordField[] = record.deleted ? [
    { label: "Amount incl. GST", value: money(amount(record.deleted.totalIncTax)) },
    { label: "Rung up by", value: record.deleted.staffName ?? <MissingValue /> },
    { label: "Deleted by", value: record.deleted.deletedByStaffName ?? <MissingValue /> },
    { label: "Register", value: record.deleted.openedRegisterName ?? <MissingValue /> },
    { label: "Note", value: record.deleted.note ?? <MissingValue reason="No note given" /> },
  ] : [
    { label: "Rung up incl. GST", value: money(rungUp) },
    { label: "Paid", value: money(paid) },
    { label: "Staff", value: record.items[0]?.staffName ?? record.payments[0]?.staffName ?? <MissingValue /> },
    { label: "Register", value: record.items[0]?.registerName ?? record.payments[0]?.registerName ?? <MissingValue /> },
    { label: "Table", value: record.items[0]?.tableNumber ?? <MissingValue reason="Not a table order" /> },
  ];
  const found = record.deleted || record.items.length || record.payments.length;
  return (
    <RecordSheet open={open} onClose={closeSale}
      title={record.deleted ? `Deleted order ${record.saleNumber}` : `Sale ${record.saleNumber}`}
      description={found ? (date ? dayLabel(date) : undefined) : "This sale isn't in the period in view."}
      fields={found ? fields : []}>
      {record.items.length ? (
        <section aria-label="Items" className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Items</h3>
          <ul className="flex flex-col divide-y text-sm">
            {record.items.map(item => (
              <li key={item.receiptLineId} className="flex items-baseline justify-between gap-4 py-2">
                <span className="min-w-0">{item.quantitySold ?? "—"} × {item.itemName ?? "Unnamed item"}<span className="block text-xs text-muted-foreground">{item.categoryName}</span></span>
                <span className="font-medium tabular-nums">{money(amount(item.amount))}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {record.payments.length ? (
        <section aria-label="Payments" className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Payments</h3>
          <ul className="flex flex-col divide-y text-sm">
            {record.payments.map((payment, index) => (
              <li key={index} className="flex items-baseline justify-between gap-4 py-2">
                <span>{payment.paymentTypeName ?? "Unknown type"}{amount(payment.tip) ? <span className="block text-xs text-muted-foreground">Tip {money(amount(payment.tip))}</span> : null}</span>
                <span className="font-medium tabular-nums">{money(amount(payment.amount))}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </RecordSheet>
  );
}
