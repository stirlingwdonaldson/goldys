import type { BridgeStep } from "@/components/charts/bridge";
import type { Figure } from "@/components/metrics/figure";
import { isApiError } from "@/lib/api/errors";
import type { DataCompleteness, LabourDay, LabourPercent, LabourSummary, ReportingApi, StaffShift } from "@/lib/api/types";
import { undelivered } from "@/lib/data/completeness";
import { chartWeeks, dayList, salesWindow, type Loaded, type SalesWindow } from "@/lib/sales/sales";
import { unapprovedNote } from "./shifts";
import { addDays, type Period } from "@/lib/url-state/period";
import type { Scope } from "@/lib/url-state/parsers";

export const LABOUR_SCOPE = "Labour isn't split by Food and Bev";
export const AHEAD_DAYS = 14;
export const LABOUR_METRIC_LABELS: Readonly<Record<string, string>> = {
  "labour.actual_hours": "Hours worked",
  "labour.scheduled_hours": "Rostered hours",
  "labour.cost": "Wages",
  "labour.hours_variance": "Hours vs roster",
  "labour.hours_per_cover": "Hours per cover",
  "labour.cost_per_cover": "Wages per cover",
};
const SUPERSEDED_NOTICES = [/^labour\.(foh|boh)_percent:/, /not yet approved in Tanda are included/];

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

export interface DayRow extends LabourTotals { date: string; teams: LabourDay[]; unapproved: number; unapprovedHours: number | null; incomplete: number }

export interface ShiftIssue { shifts: number; dates: string[] }

export interface UnapprovedShifts extends ShiftIssue { hours: number | null }

export interface GroupRow extends LabourTotals { name: string; percentOfSales: number | null }

export interface LabourWeek { week: string; labourPercent: number | null; rosteredHours: number | null; workedHours: number | null; rosteredWages: number | null; wages: number | null; unapprovedShifts: number }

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
  unapproved: UnapprovedShifts;
  incomplete: ShiftIssue;
  conflicts: string[];
  days: Loaded<DayRow[]>;
  teamDays: Loaded<LabourDay[]>;
  ahead: Loaded<DayRow[]>;
  notices: string[];
  shifts: Loaded<StaffShift[]> | null;
  daySheet: { date: string; shifts: Loaded<StaffShift[]> } | null;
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
    .filter(day => day.source === "TANDA" && day.date >= from && day.date <= to && undelivered(day))
    .map(day => day.date);
}

export function dayRows(days: readonly LabourDay[], from: string, to: string): DayRow[] {
  return datesOf(from, to).map(date => {
    const teams = days.filter(day => day.date === date);
    return {
      date, teams, ...totals(teams),
      unapproved: teams.reduce((sum, team) => sum + team.unapprovedShifts, 0),
      unapprovedHours: knownSum(teams.map(team => team.unapprovedHours)),
      incomplete: teams.reduce((sum, team) => sum + team.incompleteShifts, 0),
    };
  });
}

export function shiftIssue<T extends { date: string }>(days: readonly T[], count: (day: T) => number): ShiftIssue {
  const affected = days.filter(day => count(day) > 0);
  return {
    shifts: affected.reduce((sum, day) => sum + count(day), 0),
    dates: [...new Set(affected.map(day => day.date))].sort(),
  };
}

export function groupRows(days: readonly LabourDay[], key: (day: LabourDay) => string, order?: readonly string[]): GroupRow[] {
  const names = order ?? [...new Set(days.map(key))];
  return names
    .map(name => ({ name, percentOfSales: null, ...totals(days.filter(day => key(day) === name)) }))
    .filter(row => order || row.wages !== null || row.workedHours !== null)
    .sort((a, b) => (b.wages ?? -1) - (a.wages ?? -1));
}

