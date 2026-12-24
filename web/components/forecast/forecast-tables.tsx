"use client";

import Link from "next/link";
import { MissingValue } from "@/components/states/missing-value";
import { StatusBadge } from "@/components/states/status-badge";
import { DataTable, type Column } from "@/components/tables/data-table";
import { buttonVariants } from "@/components/ui/button";
import type { ForecastComparisonPoint, ForecastRunStatus } from "@/lib/api/types";
import type { AccuracyRow, RunRow } from "@/lib/data/forecast";
import { formatValue, type Unit } from "@/lib/format";
import { dayLabel, formatDay, venueToday } from "@/lib/url-state/period";

function Figure({ value, unit, reason }: { value: number | null; unit: Unit; reason?: string }) {
  return value === null ? <MissingValue reason={reason} /> : <span className="tabular-nums">{formatValue(value, unit)}</span>;
}

const ACCURACY_COLUMNS: Column<AccuracyRow>[] = [
  { id: "ahead", header: "How far ahead", value: row => row.ahead, sortable: false },
  { id: "liveMiss", header: "Average miss", numeric: true, sortable: false, value: row => row.liveMiss, cell: row => <Figure value={row.liveMiss} unit="currency" /> },
  { id: "trialMiss", header: "Trial average miss", numeric: true, sortable: false, value: row => row.trialMiss, cell: row => <Figure value={row.trialMiss} unit="currency" /> },
  { id: "liveWithin", header: "Within $2,000", numeric: true, sortable: false, value: row => row.liveWithin2000, cell: row => <Figure value={row.liveWithin2000} unit="percent" /> },
  { id: "trialWithin", header: "Trial within $2,000", numeric: true, sortable: false, value: row => row.trialWithin2000, cell: row => <Figure value={row.trialWithin2000} unit="percent" /> },
  { id: "days", header: "Forecasts checked", numeric: true, sortable: false, value: row => row.days, cell: row => <Figure value={row.days} unit="count" /> },
];

export function AccuracyTable({ rows }: { rows: readonly AccuracyRow[] }) {
  return <DataTable columns={ACCURACY_COLUMNS} rows={rows} rowKey={row => row.key} density="compact" caption="Average miss of the shown forecast and the trial model" />;
}

const COMPARISON_COLUMNS: Column<ForecastComparisonPoint>[] = [
  { id: "date", header: "Day", value: point => point.date, cell: point => dayLabel(point.date) },
  { id: "predicted", header: "Predicted", numeric: true, value: point => point.predictedMedian, cell: point => <Figure value={point.predictedMedian} unit="currency" /> },
  { id: "actual", header: "Actual", numeric: true, value: point => point.actual, cell: point => <Figure value={point.actual} unit="currency" reason="No actual yet" /> },
  { id: "diff", header: "Actual − predicted", numeric: true, value: point => point.actual === null ? null : point.actual - point.predictedMedian,
    cell: point => <Figure value={point.actual === null ? null : point.actual - point.predictedMedian} unit="currency" reason="No actual yet" /> },
  { id: "trial", header: "Trial model", numeric: true, value: point => point.trialMedian, cell: point => <Figure value={point.trialMedian} unit="currency" reason="The trial covers two weeks, from 24 December 2026" /> },
];

export function ComparisonTable({ points }: { points: readonly ForecastComparisonPoint[] }) {
  return <DataTable columns={COMPARISON_COLUMNS} rows={points} rowKey={point => point.date} density="compact" pageSize={14} noun="days"
    caption="Predicted against actual net sales, day by day" initialSort={{ column: "date", direction: "asc" }} />;
}

const STATUS: Record<ForecastRunStatus, { status: "inBand" | "outOfBand" | "partial"; label: string }> = {
  SUCCEEDED: { status: "inBand", label: "Made" },
  FAILED: { status: "outOfBand", label: "Failed" },
  QUEUED: { status: "partial", label: "Waiting" },
  RUNNING: { status: "partial", label: "Being made" },
};

function madeAt(iso: string): string {
  return formatDay(venueToday(new Date(iso)), true);
}

const RUN_COLUMNS: Column<RunRow>[] = [
  { id: "made", header: "Made", value: row => row.createdAt, cell: row => madeAt(row.createdAt) },
  { id: "status", header: "Status", value: row => row.status, cell: row => <StatusBadge {...STATUS[row.status]} /> },
  { id: "metric", header: "Forecasts", value: row => row.metric },
  { id: "historyTo", header: "Sales up to", value: row => row.historyTo, cell: row => formatDay(row.historyTo, true) },
  { id: "horizon", header: "Days ahead", numeric: true, value: row => row.horizonDays, cell: row => formatValue(row.horizonDays, "count") },
  { id: "open", header: "", value: () => null, sortable: false, cell: row => row.selected
    ? <span className="text-xs text-muted-foreground">Showing</span>
    : <Link href={row.href} scroll={false} className={buttonVariants({ variant: "outline", size: "sm" })} aria-label={`Open the forecast made ${madeAt(row.createdAt)}`}>Open</Link> },
];

export function ForecastRunTable({ rows }: { rows: readonly RunRow[] }) {
  return <DataTable columns={RUN_COLUMNS} rows={rows} rowKey={row => row.id} density="compact" caption="Forecast runs, newest first"
    initialSort={{ column: "made", direction: "desc" }} />;
}
