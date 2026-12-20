import { describe, expect, it } from "vitest";
import { noteGroups, notesSummary } from "./notes";

describe("page notes", () => {
  const notices = [
    "labour.actual_hours: Incomplete subtotal: 4 observed day(s)",
    "labour.cost: Incomplete subtotal: 4 observed day(s)",
    "labour.hours_per_cover: no shared coverage for 2026-12-14",
    "Wages only; super excluded",
    "Wages only; super excluded",
  ];

  it("merges a gap that several metrics share into one line and keeps basis notes apart", () => {
    const groups = noteGroups([{ title: "How these are measured", notes: notices }], { "labour.actual_hours": "Hours worked", "labour.cost": "Wages" });
    expect(groups).toEqual([
      { title: "Data gaps", notes: ["Hours worked and Wages: Incomplete subtotal: 4 observed day(s)", "Hours per cover: no shared coverage for 2026-12-14"] },
      { title: "How these are measured", notes: ["Wages only; super excluded"] },
    ]);
    expect(notesSummary(groups)).toBe("2 data gaps · 1 note on how they're measured");
  });

  it("leaves out sections with nothing to say", () => {
    expect(noteGroups([{ title: "Records", notes: ["  "] }])).toEqual([]);
  });
});
