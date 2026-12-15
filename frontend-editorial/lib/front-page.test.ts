import { describe, expect, it } from "vitest";
import { frontPageHeadline, sameDayLastWeek } from "./front-page";

const trend = [
  { date: "2026-12-07", total: 8000 },
  { date: "2026-12-14", total: 9000 },
];

describe("front page headline", () => {
  it("compares with the same weekday a week earlier", () => {
    const delta = sameDayLastWeek({ date: "2026-12-14", total: 9000, authoritativeSource: null }, trend);
    expect(delta).toEqual({ label: "13% up on last Monday", direction: "up", tone: "good" });
  });

  it("gives no comparison when last week's value is missing", () => {
    expect(sameDayLastWeek({ date: "2026-12-14", total: 9000, authoritativeSource: null }, [{ date: "2026-12-07", total: null }])).toBeNull();
  });

  it("never turns missing sales into a zero", () => {
    const text = frontPageHeadline({ date: "2026-12-14", total: null, authoritativeSource: null }, null, { total: 3, urgent: 1 });
    expect(text).toBe("Monday's takings aren't in yet. 3 things need you, 1 urgent.");
    expect(text).not.toContain("$0");
  });

  it("leaves out the attention count when the queue did not load", () => {
    const text = frontPageHeadline({ date: "2026-12-14", total: 9000, authoritativeSource: null }, null, null);
    expect(text).toBe("Monday took $9,000.");
  });
});
