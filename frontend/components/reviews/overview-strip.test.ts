import { expect, it } from "vitest";
import { trendDelta } from "./overview-strip";

it("compares the last two weeks that have a rating, in words", () => {
  const weeks = [
    { periodStart: "2026-09-22", avgRating: 4.2, recommendPercent: 80 },
    { periodStart: "2026-09-29", avgRating: 3.5, recommendPercent: 66.7 },
    { periodStart: "2026-10-01", avgRating: null, recommendPercent: null },
    { periodStart: "2026-10-06", avgRating: 4.0, recommendPercent: 100 },
  ];
  expect(trendDelta(weeks, "avgRating")).toEqual({ label: "Up 0.5 on the week before", direction: "up", tone: "good" });
  expect(trendDelta(weeks, "recommendPercent")).toMatchObject({ label: "Up 33 pts on the week before" });
  expect(trendDelta(weeks.slice(2), "avgRating")).toBeUndefined();
});
