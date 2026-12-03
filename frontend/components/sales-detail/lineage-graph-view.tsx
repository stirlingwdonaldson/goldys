"use client";

import { useMemo } from "react";
import { FlowCanvas } from "@/components/flow/flow-canvas";
import { Skeleton } from "@/components/ui/skeleton";
import type { Api } from "@/lib/api";
import { useApi } from "@/lib/demo-mode";
import { useQuery } from "@tanstack/react-query";
import {
  buildLineageGraph,
  LINEAGE_DOMAIN_META,
  type LineageCounts,
  type LineageDomain,
} from "./lineage-graph";

async function orNull<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch {
    return null;
  }
}

async function loadCounts(api: Api, domain: LineageDomain, signal?: AbortSignal): Promise<LineageCounts> {
  const meta = LINEAGE_DOMAIN_META[domain];
  const [raw, canonical, resolved] = await Promise.all([
    orNull(api.listRawRecords({}, 0, 1, { signal })),
    orNull(api.listCanonicalRows(meta.canonicalId, 0, 1, { signal })),
    orNull(api.listResolvedRows(meta.resolvedDomainId, 0, 1, { signal })),
  ]);
  return {
    raw: raw?.total ?? null,
    canonical: canonical?.total ?? null,
    resolved: resolved?.total ?? null,
  };
}

interface LineageGraphViewProps {
  domain: LineageDomain;

  onSwitchTab?: (tabId: string) => void;

  apiOverride?: Api;
}

export function LineageGraphView({ domain, onSwitchTab, apiOverride }: LineageGraphViewProps) {
  const queryApi = useApi();
  const counts = useQuery({ queryKey: ["lineage-graph-view", domain], queryFn: ({ signal }) => loadCounts(apiOverride ?? queryApi, domain, signal) });
  const graph = useMemo(
    () => buildLineageGraph(domain, counts.data ?? { raw: null, canonical: null, resolved: null }),
    [domain, counts.data],
  );

  if (counts.isPending) return <Skeleton className="h-[220px] w-full" />;

  const meta = LINEAGE_DOMAIN_META[domain];
  return (
    <FlowCanvas
      graph={graph}
      onDrill={onSwitchTab}
      ariaLabel={`Data lineage for ${meta.canonicalTitle.toLowerCase()}: from the Lightspeed webhook to the ${meta.metricId} metric`}
      height={220}
    />
  );
}
