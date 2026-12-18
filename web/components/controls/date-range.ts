import { isIsoDate, type DateRange } from "@/lib/url-state/period";

const DMY = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;

export function formatDmy(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

export function parseDmy(text: string): string | null {
  const match = DMY.exec(text.trim());
  if (!match) return null;
  const iso = `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
  return isIsoDate(iso) ? iso : null;
}

export function isoToLocalDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function localDateToIso(date: Date): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export interface Draft {
  start?: string;
  end?: string;
}

export function nextDraft(current: Draft, day: string): DateRange {
  if (current.start && current.start === current.end) {
    return day < current.start ? { start: day, end: current.start } : { start: current.start, end: day };
  }
  return { start: day, end: day };
}
