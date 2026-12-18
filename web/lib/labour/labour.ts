import type { BridgeStep } from "@/components/charts/bridge";
import type { Figure } from "@/components/metrics/figure";
import { isApiError } from "@/lib/api/errors";
import type { DataCompleteness, LabourDay, LabourSummary, ReportingApi } from "@/lib/api/types";
import { chartWeeks, dayList, salesWindow, type Loaded, type SalesWindow } from "@/lib/sales/sales";
import { addDays, type Period } from "@/lib/url-state/period";
import type { Scope } from "@/lib/url-state/parsers";

export const LABOUR_SCOPE = "Labour isn't split by Food and Bev";
export const LABOUR_PERCENT_NEEDS = "Needs Labour % from the labour report, which doesn't send it yet";
export const AHEAD_DAYS = 14;

export type Department = "FOH" | "BOH" | "Admin";
export const DEPARTMENTS: readonly Department[] = ["FOH", "BOH", "Admin"];

const FOH_TEAMS = new Set(["1. FOH Managers", "2. Bar", "3. Floor", "4. Bussy"]);
const BOH_TEAMS = new Set(["5. Kitchen Managers", "6. Kitchen", "7. KP"]);

export function departmentOf(team: string): Department {
  return FOH_TEAMS.has(team) ? "FOH" : BOH_TEAMS.has(team) ? "BOH" : "Admin";
}

export function teamName(team: string): string {
  return team.replace(/^\d+\.\s*/, "");
}

export interface LabourHeadline {
  label: string;
  unit: "currency" | "percent" | "hours";
  polarity: "lowerIsBetter" | "neutral";
  figure: Figure;
  qualification?: string;
  note?: { text: string; href?: string };
}

export interface LabourTotals {
  rosteredHours: number | null;
  workedHours: number | null;
  rosteredWages: number | null;
  wages: number | null;
}

export interface DayRow extends LabourTotals { date: string; teams: LabourDay[] }

export interface GroupRow extends LabourTotals { name: string; percentOfSales: number | null }

export interface LabourWeek { week: string; labourPercent: number | null; rosteredHours: number | null; workedHours: number | null; rosteredWages: number | null; wages: number | null }

export interface LabourModel {
  window: SalesWindow;
  scope: Scope;
  headlines: LabourHeadline[];
  perCover: LabourHeadline[];
  chart: Loaded<LabourWeek[]>;
  chartFrom: string;
  departments: Loaded<GroupRow[]>;
  teams: Loaded<GroupRow[]>;
  roster: Loaded<{ start: BridgeStep; steps: BridgeStep[]; paired: number; left: number } | null>;
  missing: string[];
  conflicts: string[];
  days: Loaded<DayRow[]>;
  teamDays: Loaded<LabourDay[]>;
  ahead: Loaded<DayRow[]>;
  notices: string[];
}

export function knownSum(values: readonly (number | null)[]): number | null {
  const known = values.filter((value): value is number => value !== null);
  return known.length ? known.reduce((total, value) => total + value, 0) : null;
}

export function totals(rows: readonly LabourDay[]): LabourTotals {
  return {
    rosteredHours: knownSum(rows.map(row => row.scheduledHours)),
    workedHours: knownSum(rows.map(row => row.actualHours)),
    rosteredWages: knownSum(rows.map(row => row.scheduledCost)),
    wages: knownSum(rows.map(row => row.actualCost)),
  };
}

function datesOf(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  return dates;
}

export function tandaGaps(completeness: DataCompleteness | null, from: string, to: string): string[] {
  return (completeness?.days ?? [])
    .filter(day => day.source === "TANDA" && day.date >= from && day.date <= to && (day.status === "MISSING" || day.status === "FAILED"))
    .map(day => day.date);
}

export function dayRows(days: readonly LabourDay[], from: string, to: string): DayRow[] {
  return datesOf(from, to).map(date => {
    const teams = days.filter(day => day.date === date);
    return { date, teams, ...totals(teams) };
  });
}

export function groupRows(days: readonly LabourDay[], key: (day: LabourDay) => string, order?: readonly string[]): GroupRow[] {
  const names = order ?? [...new Set(days.map(key))];
  return names
    .map(name => ({ name, percentOfSales: null, ...totals(days.filter(day => key(day) === name)) }))
    .filter(row => order || row.wages !== null || row.workedHours !== null)
    .sort((a, b) => (b.wages ?? -1) - (a.wages ?? -1));
}

export function departmentRows(days: readonly LabourDay[], summary: LabourSummary): GroupRow[] {
  const percent = (value: number | null | undefined) => value == null ? null : value * 100;
  const foh = percent(summary.fohLabourCostPercent);
  const boh = percent(summary.bohLabourCostPercent);
  const total = percent(summary.labourPercent);
  const admin = total !== null && foh !== null && boh !== null ? total - foh - boh : null;
  const shares: Record<Department, number | null> = { FOH: foh, BOH: boh, Admin: admin };
  return groupRows(days, day => departmentOf(day.department), DEPARTMENTS)
    .map(row => ({ ...row, percentOfSales: shares[row.name as Department] }));
}

