import { Badge } from "@/components/ui/badge";
import { formatNumber, formatPercent } from "@/lib/format";
import type { WorkspaceJob } from "@/lib/api/workspace";

export function WorkspaceUsage({ job }: { job?: WorkspaceJob }) {
  const usage = job?.usage;
  const tokens = usage?.contextTokens;
  const window = usage?.contextWindow;
  const ratio = tokens != null && window != null ? tokens / window : null;
  const tone = ratio == null ? "missing" : ratio >= 0.8 ? "conflict" : "info";
  return <div aria-label="Session usage" className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs tabular-nums text-muted-foreground">
    <span>Total tokens <span className="font-medium text-foreground">{usage?.sessionTokens == null ? "Unavailable" : formatNumber(usage.sessionTokens)}</span></span>
    <Badge variant={tone}>Context {ratio == null ? "Unavailable" : `${formatPercent(ratio)} used`}</Badge>
    {window != null ? <span>{tokens == null ? "Unknown" : formatNumber(tokens)} / {formatNumber(window)} context tokens</span> : null}
    <span className="w-full text-2xs">Context is estimated from the last saved session. After compaction it may be unknown until the next response.</span>
  </div>;
}
