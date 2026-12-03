"use client";

import { useCallback, useEffect, useState } from "react";
import type { Api } from "@/lib/api";
import { useApi } from "@/lib/demo-mode";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCurrentUser } from "@/components/app-shell/current-user-provider";
import { buildWorkQueue, defaultFocus, type Focus, type WorkItem } from "@/lib/work-queue";

export interface WorkQueueResult {
  items: WorkItem[];

  unavailable: string[];
  truncated: string[];
}

export async function loadWorkQueue(api: Api, signal?: AbortSignal, connectorsRead = () => api.listConnectorStatuses({ signal })): Promise<WorkQueueResult> {

  const [daily, product, connectors, flags, recompute] = await Promise.allSettled([
    api.listReconciliationExceptions(0, 200, { signal }),
    api.listProductExceptions(0, 200, { signal }),
    connectorsRead(),
    api.listInvoiceFlags({ signal }),
    api.getRecomputeStatus({ signal }),
  ]);
  const value = <T,>(r: PromiseSettledResult<T>): T | null => (r.status === "fulfilled" ? r.value : null);
  const unavailable = [
    daily.status === "rejected" ? "daily-sales decisions" : null,
    product.status === "rejected" ? "product-sales decisions" : null,
    connectors.status === "rejected" ? "data feed status" : null,
    flags.status === "rejected" ? "invoice checks" : null,
    recompute.status === "rejected" ? "rule-change status" : null,
  ].filter((s): s is string => s !== null);
  return {
    items: buildWorkQueue({
      dailyExceptions: value(daily)?.items ?? null,
      productExceptions: value(product)?.items ?? null,
      connectors: value(connectors),
      invoiceFlags: value(flags),
      recompute: value(recompute),
    }),
    unavailable,
    truncated: [
      daily.status === "fulfilled" && daily.value.total > daily.value.items.length ? "daily-sales decisions" : null,
      product.status === "fulfilled" && product.value.total > product.value.items.length ? "product-sales decisions" : null,
    ].filter((label): label is string => label !== null),
  };
}

export function useWorkQueue() {
  const queryApi = useApi();
  const client = useQueryClient();
  return useQuery({ queryKey: ["use-work-queue"], queryFn: ({ signal }) => loadWorkQueue(queryApi, signal, () => client.fetchQuery({ queryKey: ["listConnectorStatuses"], queryFn: ({ signal: connectorSignal }) => queryApi.listConnectorStatuses({ signal: connectorSignal }), staleTime: 30_000 })) });
}

const FOCUS_KEY = "goldys.focus";
const FOCUS_VALUES: Focus[] = ["business", "venue", "kitchen", "foh"];

export function useFocus(): [Focus, (f: Focus) => void] {
  const { user } = useCurrentUser();
  const [stored, setStored] = useState<Focus | null>(null);

  useEffect(() => {
    try {
      const v = window.localStorage.getItem(FOCUS_KEY);
      if (v && (FOCUS_VALUES as string[]).includes(v)) setStored(v as Focus);
    } catch {

    }
  }, []);

  const setFocus = useCallback((f: Focus) => {
    setStored(f);
    try {
      window.localStorage.setItem(FOCUS_KEY, f);
    } catch {

    }
  }, []);

  return [stored ?? defaultFocus(user), setFocus];
}
