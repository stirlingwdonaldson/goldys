import { describe, expect, it } from "vitest";
import { timeLabel, timeOptions } from "./time-options";

describe("time options", () => {
  it("labels times on a 12-hour clock", () => {
    expect(timeLabel("00:00")).toBe("12:00 am");
    expect(timeLabel("01:30")).toBe("1:30 am");
    expect(timeLabel("12:00")).toBe("12:00 pm");
    expect(timeLabel("23:45")).toBe("11:45 pm");
  });

  it("steps through the day and keeps a saved time that falls between steps", () => {
    expect(timeOptions(15)).toHaveLength(96);
    const options = timeOptions(15, "01:20").map(option => option.value);
    expect(options).toHaveLength(97);
    expect(options.indexOf("01:20")).toBe(options.indexOf("01:15") + 1);
  });
});
