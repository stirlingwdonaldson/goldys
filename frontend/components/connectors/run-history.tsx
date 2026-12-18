"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Activity, AlertTriangle, Gauge, XCircle } from "lucide-react";
import { useApi } from "@/lib/demo-mode";
import { Section } from "@/components/layout/section";
import { QueryRegion } from "@/components/states/query-region";
import { StatCard } from "@/components/data-display/stat-card";
import { DataTable } from "@/components/data-table/data-table";
import { SourceLabel } from "@/components/sources/source-tile";
import { ConnectorStatusBadge } from "@/components/connectors/connector-status-badge";
import { FailureClassBadge } from "@/components/connectors/failure-class-badge";
import { FAILURE_CLASS } from "@/lib/data-completeness";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { RunDayHeatmaps } from "./run-day-heatmaps";
import { WidgetRenderer } from "@/components/widgets/widget-renderer";
import type { BarChartWidget } from "@/components/widgets/types";
import { EMPTY, formatDateTime, formatNumber, formatPercent } from "@/lib/format";
import { aggregatePlatforms, datasetKey, datasetLabel, formatDurationSeconds, historyStatusToConnectorStatus, type RunHistoryPlatformSummary } from "@/lib/run-history";
import type {
  ClassifiedFailure,
  ClosureBasis,
  ConnectorRunHistory,
  RunHistoryConnectorSummary,
  RunHistoryDatasetSummary,
  RunHistoryFailureCause,
  RunHistoryFailureEvent,
  RunHistoryRun,
} from "@/lib/api/types";

const RANGES = [7, 30, 90] as const;

