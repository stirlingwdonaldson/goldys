"use client";

import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useApi } from "@/lib/demo-mode";
import type { InvoiceIngestFlag } from "@/lib/api/types";
import { invoiceFlagLabel } from "@/lib/work-queue";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { QueryRegion } from "@/components/states/query-region";
import { EmptyState } from "@/components/states/empty-state";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";

const columns: ColumnDef<InvoiceIngestFlag>[] = [
  { id: "search", accessorFn: (flag) => [invoiceFlagLabel(flag.flagType), flag.invoiceNumber, flag.pdfFilename, flag.stockCode, flag.detail].filter(Boolean).join(" "),
    header: "Mismatch", cell: ({ row }) => invoiceFlagLabel(row.original.flagType), meta: { title: "Mismatch" }, enableHiding: false },
  ...([ ["invoiceNumber", "Invoice"], ["stockCode", "Stock code"], ["pdfFilename", "PDF"], ["detail", "Detail"] ] as const).map(([key, title]): ColumnDef<InvoiceIngestFlag> => ({
    accessorKey: key, header: ({ column }) => <DataTableColumnHeader column={column} title={title} />,
    cell: ({ row }) => <span className="block max-w-96 whitespace-normal wrap-break-word">{row.original[key] ?? "—"}</span>, meta: { title },
  })),
  { accessorKey: "occurredAt", header: ({ column }) => <DataTableColumnHeader column={column} title="Detected" />,
    cell: ({ row }) => formatDateTime(row.original.occurredAt), meta: { title: "Detected" } },
];

/** Open invoice checks. PDF-only lines are kept for comparison but do not need review. */
export function useInvoiceFlags() {
  const api = useApi();
  const query = useQuery({ queryKey: ["listInvoiceFlags"], queryFn: ({ signal }) => api.listInvoiceFlags({ signal }) });
  const flags = query.data ?? [];
  const toReview = flags.filter(flag => flag.flagType !== "PDF_ONLY_LINE");
  return { query, flags, toReview };
}

export function invoiceCheckCounts(flags: InvoiceIngestFlag[]) {
  const counts = new Map<string, number>();
  for (const flag of flags) counts.set(flag.flagType, (counts.get(flag.flagType) ?? 0) + 1);
  return [...counts].sort(([a], [b]) => a.localeCompare(b));
}

/** The table of open invoice checks, with a one-line count by kind. */
export function InvoiceMismatches() {
  const { query, flags } = useInvoiceFlags();
  return <div id="mismatches" className="flex scroll-mt-6 flex-col gap-4">
    <QueryRegion query={query} subject="Invoice mismatches">
      {flags.length === 0 ? <EmptyState title="No open invoice mismatches" description="No open checks were returned. This does not establish complete source coverage." /> : <>
        <ul aria-label="Open checks by kind" className="flex flex-wrap gap-2">
          {invoiceCheckCounts(flags).map(([type, count]) => <li key={type}><Badge variant={type === "PDF_ONLY_LINE" ? "neutral" : "conflict"}>{invoiceFlagLabel(type)}: {count}</Badge></li>)}
        </ul>
        <DataTable columns={columns} data={flags} filterColumn="search" filterPlaceholder="Search mismatches, invoice, stock code or PDF" initialSorting={[{ id: "occurredAt", desc: true }]} emptyMessage="No mismatches match this search." />
        <p className="text-xs text-text-secondary">Counts are checks, not unique invoices. Lines only on the PDF are kept here for comparison and are not counted as needing review.</p>
      </>}
    </QueryRegion>
  </div>;
}
