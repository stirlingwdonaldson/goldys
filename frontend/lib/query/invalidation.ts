import type { QueryClient } from "@tanstack/react-query";

const definitionReads = new Set([
  "listDashboardTemplates", "listMetricDefinitions", "listCanonicalEntities", "listResolvedDomains",
  "listQueryDatasets", "listQueryFields", "listQueryRelationships", "listForecastMetrics",
]);

export function invalidateBusinessReads(client: QueryClient) {
  return client.invalidateQueries({ predicate: query => !definitionReads.has(String(query.queryKey[0])) });
}