export function ConnectorRunHistory() {
  const api = useApi();
  const [days, setDays] = useState<number>(30);
  const query = useQuery({
    queryKey: ["connectorRunHistory", days],
    queryFn: ({ signal }) => api.getConnectorRunHistory(days, { signal }),
  });

  return (
    <div className="flex flex-col gap-4" aria-labelledby="run-history-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 id="run-history-title" className="text-lg font-semibold">Run history</h2>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
            How often each source&apos;s runs worked in the selected window, and what went wrong when they didn&apos;t.
          </p>
        </div>
        <ToggleGroup type="single" value={String(days)} onValueChange={(value) => value && setDays(Number(value))} attached size="sm" aria-label="Run history period">
          {RANGES.map((range) => (
            <ToggleGroupItem key={range} value={String(range)} aria-label={`Show ${range} days`}>{range} days</ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <QueryRegion query={query} subject="run history">
        {query.data ? <RunHistoryBody data={query.data} /> : null}
      </QueryRegion>
    </div>
  );
}

function RunHistoryBody({ data }: { data: ConnectorRunHistory }) {
  const success = sum(data.connectors, (c) => c.success);
  const partial = sum(data.connectors, (c) => c.partial);
  const failed = sum(data.connectors, (c) => c.failed);
  const noNewData = sum(data.connectors, (c) => c.noNewData);
  const running = sum(data.connectors, (c) => c.running);
  const withNotes = sum(data.connectors, (c) => c.withNotes);
  const completed = data.totalRuns - running;
  const clean = success + noNewData;
  const failureDurations = data.connectors
    .filter((c) => c.meanFailureDurationSeconds != null && c.partial + c.failed > 0)
    .reduce(
      (acc, c) => ({
        weighted: acc.weighted + (c.meanFailureDurationSeconds ?? 0) * (c.partial + c.failed),
        runs: acc.runs + c.partial + c.failed,
      }),
      { weighted: 0, runs: 0 },
    );
  const platforms = aggregatePlatforms(data.connectors);
  const datasets = aggregateDatasets(data.datasets);

  return (
    <>
      <p className="text-xs text-muted-foreground">
        From {formatDateTime(data.from)} to {formatDateTime(data.to)}: {formatNumber(data.totalRuns)} recorded runs.{" "}
        {data.recentRunsTruncated ? `The latest ${data.recentRuns.length} runs are shown in detail.` : "All runs are shown in detail."}
        {data.recentFailuresTruncated ? ` The latest ${data.recentFailures.length} failures are listed.` : ""}
      </p>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Run outcomes">
        <StatCard label="Runs that worked" value={rate(clean, completed)} hint={`Includes ${formatNumber(noNewData)} quiet runs with no new data`} icon={Gauge} />
        <StatCard label="Failed runs" value={formatNumber(failed)} hint={`${rate(failed, completed)} of completed runs`} icon={XCircle} />
        <StatCard label="Partly imported runs" value={formatNumber(partial)} hint={`${rate(partial, completed)} of completed runs`} icon={AlertTriangle} />
        <StatCard label="Total runs" value={formatNumber(data.totalRuns)} hint={`${formatNumber(running)} still running`} icon={Activity} />
      </section>

      <RunDayHeatmaps daily={data.sourceDaily} />

      <Tabs defaultValue="failures">
        <TabsList aria-label="Run history detail" className="h-auto max-w-full flex-wrap justify-start">
          <TabsTrigger value="failures">Recent failures</TabsTrigger>
          <TabsTrigger value="causes">Failure causes</TabsTrigger>
          <TabsTrigger value="platforms">By source</TabsTrigger>
          <TabsTrigger value="connectors">By connector</TabsTrigger>
          <TabsTrigger value="datasets">By dataset</TabsTrigger>
          <TabsTrigger value="notes">Data notes</TabsTrigger>
          <TabsTrigger value="runs">Recent runs</TabsTrigger>
          <TabsTrigger value="trend">Daily trend</TabsTrigger>
        </TabsList>

        <TabsContent value="platforms">
      <Section title="Outcomes by platform" description="Recorded runs per source system, including quiet runs and runs still in flight." card>
        <DataTable<RunHistoryPlatformSummary, unknown>
          data={platforms}
          pageSize={false}
          getRowId={(row) => row.source}
          emptyMessage="No runs in this window."
          columns={[
            { accessorKey: "source", header: "Platform", cell: ({ row }) => <SourceLabel source={row.original.source} /> },
            { accessorKey: "total", header: "Runs", cell: ({ row }) => <span className="tabular-nums">{formatNumber(row.original.total)}</span> },
            { accessorKey: "success", header: "Successful", cell: ({ row }) => <span className="tabular-nums text-status-success">{formatNumber(row.original.success)}</span> },
            { accessorKey: "partial", header: "Partial", cell: ({ row }) => <span className="tabular-nums text-status-conflict">{formatNumber(row.original.partial)}</span> },
            { accessorKey: "failed", header: "Failed", cell: ({ row }) => <span className="tabular-nums text-destructive">{formatNumber(row.original.failed)}</span> },
            { accessorKey: "noNewData", header: "No new data", cell: ({ row }) => <span className="tabular-nums text-muted-foreground">{formatNumber(row.original.noNewData)}</span> },
            { accessorKey: "running", header: "Running", cell: ({ row }) => <span className="tabular-nums">{formatNumber(row.original.running)}</span> },
            { id: "cleanRate", header: "Clean rate", cell: ({ row }) => <span className="tabular-nums">{rate(row.original.success + row.original.noNewData, row.original.total - row.original.running)}</span> },
            { accessorKey: "lastRunAt", header: "Last run", cell: ({ row }) => timeCell(row.original.lastRunAt) },
            { accessorKey: "lastFailureAt", header: "Last failure", cell: ({ row }) => timeCell(row.original.lastFailureAt) },
            { accessorKey: "meanFailureDurationSeconds", header: "Mean failure", cell: ({ row }) => <span className="tabular-nums">{formatDurationSeconds(row.original.meanFailureDurationSeconds)}</span> },
          ]}
        />
      </Section>
        </TabsContent>

        <TabsContent value="connectors">
      <Section title="Outcomes by connector" description="Each connector feed separately, so a healthy feed cannot hide a failing companion." card>
        <DataTable<RunHistoryConnectorSummary, unknown>
          data={data.connectors}
          pageSize={false}
          getRowId={(row) => `${row.source}:${row.connectorName}`}
          emptyMessage="No connector runs in this window."
          filterColumn="connectorName"
          filterPlaceholder="Filter connectors…"
          columns={[
            { accessorKey: "source", header: "Platform", cell: ({ row }) => <SourceLabel source={row.original.source} /> },
            { accessorKey: "connectorName", header: "Connector" },
            { accessorKey: "total", header: "Runs", cell: ({ row }) => <span className="tabular-nums">{formatNumber(row.original.total)}</span> },
            { accessorKey: "success", header: "Success", cell: ({ row }) => <span className="tabular-nums text-status-success">{formatNumber(row.original.success)}</span> },
            { accessorKey: "partial", header: "Partial", cell: ({ row }) => <span className="tabular-nums text-status-conflict">{formatNumber(row.original.partial)}</span> },
            { accessorKey: "failed", header: "Failed", cell: ({ row }) => <span className="tabular-nums text-destructive">{formatNumber(row.original.failed)}</span> },
            { accessorKey: "noNewData", header: "No new data", cell: ({ row }) => <span className="tabular-nums text-muted-foreground">{formatNumber(row.original.noNewData)}</span> },
            { id: "cleanRate", header: "Clean rate", cell: ({ row }) => <span className="tabular-nums">{rate(row.original.success + row.original.noNewData, row.original.total - row.original.running)}</span> },
            { accessorKey: "lastRunAt", header: "Last run", cell: ({ row }) => timeCell(row.original.lastRunAt) },
            { accessorKey: "lastFailureAt", header: "Last failure", cell: ({ row }) => timeCell(row.original.lastFailureAt) },
            { accessorKey: "meanDurationSeconds", header: "Mean run", cell: ({ row }) => <span className="tabular-nums">{formatDurationSeconds(row.original.meanDurationSeconds)}</span> },
            { id: "runLink", header: "", cell: ({ row }) => {
              const runId = latestRunId(data, row.original);
              return runId ? <Link className="underline underline-offset-2" href={`/logs?run=${encodeURIComponent(runId)}`}>Details</Link> : <span className="text-muted-foreground">{EMPTY}</span>;
            } },
          ]}
        />
      </Section>
        </TabsContent>

        <TabsContent value="datasets">
      <Section
        title="Deliveries by dataset"
        description="What each run actually retained — for example stocktakes, wastage, sale items or invoices — with failures attributed to a dataset where the connector recorded a scope."
        card
      >
        <DataTable<RunHistoryDatasetSummary, unknown>
          data={datasets}
          pageSize={false}
          getRowId={(row) => `${row.source}:${row.connectorName}:${row.dataset}`}
          emptyMessage="No dataset deliveries or attributed failures in this window."
          filterColumn="dataset"
          filterPlaceholder="Filter datasets…"
          columns={[
            { accessorKey: "source", header: "Platform", cell: ({ row }) => <SourceLabel source={row.original.source} /> },
            { accessorKey: "connectorName", header: "Connector" },
            { accessorKey: "dataset", header: "Dataset", cell: ({ row }) => <span title={row.original.dataset}>{datasetLabel(row.original.dataset)}</span> },
            { accessorKey: "observedRuns", header: "Runs with data", cell: ({ row }) => <span className="tabular-nums">{formatNumber(row.original.observedRuns)}</span> },
            { accessorKey: "records", header: "Raw records", cell: ({ row }) => <span className="tabular-nums">{formatNumber(row.original.records)}</span> },
            { accessorKey: "lastDeliveredAt", header: "Last delivered", cell: ({ row }) => timeCell(row.original.lastDeliveredAt) },
            { accessorKey: "failedRuns", header: "Failed runs", cell: ({ row }) => <span className="tabular-nums text-destructive">{formatNumber(row.original.failedRuns)}</span> },
            { accessorKey: "failureCount", header: "Failure count", cell: ({ row }) => <span className="tabular-nums">{formatNumber(row.original.failureCount)}</span> },
            { accessorKey: "lastFailureAt", header: "Last failure", cell: ({ row }) => timeCell(row.original.lastFailureAt) },
            { accessorKey: "failureTypes", header: "Causes", cell: ({ row }) => row.original.failureTypes.length > 0 ? <div className="flex max-w-64 flex-wrap gap-2">{row.original.failureTypes.map((type) => <Badge key={type} variant="outline">{type}</Badge>)}</div> : <span className="text-muted-foreground">{EMPTY}</span> },
          ]}
        />
        <p className="text-xs text-muted-foreground">
          A dataset with no observed runs may have returned no new data or failed before any raw evidence was stored. Attributed failures come from the recorded failure scopes.
        </p>
      </Section>
        </TabsContent>

        <TabsContent value="causes">
      <Section title="Failure causes" description="Grouped failure evidence with first and last occurrence and an example operator message." card>
        <DataTable<RunHistoryFailureCause, unknown>
          data={data.failureCauses}
          pageSize={false}
          getRowId={(row) => `${row.source}:${row.connectorName}:${row.failureType}`}
          emptyMessage="No failures recorded in this window."
          filterColumn="failureType"
          filterPlaceholder="Filter causes…"
          initialSorting={[{ id: "lastAt", desc: true }]}
          columns={[
            { accessorKey: "source", header: "Platform", cell: ({ row }) => <SourceLabel source={row.original.source} /> },
            { accessorKey: "connectorName", header: "Connector" },
            { accessorKey: "failureType", header: "Cause", cell: ({ row }) => <Badge variant="failed">{row.original.failureType}</Badge> },
            { accessorKey: "failureClass", header: "Class", cell: ({ row }) => <FailureClassBadge failureClass={row.original.failureClass} /> },
            { accessorKey: "count", header: "Occurrences", cell: ({ row }) => <span className="tabular-nums">{formatNumber(row.original.count)}</span> },
            { accessorKey: "firstAt", header: "First", cell: ({ row }) => timeCell(row.original.firstAt) },
            { accessorKey: "lastAt", header: "Last", cell: ({ row }) => timeCell(row.original.lastAt) },
            { accessorKey: "datasets", header: "Datasets", cell: ({ row }) => row.original.datasets.length > 0 ? <div className="flex max-w-64 flex-wrap gap-2">{row.original.datasets.map((dataset) => <Badge key={dataset} variant="neutral">{datasetLabel(dataset)}</Badge>)}</div> : <span className="text-muted-foreground">Not attributed</span> },
            { accessorKey: "example", header: "Example", cell: ({ row }) => <span className="block max-w-md whitespace-normal text-xs text-muted-foreground" title={row.original.example ?? undefined}>{row.original.example ?? EMPTY}</span> },
          ]}
        />
      </Section>
        </TabsContent>

        <TabsContent value="notes">
      <Section
        title="Data notes"
        description="Holds, coverage gaps and qualifications kept for review. These runs completed; a note is not a failure."
        card
      >
        <DataTable<RunHistoryFailureCause, unknown>
          data={data.noteCauses}
          pageSize={false}
          getRowId={(row) => `${row.source}:${row.connectorName}:${row.failureType}`}
          emptyMessage="No data notes recorded in this window."
          initialSorting={[{ id: "lastAt", desc: true }]}
          columns={[
            { accessorKey: "source", header: "Platform", cell: ({ row }) => <SourceLabel source={row.original.source} /> },
            { accessorKey: "connectorName", header: "Connector" },
            { accessorKey: "failureType", header: "Note", cell: ({ row }) => <Badge variant="info">{row.original.failureType}</Badge> },
            { accessorKey: "failureClass", header: "Class", cell: ({ row }) => <FailureClassBadge failureClass={row.original.failureClass} /> },
            { accessorKey: "count", header: "Occurrences", cell: ({ row }) => <span className="tabular-nums">{formatNumber(row.original.count)}</span> },
            { accessorKey: "firstAt", header: "First", cell: ({ row }) => timeCell(row.original.firstAt) },
            { accessorKey: "lastAt", header: "Last", cell: ({ row }) => timeCell(row.original.lastAt) },
            { accessorKey: "example", header: "Detail", cell: ({ row }) => <span className="block max-w-md whitespace-normal text-xs text-muted-foreground" title={row.original.example ?? undefined}>{row.original.example ?? EMPTY}</span> },
          ]}
        />
      </Section>
        </TabsContent>

        <TabsContent value="trend"><RunOutcomeChart data={data} /></TabsContent>

        <TabsContent value="failures">
      <Section title="Recent failures" description="Individual failure times. Open a run to see its retained stages, references and recovery evidence." card>
        <DataTable<RunHistoryFailureEvent, unknown>
          data={data.recentFailures}
          pageSize={10}
          getRowId={(row) => `${row.runId}:${row.failureType}:${row.at}`}
          emptyMessage="No failures recorded in this window."
          filterColumn="failureType"
          filterPlaceholder="Filter failures…"
          columns={[
            { accessorKey: "at", header: "Failed at", cell: ({ row }) => timeCell(row.original.at) },
            { accessorKey: "source", header: "Platform", cell: ({ row }) => <SourceLabel source={row.original.source} /> },
            { accessorKey: "connectorName", header: "Connector" },
            { accessorKey: "runStatus", header: "Run", cell: ({ row }) => <ConnectorStatusBadge status={historyStatusToConnectorStatus(row.original.runStatus)} /> },
            { accessorKey: "failureType", header: "Cause", cell: ({ row }) => <Badge variant="failed">{row.original.failureType}</Badge> },
            { accessorKey: "failureClass", header: "Class", cell: ({ row }) => <FailureClassBadge failureClass={row.original.failureClass} /> },
            { accessorKey: "closedByRunId", header: "Gap", cell: ({ row }) => <ClosureCell closedByRunId={row.original.closedByRunId} /> },
            { accessorKey: "datasets", header: "Dataset", cell: ({ row }) => <DatasetBadges datasets={row.original.datasets} /> },
            { accessorKey: "message", header: "Message", cell: ({ row }) => <span className="block max-w-md whitespace-normal text-xs text-muted-foreground" title={row.original.message ?? undefined}>{row.original.message ?? EMPTY}</span> },
            { id: "runLink", header: "", cell: ({ row }) => <Link className="underline underline-offset-2" href={`/logs?run=${encodeURIComponent(row.original.runId)}`}>Open run</Link> },
          ]}
        />
        {data.recentFailuresTruncated ? <p className="text-xs text-muted-foreground">Showing the latest {data.recentFailures.length} failures. The Failure causes tab covers the whole window.</p> : null}
      </Section>
        </TabsContent>

        <TabsContent value="runs">
      <Section title="Recent runs" description="The latest run evidence, including how long each took and which datasets it retained." card>
        <DataTable<RunHistoryRun, unknown>
          data={data.recentRuns}
          pageSize={10}
          getRowId={(row) => row.runId}
          emptyMessage="No runs recorded in this window."
          filterColumn="connectorName"
          filterPlaceholder="Filter runs…"
          columns={[
            { accessorKey: "startedAt", header: "Started", cell: ({ row }) => timeCell(row.original.startedAt) },
            { accessorKey: "source", header: "Platform", cell: ({ row }) => <SourceLabel source={row.original.source} /> },
            { accessorKey: "connectorName", header: "Connector" },
            { accessorKey: "status", header: "Outcome", cell: ({ row }) => <ConnectorStatusBadge status={historyStatusToConnectorStatus(row.original.status)} /> },
            { accessorKey: "durationSeconds", header: "Duration", cell: ({ row }) => <span className="tabular-nums">{formatDurationSeconds(row.original.durationSeconds)}</span> },
            { accessorKey: "fetchedCount", header: "Fetched", cell: ({ row }) => <span className="tabular-nums">{formatNumber(row.original.fetchedCount)}</span> },
            { accessorKey: "persistedCount", header: "Persisted", cell: ({ row }) => <span className="tabular-nums">{formatNumber(row.original.persistedCount)}</span> },
            { accessorKey: "datasets", header: "Datasets", cell: ({ row }) => <DatasetBadges datasets={row.original.datasets.map((d) => d.dataset)} /> },
            { accessorKey: "failures", header: "Failure", cell: ({ row }) => row.original.failures.length > 0 ? <div className="flex max-w-56 flex-wrap gap-2">{row.original.failures.map((f, index) => <Badge key={`${f.type}-${index}`} variant="failed" title={classifiedTitle(f)}>{f.type}</Badge>)}</div> : <span className="text-muted-foreground">{EMPTY}</span> },
            { accessorKey: "notes", header: "Notes", cell: ({ row }) => row.original.notes.length > 0 ? <div className="flex max-w-56 flex-wrap gap-2">{row.original.notes.map((n, index) => <Badge key={`${n.type}-${index}`} variant="info" title={classifiedTitle(n)}>{n.type}</Badge>)}</div> : <span className="text-muted-foreground">{EMPTY}</span> },
            { accessorKey: "closedByRunId", header: "Gap", cell: ({ row }) => row.original.failures.length > 0 ? <ClosureCell closedByRunId={row.original.closedByRunId} basis={row.original.closureBasis} /> : <span className="text-muted-foreground">{EMPTY}</span> },
            { id: "runLink", header: "", cell: ({ row }) => <Link className="underline underline-offset-2" href={`/logs?run=${encodeURIComponent(row.original.runId)}`}>Open run</Link> },
          ]}
        />
        {data.recentRunsTruncated ? <p className="text-xs text-muted-foreground">Showing the latest {data.recentRuns.length} runs. The other tabs cover the whole window.</p> : null}
      </Section>
        </TabsContent>
      </Tabs>

      <dl className="flex flex-wrap gap-x-8 gap-y-2 text-xs text-muted-foreground">
        <div className="flex gap-2"><dt>Successful runs</dt><dd className="tabular-nums text-foreground">{formatNumber(success)}{withNotes > 0 ? `, ${formatNumber(withNotes)} with data notes` : ""}</dd></div>
        <div className="flex gap-2"><dt>No new data</dt><dd className="tabular-nums text-foreground">{formatNumber(noNewData)}, expected quiet runs</dd></div>
        <div className="flex gap-2"><dt>Failure rate</dt><dd className="tabular-nums text-foreground">{rate(partial + failed, completed)}, partial plus failed</dd></div>
        <div className="flex gap-2"><dt>Average failed-run length</dt><dd className="tabular-nums text-foreground">{formatDurationSeconds(failureDurations.runs > 0 ? failureDurations.weighted / failureDurations.runs : null)}</dd></div>
      </dl>
    </>
  );
}

function classifiedTitle(entry: ClassifiedFailure): string | undefined {
  const label = entry.failureClass ? FAILURE_CLASS[entry.failureClass].label : null;
  return [label, entry.message].filter(Boolean).join(" · ") || undefined;
}

const CLOSURE_BASIS: Record<ClosureBasis, string> = {
  BYTE_IDENTITY: "same bytes published",
  COVERAGE: "same source, scope and day covered",
};

function ClosureCell({ closedByRunId, basis }: { closedByRunId: string | null; basis?: ClosureBasis | null }) {
  if (!closedByRunId) return <Badge variant="failed">Open gap</Badge>;
  return <span className="flex flex-col gap-0.5">
    <Link className="text-xs underline underline-offset-2" href={`/logs?run=${encodeURIComponent(closedByRunId)}`}>Closed by later run</Link>
    {basis ? <span className="text-2xs text-muted-foreground">{CLOSURE_BASIS[basis]}</span> : null}
  </span>;
}

function RunOutcomeChart({ data }: { data: ConnectorRunHistory }) {
  const widget: BarChartWidget = {
    schemaVersion: 2,
    id: "run-history-outcomes",
    type: "bar-chart",
    title: `Run outcomes over the last ${data.days} days`,
    description: "Successful, partial, failed and quiet connector runs per UTC day.",
    series: [
      { key: "success", label: "Success", points: data.daily.map((d) => ({ x: d.date, y: d.success })) },
      { key: "partial", label: "Partial", points: data.daily.map((d) => ({ x: d.date, y: d.partial })) },
      { key: "failed", label: "Failed", points: data.daily.map((d) => ({ x: d.date, y: d.failed })) },
      { key: "noNewData", label: "No new data", points: data.daily.map((d) => ({ x: d.date, y: d.noNewData })) },
    ],
    stacked: true,
  };
  return <Section title="Run outcomes by day" description="Stacked outcomes per UTC day across the selected window." card><WidgetRenderer widget={widget} /></Section>;
}

function DatasetBadges({ datasets }: { datasets: string[] }) {
  if (datasets.length === 0) return <span className="text-muted-foreground">{EMPTY}</span>;
  const grouped = [...new Set(datasets.map(datasetKey))].sort();
  return <div className="flex max-w-64 flex-wrap gap-2">{grouped.map((dataset) => <Badge key={dataset} variant="neutral" title={dataset}>{datasetLabel(dataset)}</Badge>)}</div>;
}

function timeCell(value: string | null) {
  return value ? <span title={value}>{formatDateTime(value)}</span> : <span className="text-muted-foreground">{EMPTY}</span>;
}

function rate(value: number, total: number): string {
  return total > 0 ? formatPercent(value / total) : EMPTY;
}

function sum<T>(items: T[], pick: (item: T) => number): number {
  return items.reduce((total, item) => total + pick(item), 0);
}

function latestRunId(data: ConnectorRunHistory, connector: RunHistoryConnectorSummary): string {
  return data.recentRuns.find((run) => run.source === connector.source && run.connectorName === connector.connectorName)?.runId ?? "";
}

type DatasetRollup = RunHistoryDatasetSummary;

function aggregateDatasets(datasets: RunHistoryDatasetSummary[]): DatasetRollup[] {
  const map = new Map<string, DatasetRollup & { types: Set<string> }>();
  for (const dataset of datasets) {
    const key = `${dataset.source}:${dataset.connectorName}:${datasetKey(dataset.dataset)}`;
    const current = map.get(key) ?? {
      source: dataset.source,
      connectorName: dataset.connectorName,
      dataset: datasetKey(dataset.dataset),
      observedRuns: 0,
      records: 0,
      lastDeliveredAt: null,
      failedRuns: 0,
      failureCount: 0,
      lastFailureAt: null,
      failureTypes: [],
      types: new Set<string>(),
    };
    current.observedRuns += dataset.observedRuns;
    current.records += dataset.records;
    current.failedRuns += dataset.failedRuns;
    current.failureCount += dataset.failureCount;
    if (dataset.lastDeliveredAt && (!current.lastDeliveredAt || dataset.lastDeliveredAt > current.lastDeliveredAt)) current.lastDeliveredAt = dataset.lastDeliveredAt;
    if (dataset.lastFailureAt && (!current.lastFailureAt || dataset.lastFailureAt > current.lastFailureAt)) current.lastFailureAt = dataset.lastFailureAt;
    dataset.failureTypes.forEach((type) => current.types.add(type));
    map.set(key, current);
  }
  return [...map.values()]
    .map(({ types, ...dataset }) => ({ ...dataset, failureTypes: [...types].sort() }))
    .sort((a, b) => a.source.localeCompare(b.source) || a.connectorName.localeCompare(b.connectorName) || a.dataset.localeCompare(b.dataset));
}
