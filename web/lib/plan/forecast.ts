import { isApiError } from "@/lib/api/errors";
import type { Api, CreateForecastInput, ForecastDay, ForecastRun, WeeklyTarget } from "@/lib/api/types";
import type { Scope } from "@/lib/url-state/parsers";
import { addDays, formatDay, venueToday, weekOf } from "@/lib/url-state/period";
import { fyMondays } from "./targets";

export const FORECAST_METRIC = "sales.net";
export const FORECAST_HORIZON_DAYS = 90;
export const NEXT_DAYS = 14;
export const STALE_AFTER_DAYS = 2;

export interface WeekTargets { sales: number | null; food: number | null; bev: number | null }

export interface ForecastWeek {
  week: string;
  days: ForecastDay[] | null;
  targets: WeekTargets;
}

export interface WeekFigures {
  week: string;
  coveredDays: number;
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
  | { kind: "ok"; runs: ForecastRuns; weeks: ForecastWeek[]; days: DayForecast[]; coveredTo: string | null; reachTo: string }
  | { kind: "denied" }
  | { kind: "error" };

export function seriesEnd(run: ForecastRun): string | null {
  return run.series?.length ? run.series[run.series.length - 1].date : null;
}

export function pickRuns(runs: readonly ForecastRun[], reachTo?: string): ForecastRuns {
  const sales = runs
    .filter(run => run.targetMetric === FORECAST_METRIC)
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
  const newestIndex = sales.findIndex(run => run.status === "SUCCEEDED" && run.series?.length);
  const reaching = reachTo === undefined ? -1
    : sales.findIndex(run => run.status === "SUCCEEDED" && (seriesEnd(run) ?? "") >= reachTo);
  const shownIndex = reaching === -1 ? newestIndex : reaching;
  const newer = newestIndex === -1 ? sales : sales.slice(0, newestIndex);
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
  const days = Array.from({ length: 7 }, (_, index) => byDate.get(addDays(week, index)))
    .filter((day): day is ForecastDay => day !== undefined);
  return days.length ? days : null;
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
    coveredDays: days?.length ?? 0,
    target: scopeTarget(week.targets, scope),
    forecast: days ? total(days.map(day => dayValue(day, scope))) : null,
    ...(days && scope === "both" ? weekRange(days) : { low: null, high: null }),
  };
}

const WEEK_RANGE_SCALE = 1.5;

function weekRange(days: readonly ForecastDay[]): Pick<WeekFigures, "low" | "high"> {
  const forecast = total(days.map(day => day.median));
  const spread = (gap: (day: ForecastDay) => number | null) => {
    const squares = total(days.map(day => {
      const value = gap(day);
      return value === null ? null : value ** 2;
    }));
    return squares === null ? null : WEEK_RANGE_SCALE * Math.sqrt(squares);
  };
  const below = spread(day => day.median === null || day.p10 === null ? null : day.median - day.p10);
  const above = spread(day => day.median === null || day.p90 === null ? null : day.p90 - day.median);
  return {
    low: forecast === null || below === null ? null : Math.max(0, forecast - below),
    high: forecast === null || above === null ? null : forecast + above,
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
    const reachTo = weeks.length ? addDays(weeks[0], 6) : today;
    const picked = pickRuns(runs, reachTo);
    return {
      kind: "ok",
      runs: picked,
      weeks: forecastWeeks(picked.shown, weeks, targets),
      days: nextDays(picked.shown?.series ?? [], today),
      coveredTo: picked.shown ? seriesEnd(picked.shown) : null,
      reachTo,
    };
  } catch (error) {
    if (isApiError(error) && error.status === 403) return { kind: "denied" };
    return { kind: "error" };
  }
}

export function newForecastInput(today: string): CreateForecastInput {
  return { target: FORECAST_METRIC, covariates: [], historyFrom: addDays(today, -365), horizonDays: FORECAST_HORIZON_DAYS };
}

export function isStale(run: ForecastRun, today: string): boolean {
  return run.historyTo < addDays(today, -1 - STALE_AFTER_DAYS);
}

export function madeOn(run: ForecastRun): string {
  return formatDay(venueToday(new Date(run.createdAt)), false);
}
