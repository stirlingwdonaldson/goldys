import type { PendingLabour, StaffShift } from "@/lib/api";
import { formatHours } from "@/lib/format";

export type ShiftState = "Awaiting approval" | "Approved" | "Leave" | "No times" | "Rostered";

const TIME = new Intl.DateTimeFormat("en-AU", { hour: "numeric", minute: "2-digit", timeZone: "Australia/Melbourne" });

export function shiftTime(iso: string | null): string | null {
  return iso === null ? null : TIME.format(new Date(iso));
}

export function personName(shift: Pick<StaffShift, "staffName" | "staffRef">): string {
  if (shift.staffName) return shift.staffName;
  return shift.staffRef ? `Tanda ID ${shift.staffRef.replace(/^[a-z]+:/, "")}` : "Unassigned";
}

export function shiftState(shift: StaffShift): ShiftState {
  if (shift.status === "ROSTERED") return "Rostered";
  if (shift.onLeave) return "Leave";
  if (shift.start === null && shift.end === null) return "No times";
  return shift.status === "PENDING" ? "Awaiting approval" : "Approved";
}

export function breakSummary(shift: Pick<StaffShift, "paidBreakMinutes" | "unpaidBreakMinutes">): string | null {
  const { paidBreakMinutes: paid, unpaidBreakMinutes: unpaid } = shift;
  if (paid === null || unpaid === null) return null;
  const parts = [unpaid ? `${Math.round(unpaid)} min unpaid` : null, paid ? `${Math.round(paid)} min paid` : null].filter(Boolean);
  return parts.length ? parts.join(", ") : "None";
}

export function versusRoster(shift: Pick<StaffShift, "hours" | "rosteredHours">): number | null {
  return shift.hours === null || shift.rosteredHours === null ? null : shift.hours - shift.rosteredHours;
}

export function pendingTitle(pending: readonly PendingLabour[]): string | null {
  const shifts = pending.reduce((total, row) => total + row.shifts, 0);
  if (!shifts) return null;
  const known = pending.map(row => row.hours).filter((value): value is number => value !== null);
  const open = pending.reduce((total, row) => total + row.openShifts, 0);
  const detail = [
    known.length ? formatHours(known.reduce((total, value) => total + value, 0)) : null,
    open ? `${open} without a finish time` : null,
  ].filter(Boolean).join(", ");
  return `${shifts} ${shifts === 1 ? "shift" : "shifts"}${detail ? ` (${detail})` : ""} awaiting approval in Tanda`;
}
