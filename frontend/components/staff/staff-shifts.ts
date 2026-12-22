import type { LabourSummary, StaffShift } from "@/lib/api";
import { formatHours } from "@/lib/format";

export type ShiftState = "Awaiting approval" | "Approved" | "Leave" | "No start time" | "Rostered";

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
  if (shift.start === null) return "No start time";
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

export function unapprovedTitle({ from, to, days }: Pick<LabourSummary, "from" | "to" | "days">): string | null {
  const affected = (days ?? []).filter(day => day.date >= from && day.date <= to && day.unapprovedShifts);
  const shifts = affected.reduce((total, day) => total + day.unapprovedShifts!, 0);
  if (!shifts) return null;
  const known = affected.map(day => day.unapprovedHours).filter((value): value is number => value != null);
  const size = known.length ? ` (${formatHours(known.reduce((total, value) => total + value, 0))})` : "";
  return `${shifts} ${shifts === 1 ? "shift" : "shifts"}${size} awaiting approval in Tanda`;
}
