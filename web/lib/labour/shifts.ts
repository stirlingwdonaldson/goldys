import type { PendingLabour, StaffShift } from "@/lib/api/types";
import type { ShiftFilter } from "@/lib/url-state/parsers";
import { VENUE_TIME_ZONE } from "@/lib/url-state/period";

export interface PendingTotals {
  shifts: number;
  hours: number | null;
  openShifts: number;
}

const TIME = new Intl.DateTimeFormat("en-AU", { hour: "numeric", minute: "2-digit", timeZone: VENUE_TIME_ZONE });
const HOURS = new Intl.NumberFormat("en-AU", { maximumFractionDigits: 1 });

export function pendingTotals(rows: readonly PendingLabour[]): PendingTotals {
  const hours = rows.map(row => row.hours).filter((value): value is number => value !== null);
  return {
    shifts: rows.reduce((total, row) => total + row.shifts, 0),
    hours: hours.length ? hours.reduce((total, value) => total + value, 0) : null,
    openShifts: rows.reduce((total, row) => total + row.openShifts, 0),
  };
}

function count(shifts: number): string {
  return `${shifts} ${shifts === 1 ? "shift" : "shifts"}`;
}

export function pendingNote(pending: PendingTotals): string | null {
  return pending.shifts ? `${count(pending.shifts)} awaiting approval` : null;
}

export function pendingSentence(pending: PendingTotals): string {
  const detail = [
    pending.hours === null ? null : `${HOURS.format(pending.hours)} h`,
    pending.openShifts ? `${pending.openShifts} without a finish time` : null,
  ].filter(Boolean).join(", ");
  return `${count(pending.shifts)}${detail ? ` (${detail})` : ""} ${pending.shifts === 1 ? "is" : "are"} awaiting approval in Tanda, so wages and hours leave ${pending.shifts === 1 ? "it" : "them"} out.`;
}

export function shiftTime(iso: string | null): string | null {
  return iso === null ? null : TIME.format(new Date(iso));
}

export function shiftSpan(start: string | null, end: string | null): string | null {
  if (start === null && end === null) return null;
  return `${shiftTime(start) ?? "no start"} – ${shiftTime(end) ?? "no finish"}`;
}

export function personName(shift: Pick<StaffShift, "staffName" | "staffRef">): string {
  if (shift.staffName) return shift.staffName;
  return shift.staffRef ? `Tanda ID ${shift.staffRef.replace(/^[a-z]+:/, "")}` : "Unassigned";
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

export function shiftState(shift: StaffShift): "Awaiting approval" | "No times" | "Leave" | "Approved" | "Rostered" {
  if (shift.status === "ROSTERED") return "Rostered";
  if (shift.onLeave) return "Leave";
  if (shift.start === null && shift.end === null) return "No times";
  return shift.status === "PENDING" ? "Awaiting approval" : "Approved";
}

export function matchesFilter(shift: StaffShift, filter: ShiftFilter | null): boolean {
  if (filter === null) return true;
  const state = shiftState(shift);
  return filter === "pending" ? state === "Awaiting approval" : filter === "leave" ? state === "Leave" : state === "Approved";
}