export function departmentRows(days: readonly LabourDay[], shares: LabourPercent | null): GroupRow[] {
  const percent = (value: number | null | undefined) => value == null ? null : value * 100;
  const foh = percent(shares?.fohPercent);
  const boh = percent(shares?.bohPercent);
  const total = percent(shares?.labourPercent);
  const admin = total !== null && foh !== null && boh !== null ? total - foh - boh : null;
  const byDepartment: Record<Department, number | null> = { FOH: foh, BOH: boh, Admin: admin };
  return groupRows(days, day => departmentOf(day.department), DEPARTMENTS)
    .map(row => ({ ...row, percentOfSales: byDepartment[row.name as Department] }));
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

function partial(gaps: string | null, unapproved: number): { kind: "partial"; text: string } | undefined {
  const text = [gaps, unapprovedNote(unapproved)].filter(Boolean).join(" · ");
  return text ? { kind: "partial", text } : undefined;
}

export function labourPercentFigure(percent: Loaded<LabourPercent>): Figure {
  if (percent.kind === "denied") return { kind: "denied", what: "Labour %" };
  if (percent.kind === "error") return { kind: "missing", reason: "Labour % couldn't be loaded" };
  const { labourPercent, excludedDays, days } = percent.value;
  if (labourPercent === null) return { kind: "missing", reason: "No day has both wages and net sales" };
  return { kind: "value", value: labourPercent * 100, note: partial(excludedDays.length ? `Without ${dayList(excludedDays)}` : null, shiftIssue(days, day => day.unapprovedShifts).shifts) };
}

export function labourHeadlines({ window, scope, summary, percent, gaps }: {
  window: SalesWindow;
  scope: Scope;
  summary: Loaded<LabourSummary>;
  percent: Loaded<LabourPercent>;
  gaps: readonly string[];
}): LabourHeadline[] {
  const percentTile: LabourHeadline = {
    label: "Labour %", unit: "percent", polarity: "lowerIsBetter", qualification: "Wages only",
    note: { text: "No target set", href: "/plan/targets" }, figure: { kind: "loading" },
  };
  const wages: LabourHeadline = { label: "Wages", unit: "currency", polarity: "neutral", qualification: "Before super", figure: { kind: "loading" } };
  const hours: LabourHeadline = { label: "Hours worked", unit: "hours", polarity: "neutral", figure: { kind: "loading" } };
  const all = [percentTile, wages, hours];
  const each = (figure: Figure) => all.map(headline => ({ ...headline, figure }));
  if (scope !== "both") return all.map(headline => ({ ...headline, note: undefined, figure: { kind: "missing", reason: LABOUR_SCOPE } }));
  if (!window.cutoff) return each({ kind: "missing", reason: "No trading day has finished yet" });
  if (summary.kind === "denied") return each({ kind: "denied", what: "labour figures" });
  if (summary.kind === "error") return each({ kind: "missing", reason: "Labour couldn't be loaded" });
  const value = summary.value;
  const finished = (value.days ?? []).filter(day => day.date >= window.start && day.date <= window.cutoff!);
  const note = partial(gaps.length ? `Wages: ${dayList(gaps)} missing` : null, shiftIssue(finished, day => day.unapprovedShifts).shifts);
  const allMissing = gaps.length > 0 && datesOf(window.start, window.cutoff).every(date => gaps.includes(date));
  const reason = allMissing ? `Wages: ${dayList(gaps)} missing` : "No wages recorded";
  const variance = value.actualHours !== null && value.scheduledHours !== null ? value.actualHours - value.scheduledHours : null;
  return [
    { ...percentTile, figure: labourPercentFigure(percent) },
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

export function labourWeeks(mondays: readonly string[], span: LabourSummary, shares: LabourPercent | null, gaps: readonly string[]): LabourWeek[] {
  return mondays.map(week => {
    const end = addDays(week, 6);
    const inWeek = (date: string) => date >= week && date <= end;
    const incomplete = gaps.some(inWeek);
    const sums = totals((span.days ?? []).filter(day => inWeek(day.date)));
    const paired = (shares?.days ?? []).filter(day => inWeek(day.date) && day.wages !== null && day.netSales !== null);
    const sales = paired.reduce((sum, day) => sum + (day.netSales ?? 0), 0);
    return {
      week,
      labourPercent: paired.length === 7 && sales > 0 ? (paired.reduce((sum, day) => sum + (day.wages ?? 0), 0) / sales) * 100 : null,
      rosteredHours: sums.rosteredHours,
      workedHours: incomplete ? null : sums.workedHours,
      rosteredWages: sums.rosteredWages,
      wages: incomplete ? null : sums.wages,
      unapprovedShifts: shiftIssue((span.days ?? []).filter(day => inWeek(day.date)), day => day.unapprovedShifts).shifts,
    };
  });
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

const DAY = /^\d{4}-\d{2}-\d{2}$/;

async function loadShifts(api: ReportingApi, from: string, to: string): Promise<Loaded<StaffShift[]>> {
  return map(await load(api.getStaffShifts(from, to)), value => value.shifts);
}

export async function loadLabour(api: ReportingApi, { period, scope, today, shifts: wantShifts = false, record = null }: {
  period: Period;
  scope: Scope;
  today: string;
  shifts?: boolean;
  record?: string | null;
}): Promise<LabourModel> {
  const window = salesWindow(period, today);
  const mondays = chartWeeks(window, today).filter(monday => addDays(monday, 6) < today);
  const chartFrom = chartWeeks(window, today)[0];
  const cutoff = window.cutoff;
  const lastChartDay = mondays.length ? addDays(mondays.at(-1)!, 6) : null;
  const gapTo = [cutoff, lastChartDay].filter((date): date is string => date !== null).sort().at(-1) ?? null;
  const gapFrom = [window.start, chartFrom].sort()[0];
  const recordDay = record && DAY.test(record) ? record : null;
  const [summary, percent, completeness, span, spanPercent, shifts, dayShifts] = await Promise.all([
    load(api.getLabourSummary(window.start, cutoff ?? addDays(today, -1))),
    cutoff && scope === "both" ? load(api.getLabourPercent(window.start, cutoff)) : Promise.resolve<Loaded<LabourPercent>>({ kind: "error" }),
    gapTo ? load(api.getDataCompleteness(gapFrom, gapTo)) : Promise.resolve<Loaded<DataCompleteness>>({ kind: "error" }),
    mondays.length ? load(api.getLabourSummary(mondays[0], lastChartDay!)) : Promise.resolve(null),
    mondays.length && scope === "both" ? load(api.getLabourPercent(mondays[0], lastChartDay!)) : Promise.resolve(null),
    wantShifts && cutoff ? loadShifts(api, window.start, cutoff) : Promise.resolve(null),
    recordDay ? loadShifts(api, recordDay, recordDay) : Promise.resolve(null),
  ]);
  const report = completeness.kind === "ok" ? completeness.value : null;
  const gaps = cutoff ? tandaGaps(report, window.start, cutoff) : [];
  const chartGaps = gapTo ? tandaGaps(report, gapFrom, gapTo) : [];
  const chart: Loaded<LabourWeek[]> = !span ? { kind: "ok", value: [] }
    : span.kind !== "ok" ? span
    : { kind: "ok", value: labourWeeks(mondays, span.value, spanPercent?.kind === "ok" ? spanPercent.value : null, chartGaps) };
  const allDays = summary.kind === "ok" ? summary.value.days ?? [] : [];
  const inPeriod = cutoff ? allDays.filter(day => day.date >= window.start && day.date <= cutoff) : [];
  const aheadTo = addDays(today, AHEAD_DAYS - 1);
  const upcoming = allDays.filter(day => day.date >= today && day.date <= aheadTo);
  const conflicts = [...new Set(inPeriod.filter(day => day.hasConflict).map(day => day.date))];
  const ready: Loaded<unknown> = cutoff ? summary : { kind: "ok", value: null };
  return {
    window,
    scope,
    headlines: labourHeadlines({ window, scope, summary, percent, gaps }),
    perCover: perCoverHeadlines(scope, cutoff ? summary : { kind: "error" }),
    chart,
    chartFrom,
    departments: map(summary, () => departmentRows(inPeriod, percent.kind === "ok" ? percent.value : null)),
    teams: map(summary, () => groupRows(inPeriod, day => day.department)),
    roster: map(ready, () => rosterBridge(inPeriod)),
    missing: gaps,
    unapproved: { ...shiftIssue(inPeriod, day => day.unapprovedShifts), hours: knownSum(inPeriod.map(day => day.unapprovedHours)) },
    incomplete: shiftIssue(inPeriod, day => day.incompleteShifts),
    shifts: shifts && map(shifts, rows => rows.filter(row => row.status !== "ROSTERED")),
    daySheet: recordDay && dayShifts ? { date: recordDay, shifts: dayShifts } : null,
    conflicts,
    days: map(summary, () => cutoff ? dayRows(inPeriod, window.start, cutoff) : []),
    teamDays: map(summary, () => inPeriod),
    ahead: map(summary, () => upcoming.length ? dayRows(upcoming, today, aheadTo).filter(row => row.teams.length) : []),
    notices: summary.kind === "ok"
      ? [...new Set(summary.value.notices ?? [])].filter(notice => !SUPERSEDED_NOTICES.some(pattern => pattern.test(notice)))
      : [],
  };
}
