"use client";

import Link from "next/link";
import { MissingValue } from "@/components/states/missing-value";
import { StatusBadge } from "@/components/states/status-badge";
import { DataTable, type Column } from "@/components/tables/data-table";
import { buttonVariants } from "@/components/ui/button";
import type { BacktestRow, ForecastComparisonPoint, ForecastRunStatus, WeekdayError } from "@/lib/api/types";
import { residual, type AccuracyRow, type BaselineVerdict, type RunRow } from "@/lib/data/forecast";
import { formatValue, type Unit } from "@/lib/format";
import { dayLabel, formatDay, venueToday } from "@/lib/url-state/period";

function Figure({ value, unit, reason }: { value: number | null; unit: Unit; reason?: string }) {
  return value === null ? <MissingValue reason={reason} /> : <span className="tabular-nums">{formatValue(value, unit)}</span>;
}

const ACCURACY_COLUMNS: Column<AccuracyRow>[] = [
  { id: "set", header: "Checked on", value: row => row.set, sortable: false },
  { id: "modelMae", header: "Model miss ($)", numeric: true, value: row => row.modelMae, cell: row => <Figure value={row.modelMae} unit="currency" /> },
  { id: "baselineMae", header: "Baseline miss ($)", numeric: true, value: row => row.baselineMae, cell: row => <Figure value={row.baselineMae} unit="currency" /> },
  { id: "modelMape", header: "Model miss (%)", numeric: true, value: row => row.modelMape, cell: row => <Figure value={row.modelMape} unit="percent" /> },
  { id: "baselineMape", header: "Baseline miss (%)", numeric: true, value: row => row.baselineMape, cell: row => <Figure value={row.baselineMape} unit="percent" /> },
  { id: "days", header: "Days", numeric: true, value: row => row.days, cell: row => <Figure value={row.days} unit="count" /> },
];

export function AccuracyTable({ rows }: { rows: readonly AccuracyRow[] }) {
  return <DataTable columns={ACCURACY_COLUMNS} rows={rows} rowKey={row => row.key} density="compact" caption="Average miss of the model and the baseline (MAE and MAPE)" />;
}

const WEEKDAY_COLUMNS: Column<WeekdayError & { day: string }>[] = [
  { id: "day", header: "Day", value: row => row.day, sortable: false },
  { id: "n", header: "Days", numeric: true, value: row => row.n, cell: row => <Figure value={row.n} unit="count" /> },
  { id: "mae", header: "Average miss ($)", numeric: true, value: row => row.mae, cell: row => <Figure value={row.mae} unit="currency" /> },
  { id: "mape", header: "Average miss (%)", numeric: true, value: row => row.mape, cell: row => <Figure value={row.mape} unit="percent" /> },
  { id: "meanActual", header: "Average actual", numeric: true, value: row => row.meanActual, cell: row => <Figure value={row.meanActual} unit="currency" /> },
  { id: "meanPredicted", header: "Average predicted", numeric: true, value: row => row.meanPredicted, cell: row => <Figure value={row.meanPredicted} unit="currency" /> },
];

export function WeekdayErrorTable({ rows }: { rows: readonly (WeekdayError & { day: string })[] }) {
  return <DataTable columns={WEEKDAY_COLUMNS} rows={rows} rowKey={row => row.day} density="compact" caption="Backtest error by weekday" />;
}

const MISS_COLUMNS: Column<BacktestRow>[] = [
  { id: "date", header: "Day", value: row => row.date, cell: row => row.date ? dayLabel(row.date) : <MissingValue reason="No date" /> },
  { id: "actual", header: "Actual", numeric: true, value: row => row.actualNet, cell: row => <Figure value={row.actualNet} unit="currency" reason="No actual" /> },
  { id: "predicted", header: "Predicted", numeric: true, value: row => row.predictedNet, cell: row => <Figure value={row.predictedNet} unit="currency" /> },
  { id: "error", header: "Actual − predicted", numeric: true, value: row => residual(row), cell: row => <Figure value={residual(row)} unit="currency" /> },
  { id: "pct", header: "Miss (%)", numeric: true, value: row => row.absPctError, cell: row => <Figure value={row.absPctError} unit="percent" /> },
];

export function WorstMissesTable({ rows }: { rows: readonly BacktestRow[] }) {
  return <DataTable columns={MISS_COLUMNS} rows={rows} rowKey={row => row.date ?? JSON.stringify(row)} density="compact"
    caption="Backtest days with the largest percentage miss" initialSort={{ column: "pct", direction: "desc" }} />;
}

const COMPARISON_COLUMNS: Column<ForecastComparisonPoint>[] = [
  { id: "date", header: "Day", value: point => point.date, cell: point => dayLabel(point.date) },
  { id: "predicted", header: "Predicted", numeric: true, value: point => point.predictedMedian, cell: point => <Figure value={point.predictedMedian} unit="currency" /> },
  { id: "actual", header: "Actual", numeric: true, value: point => point.actual, cell: point => <Figure value={point.actual} unit="currency" reason="No actual yet" /> },
  { id: "diff", header: "Actual − predicted", numeric: true, value: point => point.actual === null ? null : point.actual - point.predictedMedian,
    cell: point => <Figure value={point.actual === null ? null : point.actual - point.predictedMedian} unit="currency" reason="No actual yet" /> },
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

const VERDICT: Record<BaselineVerdict, { status: "inBand" | "conflict" | "missing"; label: string }> = {
  beats: { status: "inBand", label: "Beats baseline" },
  behind: { status: "conflict", label: "Behind baseline" },
  unknown: { status: "missing", label: "Not known" },
  fitted: { status: "missing", label: "Not held out" },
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
  { id: "verdict", header: "Against baseline", value: row => row.verdict, sortable: false,
    cell: row => row.verdict ? <StatusBadge {...VERDICT[row.verdict]} /> : <MissingValue reason={row.status === "SUCCEEDED" ? "No model diagnostics" : "Not made"} /> },
  { id: "open", header: "", value: () => null, sortable: false, cell: row => row.selected
    ? <span className="text-xs text-muted-foreground">Showing</span>
    : <Link href={row.href} scroll={false} className={buttonVariants({ variant: "outline", size: "sm" })} aria-label={`Open the forecast made ${madeAt(row.createdAt)}`}>Open</Link> },
];

export function ForecastRunTable({ rows }: { rows: readonly RunRow[] }) {
  return <DataTable columns={RUN_COLUMNS} rows={rows} rowKey={row => row.id} density="compact" caption="Every forecast run, newest first"
    initialSort={{ column: "made", direction: "desc" }} />;
}
