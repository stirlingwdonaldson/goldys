import type { StaffShift } from "@/lib/api/types";
import { dayList } from "@/lib/sales/sales";
import type { ShiftFilter } from "@/lib/url-state/parsers";
import { VENUE_TIME_ZONE } from "@/lib/url-state/period";

const TIME = new Intl.DateTimeFormat("en-AU", { hour: "numeric", minute: "2-digit", timeZone: VENUE_TIME_ZONE });
const HOURS = new Intl.NumberFormat("en-AU", { maximumFractionDigits: 1 });

export function unapprovedNote(shifts: number): string | null {
  return shifts ? `${shifts} ${shifts === 1 ? "shift" : "shifts"} awaiting approval` : null;
}

export function unapprovedSentence({ shifts, hours, dates }: { shifts: number; hours: number | null; dates: readonly string[] }): string {
  const one = shifts === 1;
  const size = hours === null ? "" : ` (${HOURS.format(hours)} h)`;
  return `${shifts} ${one ? "shift" : "shifts"}${size} ${one ? "is" : "are"} awaiting approval in Tanda for ${dayList(dates)}. ${one ? "It's" : "They're"} counted here and may change.`;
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

export function shiftState(shift: StaffShift): "Awaiting approval" | "No start time" | "Leave" | "Approved" | "Rostered" {
  if (shift.status === "ROSTERED") return "Rostered";
  if (shift.onLeave) return "Leave";
  if (shift.start === null) return "No start time";
  return shift.status === "PENDING" ? "Awaiting approval" : "Approved";
}

export function matchesFilter(shift: StaffShift, filter: ShiftFilter | null): boolean {
  if (filter === null) return true;
  const state = shiftState(shift);
  return filter === "pending" ? state === "Awaiting approval" : filter === "leave" ? state === "Leave" : state === "Approved";
}
