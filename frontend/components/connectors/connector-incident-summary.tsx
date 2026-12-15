import Link from "next/link";
import type { ConnectorRunStatus, ConnectorStatus } from "@/lib/api/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { formatDateTime } from "@/lib/format";

const LATEST: Record<ConnectorRunStatus, string> = {
  success: "succeeded",
  partial: "partly imported",
  failed: "failed",
  no_new_data: "found no new data",
  running: "is still running",
  never_run: "has not run",
};

export function ConnectorIncidentSummary({ connector }: { connector: ConnectorStatus }) {
  const evidence = connector.evidence;
  if (!evidence) return null;
  const runs = evidence.unresolvedRuns;
  return <>
    {runs > 0 && <Alert>
      <AlertTitle>{connector.connectorName}: {runs} earlier {runs === 1 ? "run still needs" : "runs still need"} review</AlertTitle>
      <AlertDescription>
        <p>The latest run {LATEST[connector.status]}, but that does not prove the records those runs missed have since arrived.</p>
        {evidence.oldestFailureAt && <p>Oldest since {formatDateTime(evidence.oldestFailureAt)}.</p>}
        <Link className="underline" href={`/logs?run=${encodeURIComponent(evidence.oldestUnresolvedRunId!)}`}>View oldest unresolved run</Link>
      </AlertDescription>
    </Alert>}
    {evidence.heldDeliveries.map(held => <Alert key={held.runId} variant="destructive">
      <AlertTitle>Held delivery: {held.reason?.type ?? "Processing evidence needs review"}</AlertTitle>
      <AlertDescription><p>{held.reason?.message}</p><p>Repeated attempts are not separate missing invoices.</p>
        <Link className="underline" href={`/logs?run=${encodeURIComponent(held.runId)}`}>View held delivery</Link>
      </AlertDescription>
    </Alert>)}
  </>;
}
