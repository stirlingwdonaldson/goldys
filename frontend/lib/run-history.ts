import type { ConnectorRunStatus, RunHistoryConnectorSummary, RunHistoryStatus } from "./api/types";

/** Map the history endpoint's recorded status onto the connector-status vocabulary. */
export function historyStatusToConnectorStatus(status: RunHistoryStatus): ConnectorRunStatus {
  return status.toLowerCase() as ConnectorRunStatus;
}

/** Exact dataset identities collapse to one delivery family (dates and source ids are windows). */
export function datasetKey(dataset: string): string {
  const withoutDetail = dataset.split("#")[0];
  const separator = withoutDetail.indexOf(":");
  return separator > 0 ? withoutDetail.slice(0, separator) : withoutDetail;
}

/** A short operator-facing name for a raw fetcher identity or failure scope. */
export function datasetLabel(dataset: string): string {
  if (dataset === "UNSCOPED") return "Not attributed";
  switch (datasetKey(dataset)) {
    case "daily-sales":
      return "Daily sales";
    case "sale-items":
      return "Sale items";
    case "ctb-stocktakes":
    case "stocktake-headers":
      return "Stocktakes";
    case "ctb-stocktake-detail":
      return "Stocktake detail";
    case "ctb-wastage":
    case "wastage-headers":
      return "Wastage";
    case "ctb-wastage-detail":
      return "Wastage detail";
    case "ctb-stocks":
      return "Stock on hand";
    case "ctb-invoices":
    case "ctb-invoices-ajax":
      return "Invoices";
    case "ctb-sftp":
      return "SFTP drop";
    case "ctb-suppliers":
      return "Suppliers";
    case "ctb-stock-orders":
      return "Stock orders";
    case "ctb-statements":
      return "Statements";
    case "ctb-reference-data":
      return "Reference data";
    case "ctb-recipes":
    case "recipe-headers":
      return "Recipes";
    case "ctb-recipe-refresh":
      return "Recipe refresh";
    case "ctb-recipe-ingredients":
      return "Recipe ingredients";
    case "ctb-recipe-cost":
      return "Recipe costs";
    case "ctb-sale-recipe-links":
      return "Recipe links";
    case "lightspeed-sale-items":
      return "Lightspeed sale items";
    case "lightspeed-insights":
      return "Lightspeed insights";
    case "lightspeed-product-catalog":
      return "Product catalog";
    case "opentable-reservations":
      return "Reservations";
    case "opentable-reviews":
      return "Reviews";
    case "opentable-menu-items":
      return "Menu";
    case "tanda-api":
      return "Shifts";
    case "sftp":
      return "SFTP delivery";
    case "lightspeed-history":
      return "History recovery";
    default:
      return dataset.replace(/[-_]+/g, " ").replace(/^./, (c) => c.toUpperCase());
  }
}

/** "42s", "7m", "1.4h"; null when no completed run has a duration. */
export function formatDurationSeconds(seconds: number | null): string {
  if (seconds == null || !Number.isFinite(seconds)) return "—";
  if (seconds < 60) return `${Math.round(seconds)}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  return `${(seconds / 3600).toFixed(1)}h`;
}

export interface RunHistoryPlatformSummary {
  source: string;
  total: number;
  success: number;
  partial: number;
  failed: number;
  noNewData: number;
  running: number;
  lastRunAt: string | null;
  lastFailureAt: string | null;
  meanFailureDurationSeconds: number | null;
}

/** Roll connector rows up to one row per source so the page can show platform-level breakdowns. */
export function aggregatePlatforms(connectors: RunHistoryConnectorSummary[]): RunHistoryPlatformSummary[] {
  const platforms = new Map<string, RunHistoryPlatformSummary & { weightedFailureSeconds: number; failureRuns: number }>();
  for (const c of connectors) {
    const p = platforms.get(c.source) ?? {
      source: c.source,
      total: 0,
      success: 0,
      partial: 0,
      failed: 0,
      noNewData: 0,
      running: 0,
      lastRunAt: null,
      lastFailureAt: null,
      meanFailureDurationSeconds: null,
      weightedFailureSeconds: 0,
      failureRuns: 0,
    };
    p.total += c.total;
    p.success += c.success;
    p.partial += c.partial;
    p.failed += c.failed;
    p.noNewData += c.noNewData;
    p.running += c.running;
    if (c.lastRunAt && (!p.lastRunAt || c.lastRunAt > p.lastRunAt)) p.lastRunAt = c.lastRunAt;
    if (c.lastFailureAt && (!p.lastFailureAt || c.lastFailureAt > p.lastFailureAt)) p.lastFailureAt = c.lastFailureAt;
    const failureRuns = c.partial + c.failed;
    if (c.meanFailureDurationSeconds != null && failureRuns > 0) {
      p.weightedFailureSeconds += c.meanFailureDurationSeconds * failureRuns;
      p.failureRuns += failureRuns;
    }
    platforms.set(c.source, p);
  }
  return [...platforms.values()]
    .map(({ weightedFailureSeconds, failureRuns, ...p }) => ({
      ...p,
      meanFailureDurationSeconds: failureRuns > 0 ? weightedFailureSeconds / failureRuns : null,
    }))
    .sort((a, b) => a.source.localeCompare(b.source));
}
