import Link from "next/link";
import type { ConnectorStatus } from "@/lib/api/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { formatDateTime } from "@/lib/format";

export function ConnectorIncidentSummary({ connector }: { connector: ConnectorStatus }) {
  const evidence = connector.evidence;
  if (!evidence) return null;
  return <>
    {evidence.unresolvedRuns > 0 && <Alert>
      <AlertTitle>{connector.connectorName}: retained incidents need review</AlertTitle>
      <AlertDescription>
        <p>{evidence.unresolvedRuns} unresolved run(s). Latest execution: {connector.status}. Later success does not establish recovery of the affected population.</p>
        {evidence.oldestFailureAt && <p>Oldest incident: {formatDateTime(evidence.oldestFailureAt)}</p>}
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
