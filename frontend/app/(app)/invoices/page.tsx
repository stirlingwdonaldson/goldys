"use client";
import { listPage } from "@/lib/list-url";
import { useInvestigationUrl, investigationRange } from "@/lib/use-investigation-url";
import { QueryRegion } from "@/components/states/query-region";
import { invoiceReference, selectedInvoice, withSelectedInvoice } from "@/lib/invoice-reference";

import { Suspense, useCallback, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { readSort, tableSorting, SORT_FIELDS } from "@/lib/record-sort";
import { useApi } from "@/lib/demo-mode";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { LoadingState } from "@/components/states/loading-state";
import { EmptyState } from "@/components/states/empty-state";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { currencyColumn, dateColumn } from "@/components/data-table/columns";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { TimeRangeSelector, presetRange } from "@/components/ui/time-range-selector";
import { InvoiceMismatches, useInvoiceFlags } from "@/components/invoices/invoice-mismatches";
import { AttentionCallout } from "@/components/data-display/attention-callout";
import { StatCard } from "@/components/data-display/stat-card";
import { Section } from "@/components/layout/section";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InvoiceSheet } from "@/components/invoices/invoice-sheet";
import { EMPTY, formatDay } from "@/lib/format";
import type { InvoiceSummary } from "@/lib/api/types";

const PAGE_SIZE = 25;