export function rosterBridge(days: readonly LabourDay[]) {
  const paired = days.filter(day => day.scheduledHours !== null && day.actualHours !== null);
  if (!paired.length) return null;
  const rostered = knownSum(paired.map(day => day.scheduledHours)) ?? 0;
  const steps = DEPARTMENTS.flatMap(department => {
    const rows = paired.filter(day => departmentOf(day.department) === department);
    if (!rows.length) return [];
    const change = (knownSum(rows.map(row => row.actualHours)) ?? 0) - (knownSum(rows.map(row => row.scheduledHours)) ?? 0);
    return [{ label: department, value: change }];
  });
  return { start: { label: "Rostered", value: rostered }, steps, paired: paired.length, left: days.length - paired.length };
}

function partial(gaps: readonly string[]): { kind: "partial"; text: string } | undefined {
  return gaps.length ? { kind: "partial", text: `Wages: ${dayList(gaps)} missing` } : undefined;
}

export function labourHeadlines({ window, scope, summary, gaps }: {
  window: SalesWindow;
  scope: Scope;
  summary: Loaded<LabourSummary>;
  gaps: readonly string[];
}): LabourHeadline[] {
  const percent: LabourHeadline = {
    label: "Labour %", unit: "percent", polarity: "lowerIsBetter", qualification: "Wages only",
    note: { text: "No target set", href: "/plan/targets" }, figure: { kind: "loading" },
  };
  const wages: LabourHeadline = { label: "Wages", unit: "currency", polarity: "neutral", qualification: "Before super", figure: { kind: "loading" } };
  const hours: LabourHeadline = { label: "Hours worked", unit: "hours", polarity: "neutral", figure: { kind: "loading" } };
  const all = [percent, wages, hours];
  const each = (figure: Figure) => all.map(headline => ({ ...headline, figure }));
  if (scope !== "both") return all.map(headline => ({ ...headline, note: undefined, figure: { kind: "missing", reason: LABOUR_SCOPE } }));
  if (!window.cutoff) return each({ kind: "missing", reason: "No trading day has finished yet" });
  if (summary.kind === "denied") return each({ kind: "denied", what: "labour figures" });
  if (summary.kind === "error") return each({ kind: "missing", reason: "Labour couldn't be loaded" });
  const value = summary.value;
  const note = partial(gaps);
  const allMissing = gaps.length > 0 && datesOf(window.start, window.cutoff).every(date => gaps.includes(date));
  const reason = allMissing ? `Wages: ${dayList(gaps)} missing` : "No wages recorded";
  const percentFigure: Figure = value.labourPercent === undefined
    ? { kind: "notYetAvailable", needs: LABOUR_PERCENT_NEEDS }
    : value.labourPercent !== null ? { kind: "value", value: value.labourPercent * 100 }
    : gaps.length ? { kind: "missing", reason: `Wages: ${dayList(gaps)} missing` }
    : { kind: "missing", reason };
  const variance = value.variance;
  return [
    { ...percent, figure: percentFigure },
    { ...wages, figure: value.labourCost === null ? { kind: "missing", reason } : { kind: "value", value: value.labourCost, note } },
    {
      ...hours,
      figure: value.actualHours === null ? { kind: "missing", reason: allMissing ? reason : "No hours recorded" } : { kind: "value", value: value.actualHours, note },
      note: variance === null ? undefined
        : Math.abs(variance) < 0.05 ? { text: "On roster" }
        : { text: `${Math.abs(variance).toLocaleString("en-AU", { maximumFractionDigits: 1 })}\u00a0h ${variance > 0 ? "over" : "under"} roster` },
    },
  ];
}

export function perCoverHeadlines(scope: Scope, summary: Loaded<LabourSummary>): LabourHeadline[] {
  const base = [
    { label: "Wages per cover", unit: "currency" as const, polarity: "lowerIsBetter" as const, value: summary.kind === "ok" ? summary.value.labourCostPerCover : null },
    { label: "Hours per cover", unit: "hours" as const, polarity: "lowerIsBetter" as const, value: summary.kind === "ok" ? summary.value.hoursPerCover : null },
  ];
  return base.map(({ value, ...headline }) => ({
    ...headline,
    qualification: "Covers from booked party sizes",
    figure: scope !== "both" ? { kind: "missing", reason: LABOUR_SCOPE }
      : summary.kind === "denied" ? { kind: "denied", what: "labour figures" }
      : summary.kind === "error" ? { kind: "missing", reason: "Labour couldn't be loaded" }
      : value === null ? { kind: "missing", reason: "Needs wages and booked covers" }
      : { kind: "value", value },
  }));
}

export function labourWeeksFromDays(mondays: readonly string[], span: LabourSummary, gaps: readonly string[]): LabourWeek[] {
  return mondays.map(week => {
    const end = addDays(week, 6);
    const incomplete = gaps.some(date => date >= week && date <= end);
    const sums = totals((span.days ?? []).filter(day => day.date >= week && day.date <= end));
    return {
      week,
      labourPercent: null,
      rosteredHours: sums.rosteredHours,
      workedHours: incomplete ? null : sums.workedHours,
      rosteredWages: sums.rosteredWages,
      wages: incomplete ? null : sums.wages,
    };
  });
}

