import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { CompletenessIssue, CompletenessSourceDay, SourceFreshness } from "@/lib/api";
import { datasetLabel, recoveryPath } from "@/lib/data-completeness";
import { EMPTY, formatDay, formatNumber } from "@/lib/format";
import { connectorIssue, sourceIdentity } from "@/lib/sources";
import { CompletenessStatusBadge } from "./completeness-status-badge";
import { FailureClassBadge } from "./failure-class-badge";

export function CompletenessDaySheet({ day, freshness, onClose, onCloseAutoFocus }: {
  day: CompletenessSourceDay | null;
  freshness: SourceFreshness | null;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  return <Sheet open={day !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
    <SheetContent className="overflow-y-auto sm:max-w-xl" onCloseAutoFocus={onCloseAutoFocus}>
      {day ? <>
        <SheetHeader>
          <SheetTitle>{sourceIdentity(day.source).label} · {formatDay(day.date)}</SheetTitle>
          <SheetDescription>{day.reason}</SheetDescription>
        </SheetHeader>
        <div className="space-y-6 p-4 text-sm">
          <div className="flex items-center gap-2"><CompletenessStatusBadge status={day.status} /></div>
          {freshness?.signInNeeded ? <p role="status" className="rounded-md bg-destructive-soft p-3 text-foreground">{connectorIssue("OPENTABLE_SIGN_IN_NEEDED").guidance}</p> : null}

          <section aria-labelledby="completeness-activity">
            <h3 id="completeness-activity" className="font-medium">Activity on this day</h3>
            <p className="mt-1 text-xs text-muted-foreground">Counted by the venue day each run started.</p>
            <dl className="mt-2 grid grid-cols-3 gap-3">
              <Figure label="Runs" value={formatNumber(day.runs)} />
              <Figure label="Raw records landed" value={formatNumber(day.landed)} />
              <Figure label="Failures recovered" value={formatNumber(day.recoveredFailures)} />
            </dl>
          </section>

          <section aria-labelledby="completeness-published">
            <h3 id="completeness-published" className="font-medium">Published for this trading day</h3>
            <p className="mt-1 text-xs text-muted-foreground">Current canonical records whose business date is this day.</p>
            <ul className="mt-2 divide-y rounded-md border">
              {day.published.map((p) => <li key={p.dataset} className="flex items-center gap-2 px-3 py-2">
                <span>{datasetLabel(p.dataset)}</span>
                {p.missing ? <Badge variant="missing">Missing</Badge> : null}
                {!p.expected && !p.missing ? <span className="text-xs text-muted-foreground">Not expected daily</span> : null}
                <span className="ml-auto tabular-nums">{p.missing && p.records === 0 ? EMPTY : formatNumber(p.records)}</span>
              </li>)}
            </ul>
          </section>

          <IssueList id="completeness-failed" title="Failed" empty="No open failures." issues={day.failed} />
          <IssueList id="completeness-held" title="Held or needs review" empty="Nothing held." issues={day.held} />
        </div>
      </> : null}
    </SheetContent>
  </Sheet>;
}

function Figure({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-0.5 font-medium tabular-nums">{value}</dd></div>;
}

function IssueList({ id, title, empty, issues }: { id: string; title: string; empty: string; issues: CompletenessIssue[] }) {
  return <section aria-labelledby={id}>
    <h3 id={id} className="font-medium">{title}</h3>
    {issues.length === 0 ? <p className="mt-1 text-muted-foreground">{empty}</p> : <ul className="mt-2 space-y-3">
      {issues.map((issue) => <li key={`${issue.connectorName}:${issue.type}`} className="space-y-1 rounded-md border p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{connectorIssue(issue.type).title}</span>
          <FailureClassBadge failureClass={issue.failureClass} />
        </div>
        <p className="text-xs text-muted-foreground">{issue.type} · {issue.connectorName} · {formatNumber(issue.runs)} {issue.runs === 1 ? "run" : "runs"}</p>
        <p className="text-muted-foreground">{recoveryPath(issue)}</p>
        {issue.latestRunId ? <Link className="text-xs underline underline-offset-2" href={`/logs?run=${encodeURIComponent(issue.latestRunId)}`}>View run evidence</Link> : null}
      </li>)}
    </ul>}
  </section>;
}
