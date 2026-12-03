import { fetchApi } from "./client";
import type { Provenance } from "./types";

export async function getProvenance(metricId: string, date: string, options?: { signal?: AbortSignal }): Promise<Provenance> {
  return fetchApi<Provenance>(
    `/api/provenance/${encodeURIComponent(metricId)}/${encodeURIComponent(date)}`,{ signal: options?.signal }
  );
}
