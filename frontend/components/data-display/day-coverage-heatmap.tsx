"use client";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { formatFullDay, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export type DayProblemStatus = "partial" | "missing";
export type DayStatus = DayProblemStatus | "clean" | "idle";

export interface CoverageDay {
  date: string;
  status: DayStatus;
  count: number;
  detail?: string[];
}

export interface DayCoverage {
  from: string;
  to: string;
  days: CoverageDay[];
  undated: number;
  unit: [string, string];
  statusLabels: Record<DayProblemStatus, string> & { clean?: string; idle?: string };
}

type Cell = { date: string; inRange: boolean; day?: CoverageDay };

const isProblem = (status: DayStatus | undefined): status is DayProblemStatus => status === "partial" || status === "missing";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;
const toUtc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const MONTH = new Intl.DateTimeFormat("en-AU", { month: "short", timeZone: "UTC" });

export function buildWeeks(coverage: Pick<DayCoverage, "from" | "to" | "days">): Cell[][] {
  if (!ISO.test(coverage.from) || !ISO.test(coverage.to)) return [];
  const start = toUtc(coverage.from);
  const end = toUtc(coverage.to);
  if (!(start <= end)) return [];
  const byDate = new Map(coverage.days.map(day => [day.date, day]));
  const first = start - ((new Date(start).getUTCDay() + 6) % 7) * DAY_MS;
  const weeks: Cell[][] = [];
  for (let monday = first; monday <= end; monday += 7 * DAY_MS) {
    weeks.push(Array.from({ length: 7 }, (_, offset) => {
      const ms = monday + offset * DAY_MS;
      const date = toIso(ms);
      const inRange = ms >= start && ms <= end;
      return { date, inRange, day: inRange ? byDate.get(date) : undefined };
    }));
  }
  return weeks;
}

function monthLabels(weeks: Cell[][]) {
  let previous = "";
  return weeks.map(week => {
    const day = week.find(cell => cell.inRange);
    const month = day ? MONTH.format(toUtc(day.date)) : "";
    if (!month || month === previous) return "";
    previous = month;
    return month;
  });
}

const TONE = {
  clean: "bg-status-success/70",
  partial: "bg-status-conflict",
  missing: "bg-destructive",
  idle: "bg-muted-foreground/15",
} as const;

function plural(count: number, unit: DayCoverage["unit"]) {
  return `${formatNumber(count)} ${count === 1 ? unit[0] : unit[1]}`;
}

export function dayCoverageSummary(coverage: DayCoverage) {
  const total = buildWeeks(coverage).flat().filter(cell => cell.inRange).length;
  const affected = coverage.days.filter(day => isProblem(day.status) && day.date >= coverage.from && day.date <= coverage.to).length;
  const parts = [`${formatNumber(affected)} of ${formatNumber(total)} ${total === 1 ? "day" : "days"} affected`];
  if (coverage.undated) parts.push(`${plural(coverage.undated, coverage.unit)} with no date`);
  return parts.join(" · ");
}

function cleanLabel(coverage: DayCoverage) {
  return coverage.statusLabels.clean ?? `No ${coverage.undated ? "dated " : ""}${coverage.unit[1]}`;
}

function cellLines(cell: Cell, coverage: DayCoverage) {
  const day = formatFullDay(cell.date);
  const status = cell.day?.status ?? "clean";
  const headline = isProblem(status)
    ? `${day}: ${plural(cell.day!.count, coverage.unit)} · ${coverage.statusLabels[status]}`
    : `${day}: ${status === "idle" ? coverage.statusLabels.idle ?? "No data" : cleanLabel(coverage)}`;
  return [headline, ...(cell.day?.detail ?? [])];
}

export function DayCoverageHeatmap({ coverage, compact = false, className }: { coverage: DayCoverage; compact?: boolean; className?: string }) {
  const weeks = buildWeeks(coverage);
  if (!weeks.length) return null;
  const months = monthLabels(weeks);
  const cellSize = compact ? "size-2.5" : "size-3.5";
  const gap = compact ? "gap-0.5" : "gap-1";
  return <TooltipProvider delayDuration={100} skipDelayDuration={0}>
    <figure className={cn("flex gap-2", compact ? "flex-row items-center gap-3" : "flex-col", className)} aria-label={`Day-by-day ${coverage.unit[1]}`}>
      <figcaption className={cn("tabular-nums", compact ? "order-last text-xs text-muted-foreground" : "text-sm font-medium")}>{dayCoverageSummary(coverage)}</figcaption>
      <div className="flex flex-wrap items-start gap-4">
        <div className={cn("max-w-full overflow-x-auto", !compact && "pb-1")}>
          <div className={cn("grid w-max", gap)} style={{ gridTemplateColumns: `${compact ? "" : "auto "}repeat(${weeks.length}, max-content)` }}>
            {compact ? null : <>
              <span aria-hidden="true" />
              {months.map((month, index) => <span key={index} aria-hidden="true" className="h-4 whitespace-nowrap text-[11px] leading-4 text-muted-foreground">{month}</span>)}
            </>}
            {Array.from({ length: 7 }, (_, row) => <WeekRow key={row} row={row} weeks={weeks} coverage={coverage} cellSize={cellSize} compact={compact} />)}
          </div>
        </div>
        {coverage.undated && !compact ? <p className="rounded-md border border-status-missing/30 bg-status-missing-soft px-3 py-2 text-sm text-status-missing">
          <span className="font-semibold tabular-nums">{plural(coverage.undated, coverage.unit)}</span> with no reliable date. They may affect any day, including green ones.
        </p> : null}
      </div>
      {compact ? null : <Legend coverage={coverage} />}
    </figure>
  </TooltipProvider>;
}

const WEEKDAYS = ["Mon", "", "Wed", "", "Fri", "", ""];

function WeekRow({ row, weeks, coverage, cellSize, compact }: { row: number; weeks: Cell[][]; coverage: DayCoverage; cellSize: string; compact: boolean }) {
  return <>
    {compact ? null : <span aria-hidden="true" className="pr-1 text-[11px] leading-[14px] text-muted-foreground">{WEEKDAYS[row]}</span>}
    {weeks.map(week => {
      const cell = week[row];
      if (!cell.inRange) return <span key={cell.date} aria-hidden="true" className={cellSize} />;
      const lines = cellLines(cell, coverage);
      const status = cell.day?.status ?? "clean";
      return <Tooltip key={cell.date}>
        <TooltipTrigger asChild>
          <span
            role="img"
            aria-label={lines.join(". ")}
            tabIndex={isProblem(status) ? 0 : -1}
            data-status={status}
            className={cn("block rounded-[3px] outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1", cellSize, TONE[status])}
          />
        </TooltipTrigger>
        <TooltipContent className="space-y-0.5 text-xs tabular-nums">
          <p className="font-medium">{lines[0]}</p>
          {lines.slice(1).map(line => <p key={line} className="text-muted-foreground">{line}</p>)}
        </TooltipContent>
      </Tooltip>;
    })}
  </>;
}

function Legend({ coverage }: { coverage: DayCoverage }) {
  const items = [
    { tone: TONE.clean, label: coverage.statusLabels.clean ?? (coverage.undated ? "No dated problems" : "No problems") },
    { tone: TONE.partial, label: coverage.statusLabels.partial },
    { tone: TONE.missing, label: coverage.statusLabels.missing },
    ...(coverage.statusLabels.idle ? [{ tone: TONE.idle, label: coverage.statusLabels.idle }] : []),
  ];
  return <ul aria-label="Legend" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
    {items.map(item => <li key={item.label} className="flex items-center gap-1.5">
      <span aria-hidden="true" className={cn("size-2.5 rounded-[3px]", item.tone)} />{item.label}
    </li>)}
  </ul>;
}
