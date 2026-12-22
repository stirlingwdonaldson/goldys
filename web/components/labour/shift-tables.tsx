"use client";

import { SelectControl } from "@/components/controls/select-control";
import { MissingValue } from "@/components/states/missing-value";
import { SectionStatusView } from "@/components/states/section-status";
import { StatusBadge, type StatusKind } from "@/components/states/status-badge";
import { DataTable, type Column } from "@/components/tables/data-table";
import { RecordSheet } from "@/components/tables/record-sheet";
import type { StaffShift } from "@/lib/api/types";
import { formatValue } from "@/lib/format";
import { teamName } from "@/lib/labour/labour";
import { breakSummary, matchesFilter, personName, shiftSpan, shiftState, shiftTime, versusRoster } from "@/lib/labour/shifts";
import type { Loaded } from "@/lib/sales/sales";
import { useOpenRecord, useShiftFilter } from "@/lib/url-state/hooks";
import type { ShiftFilter } from "@/lib/url-state/parsers";
import { dayLabel } from "@/lib/url-state/period";

const STATE_TONE: Record<ReturnType<typeof shiftState>, StatusKind> = {
  "Awaiting approval": "partial",
  Approved: "verified",
  Leave: "singleSource",
  "No start time": "missing",
  Rostered: "singleSource",
};

function ShiftBadge({ shift }: { shift: StaffShift }) {
  const state = shiftState(shift);
  return <StatusBadge status={STATE_TONE[state]} label={state} />;
}

function team(shift: StaffShift) {
  return shift.department ? teamName(shift.department) : <MissingValue reason="No team in Tanda" />;
}

function hours(value: number | null, reason: string) {
  return value === null ? <MissingValue reason={reason} /> : formatValue(value, "hours");
}

function change(shift: StaffShift) {
  const value = versusRoster(shift);
  if (value === null) return <MissingValue reason={shift.rosteredHours === null ? "Not matched to a rostered shift" : "Needs a start and finish"} />;
  return Math.abs(value) < 0.05 ? "On roster" : `${value > 0 ? "+" : "−"}${formatValue(Math.abs(value), "hours")}`;
}

function breaks(shift: StaffShift) {
  return breakSummary(shift) ?? <MissingValue reason="No breaks recorded" />;
}

const COLUMNS: Column<StaffShift>[] = [
  { id: "person", header: "Person", value: personName },
  { id: "date", header: "Day", value: row => row.date, cell: row => dayLabel(row.date) },
  { id: "team", header: "Team", value: row => row.department, cell: team },
  { id: "start", header: "Start", numeric: true, value: row => row.start, cell: row => shiftTime(row.start) ?? <MissingValue reason="No start time" /> },
  { id: "end", header: "Finish", numeric: true, value: row => row.end, cell: row => shiftTime(row.end) ?? <MissingValue reason="No finish time" /> },
  { id: "breaks", header: "Breaks", numeric: true, value: row => row.unpaidBreakMinutes === null ? null : row.unpaidBreakMinutes + (row.paidBreakMinutes ?? 0), cell: breaks },
  { id: "hours", header: "Hours", numeric: true, value: row => row.hours, cell: row => hours(row.hours, "Needs a start and finish") },
  { id: "vsRoster", header: "vs roster", numeric: true, value: versusRoster, cell: change },
  { id: "status", header: "Status", value: shiftState, cell: row => <ShiftBadge shift={row} /> },
];

const ALL = "all";

const FILTERS: { value: ShiftFilter | typeof ALL; label: string }[] = [
  { value: ALL, label: "All shifts" },
  { value: "pending", label: "Awaiting approval" },
  { value: "approved", label: "Approved" },
  { value: "leave", label: "Leave" },
];

