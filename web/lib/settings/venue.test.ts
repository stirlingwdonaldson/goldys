import { describe, expect, it } from "vitest";
import { venueSettingsFromForm, venueSettingsProblem, WEEKDAYS } from "./venue";

function form(entries: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.set(key, value);
  return data;
}

const week = Object.fromEntries(WEEKDAYS.flatMap(day => [[`${day}.opensAt`, "12:00"], [`${day}.closesAt`, "23:00"]]));

describe("venueSettingsFromForm", () => {
  it("reads closed days and treats a closing time before opening as the next day", () => {
    const settings = venueSettingsFromForm(form({
      ...week, address: " 1 Pub St ", revision: "3",
      "MONDAY.closed": "on", "FRIDAY.closesAt": "01:30",
    }))!;
    expect(settings.address).toBe("1 Pub St");
    expect(settings.revision).toBe(3);
    expect(settings.hours[0]).toEqual({ day: "MONDAY", opensAt: null, closesAt: null, closesNextDay: false, closed: true });
    expect(settings.hours[4]).toEqual({ day: "FRIDAY", opensAt: "12:00", closesAt: "01:30", closesNextDay: true, closed: false });
    expect(venueSettingsProblem(settings)).toBeNull();
  });

  it("rejects a missing revision and reports overnight hours that run into the next day's opening", () => {
    expect(venueSettingsFromForm(form({ ...week, address: "x" }))).toBeNull();
    const settings = venueSettingsFromForm(form({ ...week, address: "x", revision: "0", "FRIDAY.closesAt": "13:00", "FRIDAY.opensAt": "14:00" }))!;
    expect(venueSettingsProblem(settings)).toMatch(/overlap/);
  });
});
