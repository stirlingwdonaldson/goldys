"use client";

import { Suspense, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { CalendarDays } from "lucide-react";
import { readSort, tableSorting } from "@/lib/record-sort";
import { useApi } from "@/lib/demo-mode";
import { useQuery } from "@tanstack/react-query";
import type { DailyCovers, ReservationSummary } from "@/lib/api";
import { LoadingState } from "@/components/states/loading-state";
import { ErrorState } from "@/components/states/error-state";
import { AwaitingData } from "@/components/states/awaiting-data";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { StatCard } from "@/components/data-display/stat-card";
import { formatFullDay, formatNumber, formatPercent } from "@/lib/format";
import { AnalysisChart } from "@/components/widgets/analysis-chart";
import type { ChartWidget } from "@/components/widgets/types";
import { AttentionCallout } from "@/components/data-display/attention-callout";
import { EmptyState } from "@/components/states/empty-state";
import { DataTable } from "@/components/data-table/data-table";
import { dateColumn, numberColumn, sourceColumn, traceColumn } from "@/components/data-table/columns";
import { useReportUrl } from "@/components/trust/use-report-url";
import { Badge } from "@/components/ui/badge";
import { ProvenanceSheet } from "@/components/trust/provenance-sheet";

function today(): string {
  return new Date().toLocaleDateString("en-CA");
}

function last30Days(): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to.getFullYear(), to.getMonth(), to.getDate() - 29);
  return { from: from.toLocaleDateString("en-CA"), to: to.toLocaleDateString("en-CA") };
}

function coversColumns(onTrace: (row: DailyCovers) => void): ColumnDef<DailyCovers>[] {
  return [
    dateColumn<DailyCovers>("date"),
    numberColumn<DailyCovers>("covers", "Covers", (r) => r.covers),
    sourceColumn<DailyCovers>((r) => r.authoritativeSource, { id: "authoritativeSource" }),
    {
      accessorKey: "hasConflict",
      header: "Sources",
      cell: ({ row }) =>
        row.original.hasConflict ? (
          <Badge variant="conflict">Disagree</Badge>
        ) : (
          <span className="text-muted-foreground">Agree</span>
        ),
      meta: { title: "Sources" },
    },
    traceColumn<DailyCovers>((r) => `covers for ${r.date}`, onTrace),
  ];
}

function SummaryStats({ s }: { s: ReservationSummary }) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatCard label="Bookings" value={formatNumber(s.bookings)} hint={`${formatNumber(s.walkIns)} walk-ins, ${formatNumber(s.cancelled)} cancelled`} />
      <StatCard label="Covers" value={formatNumber(s.covers)} hint={s.avgPartySize == null ? "Average party size unavailable" : `${formatNumber(s.avgPartySize, 1)} guests per booking`} help="Covers come from booking sizes, so they estimate attendance rather than count heads." />
      <StatCard label="No-shows" value={formatNumber(s.noShows)} hint={s.noShowRate == null ? "Rate unavailable" : `${formatPercent(s.noShowRate)} of bookings`} />
      <StatCard label="Bookings that arrived" value={formatPercent(s.bookingToCoverConversion)} help="The share of bookings that turned into covers." />
    </div>
  );
}

export default function ReservationsPage() {
  return <Suspense fallback={<LoadingState rows={3} />}><ReservationsContent /></Suspense>;
}

