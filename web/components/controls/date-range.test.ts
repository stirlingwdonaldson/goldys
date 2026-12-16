import { describe, expect, it } from "vitest";
import { formatDmy, isoToLocalDate, localDateToIso, nextDraft, parseDmy } from "./date-range";

describe("day/month/year text", () => {
  it("round-trips Australian dates", () => {
    expect(formatDmy("2026-12-01")).toBe("01/12/2026");
    expect(parseDmy("01/12/2026")).toBe("2026-12-01");
    expect(parseDmy(" 1/2/2027 ")).toBe("2027-02-01");
  });
  it.each(["31/02/2026", "12/31/2026", "2026-12-01", ""])("rejects %j", text => {
    expect(parseDmy(text)).toBeNull();
  });
  it("converts calendar dates without shifting the day", () => {
    expect(localDateToIso(isoToLocalDate("2026-12-31"))).toBe("2026-12-31");
  });
});

describe("clicking days", () => {
  it("starts with one day, extends it either way, then starts again", () => {
    expect(nextDraft({}, "2026-12-08")).toEqual({ start: "2026-12-08", end: "2026-12-08" });
    expect(nextDraft({ start: "2026-12-08", end: "2026-12-08" }, "2026-12-15")).toEqual({ start: "2026-12-08", end: "2026-12-15" });
    expect(nextDraft({ start: "2026-12-08", end: "2026-12-08" }, "2026-12-03")).toEqual({ start: "2026-12-03", end: "2026-12-08" });
    expect(nextDraft({ start: "2026-12-01", end: "2026-12-31" }, "2026-12-10")).toEqual({ start: "2026-12-10", end: "2026-12-10" });
  });
});
