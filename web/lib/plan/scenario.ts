import type { ForecastDay } from "@/lib/api/types";
import type { Scope } from "@/lib/url-state/parsers";
import { dayValue, scopeTarget, type ForecastWeek } from "./forecast";

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export interface Scenario {
  foodPrice: number;
  bevPrice: number;
  dropOff: number;
  traffic: number;
  trafficDays: readonly number[];
  sessionDay: number | null;
  sessionCovers: number;
  sessionSpend: number;
}

export const NO_CHANGE: Scenario = {
  foodPrice: 0,
  bevPrice: 0,
  dropOff: 0,
  traffic: 0,
  trafficDays: [],
  sessionDay: null,
  sessionCovers: 0,
  sessionSpend: 0,
};

export interface ScenarioWeek {
  week: string;
  target: number | null;
  forecast: number | null;
  scenario: number | null;
}

export function sessionSales(scenario: Scenario): number {
  return scenario.sessionDay === null ? 0 : scenario.sessionCovers * scenario.sessionSpend;
}

export function scenarioDay(day: ForecastDay, weekday: number, scenario: Scenario, scope: Scope): number | null {
  if (day.median === null || day.food === null || day.bev === null) return null;
  const volume = (1 - scenario.dropOff / 100) * (scenario.trafficDays.includes(weekday) ? 1 + scenario.traffic / 100 : 1);
  const food = day.food * (1 + scenario.foodPrice / 100) * volume;
  const bev = day.bev * (1 + scenario.bevPrice / 100) * volume;
  const other = (day.median - day.food - day.bev) * volume;
  const session = scenario.sessionDay === weekday ? sessionSales(scenario) : 0;
  const mix = day.food + day.bev;
  if (scope === "food") return food + (mix > 0 ? session * day.food / mix : 0);
  if (scope === "bev") return bev + (mix > 0 ? session * day.bev / mix : 0);
  return food + bev + other + session;
}

function total(values: readonly (number | null)[]): number | null {
  return values.some(value => value === null) ? null : values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
}

export function applyScenario(weeks: readonly ForecastWeek[], scenario: Scenario, scope: Scope): ScenarioWeek[] {
  return weeks.map(week => ({
    week: week.week,
    target: scopeTarget(week.targets, scope),
    forecast: week.days ? total(week.days.map(day => dayValue(day, scope))) : null,
    scenario: week.days ? total(week.days.map((day, index) => scenarioDay(day, index, scenario, scope))) : null,
  }));
}

export interface ScenarioTotals {
  weeks: number;
  forecast: number;
  scenario: number;
  target: number | null;
}

export function scenarioTotals(weeks: readonly ScenarioWeek[]): ScenarioTotals | null {
  const covered = weeks.filter(week => week.forecast !== null && week.scenario !== null);
  if (!covered.length) return null;
  const targets = covered.map(week => week.target);
  return {
    weeks: covered.length,
    forecast: covered.reduce((sum, week) => sum + (week.forecast ?? 0), 0),
    scenario: covered.reduce((sum, week) => sum + (week.scenario ?? 0), 0),
    target: total(targets),
  };
}

export function describeScenario(scenario: Scenario): string[] {
  const percent = (value: number) => `${value > 0 ? "+" : ""}${value}%`;
  const lines: string[] = [];
  if (scenario.foodPrice) lines.push(`Food prices ${percent(scenario.foodPrice)}`);
  if (scenario.bevPrice) lines.push(`Bev prices ${percent(scenario.bevPrice)}`);
  if (scenario.dropOff) lines.push(`${scenario.dropOff}% fewer items sold`);
  if (scenario.traffic && scenario.trafficDays.length) {
    lines.push(`Traffic ${percent(scenario.traffic)} on ${scenario.trafficDays.toSorted().map(day => WEEKDAYS[day]).join(", ")}`);
  }
  if (scenario.sessionDay !== null && sessionSales(scenario)) {
    lines.push(`New ${WEEKDAYS[scenario.sessionDay]} session: ${scenario.sessionCovers} covers at $${scenario.sessionSpend} a head`);
  }
  return lines;
}
