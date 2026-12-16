import { describe, expect, it } from "vitest";
import { resolveComparisons } from "./comparisons";

describe("resolveComparisons", () => {
  it("orders target, then last year, then forecast", () => {
    const resolved = resolveComparisons({
      actual: 100,
      unit: "count",
      polarity: "higherIsBetter",
      comparisons: [{ kind: "forecast", value: 90 }, { kind: "lastYear", value: 80 }, { kind: "target", value: 120 }],
    });
    expect(resolved.map(comparison => comparison.kind)).toEqual(["target", "lastYear", "forecast"]);
  });
  it("makes last year primary when no target is set", () => {
    const resolved = resolveComparisons({
      actual: 100,
      unit: "count",
      polarity: "higherIsBetter",
      comparisons: [{ kind: "target", value: null }, { kind: "lastYear", value: 80 }],
    });
    expect(resolved[0]).toMatchObject({ kind: "lastYear", delta: { tone: "good", word: "ahead" } });
  });
  it("never judges the forecast comparison", () => {
    const [forecast] = resolveComparisons({
      actual: 100, unit: "count", polarity: "higherIsBetter", comparisons: [{ kind: "forecast", value: 80 }],
    });
    expect(forecast.delta.tone).toBe("neutral");
  });
});