function invoiceColumns(onOpen: (reference: string) => void): ColumnDef<InvoiceSummary>[] {
  return [
    {
      accessorKey: "supplierName",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Supplier" />,

      cell: ({ getValue }) => (
        <span className="block max-w-56 truncate" title={getValue<string>()}>
          {getValue<string>()}
        </span>
      ),
      meta: { title: "Supplier" },
      enableHiding: false,
    },
    {
      accessorKey: "invoiceNumber",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Invoice" />,
      cell: ({ row }) => (
        <Button id={`invoice-${encodeURIComponent(invoiceReference(row.original))}`} variant="link" className="h-auto p-0 underline"
          aria-label={`Open invoice ${row.original.invoiceNumber ?? "without a number"} from ${row.original.supplierName}`}
          onClick={(event) => { event.stopPropagation(); onOpen(invoiceReference(row.original)); }}>
          {row.original.invoiceNumber ?? "View invoice"}
        </Button>
      ),
      meta: { title: "Invoice" },
      enableHiding: false,
    },
    dateColumn("invoiceDate", "Date"),
    {
      id: "dueDate",
      accessorFn: (r) => r.dueDate ?? "",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Due" />,
      cell: ({ getValue }) => {
        const v = getValue<string>();
        return <span className="whitespace-nowrap">{v ? formatDay(v) : "—"}</span>;
      },
      meta: { title: "Due" },
      enableHiding: false,
    },
    currencyColumn("totalAmount", "Total", (r) => r.totalAmount),
    {
      accessorKey: "purchaseNumber",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Purchase" />,
      cell: ({ getValue }) => (getValue<string | null>() ?? "—"),
      meta: { title: "Purchase" },
    },
    {
      id: "pdf",
      accessorFn: (r) => (r.hasPdf ? "Yes" : "No"),
      header: ({ column }) => <DataTableColumnHeader column={column} title="PDF" />,
      cell: ({ row }) =>
        row.original.hasPdf ? (
          <Badge variant="secondary">Yes</Badge>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
      meta: { title: "PDF" },
    },
  ];
}

export default function InvoicesPage() {
  return (
    <Suspense fallback={<LoadingState rows={6} />}>
      <InvoicesContent />
    </Suspense>
  );
}

function InvoicesContent() {
  const queryApi = useApi();
  const sortUrl = useInvestigationUrl();
  const sort = readSort(sortUrl.params, SORT_FIELDS.invoices, "invoiceDate", "");
  const sorting = tableSorting(sort);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const investigation = useInvestigationUrl();
  const supplier = (params.get("supplier") ?? "").slice(0, 200);
  const range = investigationRange(new URLSearchParams(params.toString()), presetRange("year"));
  const { page } = listPage(new URLSearchParams(params.toString()));
  const setPage = (value: number) => investigation.update({ page: String(value) });

  const [order, setOrder] = useState<string[]>([]);

  const selected = selectedInvoice(params);

  const pushedInvoice = useRef(false);

  const setSelected = useCallback(
    (invoiceNumber: string | null, mode: "push" | "replace") => {
      const next = withSelectedInvoice(new URLSearchParams(params.toString()), invoiceNumber);
      next.set("from", range.from); next.set("to", range.to);
      const qs = next.toString();
      const url = qs ? `${pathname}?${qs}` : pathname;
      if (mode === "push") router.push(url, { scroll: false });
      else router.replace(url, { scroll: false });
    },
    [params, pathname, router, range.from, range.to],
  );

  const invoiceTrigger = useRef("");
  function openInvoice(invoiceNumber: string) {
    if (!selected) invoiceTrigger.current = `invoice-${encodeURIComponent(invoiceNumber)}`;
    if (selected) {
      setSelected(invoiceNumber, "replace");
    } else {
      pushedInvoice.current = true;
      setSelected(invoiceNumber, "push");
    }
  }

  function closeInvoice() {
    if (pushedInvoice.current) {
      pushedInvoice.current = false;
      router.back();
    } else {
      setSelected(null, "replace");
    }
  }

  const invoices = useQuery({ placeholderData: keepPreviousData, queryKey: ["listInvoices", sort, { supplier: supplier || undefined, from: range.from, to: range.to }, page, PAGE_SIZE], queryFn: ({ signal }) => queryApi.listInvoices({ supplier: supplier || undefined, from: range.from, to: range.to }, page, PAGE_SIZE, { signal, sort }
      ) });

  const { query: flagQuery, flags, toReview } = useInvoiceFlags();
  const items = invoices.data?.items ?? [];
  const total = invoices.data?.total ?? 0;

  const view = params.get("view") === "review" || params.get("view") === "all" ? params.get("view")! : toReview.length ? "review" : "all";
  const missingPdfs = flags.filter(flag => flag.flagType === "MISSING_PDF").length;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader help={<p>Open an invoice to inspect its recorded lines and, where available, download the source PDF. Invoice purchases do not establish consumed food cost or current usable stock. Missing PDFs or values remain unavailable; they are not zero.</p>}
        title="Invoices"
        description="Which supplier invoices need checking? Open any invoice for its lines and PDF."
        actions={<TimeRangeSelector value={range} onChange={(r) => { investigation.update({ ...r, page: null }); }} />}
      />

      {toReview.length && view !== "review" ? (
        <AttentionCallout title={`${toReview.length} invoice ${toReview.length === 1 ? "check needs" : "checks need"} review`}
          action={{ label: "Show checks", onClick: () => investigation.update({ view: "review" }) }}>
          These invoices do not match their PDF or are missing one, so supplier spend may be off until they are checked.
        </AttentionCallout>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Checks to review" value={flagQuery.isSuccess ? String(toReview.length) : EMPTY}
          hint={flagQuery.isSuccess ? (toReview.length ? "Across all invoice dates and suppliers" : "Nothing open right now") : flagQuery.isError ? "Couldn't load invoice checks" : "Loading checks"} />
        <StatCard label="Invoices in this period" value={invoices.isSuccess ? String(total) : EMPTY}
          hint={`${formatDay(range.from)} to ${formatDay(range.to)}${supplier ? `, supplier matching "${supplier}"` : ""}`} />
        <StatCard label="Missing PDFs" value={flagQuery.isSuccess ? String(missingPdfs) : EMPTY}
          hint={flagQuery.isSuccess ? (missingPdfs ? "Invoices with no PDF to compare against" : "Every checked invoice has a PDF") : "Loading checks"} />
      </div>

      <Tabs value={view} onValueChange={(value) => investigation.update({ view: value })}>
        <TabsList aria-label="Invoice view">
          <TabsTrigger value="review">Needs review{flagQuery.isSuccess ? ` (${toReview.length})` : ""}</TabsTrigger>
          <TabsTrigger value="all">All invoices{invoices.isSuccess ? ` (${total})` : ""}</TabsTrigger>
        </TabsList>
        <TabsContent value="review" forceMount className="data-[state=inactive]:hidden">
          <InvoiceMismatches />
        </TabsContent>
        <TabsContent value="all" forceMount className="flex flex-col gap-4 data-[state=inactive]:hidden">
          <Input
            aria-label="Supplier"
            placeholder="Filter by supplier"
            value={supplier}
            onChange={(e) => {
              investigation.update({ supplier: e.target.value, page: null, ...range });
            }}
            className="w-56 max-w-full"
          />
          <QueryRegion query={invoices} subject="Supplier invoices">
          {items.length === 0 ? (
            <EmptyState
              title="No invoices"
              description="No supplier invoices match this filter."
            />
          ) : (
            <DataTable
              columns={invoiceColumns(openInvoice)}
              data={items}
              pageSize={false}
              sorting={sorting}
              manualSorting
              sortingPending={invoices.isPlaceholderData}
              onSortingChange={(change) => { const next = typeof change === "function" ? change(sorting) : change; sortUrl.update({ "sort": next[0]?.id ?? "invoiceDate", "direction": next[0]?.desc ? "desc" : "asc", page: null });  }}
              getRowId={(r) => r.invoiceId ?? r.invoiceNumber}
              onRowClick={(r) => openInvoice(invoiceReference(r))}
              isRowSelected={(r) => (invoiceReference(r)) === selected}
              onRowOrderChange={(rows) => setOrder(rows.map((r) => invoiceReference(r)))}
              emptyMessage="No invoices match."
            />
          )}

          <Pager page={page} total={total} size={PAGE_SIZE} onPage={setPage} />
          </QueryRegion>
        </TabsContent>
      </Tabs>

      <Section title="About these figures">
        <ul className="list-disc space-y-2 pl-6 text-sm text-text-secondary">
          <li>The list covers invoice dates from {formatDay(range.from)} to {formatDay(range.to)}, inclusive. No comparison period is shown.</li>
          <li>Invoice checks cover every open check, whatever the invoice date or supplier.</li>
          <li>Payment status is not available here, so unpaid invoices cannot be listed.</li>
        </ul>
      </Section>

      <InvoiceSheet
        invoiceNumber={selected}
        order={order}
        onNavigate={(n) => setSelected(n, "replace")}
        onClose={closeInvoice}
        onRestoreFocus={() => (document.getElementById(invoiceTrigger.current || `invoice-${encodeURIComponent(selected ?? "")}`) ?? document.getElementById("main-content"))?.focus()}
      />
    </div>
  );
}

function Pager({
  page,
  total,
  size,
  onPage,
}: {
  page: number;
  total: number;
  size: number;
  onPage: (p: number) => void;
}) {
  const hasPrev = page > 0;
  const hasNext = (page + 1) * size < total;
  if (!hasPrev && !hasNext) return null;
  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground">
      <Button variant="outline" size="sm" disabled={!hasPrev} onClick={() => onPage(page - 1)}>
        Previous
      </Button>
      <span>
        {total > 0 ? `${page * size + 1}–${Math.min((page + 1) * size, total)}` : "0"} of {total}
      </span>
      <Button variant="outline" size="sm" disabled={!hasNext} onClick={() => onPage(page + 1)}>
        Next
      </Button>
    </div>
  );
}
