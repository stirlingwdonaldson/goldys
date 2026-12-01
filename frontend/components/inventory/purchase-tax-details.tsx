"use client";

import Link from "next/link";
import type { SupplierCogs } from "@/lib/api/types";
import { InformationHint } from "@/components/data-display/information-hint";
import { formatCurrency } from "@/lib/format";

/** Recorded amounts remain evidence; unknown applicability never implies a missing tax charge. */
export function PurchaseTaxDetails({ supplier }: { supplier: SupplierCogs }) {
  const lines = supplier.wetLines ?? [];
  const relevant = lines.filter(line => line.applicability !== "NOT_APPLICABLE" || line.amount !== null);
  const applicable = supplier.wetApplicability === "APPLICABLE" || lines.some(line => line.applicability === "APPLICABLE");
  const unknown = supplier.wetApplicability === "UNKNOWN" || (!supplier.wetApplicability && !lines.length) || lines.some(line => line.applicability === "UNKNOWN");
  const label = applicable ? "WET purchase details" : "Purchase tax details";
  return <div className="inline-flex items-center gap-1">
    <span className="text-xs text-muted-foreground">{applicable ? "WET" : unknown ? "Applicability unknown" : "WET not applicable"}</span>
    {relevant.length || supplier.wetAmount !== null || (supplier.wetLineCount ?? 0) > lines.length ? <InformationHint label={`${supplier.supplier}: ${label}`}>
      {supplier.wetAmount !== null ? <p>Recorded WET subtotal: <span className="tabular-nums">{formatCurrency(supplier.wetAmount)}</span></p> : null}
      <p>Amounts come from purchase evidence. Blank amounts are unknown, never assumed zero. Product and invoice names below are source labels.</p>
      {(supplier.wetLineCount ?? 0) > lines.length ? <p>Showing the first {lines.length} of {supplier.wetLineCount} purchase lines. <Link href="/invoices" className="underline">Browse invoices for remaining evidence</Link>.</p> : null}
      <ul className="space-y-3">{relevant.map((line, i) => <li key={`${line.invoiceId}:${i}`}>
        <p className="font-medium text-foreground">{line.product} · {line.invoiceNumber ?? "Invoice unknown"}</p>
        <p>{line.applicability === "UNKNOWN" ? "Applicability unknown" : line.applicability === "NOT_APPLICABLE" ? "Not applicable" : "WET applies"}{line.amount !== null ? ` · Recorded ${formatCurrency(line.amount)}` : line.applicability === "APPLICABLE" ? " · Amount not recorded" : ""}</p>
      </li>)}</ul>
    </InformationHint> : null}
  </div>;
}
