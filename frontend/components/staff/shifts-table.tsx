"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { useState } from "react";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { dateColumn, numberColumn } from "@/components/data-table/columns";
import { Section } from "@/components/layout/section";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { OwnerOnlyTile } from "@/components/states/owner-only";
import { Badge } from "@/components/ui/badge";
import type { ApiError, StaffShift, StaffShifts } from "@/lib/api";
import { LabourSelect } from "./labour-select";
import { breakSummary, personName, shiftState, shiftTime, versusRoster, type ShiftState } from "./staff-shifts";

export interface StaffShiftsState {
  data: StaffShifts | null;
  loading: boolean;
  error: ApiError | null;
  reload: () => void;
}

function textColumn(id: string, title: string, get: (row: StaffShift) => string | null): ColumnDef<StaffShift> {
  return {
    id,
    accessorFn: row => get(row) ?? "",
    header: ({ column }) => <DataTableColumnHeader column={column} title={title} />,
    cell: ({ row }) => <span className="whitespace-nowrap">{get(row.original) ?? "—"}</span>,
    meta: { title },
  };
}

function timeColumn(id: "start" | "end", title: string): ColumnDef<StaffShift> {
  return {
    id,
    accessorFn: row => row[id] ?? "",
    header: ({ column }) => <DataTableColumnHeader column={column} title={title} />,
    cell: ({ row }) => <span className="whitespace-nowrap tabular-nums">{shiftTime(row.original[id]) ?? "—"}</span>,
    meta: { title, align: "right" },
  };
}

const VARIANT = { "Awaiting approval": "conflict", Approved: "success", Leave: "info", "No start time": "secondary", Rostered: "info" } as const;

const COLUMNS: ColumnDef<StaffShift>[] = [
  textColumn("person", "Person", personName),
  dateColumn<StaffShift>("date", "Day"),
  textColumn("team", "Team", row => row.department),
  timeColumn("start", "Start"),
  timeColumn("end", "Finish"),
  textColumn("breaks", "Breaks", breakSummary),
  numberColumn<StaffShift>("hours", "Hours", row => row.hours, 1),
  numberColumn<StaffShift>("vsRoster", "vs roster (h)", versusRoster, 1),
  {
    id: "status",
    accessorFn: shiftState,
    header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
    cell: ({ row }) => <Badge variant={VARIANT[shiftState(row.original)]}>{shiftState(row.original)}</Badge>,
    meta: { title: "Status" },
  },
];

const STATES: ShiftState[] = ["Awaiting approval", "Approved", "Leave", "No start time"];

export function ShiftsTable({ owner, state }: { owner: boolean; state?: StaffShiftsState }) {
  const [status, setStatus] = useState("all");
  if (!owner || state?.error?.code === "NOT_PERMITTED") {
    return <Section title="Shifts"><OwnerOnlyTile label="Who worked each shift" reason="Named shifts are restricted." /></Section>;
  }
  if (!state) return null;
  const rows = (state.data?.shifts ?? []).filter(row => row.status !== "ROSTERED" && (status === "all" || shiftState(row) === status));
  return (
    <Section title="Shifts" description="Timesheets from Tanda. Shifts awaiting approval are counted and may change."
      actions={<LabourSelect label="Status" value={status} onChange={setStatus}
        options={[{ value: "all", label: "All shifts" }, ...STATES.map(value => ({ value, label: value }))]} />}>
      {state.loading ? <LoadingState rows={3} />
        : state.error ? <ErrorState title="Couldn't load shifts" message={state.error.message} onRetry={state.reload} />
        : <DataTable data={rows} columns={COLUMNS} getRowId={row => row.id} initialSorting={[{ id: "date", desc: true }]}
            filterColumn="person" filterPlaceholder="Filter people" pageSize={20} emptyMessage="No shifts recorded in this selection." />}
    </Section>
  );
}
