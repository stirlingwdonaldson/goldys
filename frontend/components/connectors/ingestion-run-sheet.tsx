"use client";
import Link from "next/link";
import { useRef } from "react";
import { useInvestigationUrl } from "@/lib/use-investigation-url";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useApi, useDemoMode } from "@/lib/demo-mode";
import { IngestionRunFlow } from "@/components/connectors/ingestion-run-flow";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { QueryRegion } from "@/components/states/query-region";
import { formatDateTime } from "@/lib/format";

export function IngestionRunSheet() {
  const params = useSearchParams();
  const panel = useInvestigationUrl();
  const trigger = useRef<HTMLElement | null>(null);
  const router = useRouter();
  const run = params.get("run");
  const api = useApi();
  const { demo } = useDemoMode();
  const query = useQuery({ queryKey: ["ingestionRun", demo, run], enabled: !!run,
    queryFn: ({ signal }) => api.getIngestionRun(run!, { signal }) });
  const data = run ? query.data : undefined;
  function close() {
    const next = new URLSearchParams(params);
    next.delete("run");
    router.push(`/logs?${next}`, { scroll: false });
  }
  return <Sheet open={!!run} onOpenChange={open => { if (!open) close(); }}>
    <SheetContent className="overflow-y-auto sm:max-w-5xl"
      onOpenAutoFocus={() => { trigger.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null; }}
      onCloseAutoFocus={event => panel.restoreFocus(event, trigger.current?.isConnected ? trigger.current : null)}>
      <SheetHeader><SheetTitle>Ingestion run evidence</SheetTitle><SheetDescription>Original execution evidence is retained. Recovery does not rewrite this outcome.</SheetDescription></SheetHeader>
      <div className="space-y-4 p-4"><QueryRegion query={query} subject="run evidence">
        {data && <>
          <p>{data.source} · {data.connectorName} · {formatDateTime(data.startedAt)}</p>
          <p>Recorded outcome: {data.recordedStatus}</p>
          {data.connectorName === "ctb-sftp" && <p>Acquired: {data.acquired}; processed: {data.processed ?? "Not recorded"}; deferred: {data.deferred ?? "Not recorded"}. Acquiring or deferring a file is not processing recovery.</p>}
          <IngestionRunFlow data={data} />
          <p className="text-sm text-muted-foreground">Raw references identify retained evidence. Source identity and affected populations still require review; matching amounts alone do not establish identity.</p>
          {data.companionRunIds.map(id => <p key={id}><Link className="underline" href={`/logs?run=${encodeURIComponent(id)}`}>View companion scope evidence</Link></p>)}
          {data.recoveryRunId ? <Link className="underline" href={`/logs?run=${encodeURIComponent(data.recoveryRunId)}`}>View verified recovery run</Link> : <p>No explicit incident resolution recorded.</p>}
        </>}
      </QueryRegion></div>
    </SheetContent>
  </Sheet>;
}
