import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { buildWeeks, DayCoverageHeatmap, type DayCoverage } from "./day-coverage-heatmap";

const coverage: DayCoverage = {
  from: "2026-11-12",
  to: "2026-12-11",
  days: [{ date: "2026-11-20", status: "partial", count: 3 }, { date: "2026-12-01", status: "missing", count: 1 }],
  undated: 4,
  unit: ["payment import issue", "payment import issues"],
  statusLabels: { partial: "Some payments accepted", missing: "No accepted payments" },
};

it("lays the period out in Monday-first week columns with padding outside the range", () => {
  const weeks = buildWeeks(coverage);
  expect(weeks[0][0].date).toBe("2026-11-09");
  expect(weeks[0].map(cell => cell.inRange)).toEqual([false, false, false, true, true, true, true]);
  expect(weeks.flat().filter(cell => cell.inRange)).toHaveLength(30);
  expect(weeks.at(-1)?.at(-1)?.date).toBe("2026-12-13");
  expect(buildWeeks({ ...coverage, from: "2026-12-12" })).toEqual([]);
});

it("summarises affected days, labels every day and shows undated problems apart", () => {
  render(<DayCoverageHeatmap coverage={coverage} />);
  expect(screen.getByText("2 of 30 days affected · 4 payment import issues with no date")).toBeVisible();
  expect(screen.getByRole("img", { name: "Fri, 20 Nov 2026: 3 payment import issues · Some payments accepted" })).toHaveAttribute("tabindex", "0");
  expect(screen.getByRole("img", { name: "Tue, 1 Dec 2026: 1 payment import issue · No accepted payments" })).toHaveAttribute("data-status", "missing");
  expect(screen.getByRole("img", { name: "Thu, 12 Nov 2026: No dated payment import issues" })).toHaveAttribute("tabindex", "-1");
  expect(screen.getByText(/with no reliable date/)).toBeVisible();
  expect(screen.getByRole("list", { name: "Legend" })).toHaveTextContent("No dated problems");
});
