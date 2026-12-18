"use client";

import { IngestionRunSheet } from "@/components/connectors/ingestion-run-sheet";
import { ConnectorIncidentSummary } from "@/components/connectors/connector-incident-summary";
import { FailureHistory } from "./failure-history";
import { Table } from "@/components/ui/table";

import Link from "next/link";
import { useId, useState } from "react";
import { Copy } from "lucide-react";
import { useApi } from "@/lib/demo-mode";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ConnectorStatusBadge } from "@/components/connectors/connector-status-badge";
import { LoadingState } from "@/components/states/loading-state";
import { ErrorState } from "@/components/states/error-state";
import type { ConnectorStatus } from "@/lib/api";
import { PageHeader } from "@/components/layout/page-header";
import { SourceLabel } from "@/components/sources/source-tile";
import { sourceIdentity } from "@/lib/sources";
import { formatDateTime } from "@/lib/format";

function stackTraceOf(c: ConnectorStatus): string {
  return c.failure?.stackTrace ?? "";
}

async function copy(text: string) {
  await navigator.clipboard.writeText(text);
}

export default function LogsPage() {
  const queryApi = useApi();
  const connectors = useQuery({ queryKey: ["listConnectorStatuses"], queryFn: ({ signal }) => queryApi.listConnectorStatuses({ signal }) });
  const [expanded, setExpanded] = useState<string | null>(null);

  if (connectors.isPending) return <LoadingState rows={4} />;
  if (connectors.isLoadingError) {
    return (
      <ErrorState
        title="Couldn't load logs"
        message={connectors.error.message}
        onRetry={connectors.refetch}
      />
    );
  }
  const rows = connectors.data ?? [];
  const allText = rows.map(stackTraceOf).filter(Boolean).join("\n\n");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Logs"
        description="What each connector last did, with the full error text to copy for support."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => copy(allText)} disabled={!allText}>
              <Copy aria-hidden="true" />
              Copy all errors
            </Button>
          </>
        }
      />

      <div className="rounded-lg border">
        <Table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="px-4 py-2 font-medium">Source</th>
              <th className="px-4 py-2 font-medium">Connector</th>
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2 font-medium">Last run</th>
              <th className="px-4 py-2 font-medium">Failure</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => {
              const identity = JSON.stringify([c.source, c.connectorName]);
              const isOpen = expanded === identity;
              return (
                <FragmentRow
                  key={identity}
                  connector={c}
                  isOpen={isOpen}
                  onToggle={() => setExpanded(isOpen ? null : identity)}
                />
              );
            })}
          </tbody>
        </Table>
      </div>
      {rows.map(c => <ConnectorIncidentSummary key={`${c.source}:${c.connectorName}`} connector={c} />)}
      <FailureHistory />
      <IngestionRunSheet />
    </div>
  );
}

function FragmentRow({
  connector: c,
  isOpen,
  onToggle,
}: {
  connector: ConnectorStatus;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const detailsId = useId();
  return (
    <>
      <tr
        className="cursor-pointer border-b hover:bg-muted/40"
        onClick={onToggle}
        data-testid={`row-${c.source}`}
      >
        <td className="px-4 py-2 font-medium">
          <SourceLabel source={c.source}>
            <Button variant="ghost" size="sm" aria-label={`Show ${sourceIdentity(c.source).label} ${c.connectorName} log details`} aria-expanded={isOpen} aria-controls={detailsId} onClick={(event) => { event.stopPropagation(); onToggle(); }}>{sourceIdentity(c.source).label}</Button>
          </SourceLabel>
        </td>
        <td className="px-4 py-2 text-muted-foreground">{c.evidence ? <Link className="underline" onClick={event => event.stopPropagation()} href={`/logs?run=${encodeURIComponent(c.evidence.runId)}`}>{c.connectorName}</Link> : c.connectorName}</td>
        <td className="px-4 py-2">
          <ConnectorStatusBadge status={c.status} />
        </td>
        <td className="px-4 py-2 text-muted-foreground">
          {c.lastRunAt ? formatDateTime(c.lastRunAt) : "—"}
        </td>
        <td className="px-4 py-2 text-destructive">
          {c.failure ? `${c.failure.type}: ${c.failure.message ?? ""}` : "—"}
        </td>
        <td className="px-4 py-2 text-right">
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Copy ${sourceIdentity(c.source).label} log`}
            disabled={!stackTraceOf(c)}
            onClick={(e) => {
              e.stopPropagation();
              copy(stackTraceOf(c));
            }}
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
          </Button>
        </td>
      </tr>
      {isOpen ? (
        <tr className="border-b bg-muted/20">
          <td id={detailsId} colSpan={6} className="px-4 py-4">
            <pre className="whitespace-pre text-xs text-muted-foreground">
              {c.failure?.stackTrace ?? c.failure?.message ?? "No failure evidence recorded."}
            </pre>
          </td>
        </tr>
      ) : null}
    </>
  );
}
