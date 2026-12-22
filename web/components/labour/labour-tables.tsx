"use client";

import { MissingValue } from "@/components/states/missing-value";
import { DataTable, type Column } from "@/components/tables/data-table";
import { RecordSheet, type RecordField } from "@/components/tables/record-sheet";
import type { LabourDay } from "@/lib/api/types";
import { formatValue, type Unit } from "@/lib/format";
import { departmentOf, teamName, type DayRow, type LabourModel } from "@/lib/labour/labour";
import { useOpenRecord, useServerRecord } from "@/lib/url-state/hooks";
import { dayLabel } from "@/lib/url-state/period";
import { DayPeople } from "./shift-tables";

function figure(value: number | null, unit: Unit, reason?: string) {
  return value === null ? <MissingValue reason={reason} /> : formatValue(value, unit);
}

function difference(worked: number | null, rostered: number | null) {
  if (worked === null || rostered === null) return <MissingValue reason="Needs rostered and worked hours" />;
  const change = worked - rostered;
  return Math.abs(change) < 0.05 ? "On roster" : `${change > 0 ? "+" : "−"}${formatValue(Math.abs(change), "hours")}`;
}

const NO_RECORD = "No Tanda record";

function unapproved({ unapproved: shifts, unapprovedHours: hours, teams }: DayRow) {
  if (!shifts) return teams.length ? "None" : <MissingValue reason={NO_RECORD} />;
  const count = `${shifts} ${shifts === 1 ? "shift" : "shifts"}`;
  return hours === null ? count : `${count}, ${formatValue(hours, "hours")}`;
}

const DAY_COLUMNS: Column<DayRow>[] = [
  { id: "date", header: "Day", value: row => row.date, cell: row => dayLabel(row.date) },
  { id: "worked", header: "Worked", numeric: true, value: row => row.workedHours, cell: row => figure(row.workedHours, "hours", NO_RECORD) },
  { id: "rostered", header: "Rostered", numeric: true, value: row => row.rosteredHours, cell: row => figure(row.rosteredHours, "hours", NO_RECORD) },
  { id: "vsRoster", header: "vs roster", numeric: true, value: row => row.workedHours !== null && row.rosteredHours !== null ? row.workedHours - row.rosteredHours : null, cell: row => difference(row.workedHours, row.rosteredHours) },
  { id: "wages", header: "Wages", numeric: true, value: row => row.wages, cell: row => figure(row.wages, "currency", NO_RECORD) },
  { id: "rosteredWages", header: "Rostered wages", numeric: true, value: row => row.rosteredWages, cell: row => figure(row.rosteredWages, "currency", NO_RECORD) },
  { id: "unapproved", header: "Awaiting approval", numeric: true, value: row => row.unapproved, cell: unapproved },
];

const AHEAD_COLUMNS: Column<DayRow>[] = [
  { id: "date", header: "Day", value: row => row.date, cell: row => dayLabel(row.date) },
  { id: "rostered", header: "Rostered", numeric: true, value: row => row.rosteredHours, cell: row => figure(row.rosteredHours, "hours") },
  { id: "rosteredWages", header: "Rostered wages", numeric: true, value: row => row.rosteredWages, cell: row => figure(row.rosteredWages, "currency") },
  { id: "teams", header: "Teams rostered", numeric: true, value: row => row.teams.length, cell: row => row.teams.length },
];

const TEAM_COLUMNS: Column<LabourDay>[] = [
  { id: "date", header: "Day", value: row => row.date, cell: row => dayLabel(row.date) },
  { id: "team", header: "Team", value: row => row.department, cell: row => teamName(row.department) },
  { id: "department", header: "Department", value: row => departmentOf(row.department), cell: row => departmentOf(row.department) },
  { id: "worked", header: "Worked", numeric: true, value: row => row.actualHours, cell: row => figure(row.actualHours, "hours", "Not recorded, or a shift is still open") },
  { id: "rostered", header: "Rostered", numeric: true, value: row => row.scheduledHours, cell: row => figure(row.scheduledHours, "hours", "Not rostered") },
  { id: "vsRoster", header: "vs roster", numeric: true, value: row => row.actualHours !== null && row.scheduledHours !== null ? row.actualHours - row.scheduledHours : null, cell: row => difference(row.actualHours, row.scheduledHours) },
  { id: "wages", header: "Wages", numeric: true, value: row => row.actualCost, cell: row => figure(row.actualCost, "currency", "Not recorded, or a shift is still open") },
];

