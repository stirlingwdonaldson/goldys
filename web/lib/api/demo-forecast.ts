import "server-only";
import { addDays } from "@/lib/url-state/period";
import type { BacktestRow, ForecastComparison, ForecastDiagnostics, ForecastMetric, ForecastRun, WeekdayError } from "./types";

type NetSales = (date: string) => number | null;

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const BACKTEST_DAYS = 42;

export const DEMO_FORECAST_METRICS: ForecastMetric[] = [
  { metric: "sales.net", name: "Net sales", unit: "AUD", sourceDomain: "resolved_daily_sales", requiredPermission: "reconciliation.sales" },
  { metric: "sales.gross", name: "Gross sales", unit: "AUD", sourceDomain: "resolved_daily_sales", requiredPermission: "reconciliation.sales" },
  { metric: "reservations.covers", name: "Booked covers", unit: "count", sourceDomain: "resolved_reservation_day", requiredPermission: "reservations.metrics" },
];

function wobble(text: string): number {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000 - 0.5;
}

function round(value: number, places = 1): number {
  const scale = 10 ** places;
  return Math.round(value * scale) / scale;
}

function dayName(date: string): string {
  return DAYS[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7];
}

function backtestRows(historyTo: string, netSales: NetSales, skill: number): BacktestRow[] {
  return Array.from({ length: BACKTEST_DAYS }, (_, index) => {
    const date = addDays(historyTo, index - BACKTEST_DAYS + 1);
    const actual = netSales(date);
    const predicted = actual === null ? null : Math.round(actual * (1 + wobble(`p${date}`) * skill));
    const baseline = actual === null ? null : Math.round(actual * (1 + wobble(`b${date}`) * 0.16));
    const error = actual === null || predicted === null ? null : actual - predicted;
    return {
      date,
      day: dayName(date),
      actualNet: actual,
      predictedNet: predicted,
      error,
      absPctError: actual && error !== null ? round(Math.abs(error / actual) * 100) : null,
      actualFood: actual === null ? null : Math.round(actual * 0.42),
      predictedFood: predicted === null ? null : Math.round(predicted * 0.42),
      actualBev: actual === null ? null : Math.round(actual * 0.55),
      predictedBev: predicted === null ? null : Math.round(predicted * 0.55),
      baselineNet: baseline,
    };
  });
}

function byWeekday(rows: readonly BacktestRow[]): WeekdayError[] {
  return DAYS.map(day => {
    const known = rows.filter(row => row.day === day && row.error !== null && row.actualNet !== null && row.predictedNet !== null);
    if (!known.length) return { day, n: 0, mae: null, mape: null, meanActual: null, meanPredicted: null };
    const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
    return {
      day,
      n: known.length,
      mae: round(mean(known.map(row => Math.abs(row.error!)))),
      mape: round(mean(known.map(row => row.absPctError ?? 0))),
      meanActual: Math.round(mean(known.map(row => row.actualNet!))),
      meanPredicted: Math.round(mean(known.map(row => row.predictedNet!))),
    };
  });
}

export function demoForecastDiagnostics(historyTo: string, netSales: NetSales, beatsBaseline: boolean): ForecastDiagnostics {
  const skill = beatsBaseline ? 0.09 : 0.2;
  const rows = backtestRows(historyTo, netSales, skill);
  const errors = rows.flatMap(row => row.error === null ? [] : [row.error]);
  const mean = errors.reduce((a, b) => a + b, 0) / errors.length;
  const std = Math.sqrt(errors.reduce((a, b) => a + (b - mean) ** 2, 0) / errors.length);
  const model = beatsBaseline ? { mae: 612.4, rmse: 801.2, mape: 4.6, n: 72 } : { mae: 1180.5, rmse: 1502.3, mape: 9.8, n: 72 };
  return {
    modelVersion: "timesfm-2.5 + xgboost-twin",
    diagnosticModel: "xgboost",
    validationMethod: "recursive-holdout-v1",
    trainedRows: beatsBaseline ? 364 : 210,
    reliable: true,
    beatsBaseline,
    warnings: beatsBaseline ? [] : ["Fewer than a year of history, so yearly patterns aren't learned yet."],
    features: ["day_of_week", "is_friday", "is_saturday", "booked_covers", "net_revenue_lag_7", "net_revenue_roll_mean_28", "public_holiday", "service_temp_max_c", "service_rain_mm"],
    holdoutNetXgboost: model,
    holdoutNetBaseline: { mae: 905.0, rmse: 1180.0, mape: 7.4, n: 72 },
    holdoutFood: { mae: 290.1, rmse: 371.0, mape: 5.1, n: 72 },
    holdoutBev: null,
    cvNetXgboost: { mae: model.mae + 31, rmse: model.rmse + 40, mape: round(model.mape + 0.3), n: 215 },
    cvNetBaseline: { mae: 921.0, rmse: 1203.0, mape: null, n: 215 },
    importance: [
      { feature: "booked_covers", importance: 0.34 },
      { feature: "net_revenue_lag_7", importance: 0.22 },
      { feature: "is_saturday", importance: 0.13 },
      { feature: "is_friday", importance: 0.1 },
      { feature: "net_revenue_roll_mean_28", importance: 0.08 },
      { feature: "public_holiday", importance: 0.05 },
      { feature: "service_temp_max_c", importance: 0.03 },
      { feature: "service_rain_mm", importance: null },
    ],
    backtest: {
      rows,
      byWeekday: byWeekday(rows),
      residualMean: round(mean),
      residualStd: round(std),
      worstDays: rows.filter(row => row.absPctError !== null).toSorted((a, b) => b.absPctError! - a.absPctError!).slice(0, 5),
    },
  };
}

export function demoForecastComparison(run: ForecastRun, netSales: NetSales, today: string): ForecastComparison {
  const points = (run.series ?? []).flatMap(day => day.median === null ? [] : [{
    date: day.date,
    predictedMedian: day.median,
    actual: day.date < today ? netSales(day.date) : null,
  }]);
  const compared = points.filter(point => point.actual !== null);
  const mae = compared.length ? compared.reduce((sum, point) => sum + Math.abs(point.actual! - point.predictedMedian), 0) / compared.length : null;
  const nonZero = compared.filter(point => point.actual !== 0);
  const mape = nonZero.length ? nonZero.reduce((sum, point) => sum + Math.abs(point.actual! - point.predictedMedian) / Math.abs(point.actual!), 0) / nonZero.length : null;
  return { runId: run.id, mape, mae, points };
}
