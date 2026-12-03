import type { ForecastSeriesPoint } from "@/lib/api/types";

export interface ForecastChartPoint {
  date: string;

  median: number | null;

  p10: number | null;

  range: number | null;
}

export function toChartPoints(series: ForecastSeriesPoint[]): ForecastChartPoint[] {
  return series.map((p) => ({
    date: p.date,
    median: p.median,
    p10: p.p10,
    range: p.p90 === null || p.p10 === null ? null : p.p90 - p.p10,
  }));
}
