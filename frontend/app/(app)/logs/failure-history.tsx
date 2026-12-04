"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useApi, useDemoMode } from "@/lib/demo-mode";
import type { ConnectorFailureEvidence } from "@/lib/api/types";
import { DataTable } from "@/components/data-table/data-table";
import { QueryRegion } from "@/components/states/query-region";
import { Button } from "@/components/ui/button";
import { FailureScopeDetails } from "@/components/connectors/failure-scope-details";
import { SourceLabel } from "@/components/sources/source-tile";

export function FailureHistory() {
  const api = useApi();
  const { demo } = useDemoMode();
  const router = useRouter();
  const params = useSearchParams();
  const requested = Number(params.get("failurePage") ?? 0);
  const page = Number.isInteger(requested) && requested >= 0 && requested <= 100_000 ? requested : 0;
  const query = useQuery({ queryKey: ["connectorFailures", demo, page], queryFn: ({ signal }) => api.listConnectorFailures(page, { signal }) });
  function navigate(nextPage: number) {
    const next = new URLSearchParams(params.toString());
    if (nextPage) next.set("failurePage", String(nextPage)); else next.delete("failurePage");
    router.push(`/logs?${next}`, { scroll: false });
  }
  return <section aria-labelledby="failure-history-title" className="space-y-4">
    <div className="space-y-2"><h2 id="failure-history-title" className="text-lg font-semibold">Retained failure evidence</h2>
      <p className="max-w-prose text-sm text-muted-foreground">Failed and partial runs remain here after later attempts. This history includes recovered deliveries. A failure does not establish missing business data; affected dates and records require verification.</p></div>
    <QueryRegion query={query} subject="retained failure evidence">
      <DataTable<ConnectorFailureEvidence, unknown> data={query.data?.items ?? []} getRowId={row => row.runId} pageSize={false} emptyMessage="No retained failure evidence on this page."
        columns={[
          { accessorKey: "source", header: "Source", cell: ({ row }) => <SourceLabel source={row.original.source} /> },
          { accessorKey: "connectorName", header: "Connector" },
          { accessorKey: "startedAt", header: "Attempt started", cell: ({ row }) => new Date(row.original.startedAt).toLocaleString("en-AU", { timeZone: "Australia/Melbourne" }) },
          { accessorKey: "status", header: "Attempt result" },
          { accessorKey: "failureType", header: "Failure type" },
          { accessorKey: "failureCount", header: "Recorded failures" },
          { accessorKey: "scope", header: "Affected scope", cell: ({ row }) => <FailureScopeDetails scopes={row.original.failureScopes} total={row.original.failureScopeCount} runId={row.original.runId} /> },
          { accessorKey: "runId", header: "Run reference", cell: ({ row }) => <Link className="font-mono text-xs underline" href={`/logs?${new URLSearchParams({ ...Object.fromEntries(params), run: row.original.runId })}`}>{row.original.runId}</Link> },
        ]} />
      <div className="flex items-center gap-3"><Button variant="outline" disabled={!page || query.isFetching} onClick={() => navigate(page - 1)}>Newer failures</Button><span className="text-sm text-muted-foreground">Page {page + 1}</span><Button variant="outline" disabled={!query.data?.hasMore || query.isFetching || page >= 100_000} onClick={() => navigate(page + 1)}>Older failures</Button></div>
    </QueryRegion>
  </section>;
}
