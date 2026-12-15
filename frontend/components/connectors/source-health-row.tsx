import Link from "next/link";
import { AlertTriangle, LogIn, RefreshCw, Upload } from "lucide-react";
import type { SourceFreshness } from "@/lib/api";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SourceTile } from "@/components/sources/source-tile";
import { formatDateTime } from "@/lib/format";
import { connectorDisplayStatus, connectorIssue, opentableDatasetLabel, sourceIdentity, uploadTargetFor, type SourceGroup } from "@/lib/sources";
import { cn } from "@/lib/utils";
import { ConnectorIncidentSummary } from "./connector-incident-summary";
import { ConnectorStatusBadge } from "./connector-status-badge";
import { FailureClassBadge } from "./failure-class-badge";
import { sourceVerdict, type VerdictTone } from "./source-verdict";

const NEXT_TONE: Record<VerdictTone, string> = {
  good: "text-status-success",
  attention: "text-status-conflict",
  failed: "text-destructive",
  neutral: "text-text-secondary",
};

interface SourceHealthRowProps {
  group: SourceGroup;
  freshness: SourceFreshness | null;
  running: boolean;
  busy: boolean;
  uploading: boolean;
  onRun: () => void;
  onUpload: (connectorName: string) => void;
  onSync: (() => void) | undefined;
  onRetryInvoices?: () => void;
  retryingInvoices: boolean;
}

export function SourceHealthRow({
  group, freshness, running, busy, uploading, onRun, onUpload, onSync, onRetryInvoices, retryingInvoices,
}: SourceHealthRowProps) {
  const name = sourceIdentity(group.source).label;
  const failed = group.status === "failed";
  const verdict = sourceVerdict(group, freshness);
  const notes = group.connectors.flatMap((c) => c.evidence?.qualifications.length
    ? c.evidence.qualifications.map((q) => ({ ...c, failure: q }))
    : connectorDisplayStatus(c) === "notes" && c.failure ? [c] : []);
  const problems = group.connectors.filter((c) => c.failure && connectorDisplayStatus(c) !== "notes");

  const action = onSync ? (
    <>
      <Button variant="outline" size="sm" onClick={onSync}>
        <LogIn aria-hidden="true" />
        Sync OpenTable
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" disabled={uploading}>
            <Upload aria-hidden="true" />
            {uploading ? "Uploading…" : "Upload CSV"}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {group.connectors.filter((c) => uploadTargetFor(c.connectorName) !== null).map((c) => (
            <DropdownMenuItem key={c.connectorName} onSelect={() => onUpload(c.connectorName)}>
              {opentableDatasetLabel(c.connectorName)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  ) : group.runnable ? (
    <Button variant="outline" size="sm" onClick={onRun} disabled={busy}>
      <RefreshCw className={running ? "animate-spin" : undefined} aria-hidden="true" />
      {running ? "Running…" : failed ? "Run again" : "Run now"}
    </Button>
  ) : (
    <span className="text-xs text-muted-foreground">Sends data to us automatically</span>
  );

  return (
    <li role="group" aria-label={name} className="flex flex-col gap-4 py-6 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start gap-4">
        <SourceTile source={group.source} size="lg" />
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-body-medium text-text-primary">{name}</h3>
            <ConnectorStatusBadge status={group.status} />
            {freshness?.signInNeeded ? <Badge variant="failed"><LogIn aria-hidden="true" />Sign-in needed</Badge> : null}
            {freshness?.stale && !freshness.signInNeeded && group.status !== "failed" ? <Badge variant="conflict">Late</Badge> : null}
          </div>
          <p className="mt-0.5 text-sm text-text-secondary">
            <span title={group.lastRunAt ? `Last run ${formatDateTime(group.lastRunAt)}` : "Never run"}>{verdict.summary}</span>
          </p>
          {verdict.next ? <p className={cn("mt-0.5 text-sm font-medium", NEXT_TONE[verdict.tone])}>{verdict.next}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {action}
          {onRetryInvoices ? <Button variant="outline" size="sm" onClick={onRetryInvoices} disabled={retryingInvoices || busy}>
            <RefreshCw aria-hidden="true" className={retryingInvoices ? "animate-spin" : undefined} />
            {retryingInvoices ? "Retrying invoice files…" : "Retry invoice files"}
          </Button> : null}
        </div>
      </div>

      {problems.map((connector) => {
        const failure = connector.failure!;
        const issue = connectorIssue(failure.type);
        return (
          <Alert key={connector.connectorName} variant={issue.qualification ? "default" : "destructive"}
            className={cn("border-0", issue.qualification ? "bg-status-conflict-soft" : "bg-destructive-soft")}>
            <AlertTriangle aria-hidden="true" />
            <AlertTitle className="flex flex-wrap items-center gap-2 text-foreground">
              {issue.title}
              <FailureClassBadge failureClass={failure.failureClass} />
            </AlertTitle>
            <AlertDescription className="text-muted-foreground">
              <p>{failure.message ?? "The source didn't say why."}</p>
              <p>{issue.guidance}</p>
              <p>{connector.connectorName}, {formatDateTime(failure.at)}. <RunLink connector={connector} /></p>
            </AlertDescription>
          </Alert>
        );
      })}
      {group.connectors.map((connector) => <ConnectorIncidentSummary key={connector.connectorName} connector={connector} />)}
      {!group.failure && failed ? (
        <Alert variant="destructive" className="border-0 bg-destructive-soft">
          <AlertTriangle aria-hidden="true" />
          <AlertTitle className="text-foreground">The latest run failed</AlertTitle>
          <AlertDescription className="text-muted-foreground">
            Figures from {name} may be out of date.{" "}
            <Link href="/logs" className="font-medium text-foreground underline underline-offset-2">Check the logs</Link>{" "}
            for the cause{group.runnable ? ", then run it again" : ""}.
          </AlertDescription>
        </Alert>
      ) : null}
      {notes.length > 0 ? (
        <details className="rounded-lg bg-muted/40 p-4 text-sm">
          <summary className="cursor-pointer rounded-sm font-medium focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
            Source notes ({notes.length})
          </summary>
          <p className="mt-2 text-xs text-muted-foreground">Coverage and metadata limits. These are not import failures.</p>
          <ul className="mt-4 space-y-4">
            {notes.map((connector) => {
              const failure = connector.failure!;
              const issue = connectorIssue(failure.type);
              return <li key={`${connector.connectorName}-${failure.type}`} className="space-y-2">
                <p className="flex flex-wrap items-center gap-2 font-medium">{issue.title} <FailureClassBadge failureClass={failure.failureClass} /></p>
                <p className="text-muted-foreground">{failure.message}</p>
                <p className="text-muted-foreground">{issue.guidance}</p>
                <p className="text-xs text-muted-foreground">{connector.connectorName}, {formatDateTime(failure.at)}. <RunLink connector={connector} /></p>
              </li>;
            })}
          </ul>
        </details>
      ) : null}
    </li>
  );
}

function RunLink({ connector }: { connector: SourceGroup["connectors"][number] }) {
  return <Link href={connector.evidence ? `/logs?run=${encodeURIComponent(connector.evidence.runId)}` : "/logs"} className="underline underline-offset-2">View run details</Link>;
}
