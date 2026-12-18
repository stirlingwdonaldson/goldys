import { isApiError } from "@/lib/api/errors";
import type { Api, CreateForecastInput, ForecastDay, ForecastRun, WeeklyTarget } from "@/lib/api/types";
import type { Scope } from "@/lib/url-state/parsers";
import { addDays, formatDay, venueToday, weekOf } from "@/lib/url-state/period";
import { fyMondays } from "./targets";

export const FORECAST_METRIC = "sales.net";
export const FORECAST_HORIZON_DAYS = 90;
export const NEXT_DAYS = 14;

export interface WeekTargets { sales: number | null; food: number | null; bev: number | null }

export interface ForecastWeek {
  week: string;
  days: ForecastDay[] | null;
  targets: WeekTargets;
}

export interface WeekFigures {
  week: string;
  target: number | null;
  forecast: number | null;
  low: number | null;
  high: number | null;
}

export interface ForecastRuns {
  shown: ForecastRun | null;
  pending: ForecastRun | null;
  failed: ForecastRun | null;
}

export interface DayForecast {
  date: string;
  forecast: ForecastDay | null;
}

export type ForecastView =
  | { kind: "ok"; runs: ForecastRuns; weeks: ForecastWeek[]; days: DayForecast[]; coveredTo: string | null }
  | { kind: "denied" }
  | { kind: "error" };

export function pickRuns(runs: readonly ForecastRun[]): ForecastRuns {
  const sales = runs
    .filter(run => run.targetMetric === FORECAST_METRIC)
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
  const shownIndex = sales.findIndex(run => run.status === "SUCCEEDED" && run.series?.length);
  const newer = shownIndex === -1 ? sales : sales.slice(0, shownIndex);
  return {
    shown: shownIndex === -1 ? null : sales[shownIndex],
    pending: newer.find(run => run.status === "QUEUED" || run.status === "RUNNING") ?? null,
    failed: newer[0]?.status === "FAILED" ? newer[0] : null,
  };
}

export function upcomingWeeks(endYear: number, today: string): string[] {
  const next = addDays(weekOf(today).start, 7);
  return fyMondays(endYear).filter(week => week >= next);
}

export function weekDays(series: readonly ForecastDay[], week: string): ForecastDay[] | null {
  const byDate = new Map(series.map(day => [day.date, day]));
  const days = Array.from({ length: 7 }, (_, index) => byDate.get(addDays(week, index)));
  return days.every((day): day is ForecastDay => day !== undefined) ? days : null;
}

export function nextDays(series: readonly ForecastDay[], today: string): DayForecast[] {
  const byDate = new Map(series.map(day => [day.date, day]));
  return Array.from({ length: NEXT_DAYS }, (_, index) => {
    const date = addDays(today, index);
    const day = byDate.get(date);
    return { date, forecast: day && day.median !== null ? day : null };
  });
}

const DRIVER_FIELDS = [
  "publicHoliday", "publicHolidayEve", "dayAfterPublicHoliday", "schoolHoliday", "uniInSession", "serviceTempMaxC", "serviceRainMm",
] as const satisfies readonly (keyof ForecastDay)[];

function known<T>(value: T | null | undefined): value is T {
  return value !== null && value !== undefined;
}

export function forecastDrivers(day: ForecastDay): string[] | null {
  if (!DRIVER_FIELDS.some(field => known(day[field]))) return null;
  const weather = [
    known(day.serviceTempMaxC) ? `${Math.round(day.serviceTempMaxC)}°` : null,
    known(day.serviceRainMm) ? `${day.serviceRainMm.toLocaleString("en-AU", { maximumFractionDigits: 1 })} mm rain` : null,
  ].filter(known);
  return [
    day.publicHoliday ? (day.publicHolidayName ? `Public holiday: ${day.publicHolidayName}` : "Public holiday") : null,
    day.publicHolidayEve ? "Public holiday eve" : null,
    day.dayAfterPublicHoliday ? "Day after public holiday" : null,
    day.schoolHoliday ? "School holidays" : null,
    day.uniInSession ? "Uni in session" : null,
    weather.length ? weather.join(", ") : null,
  ].filter(known);
}

function targetValue(targets: readonly WeeklyTarget[], id: string): number | null {
  return targets.find(target => target.id === id)?.value ?? null;
}

export function weekTargets(targets: readonly WeeklyTarget[]): WeekTargets {
  return {
    sales: targetValue(targets, "sales_target"),
    food: targetValue(targets, "food_target"),
    bev: targetValue(targets, "beverage_target"),
  };
}

function total(values: readonly (number | null)[]): number | null {
  return values.some(value => value === null) ? null : values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
}

export function scopeTarget(targets: WeekTargets, scope: Scope): number | null {
  return scope === "food" ? targets.food : scope === "bev" ? targets.bev : targets.sales;
}

export function dayValue(day: ForecastDay, scope: Scope): number | null {
  return scope === "food" ? day.food : scope === "bev" ? day.bev : day.median;
}

export function weekFigures(week: ForecastWeek, scope: Scope): WeekFigures {
  const days = week.days;
  return {
    week: week.week,
    target: scopeTarget(week.targets, scope),
    forecast: days ? total(days.map(day => dayValue(day, scope))) : null,
    low: days && scope === "both" ? total(days.map(day => day.p10)) : null,
    high: days && scope === "both" ? total(days.map(day => day.p90)) : null,
  };
}

export function forecastWeeks(run: ForecastRun | null, weeks: readonly string[], targets: readonly (readonly WeeklyTarget[])[]): ForecastWeek[] {
  return weeks.map((week, index) => ({
    week,
    days: run?.series ? weekDays(run.series, week) : null,
    targets: weekTargets(targets[index] ?? []),
  }));
}

export async function loadForecastView(api: Pick<Api, "listForecastRuns" | "getWeeklyTargets">, endYear: number, today: string): Promise<ForecastView> {
  try {
    const weeks = upcomingWeeks(endYear, today);
    const [runs, targets] = await Promise.all([
      api.listForecastRuns(),
      Promise.all(weeks.map(week => api.getWeeklyTargets(week))),
    ]);
    const picked = pickRuns(runs);
    const series = picked.shown?.series ?? [];
    return {
      kind: "ok",
      runs: picked,
      weeks: forecastWeeks(picked.shown, weeks, targets),
      days: nextDays(series, today),
      coveredTo: series.length ? series[series.length - 1].date : null,
    };
  } catch (error) {
    if (isApiError(error) && error.status === 403) return { kind: "denied" };
    return { kind: "error" };
  }
}

export function newForecastInput(today: string): CreateForecastInput {
  return { target: FORECAST_METRIC, covariates: [], historyFrom: addDays(today, -365), horizonDays: FORECAST_HORIZON_DAYS };
}

export function madeOn(run: ForecastRun): string {
  return formatDay(venueToday(new Date(run.createdAt)), false);
}
