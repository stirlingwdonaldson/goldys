import "server-only";
import { addDays } from "@/lib/url-state/period";
import type { ForecastAccuracy, ForecastComparison, ForecastMetric, ForecastRun } from "./types";

type NetSales = (date: string) => number | null;

const TRIAL_DAYS = 14;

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

export function demoForecastComparison(run: ForecastRun, netSales: NetSales, today: string): ForecastComparison {
  const points = (run.series ?? []).flatMap(day => day.median === null ? [] : [{
    date: day.date,
    predictedMedian: day.median,
    actual: day.date < today ? netSales(day.date) : null,
    trialMedian: day.date <= addDays(run.historyTo, TRIAL_DAYS) ? Math.round(day.median * (1 + wobble(`t${day.date}`) * 0.1)) : null,
  }]);
  const compared = points.filter(point => point.actual !== null);
  const mae = compared.length ? compared.reduce((sum, point) => sum + Math.abs(point.actual! - point.predictedMedian), 0) / compared.length : null;
  const nonZero = compared.filter(point => point.actual !== 0);
  const mape = nonZero.length ? nonZero.reduce((sum, point) => sum + Math.abs(point.actual! - point.predictedMedian) / Math.abs(point.actual!), 0) / nonZero.length : null;
  return { runId: run.id, mape, mae, points };
}

export function demoForecastAccuracy(today: string): ForecastAccuracy {
  return {
    from: addDays(today, -18),
    to: addDays(today, -1),
    bands: [
      { fromDay: 1, toDay: 7, days: 105, live: { averageMiss: 2012, within1000: 41, within2000: 67 }, trial: { averageMiss: 1764, within1000: 47, within2000: 74 } },
      { fromDay: 8, toDay: 14, days: 56, live: { averageMiss: 2181, within1000: 20, within2000: 34 }, trial: { averageMiss: 1930, within1000: 22, within2000: 37 } },
    ],
  };
}
