import { describe, expect, it } from "vitest";
import { bridgeBars, wrapLabel } from "./bridge";

describe("bridgeBars", () => {
  it("floats each step from the running total and ends on the sum", () => {
    const bars = bridgeBars({
      start: { label: "Target", value: 100 },
      steps: [{ label: "Covers", value: 8 }, { label: "Spend", value: -3 }],
      end: { label: "Actual" },
    });
    expect(bars).toEqual([
      { label: "Target", base: 0, size: 100, value: 100, kind: "total" },
      { label: "Covers", base: 100, size: 8, value: 8, kind: "increase" },
      { label: "Spend", base: 105, size: 3, value: -3, kind: "decrease" },
      { label: "Actual", base: 0, size: 105, value: 105, kind: "total" },
    ]);
  });
});

describe("wrapLabel", () => {
  it("keeps a label on one line when it fits the band", () => {
    expect(wrapLabel("Spend per head", 20)).toEqual(["Spend per head"]);
  });

  it("breaks between words when the band is narrow, never inside a word", () => {
    expect(wrapLabel("Spend per head", 9)).toEqual(["Spend per", "head"]);
    expect(wrapLabel("Spend per head", 6)).toEqual(["Spend", "per", "head"]);
    expect(wrapLabel("Covers", 3)).toEqual(["Covers"]);
  });
});