export function ShiftsTable({ rows }: { rows: readonly StaffShift[] }) {
  const { record, openRecord, closeRecord } = useOpenRecord();
  const [filter, setFilter] = useShiftFilter();
  const shown = rows.filter(row => matchesFilter(row, filter));
  return (
    <>
      <DataTable columns={COLUMNS} rows={shown} rowKey={row => row.id} caption="Shifts" density="compact"
        initialSort={{ column: "date", direction: "desc" }}
        filter={{ placeholder: "Filter people, teams or days", text: row => `${personName(row)} ${row.department ? teamName(row.department) : ""} ${dayLabel(row.date)}` }}
        controls={<SelectControl id="shift-status" label="Status" hideLabel size="sm" options={FILTERS} value={filter ?? ALL}
          onValueChange={value => setFilter(value === ALL ? null : value)} />}
        columnMenu pageSize={20} noun="shifts" onOpenRow={row => openRecord(row.id)}
        openLabel={row => `Open ${personName(row)}, ${dayLabel(row.date)}`} />
      <ShiftSheet shift={rows.find(row => row.id === record) ?? null} onClose={closeRecord} />
    </>
  );
}

function ShiftSheet({ shift, onClose }: { shift: StaffShift | null; onClose: () => void }) {
  if (!shift) return <RecordSheet open={false} onClose={onClose} title="" fields={[]} />;
  return (
    <RecordSheet open onClose={onClose} title={personName(shift)} description={dayLabel(shift.date)} fields={[
      { label: "Status", value: <ShiftBadge shift={shift} /> },
      { label: "Team", value: team(shift) },
      { label: "Worked", value: shiftSpan(shift.start, shift.end) ?? <MissingValue reason="No times in Tanda" /> },
      { label: "Rostered", value: shiftSpan(shift.rosteredStart, shift.rosteredEnd) ?? <MissingValue reason="Not matched to a rostered shift" /> },
      { label: "Hours", value: hours(shift.hours, "Needs a start and finish") },
      { label: "Rostered hours", value: hours(shift.rosteredHours, "Not matched to a rostered shift") },
      { label: "vs roster", value: change(shift) },
      ...(shift.breaks.length ? [] : [{ label: "Breaks", value: breaks(shift) }]),
    ]}>
      {shift.breaks.length ? (
        <section aria-label="Breaks" className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Breaks</h3>
          <ul className="flex flex-col divide-y text-sm">
            {shift.breaks.map((item, index) => (
              <li key={index} className="flex items-baseline justify-between gap-4 py-2">
                <span>{shiftSpan(item.start, item.end) ?? "No times recorded"}</span>
                <span className="font-medium tabular-nums">{Math.round(item.minutes)} min {item.paid ? "paid" : "unpaid"}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </RecordSheet>
  );
}

function PeopleList({ title, shifts }: { title: string; shifts: readonly StaffShift[] }) {
  if (!shifts.length) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="flex flex-col divide-y text-sm">
        {shifts.map(shift => {
          const state = shiftState(shift);
          return (
            <li key={shift.id} className="flex items-start justify-between gap-4 py-2">
              <span className="min-w-0">
                {personName(shift)}
                <span className="block text-xs text-muted-foreground">{team(shift)}{" · "}{shiftSpan(shift.start, shift.end) ?? "No times"}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span className="font-medium tabular-nums">{hours(shift.hours, "Needs a start and finish")}</span>
                {state === "Awaiting approval" || state === "Leave" ? <ShiftBadge shift={shift} /> : null}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function DayPeople({ shifts, upcoming }: { shifts: Loaded<StaffShift[]> | null; upcoming: boolean }) {
  if (!shifts) return <SectionStatusView status={{ kind: "loading" }} />;
  if (shifts.kind !== "ok") return <SectionStatusView status={{ kind: shifts.kind, what: "who worked each shift" }} />;
  const recorded = shifts.value.filter(shift => shift.status !== "ROSTERED" && shiftState(shift) !== "No start time");
  const rostered = upcoming ? shifts.value.filter(shift => shift.status === "ROSTERED") : [];
  if (!recorded.length && !rostered.length) return null;
  return (
    <>
      <PeopleList title={upcoming ? "Clocked in" : "Who worked"} shifts={recorded} />
      <PeopleList title="Who's rostered" shifts={rostered} />
    </>
  );
}
