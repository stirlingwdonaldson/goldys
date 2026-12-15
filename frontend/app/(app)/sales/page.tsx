"use client";

import { Suspense, useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { readSort, tableSorting, SORT_FIELDS } from "@/lib/record-sort";
import { useInvestigationUrl } from "@/lib/use-investigation-url";
import { useApi } from "@/lib/demo-mode";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { DataTable } from "@/components/data-table/data-table";
import { currencyColumn, dateColumn, sourceColumn, traceColumn } from "@/components/data-table/columns";
import { TablePagination } from "@/components/data-table/table-pagination";
import { ProvenanceSheet } from "@/components/trust/provenance-sheet";
import { LoadingState } from "@/components/states/loading-state";
import { ErrorState } from "@/components/states/error-state";
import { EmptyState } from "@/components/states/empty-state";
import type { DailySales } from "@/lib/api";
import { formatCurrency, formatFullDay, formatShortDay } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { StatCard } from "@/components/data-display/stat-card";
import { DataQualifications, isIncompleteNotice } from "@/components/data-display/data-qualifications";
import { useReportUrl } from "@/components/trust/use-report-url";
import { Input } from "@/components/ui/input";
import { TimeRangeSelector } from "@/components/ui/time-range-selector";
import { AttentionCallout } from "@/components/data-display/attention-callout";
import { SalesByDayChart } from "@/components/reports/sales-by-day";
import { summariseSales } from "@/components/reports/sales-summary";
import Link from "next/link";
import { Button } from "@/components/ui/button";

function salesColumns(onTrace: (row: DailySales) => void): ColumnDef<DailySales>[] {
  return [
    dateColumn<DailySales>("date"),
    sourceColumn<DailySales>((r) => r.source),
    currencyColumn<DailySales>("totalSales", "Total sales", (r) => r.totalSales),
    currencyColumn<DailySales>("gst", "GST", (r) => r.gst),
    currencyColumn<DailySales>("net", "Net", (r) => r.net),
    traceColumn<DailySales>((r) => `sales for ${r.date} from ${r.source}`, onTrace),
  ];
}

export default function SalesPage() {
  return <Suspense fallback={<LoadingState rows={5} />}><SalesContent /></Suspense>;
}

function SalesContent() {
  const queryApi = useApi();
  const sortUrl = useInvestigationUrl();
  const sort = readSort(sortUrl.params, SORT_FIELDS.sales, "date", "");
  const sorting = tableSorting(sort);

  const { params, update, page, pageSize, container, target, openTrace, closeTrace, restoreFocus } = useReportUrl("sales.gross", "Gross sales");
  const source = params.get("source") ?? "";
  const from = params.get("from") || undefined;
  const to = params.get("to") || undefined;
  const sales = useQuery({ placeholderData: keepPreviousData, queryKey: ["listDailySales", sort, { source }, page, pageSize], queryFn: ({ signal }) => queryApi.listDailySales({ source: source || undefined }, page, pageSize, { signal, sort }) });
  const trend = useQuery({ queryKey: ["getSalesTrend", from, to], queryFn: ({ signal }) => queryApi.getSalesTrend(from, to, { signal }) });
  const columns = useMemo(
    () => salesColumns((r) => openTrace(r.date)),
    [openTrace],
  );
  const points = trend.data?.points ?? [];
  const range = trend.data?.provenance?.range ?? (points.length ? { from: points[0].date, to: points.at(-1)!.date } : undefined);
  const header = (
    <PageHeader title="Sales" description="What the pub has taken, ex GST, and how it compares with the week before."
      help={<p>Figures are net sales excluding GST, reconciled to one figure per day across sources. Missing amounts are unavailable, not zero.</p>}
      actions={range ? <TimeRangeSelector value={{ from: from ?? range.from, to: to ?? range.to }} onChange={(next) => update({ from: next.from, to: next.to })} /> : null} />
  );

  if (sales.isPending || trend.isPending) return <div className="flex min-w-0 flex-col gap-8">{header}<LoadingState rows={5} /></div>;
  const error = sales.error ?? trend.error;
  if (error) {
    return (
      <div className="flex min-w-0 flex-col gap-8">
        {header}
        <ErrorState
          title="Couldn't load sales"
          message={error.message}
          onRetry={() => {
            sales.refetch();
            trend.refetch();
          }}
        />
      </div>
    );
  }
  const rows = sales.data?.items ?? [];
  const total = sales.data?.total ?? 0;
  const summary = summariseSales(points);
  const incomplete = (trend.data?.notices ?? []).filter(isIncompleteNotice);
  const scope = range ? `${formatShortDay(range.from)} to ${formatShortDay(range.to)}` : "the shown period";

  return (
    <div ref={container} tabIndex={-1} className="flex min-w-0 flex-col gap-8">
      {header}

      {incomplete.length ? (
        <AttentionCallout title="Some days' sales are incomplete"
          action={<Button asChild variant="outline" size="sm"><Link href="/reconciliation">Review reconciliation</Link></Button>}>
          Totals below include only the amounts that are known. {incomplete[0]}
        </AttentionCallout>
      ) : null}

      <section aria-label="Sales summary" className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Latest trading day" value={formatCurrency(summary.latest?.total ?? null)} delta={summary.latest?.delta}
          hint={summary.latest ? formatFullDay(summary.latest.date) : "No day in this period has a value"} />
        <StatCard label="Last 7 days" value={formatCurrency(summary.last7.total)} delta={summary.last7.delta}
          hint={`${summary.last7.recorded} of ${summary.last7.days} days recorded`} />
        <StatCard label="Whole period" value={formatCurrency(summary.period.total)}
          hint={`${scope}, ${summary.period.recorded} of ${summary.period.days} days recorded`} />
      </section>

      <SalesByDayChart points={points} />

      {total === 0 ? (
        <EmptyState
          title="No sales data"
          description="Daily sales will appear here once sources ingest."
        />
      ) : (
        <Section title="Each source's daily totals"
          description="Sources report the same sales, so don't add them together. Trace shows how a day's figure was reconciled."
          help={<p>Lists every trading date you can see, not only the chart&apos;s period. Sorting applies across all pages.</p>}
          actions={<Input aria-label="Filter sources" placeholder="Filter sources" value={source} onChange={(event) => update({ source: event.target.value, page: null })} className="w-56" />}>
          <DataTable
            columns={columns}
            data={rows}
            pageSize={false}
            sorting={sorting}
            manualSorting
            sortingPending={sales.isPlaceholderData}
            onSortingChange={(change) => { const next = typeof change === "function" ? change(sorting) : change; sortUrl.update({ "sort": next[0]?.id ?? "date", "direction": next[0]?.desc ? "desc" : "asc", page: null });  }}
            getRowId={(r) => `${r.date}-${r.source}`}
          />
          <TablePagination
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={(value) => update({ page: String(value) })}
            onPageSizeChange={(value) => update({ size: String(value), page: null })}
          />
        </Section>
      )}

      <DataQualifications label="Net sales coverage" scope={scope} notices={trend.data?.notices} recovery={{ href: "/reconciliation", label: "Review reconciliation" }} />

      <ProvenanceSheet target={target} onClose={closeTrace} onRestoreFocus={restoreFocus} />
    </div>
  );
}
