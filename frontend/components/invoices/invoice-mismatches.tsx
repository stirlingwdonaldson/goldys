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
import { Section } from "@/components/layout/section";
import { StatCard } from "@/components/data-display/stat-card";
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

export function InvoiceMismatches() {
  const api = useApi();
  const query = useQuery({ queryKey: ["listInvoiceFlags"], queryFn: ({ signal }) => api.listInvoiceFlags({ signal }) });
  const flags = query.data ?? [];
  const counts = new Map<string, number>();
  for (const flag of flags) counts.set(flag.flagType, (counts.get(flag.flagType) ?? 0) + 1);
  return <div id="mismatches" className="scroll-mt-6">
    <Section title="Invoice mismatches">
      <p className="text-sm text-muted-foreground">All currently open invoice checks, across all invoice dates and suppliers. PDF-only lines remain here for comparison, outside Needs attention. Counts are checks, not unique invoices.</p>
      <QueryRegion query={query} subject="Invoice mismatches">
        {flags.length === 0 ? <EmptyState title="No open invoice mismatches" description="No open checks were returned. This does not establish complete source coverage." /> : <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[...counts].sort(([a], [b]) => a.localeCompare(b)).map(([type, count]) => <StatCard key={type} label={invoiceFlagLabel(type)} value={String(count)} hint="Open checks" />)}
          </div>
          <DataTable columns={columns} data={flags} filterColumn="search" filterPlaceholder="Search mismatches, invoice, stock code or PDF" initialSorting={[{ id: "occurredAt", desc: true }]} emptyMessage="No mismatches match this search." />
        </>}
      </QueryRegion>
    </Section>
  </div>;
}
