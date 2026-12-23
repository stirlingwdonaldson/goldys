import type { ConnectorRunStatus, RunHistoryConnectorSummary, RunHistorySourceDaily, RunHistorySourceDay, RunHistoryStatus } from "./api/types";
import type { CoverageDay, DayCoverage, DayStatus } from "@/components/data-display/day-coverage-heatmap";
import { sourceIdentity } from "./sources";

export function historyStatusToConnectorStatus(status: RunHistoryStatus): ConnectorRunStatus {
  return status.toLowerCase() as ConnectorRunStatus;
}

export function datasetKey(dataset: string): string {
  const withoutDetail = dataset.split("#")[0];
  const separator = withoutDetail.indexOf(":");
  return separator > 0 ? withoutDetail.slice(0, separator) : withoutDetail;
}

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
    case "ctb-stock-variance":
      return "Stock variance";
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

export const ALL_SOURCES = "ALL";

function runCounts(day: Pick<RunHistorySourceDay, "success" | "partial" | "failed" | "noNewData" | "running">) {
  const parts = [
    [day.failed, "failed"],
    [day.partial, "partial"],
    [day.success, "succeeded"],
    [day.noNewData, "no new data"],
    [day.running, "running"],
  ] as const;
  const total = parts.reduce((sum, [count]) => sum + count, 0);
  return `${total} ${total === 1 ? "run" : "runs"}: ${parts.filter(([count]) => count > 0).map(([count, label]) => `${count} ${label}`).join(", ")}`;
}

function statusOf(failed: number, partial: number): DayStatus {
  return failed > 0 ? "missing" : partial > 0 ? "partial" : "clean";
}

export function runDayCoverage(daily: RunHistorySourceDaily, source: string): DayCoverage {
  const rows = source === ALL_SOURCES ? daily.days : daily.days.filter(day => day.source === source);
  const byDate = new Map<string, RunHistorySourceDay[]>();
  for (const row of rows) byDate.set(row.date, [...(byDate.get(row.date) ?? []), row]);
  const days: CoverageDay[] = [];
  for (const [date, sources] of byDate) {
    const failed = sources.reduce((sum, row) => sum + row.failed, 0);
    const partial = sources.reduce((sum, row) => sum + row.partial, 0);
    days.push({
      date,
      status: statusOf(failed, partial),
      count: failed + partial,
      detail: source === ALL_SOURCES
        ? sources.map(row => `${sourceIdentity(row.source).label} · ${runCounts(row)}`)
        : sources.map(runCounts),
    });
  }
  const covered = new Set(byDate.keys());
  for (let ms = Date.parse(`${daily.firstDate}T00:00:00Z`); ms <= Date.parse(`${daily.lastDate}T00:00:00Z`); ms += 86_400_000) {
    const date = new Date(ms).toISOString().slice(0, 10);
    if (!covered.has(date)) days.push({ date, status: "idle", count: 0 });
  }
  return {
    from: daily.firstDate,
    to: daily.lastDate,
    days,
    undated: 0,
    unit: ["failed or partial run", "failed or partial runs"],
    statusLabels: { clean: "All runs succeeded", partial: "Partial run", missing: "Failed run", idle: "No runs" },
  };
}

export function sourcesWithRuns(daily: RunHistorySourceDaily) {
  return [...new Set(daily.days.map(day => day.source))].sort((a, b) => sourceIdentity(a).label.localeCompare(sourceIdentity(b).label));
}
