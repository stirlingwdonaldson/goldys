import type { VenueSettings } from "./types";
import { ApiError } from "./errors";

/** Demo mutations enforce the same public schedule contract as the server. */
export function validateVenueSettings(settings: VenueSettings) {
  const fail = (message: string): never => { throw new ApiError("VALIDATION_FAILED", message); };
  if (!settings.address.trim() || settings.address.length > 500) fail("Enter a venue address of at most 500 characters.");
  const days = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
  if (settings.hours.length !== 7 || new Set(settings.hours.map(h => h.day)).size !== 7 || settings.hours.some(h => !days.includes(h.day))) fail("Provide each weekday exactly once.");
  function minutes(time: string | null): number {
    if (time === null || !/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(time)) return fail("Use a valid 24-hour time (HH:mm).");
    const [h, m] = time.split(":").map(Number);
    return h * 60 + m;
  }
  for (const hours of settings.hours) {
    if (hours.closed) {
      if (hours.opensAt !== null || hours.closesAt !== null || hours.closesNextDay) fail("Closed days must not carry opening times.");
      continue;
    }
    const duration = minutes(hours.closesAt) - minutes(hours.opensAt) + (hours.closesNextDay ? 1440 : 0);
    if (duration <= 0 || duration > 1440) fail("Closing must follow opening within 24 hours. Select next day for overnight hours.");
    const next = settings.hours.find(h => h.day === days[(days.indexOf(hours.day) + 1) % 7])!;
    if (hours.closesNextDay && !next.closed && minutes(hours.closesAt) > minutes(next.opensAt)) fail("Opening hours must not overlap the following day's opening.");
  }
}
