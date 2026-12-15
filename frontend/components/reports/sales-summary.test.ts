import { describe, expect, it } from "vitest";
import { summariseSales } from "./sales-summary";

const days = (values: (number | null)[]) => values.map((total, i) => ({ date: `2026-10-${String(i + 1).padStart(2, "0")}`, total }));

describe("summariseSales", () => {
  it("compares the latest day with the same weekday a week earlier, and the last 7 days with the 7 before", () => {
    const summary = summariseSales(days([100, 100, 100, 100, 100, 100, 100, 110, 110, 110, 110, 110, 110, 110]));
    expect(summary.latest).toMatchObject({ date: "2026-10-14", total: 110, delta: { label: "Up 10% on 7 Oct", tone: "good" } });
    expect(summary.last7).toMatchObject({ total: 770, recorded: 7, delta: { label: "Up 10% on the 7 days before" } });
    expect(summary.period).toEqual({ total: 1470, recorded: 14, days: 14 });
  });

  it("skips trailing missing days and never compares incomplete windows", () => {
    const summary = summariseSales(days([100, null, 100, 100, 100, 100, 100, 90, 90, 90, 90, 90, 90, 90, null]));
    expect(summary.latest?.date).toBe("2026-10-14");
    expect(summary.last7.total).toBe(630);
    expect(summary.last7.delta).toBeUndefined();
  });

  it("keeps a recorded zero as zero and no data as missing", () => {
    expect(summariseSales(days([0])).latest?.total).toBe(0);
    const none = summariseSales(days([null, null]));
    expect(none.latest).toBeUndefined();
    expect(none.period.total).toBeNull();
    expect(none.last7.total).toBeNull();
  });
});
