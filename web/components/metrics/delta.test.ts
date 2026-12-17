import { describe, expect, it } from "vitest";
import { formatValue } from "@/lib/format";
import { bandPosition, compare, compareToBand } from "./delta";

describe("compare", () => {
  it("calls sales above target good and says ahead", () => {
    const delta = compare({ actual: 107_200, reference: 104_000, unit: "currency", polarity: "higherIsBetter", format: { compact: true } });
    expect(delta).toEqual({ direction: "up", tone: "good", word: "ahead", amount: "$3.2k" });
  });
  it("calls labour above target bad and says over", () => {
    const delta = compare({ actual: 31.4, reference: 30, unit: "percent", polarity: "lowerIsBetter" });
    expect(delta).toEqual({ direction: "up", tone: "bad", word: "over", amount: "1.4 pts" });
  });
  it("calls labour below target good", () => {
    expect(compare({ actual: 28, reference: 30, unit: "percent", polarity: "lowerIsBetter" })).toMatchObject({ direction: "down", tone: "good", word: "under" });
  });
  it("treats a difference inside the tolerance as on target", () => {
    expect(compare({ actual: 30.02, reference: 30, unit: "percent", polarity: "lowerIsBetter" })).toMatchObject({ direction: "flat", tone: "neutral", word: "on target", amount: "" });
    expect(compare({ actual: 100_400, reference: 100_000, unit: "currency", polarity: "higherIsBetter" }).direction).toBe("flat");
  });
  it("never judges a neutral metric", () => {
    expect(compare({ actual: 420, reference: 400, unit: "count", polarity: "neutral" })).toMatchObject({ direction: "up", tone: "neutral", word: "up" });
  });
});

describe("compareToBand", () => {
  const band = { min: -1, max: 1 };
  it("is good inside the band and bad either side", () => {
    expect(compareToBand({ actual: 0.4, band, unit: "percent" })).toMatchObject({ tone: "good", word: "in band" });
    expect(compareToBand({ actual: 2.5, band, unit: "percent" })).toMatchObject({ direction: "up", tone: "bad", word: "above band", amount: "1.5 pts" });
    expect(compareToBand({ actual: -1.6, band, unit: "percent" })).toMatchObject({ direction: "down", tone: "bad", word: "below band" });
  });
});

describe("bandPosition", () => {
  it("keeps the marker on the track when the value is far outside the band", () => {
    const position = bandPosition(10, { min: -1, max: 1 });
    expect(position.marker).toBe(100);
    expect(position.start).toBeGreaterThan(0);
    expect(position.end).toBeLessThan(position.marker);
  });
});

describe("formatValue", () => {
  it("formats AUD, percentages and counts the en-AU way", () => {
    expect(formatValue(107_240, "currency", { compact: true })).toBe("$107.2k");
    expect(formatValue(105_000, "currency", { compact: true })).toBe("$105k");
    expect(formatValue(12_345, "currency")).toBe("$12,345");
    expect(formatValue(-540, "currency")).toBe("−$540");
    expect(formatValue(29.84, "percent")).toBe("29.8%");
    expect(formatValue(1234, "count")).toBe("1,234");
    expect(formatValue(9.5, "hours")).toBe("9.5\u00a0h");
    expect(formatValue(10, "hours")).toBe("10\u00a0h");
  });
});
