import Link from "next/link";
import { AlertTriangle, LogIn } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { SourceTile } from "@/components/sources/source-tile";
import type { SourceFreshness } from "@/lib/api";
import { cadenceLabel } from "@/lib/data-completeness";
import { formatAgo, formatDateTime, formatDay } from "@/lib/format";
import { sourceIdentity } from "@/lib/sources";

export function SourceFreshnessSummary({ sources, now }: { sources: SourceFreshness[]; now?: Date }) {
  return <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Source freshness">
    {sources.map((source) => <li key={source.source}><SourceFreshnessCard freshness={source} now={now} /></li>)}
  </ul>;
}

function SourceFreshnessCard({ freshness, now }: { freshness: SourceFreshness; now?: Date }) {
  const name = sourceIdentity(freshness.source).label;
  return <Card className="flex h-full flex-col gap-2 p-3 text-sm">
    <div className="flex items-center gap-2">
      <SourceTile source={freshness.source} />
      <span className="font-medium">{name}</span>
      <span className="ml-auto flex flex-wrap justify-end gap-1">
        {freshness.signInNeeded ? <Badge variant="failed"><LogIn aria-hidden="true" />Sign-in needed</Badge> : null}
        {freshness.stale ? <Badge variant="conflict"><AlertTriangle aria-hidden="true" />Stale</Badge> : <Badge variant="success">Current</Badge>}
      </span>
    </div>
    <p className="text-xs text-muted-foreground">
      Expected {cadenceLabel(freshness.expectedEveryMinutes)}. Last successful capture:{" "}
      {freshness.lastSuccessAt
        ? <span className="tabular-nums text-foreground" title={formatDateTime(freshness.lastSuccessAt)}>{formatAgo(freshness.lastSuccessAt, now)}</span>
        : <span className="text-foreground">never recorded</span>}
      .
    </p>
    {freshness.signInNeeded ? <p className="text-xs text-muted-foreground">
      The saved session has expired. Sign in with Sync OpenTable on this page.
      {freshness.capturedThrough ? ` Reservations after ${formatDay(freshness.capturedThrough)} stay missing until then.` : " Reservations stay missing until then."}
    </p> : null}
    {!freshness.signInNeeded && freshness.stale ? <p className="text-xs text-muted-foreground">
      No successful capture within the expected window. <Link href="/logs" className="underline underline-offset-2">Check the run history</Link>.
    </p> : null}
  </Card>;
}
