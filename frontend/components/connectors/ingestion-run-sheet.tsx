"use client";
import Link from "next/link";
import { useRef } from "react";
import { useInvestigationUrl } from "@/lib/use-investigation-url";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useApi, useDemoMode } from "@/lib/demo-mode";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { QueryRegion } from "@/components/states/query-region";
import { DataTable } from "@/components/data-table/data-table";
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
    <SheetContent className="overflow-y-auto sm:max-w-3xl"
      onOpenAutoFocus={() => { trigger.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null; }}
      onCloseAutoFocus={event => panel.restoreFocus(event, trigger.current?.isConnected ? trigger.current : null)}>
      <SheetHeader><SheetTitle>Ingestion run evidence</SheetTitle><SheetDescription>Original execution evidence is retained. Recovery does not rewrite this outcome.</SheetDescription></SheetHeader>
      <div className="space-y-4 p-4"><QueryRegion query={query} subject="run evidence">
        {data && <>
          <p>{data.source} · {data.connectorName} · {formatDateTime(data.startedAt)}</p>
          <p>Recorded outcome: {data.recordedStatus}</p>
          {data.connectorName === "ctb-sftp" && <p>Acquired: {data.acquired}; processed: {data.processed ?? "Not recorded"}; deferred: {data.deferred ?? "Not recorded"}. Acquiring or deferring a file is not processing recovery.</p>}
          {data.reasons.map((reason, i) => <div key={i}><p className="font-medium">{reason.type}</p><p>{reason.message}</p></div>)}
          <DataTable data={data.stages} pageSize={false} emptyMessage="No retained processing stages. The cause cannot be established from missing evidence." columns={[
            { accessorKey: "stage", header: "Stage" }, { accessorKey: "outcome", header: "Outcome" },
            { accessorKey: "at", header: "Recorded", cell: ({ row }) => formatDateTime(row.original.at) },
          ]} />
          <p className="text-sm text-muted-foreground">Raw references identify retained evidence. Source identity and affected populations still require review; matching amounts alone do not establish identity.</p>
          {data.rawRecords.map(raw => <dl key={raw.rawId} className="space-y-1 break-all text-sm">
            <dt className="font-medium">Raw record</dt><dd>{raw.rawId}</dd>
            <dt className="font-medium">Delivery reference</dt><dd>{raw.deliveryRef ?? "Not recorded"}</dd>
            <dt className="font-medium">SHA-256</dt><dd>{raw.sha256}</dd>
            {raw.parentRawId && <><dt className="font-medium">Parent import raw record</dt><dd>{raw.parentRawId}</dd></>}
          </dl>)}
          {data.moreRawRecords && <p>Showing the first 100 raw references; additional evidence is retained.</p>}
          {data.companionRunIds.map(id => <p key={id}><Link className="underline" href={`/logs?run=${encodeURIComponent(id)}`}>View companion scope evidence</Link></p>)}
          {data.recoveryRunId ? <Link className="underline" href={`/logs?run=${encodeURIComponent(data.recoveryRunId)}`}>View verified recovery run</Link> : <p>No explicit incident resolution recorded.</p>}
        </>}
      </QueryRegion></div>
    </SheetContent>
  </Sheet>;
}
