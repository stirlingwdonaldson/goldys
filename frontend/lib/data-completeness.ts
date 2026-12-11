import type { BadgeProps } from "@/components/ui/badge";
import type { CompletenessDayStatus, CompletenessIssue, CompletenessSourceDay, DataCompleteness, FailureClass, SourceFreshness } from "@/lib/api";
import { connectorIssue } from "@/lib/sources";

export const COMPLETENESS_SOURCES = ["LIGHTSPEED", "CTB", "TANDA", "OPENTABLE"] as const;

export const DAY_STATUS: Record<CompletenessDayStatus, { label: string; variant: NonNullable<BadgeProps["variant"]> }> = {
  COMPLETE: { label: "Published", variant: "success" },
  EMPTY: { label: "No records", variant: "neutral" },
  NEEDS_REVIEW: { label: "Held", variant: "conflict" },
  FAILED: { label: "Failed", variant: "failed" },
  MISSING: { label: "Missing", variant: "missing" },
  IN_PROGRESS: { label: "In progress", variant: "info" },
  NOT_EXPECTED: { label: "Not expected", variant: "neutral" },
};

export const FAILURE_CLASS: Record<FailureClass, { label: string; variant: NonNullable<BadgeProps["variant"]>; description: string }> = {
  FALSE_FLAG: { label: "False flag", variant: "neutral", description: "Recorded for evidence; it does not describe a current data problem." },
  NEEDS_REVIEW: { label: "Needs review", variant: "conflict", description: "Data was held or qualified and needs an owner or engineer decision. Not a failure." },
  RECOVERABLE: { label: "Recoverable", variant: "failed", description: "A failure with a known recovery path, such as redelivery, the next run or a retry." },
  NON_RECOVERABLE: { label: "No recovery path", variant: "failed", description: "A failure with no known recovery path. The gap stays open until it is investigated." },
};

export const DATASET_LABEL: Record<string, string> = {
  "daily-sales": "Daily sales",
  payments: "Payments",
  "sale-items": "Sale items",
  "product-sales": "Product sales",
  invoices: "Invoices",
  labour: "Labour",
  reservations: "Reservations",
};

export function datasetLabel(dataset: string): string {
  return DATASET_LABEL[dataset] ?? dataset;
}

export function recoveryPath(issue: CompletenessIssue): string {
  if (issue.failureClass === "NON_RECOVERABLE") {
    return "No known recovery path. Open the run evidence; the day stays a known gap until it is investigated.";
  }
  return connectorIssue(issue.type).guidance;
}

export function cellKey(source: string, date: string): string {
  return `${source}:${date}`;
}

export function parseCellKey(value: string | null): { source: string; date: string } | null {
  const match = value?.match(/^([A-Z_]+):(\d{4}-\d{2}-\d{2})$/);
  return match ? { source: match[1], date: match[2] } : null;
}

export function completenessRows(data: DataCompleteness): { source: string; freshness: SourceFreshness | null; days: Map<string, CompletenessSourceDay> }[] {
  const sources = [...COMPLETENESS_SOURCES, ...data.sources.map((s) => s.source).filter((s) => !(COMPLETENESS_SOURCES as readonly string[]).includes(s))];
  return sources.map((source) => ({
    source,
    freshness: data.sources.find((s) => s.source === source) ?? null,
    days: new Map(data.days.filter((d) => d.source === source).map((d) => [d.date, d])),
  }));
}

export function completenessDates(data: DataCompleteness): string[] {
  return [...new Set(data.days.map((d) => d.date))].sort();
}

export function statusCounts(data: DataCompleteness): Record<CompletenessDayStatus, number> {
  const counts: Record<CompletenessDayStatus, number> = { COMPLETE: 0, EMPTY: 0, NEEDS_REVIEW: 0, FAILED: 0, MISSING: 0, IN_PROGRESS: 0, NOT_EXPECTED: 0 };
  data.days.forEach((d) => { counts[d.status] += 1; });
  return counts;
}

export function cadenceLabel(minutes: number): string {
  if (minutes % 1440 === 0) return minutes === 1440 ? "daily" : `every ${minutes / 1440} days`;
  if (minutes % 60 === 0) return minutes === 60 ? "hourly" : `every ${minutes / 60} hours`;
  return `every ${minutes} minutes`;
}
