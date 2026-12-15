import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { RunDayHeatmaps } from "./run-day-heatmaps";

const daily = {
  zone: "Australia/Melbourne",
  firstDate: "2026-12-01",
  lastDate: "2026-12-03",
  days: [
    { source: "CTB", date: "2026-12-01", success: 0, partial: 0, failed: 1, noNewData: 0, running: 0 },
    { source: "LIGHTSPEED", date: "2026-12-02", success: 1, partial: 0, failed: 0, noNewData: 0, running: 0 },
  ],
};

it("switches between the all-sources overlay and each source", () => {
  render(<RunDayHeatmaps daily={daily} />);
  expect(screen.getByRole("tab", { name: "All sources: 1 day with errors" })).toHaveAttribute("data-state", "active");
  expect(screen.getByRole("img", { name: /Tue, 1 Dec 2026: 1 failed or partial run · Failed run\. Cooking the Books · 1 run: 1 failed/ })).toBeVisible();
  const lightspeed = screen.getByRole("tab", { name: "Lightspeed: 0 days with errors" });
  fireEvent.mouseDown(lightspeed);
  expect(lightspeed).toHaveAttribute("data-state", "active");
  expect(screen.getByRole("img", { name: "Tue, 1 Dec 2026: No runs" })).toBeVisible();
  expect(screen.getByRole("img", { name: "Wed, 2 Dec 2026: All runs succeeded. 1 run: 1 succeeded" })).toBeVisible();
});

it("says so when the window has no runs", () => {
  render(<RunDayHeatmaps daily={{ ...daily, days: [] }} />);
  expect(screen.getByRole("status")).toHaveTextContent("No runs were recorded in this window.");
});