export function LabourDaysTable({ rows }: { rows: readonly DayRow[] }) {
  const { openRecord } = useServerRecord();
  return <DataTable columns={DAY_COLUMNS} rows={rows} rowKey={row => row.date} caption="Labour by day" density="compact"
    initialSort={{ column: "date", direction: "desc" }} filter={{ placeholder: "Filter days, such as Sat", text: row => dayLabel(row.date) }}
    columnMenu pageSize={10} noun="days" onOpenRow={row => openRecord(row.date)} openLabel={row => `Open ${dayLabel(row.date)}`} />;
}

export function LabourAheadTable({ rows }: { rows: readonly DayRow[] }) {
  const { openRecord } = useServerRecord();
  return <DataTable columns={AHEAD_COLUMNS} rows={rows} rowKey={row => row.date} caption="Rostered ahead" density="compact"
    initialSort={{ column: "date", direction: "asc" }} pageSize={14} noun="days"
    onOpenRow={row => openRecord(row.date)} openLabel={row => `Open ${dayLabel(row.date)}`} />;
}

export function TeamDaysTable({ rows }: { rows: readonly LabourDay[] }) {
  const { openRecord } = useServerRecord();
  return <DataTable columns={TEAM_COLUMNS} rows={rows} rowKey={row => `${row.date}-${row.department}`} caption="Labour by team and day" density="compact"
    initialSort={{ column: "date", direction: "desc" }}
    filter={{ placeholder: "Filter teams or days, such as Bar", text: row => `${teamName(row.department)} ${departmentOf(row.department)} ${dayLabel(row.date)}` }}
    columnMenu pageSize={20} noun="team-days" onOpenRow={row => openRecord(row.date)} openLabel={row => `Open ${dayLabel(row.date)}`} />;
}

export function LabourDaySheet({ rows, people }: { rows: readonly DayRow[]; people: LabourModel["daySheet"] }) {
  const { record, closeRecord } = useOpenRecord();
  const row = rows.find(candidate => candidate.date === record) ?? null;
  if (!row) return <RecordSheet open={false} onClose={closeRecord} title="" fields={[]} />;
  const upcoming = row.teams.every(team => team.actualHours === null && team.actualCost === null) && row.teams.length > 0;
  const fields: RecordField[] = upcoming ? [
    { label: "Rostered", value: figure(row.rosteredHours, "hours") },
    { label: "Rostered wages", value: figure(row.rosteredWages, "currency") },
  ] : [
    { label: "Worked", value: figure(row.workedHours, "hours", NO_RECORD) },
    { label: "Rostered", value: figure(row.rosteredHours, "hours", NO_RECORD) },
    { label: "vs roster", value: difference(row.workedHours, row.rosteredHours) },
    { label: "Wages", value: figure(row.wages, "currency", NO_RECORD) },
    ...(row.unapproved ? [{ label: "Awaiting approval", value: unapproved(row) }] : []),
    ...(row.incomplete ? [{ label: "Shifts with no pay yet", value: row.incomplete }] : []),
  ];
  return (
    <RecordSheet open onClose={closeRecord} title={dayLabel(row.date)}
      description={row.teams.length ? (upcoming ? "Rostered, not yet worked. Wages before super." : "Wages before super.") : "Tanda sent nothing for this day."}
      fields={row.teams.length ? fields : []}>
      {row.teams.length ? (
        <section aria-label="Teams" className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Teams</h3>
          <ul className="flex flex-col divide-y text-sm">
            {row.teams.map(team => (
              <li key={team.department} className="flex items-baseline justify-between gap-4 py-2">
                <span className="min-w-0">{teamName(team.department)}<span className="block text-xs text-muted-foreground">
                  {upcoming ? <>{figure(team.scheduledHours, "hours")} rostered</> : <>{figure(team.actualHours, "hours")} worked of {figure(team.scheduledHours, "hours")} rostered</>}
                </span></span>
                <span className="font-medium tabular-nums">{figure(upcoming ? team.scheduledCost : team.actualCost, "currency")}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <DayPeople shifts={people?.date === row.date ? people.shifts : null} upcoming={upcoming} />
    </RecordSheet>
  );
}
