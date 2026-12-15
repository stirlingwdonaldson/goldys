"use client";

import type { ConnectorFailureScope } from "@/lib/api/types";
import { InformationHint } from "@/components/data-display/information-hint";
import { humanizeKey } from "@/lib/format";

export function FailureScopeDetails({ scopes = [], total = scopes.length, runId }: { scopes?: ConnectorFailureScope[]; total?: number; runId: string }) {
  if (!scopes.length) return <span>Unverified</span>;
  return <div className="inline-flex items-center gap-1">
    <span className="tabular-nums">{total} recorded {total === 1 ? "scope" : "scopes"}</span>
    <InformationHint label={`Failed scopes for run ${runId}`}>
      <p>These identify failed processing scopes, not a verified missing business population. Later successful runs do not resolve them automatically.</p>
      {total > scopes.length ? <p>Showing {scopes.length} of {total} recorded scopes. The complete evidence remains retained with this run; use the run reference for investigation.</p> : null}
      <ul className="space-y-3">{scopes.map((scope, index) => <li key={`${scope.scope}:${index}`}>
        <p className="wrap-break-word font-medium text-foreground">{scope.scope}</p>
        <p>{humanizeKey(scope.failureType)}</p>
        {scope.retainedRawIds.length ? <><p>Retained raw references</p><ul className="space-y-1">{scope.retainedRawIds.map(id => <li key={id} className="break-all font-mono text-xs">{id}</li>)}</ul></> : <p>No retained raw reference recorded.</p>}
      </li>)}</ul>
    </InformationHint>
  </div>;
}