function ReservationsContent() {
  const queryApi = useApi();
  const [{ from, to }] = useState(() => last30Days());
  const [summaryDate] = useState(() => today());
  const { params, update, page, pageSize, container, target, openTrace, closeTrace, restoreFocus } = useReportUrl("reservations.covers", "Covers");
  const sorting = tableSorting(readSort(params, ["date", "covers"], "date"));
  const summary = useQuery({ queryKey: ["getReservationSummary", summaryDate], queryFn: ({ signal }) => queryApi.getReservationSummary(summaryDate, { signal }) });
  const covers = useQuery({ queryKey: ["listDailyCovers", from, to], queryFn: ({ signal }) => queryApi.listDailyCovers(from, to, { signal }) });
  const columns = useMemo(
    () =>
      coversColumns((r) =>
        openTrace(r.date),
      ),
    [openTrace],
  );

  if (summary.isPending) return <LoadingState rows={3} />;
  if (summary.isLoadingError) {
    return (
      <ErrorState
        title="Couldn't load reservations"
        message={summary.error.message}
        onRetry={summary.refetch}
      />
    );
  }

  const conflicts = (covers.data ?? []).filter(day => day.hasConflict).length;
  const coversChart: ChartWidget = {
    schemaVersion: 2, id: "reservations-covers", type: "chart", kind: "BAR", title: "Covers by day, last 30 days", yFormat: "number", stacked: false, horizontal: false,
    series: [{ key: "covers", label: "Covers", points: [...(covers.data ?? [])].sort((a, b) => a.date.localeCompare(b.date)).map(day => ({ x: day.date, y: day.covers })) }],
  };

  return (
    <div ref={container} tabIndex={-1} className="flex min-w-0 flex-col gap-8">
      <PageHeader help={<p>Bookings count reservations; covers are estimated from booking sizes, not a verified headcount. Declared no-shows and cancelled bookings are separate states. Rates without a usable denominator are unavailable. Trace a daily covers row to inspect its sources and resolution before using the figure.</p>} title="Reservations" description={`Who is booked in for ${formatFullDay(summary.data?.date ?? summaryDate)}, and how covers ran over the last 30 days.`} />

      {conflicts ? (
        <AttentionCallout title={`OpenTable and another source disagree on covers for ${conflicts} ${conflicts === 1 ? "day" : "days"}`} action={{ href: "/reconciliation", label: "Resolve in Reconciliation" }}>
          Those days are marked in the table below. Covers may change once the conflict is resolved.
        </AttentionCallout>
      ) : null}

      {summary.data ? (
        <SummaryStats s={summary.data} />
      ) : (
        <AwaitingData
          label="Reservations"
          description="Today's covers, bookings, no-shows, and walk-ins."
          reason="Awaiting OpenTable reporting."
          icon={CalendarDays}
        />
      )}

      {covers.isPending ? <LoadingState rows={4} /> : null}
      {covers.error ? (
        <ErrorState
          title="Couldn't load daily covers"
          message={covers.error.message}
          onRetry={covers.refetch}
        />
      ) : null}
      {covers.data && covers.data.length === 0 ? (
        <EmptyState
          title="No covers yet"
          description="Daily covers appear here once OpenTable data is resolved."
        />
      ) : null}
      {covers.data && covers.data.length > 0 ? <>
        <AnalysisChart widget={coversChart} />
        <Section title="Daily covers" description={`${formatFullDay(from)} to ${formatFullDay(to)}. Sorting applies to the whole range.`}>
          <DataTable
            columns={columns}
            data={covers.data}
            pageSize={pageSize}
            pagination={{ pageIndex: page, pageSize }}
            onPaginationChange={change => { const next = typeof change === "function" ? change({ pageIndex: page, pageSize }) : change; update({ page: String(next.pageIndex), size: String(next.pageSize) }); }}
            sorting={sorting}
            onSortingChange={change => { const next = typeof change === "function" ? change(sorting) : change; update({ sort: next[0]?.id ?? "date", direction: next[0]?.desc ? "desc" : "asc", page: null }); }}
            getRowId={(r) => r.date}
          />
        </Section>
      </> : null}

      <p className="border-t border-border pt-4 text-xs text-muted-foreground">Dates follow this browser&apos;s calendar, not a configured trading-day calendar. The summary covers one date; the chart and table cover the last 30 days. No prior-period comparison is available yet.</p>

      <ProvenanceSheet target={target} onClose={closeTrace} onRestoreFocus={restoreFocus} />
    </div>
  );
}
