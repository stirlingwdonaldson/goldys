import { ApiError } from "@/lib/api/errors";
import type { VenueHours, VenueSettings } from "@/lib/api/types";

export const WEEKDAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"] as const;

const TIME = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;

export function dayLabel(day: string): string {
  return day[0] + day.slice(1).toLowerCase();
}

function minutes(time: string | null): number | null {
  if (time === null || !TIME.test(time)) return null;
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function closesOvernight(opensAt: string | null, closesAt: string | null): boolean {
  const opens = minutes(opensAt);
  const closes = minutes(closesAt);
  return opens !== null && closes !== null && closes <= opens;
}

export function venueSettingsProblem(settings: VenueSettings): string | null {
  if (!settings.address.trim() || settings.address.length > 500) return "Enter a venue address of at most 500 characters.";
  if (settings.hours.length !== 7 || new Set(settings.hours.map(h => h.day)).size !== 7
    || settings.hours.some(h => !(WEEKDAYS as readonly string[]).includes(h.day))) return "Provide each weekday exactly once.";
  for (const hours of settings.hours) {
    if (hours.closed) {
      if (hours.opensAt !== null || hours.closesAt !== null || hours.closesNextDay) return "Closed days must not carry opening times.";
      continue;
    }
    const opens = minutes(hours.opensAt);
    const closes = minutes(hours.closesAt);
    if (opens === null || closes === null) return "Use a valid 24-hour time (HH:mm).";
    const duration = closes - opens + (hours.closesNextDay ? 1440 : 0);
    if (duration <= 0 || duration > 1440) return "Closing must follow opening within 24 hours. Select next day for overnight hours.";
    const next = settings.hours.find(h => h.day === WEEKDAYS[(WEEKDAYS.indexOf(hours.day as (typeof WEEKDAYS)[number]) + 1) % 7])!;
    const nextOpens = minutes(next.opensAt);
    if (hours.closesNextDay && !next.closed && nextOpens !== null && closes > nextOpens) {
      return "Opening hours must not overlap the following day's opening.";
    }
  }
  return null;
}

export function validateVenueSettings(settings: VenueSettings): void {
  const problem = venueSettingsProblem(settings);
  if (problem) throw new ApiError("VALIDATION_FAILED", problem, undefined, undefined, { status: 400, kind: "http" });
}

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export function venueSettingsFromForm(form: FormData): VenueSettings | null {
  const rawRevision = text(form, "revision");
  const revision = Number(rawRevision);
  if (!/^\d+$/.test(rawRevision) || !Number.isSafeInteger(revision)) return null;
  const hours = WEEKDAYS.map((day): VenueHours => {
    if (form.get(`${day}.closed`) !== null) return { day, opensAt: null, closesAt: null, closesNextDay: false, closed: true };
    const opensAt = text(form, `${day}.opensAt`) || null;
    const closesAt = text(form, `${day}.closesAt`) || null;
    return { day, opensAt, closesAt, closesNextDay: closesOvernight(opensAt, closesAt), closed: false };
  });
  return { address: text(form, "address"), revision, hours };
}