export function labourWeeks(mondays: readonly string[], summaries: readonly Loaded<LabourSummary>[], gaps: readonly string[]): Loaded<LabourWeek[]> {
  const failed = summaries.find(result => result.kind !== "ok");
  if (failed) return failed.kind === "denied" ? { kind: "denied" } : { kind: "error" };
  return {
    kind: "ok",
    value: mondays.map((week, index) => {
      const result = summaries[index];
      if (!result || result.kind !== "ok") return { week, labourPercent: null, rosteredHours: null, workedHours: null, rosteredWages: null, wages: null };
      const summary = result.value;
      const end = addDays(week, 6);
      const incomplete = gaps.some(date => date >= week && date <= end);
      const days = (summary.days ?? []).filter(day => day.date >= week && day.date <= end);
      const sums = totals(days);
      return {
        week,
        labourPercent: summary.labourPercent == null ? null : summary.labourPercent * 100,
        rosteredHours: sums.rosteredHours,
        workedHours: incomplete ? null : summary.actualHours,
        rosteredWages: sums.rosteredWages,
        wages: incomplete ? null : summary.labourCost,
      };
    }),
  };
}

async function load<T>(promise: Promise<T>): Promise<Loaded<T>> {
  try {
    return { kind: "ok", value: await promise };
  } catch (error) {
    if (isApiError(error) && error.status === 403) return { kind: "denied" };
    return { kind: "error" };
  }
}

function map<T, U>(loaded: Loaded<T>, fn: (value: T) => U): Loaded<U> {
  return loaded.kind === "ok" ? { kind: "ok", value: fn(loaded.value) } : loaded;
}

export async function loadLabour(api: ReportingApi, { period, scope, today }: { period: Period; scope: Scope; today: string }): Promise<LabourModel> {
  const window = salesWindow(period, today);
  const mondays = chartWeeks(window, today).filter(monday => addDays(monday, 6) < today);
  const chartFrom = chartWeeks(window, today)[0];
  const cutoff = window.cutoff;
  const lastChartDay = mondays.length ? addDays(mondays.at(-1)!, 6) : null;
  const gapTo = [cutoff, lastChartDay].filter((date): date is string => date !== null).sort().at(-1) ?? null;
  const gapFrom = [window.start, chartFrom].sort()[0];
  const [summary, completeness, span] = await Promise.all([
    load(api.getLabourSummary(window.start, cutoff ?? addDays(today, -1))),
    gapTo ? load(api.getDataCompleteness(gapFrom, gapTo)) : Promise.resolve<Loaded<DataCompleteness>>({ kind: "error" }),
    mondays.length ? load(api.getLabourSummary(mondays[0], lastChartDay!)) : Promise.resolve(null),
  ]);
  const report = completeness.kind === "ok" ? completeness.value : null;
  const gaps = cutoff ? tandaGaps(report, window.start, cutoff) : [];
  const chartGaps = gapTo ? tandaGaps(report, gapFrom, gapTo) : [];
  const chart: Loaded<LabourWeek[]> = !span ? { kind: "ok", value: [] }
    : span.kind !== "ok" ? span
    : span.value.labourPercent === undefined ? { kind: "ok", value: labourWeeksFromDays(mondays, span.value, chartGaps) }
    : labourWeeks(mondays, await Promise.all(mondays.map(monday => load(api.getLabourSummary(monday, addDays(monday, 6))))), chartGaps);
  const allDays = summary.kind === "ok" ? summary.value.days ?? [] : [];
  const inPeriod = cutoff ? allDays.filter(day => day.date >= window.start && day.date <= cutoff) : [];
  const aheadTo = addDays(today, AHEAD_DAYS - 1);
  const upcoming = allDays.filter(day => day.date >= today && day.date <= aheadTo);
  const conflicts = [...new Set(inPeriod.filter(day => day.hasConflict).map(day => day.date))];
  const ready: Loaded<unknown> = cutoff ? summary : { kind: "ok", value: null };
  return {
    window,
    scope,
    headlines: labourHeadlines({ window, scope, summary, gaps }),
    perCover: perCoverHeadlines(scope, cutoff ? summary : { kind: "error" }),
    chart,
    chartFrom,
    departments: map(summary, value => departmentRows(inPeriod, value)),
    teams: map(summary, () => groupRows(inPeriod, day => day.department)),
    roster: map(ready, () => rosterBridge(inPeriod)),
    missing: gaps,
    conflicts,
    days: map(summary, () => cutoff ? dayRows(inPeriod, window.start, cutoff) : []),
    teamDays: map(summary, () => inPeriod),
    ahead: map(summary, () => upcoming.length ? dayRows(upcoming, today, aheadTo).filter(row => row.teams.length) : []),
    notices: summary.kind === "ok" ? [...new Set(summary.value.notices ?? [])] : [],
  };
}
