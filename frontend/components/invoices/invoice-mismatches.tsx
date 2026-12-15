"use client";

import Link from "next/link";
import { InvoiceCheckReview } from "./invoice-check-review";
import { OptionSelect } from "@/components/ui/option-select";
import { Button } from "@/components/ui/button";
import { useInvestigationUrl } from "@/lib/use-investigation-url";
import { invoiceNextStep } from "@/lib/invoice-resolution";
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

function columns(onReview: (id: string) => void, onOpen?: (reference: string) => void): ColumnDef<InvoiceIngestFlag>[] { return [
  { id: "search", accessorFn: (flag) => [invoiceFlagLabel(flag.flagType), flag.invoiceNumber, flag.pdfFilename, flag.stockCode, flag.detail].filter(Boolean).join(" "),
    header: "Mismatch", cell: ({ row }) => invoiceFlagLabel(row.original.flagType), meta: { title: "Mismatch" }, enableHiding: false },
  ...([ ["invoiceNumber", "Invoice"], ["stockCode", "Stock code"], ["pdfFilename", "PDF"], ["detail", "Detail"] ] as const).map(([key, title]): ColumnDef<InvoiceIngestFlag> => ({
    accessorKey: key, header: ({ column }) => <DataTableColumnHeader column={column} title={title} />,
    cell: ({ row }) => <span className="block max-w-96 truncate" title={row.original[key] ?? undefined}>{row.original[key] ?? "—"}</span>, meta: { title },
  })),
  { id: "actions", header: "Next step", cell: ({ row: { original: flag } }) => <div className="flex items-center gap-2">
    {flag.id ? <Button variant="outline" size="sm" onClick={() => onReview(flag.id!)}>Review check</Button> : null}
    {flag.invoiceNumber && onOpen ? <Button variant="outline" size="sm" onClick={() => onOpen(`number:${flag.invoiceNumber}`)}>Inspect invoice {flag.invoiceNumber}</Button> : null}
    <Button asChild variant="outline" size="sm"><Link href="/data-health#invoice-recovery">Check invoice collection</Link></Button>
  </div> },
  { accessorKey: "occurredAt", header: ({ column }) => <DataTableColumnHeader column={column} title="Detected" />,
    cell: ({ row }) => formatDateTime(row.original.occurredAt), meta: { title: "Detected" } },
]; }

export function InvoiceMismatches({ onOpen }: { onOpen?: (reference: string) => void }) {
  const url = useInvestigationUrl();
  const type = url.params.get("check");
  const select = (value: string | null) => { url.update({ check: value }, "push"); requestAnimationFrame(() => document.getElementById("mismatch-results")?.focus()); };
  const api = useApi();
  const accepted = url.params.get("reviewStatus") === "accepted";
  const status = accepted ? "all" : "open";
  const query = useQuery({ queryKey: ["listInvoiceFlags", status], queryFn: ({ signal }) => api.listInvoiceFlags({ signal, status }) });
  const allFlags = query.data ?? [];
  const flags = allFlags.filter(flag => accepted ? Boolean(flag.acceptedAt) : !flag.acceptedAt);
  const counts = new Map<string, number>();
  for (const flag of flags) counts.set(flag.flagType, (counts.get(flag.flagType) ?? 0) + 1);
  return <div id="mismatches" className="scroll-mt-6">
    <Section title="Invoice mismatches">
      <p className="text-sm text-muted-foreground">All currently open invoice checks, across all invoice dates and suppliers. PDF-only lines remain here for comparison, outside Needs attention. Counts are checks, not unique invoices.</p>
      <OptionSelect label="Review status" value={accepted ? "accepted" : "open"} options={[{ value: "open", label: "Needs review" }, { value: "accepted", label: "Accepted exceptions" }]} onChange={value => url.update({ reviewStatus: value === "open" ? null : value, check: null }, "push")} />
      <QueryRegion query={query} subject="Invoice mismatches">
        {flags.length === 0 ? <EmptyState title={accepted ? "No accepted exceptions" : "No open invoice mismatches"} description={accepted ? "No accepted exceptions were returned." : "No checks need review. This does not establish complete source coverage."} /> : <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[...counts].sort(([a], [b]) => a.localeCompare(b)).map(([type, count]) => <StatCard key={type} label={invoiceFlagLabel(type)} value={String(count)} hint={accepted ? "Accepted exceptions" : "Open checks"} action={{ label: `Review ${invoiceFlagLabel(type)}`, onClick: () => select(type), selected: url.params.get("check") === type }} />)}
          </div>
          <div id="mismatch-results" tabIndex={-1} className="space-y-3 scroll-mt-6 outline-none">
          {type ? <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-medium">{invoiceFlagLabel(type)} · {flags.filter(flag => flag.flagType === type).length} checks</h3><Button variant="outline" onClick={() => select(null)}>Show all checks</Button></div> : null}
          {type ? <p className="text-sm text-muted-foreground">{invoiceNextStep(type)}</p> : null}
          <DataTable key={type ?? "all"} columns={columns(id => url.openPanel("review", id), onOpen)} data={type ? flags.filter(flag => flag.flagType === type) : flags} filterColumn="search" filterPlaceholder="Search mismatches, invoice, stock code or PDF" initialSorting={[{ id: "occurredAt", desc: true }]} emptyMessage="No open checks match this filter." />
          </div>
        </>}
      </QueryRegion>
    </Section>
    <InvoiceCheckReview id={url.params.get("review")} onClose={() => url.closePanel("review")} onRestoreFocus={event => url.restoreFocus(event, document.getElementById("mismatch-results"))} />
  </div>;
}
