import { describe, expect, it } from "vitest";
import { weekDelta, weekRange } from "./use-last-week";

describe("weekDelta", () => {
  it("says the change in words, coloured by whether a rise is good", () => {
    expect(weekDelta(108, 100, true)).toEqual({ label: "Up 8% on the week before", direction: "up", tone: "good" });
    expect(weekDelta(108, 100, false)).toMatchObject({ tone: "bad" });
    expect(weekDelta(90, 100, true)).toMatchObject({ label: "Down 10% on the week before", tone: "bad" });
  });
  it("gives no comparison when either week is missing, never a zero change", () => {
    expect(weekDelta(null, 100, true)).toBeUndefined();
    expect(weekDelta(100, null, true)).toBeUndefined();
    expect(weekDelta(100, 0, true)).toBeUndefined();
  });
});

describe("weekRange", () => {
  it("reads as a plain Monday-to-Sunday range", () => {
    expect(weekRange({ start: "2026-12-07", end: "2026-12-13" } as never)).toBe("Mon 7 to Sun 13 Dec");
    expect(weekRange({ start: "2026-11-30", end: "2026-12-06" } as never)).toBe("Mon 30 Nov to Sun 6 Dec");
  });
});
