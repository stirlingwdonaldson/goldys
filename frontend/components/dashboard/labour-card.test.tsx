import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ApiError, type LabourSummary } from "@/lib/api";
import { LabourCard } from "./labour-card";
import { IncompleteNoticesProvider } from "@/lib/incomplete-notices";

const summary: LabourSummary = {
  from: "2026-11-01", to: "2026-11-30", scheduledHours: null, actualHours: null,
  labourCost: 123.45, variance: null, hoursPerCover: null, labourCostPerCover: null,
  fohLabourCostPercent: null, bohLabourCostPercent: null, notices: [], days: [],
};

it("shows authorised wages and their actual range without claiming a percentage", () => {
  const { rerender } = render(<LabourCard state={{ data: summary, loading: false, reload: vi.fn() }} />);
  expect(screen.getByText("$123.45")).toBeVisible();
  expect(screen.getByText("2026-11-01 to 2026-11-30")).toBeVisible();
  expect(screen.getByRole("link", { name: "View staff & labour" })).toHaveAttribute("href", "/staff");
  expect(screen.queryByText(/Awaiting Tanda/)).not.toBeInTheDocument();
  rerender(<LabourCard state={{ data: { ...summary, labourCost: 0 }, loading: false, reload: vi.fn() }} />);
  expect(screen.getByText("$0.00")).toBeVisible();
  rerender(<LabourCard state={{ data: { ...summary, labourCost: null }, loading: false, reload: vi.fn() }} />);
  expect(screen.queryByText("$0.00")).not.toBeInTheDocument();
  expect(screen.getByText(/inspect recorded team figures/)).toBeVisible();
});

it("accepts demo responses without notices", () => {
  render(<LabourCard state={{ data: { ...summary, notices: undefined }, loading: false, reload: vi.fn() }} />);
  expect(screen.getByText("$123.45")).toBeVisible();
});

it("keeps partial wage evidence behind the incomplete-data preference", () => {
  const state = { data: { ...summary, notices: ["labour.cost: Incomplete subtotal: 1 day without a resolved record"] }, loading: false, reload: vi.fn() };
  const { unmount } = render(<IncompleteNoticesProvider><LabourCard state={state} /></IncompleteNoticesProvider>);
  expect(screen.getByRole("button", { name: /Recorded wages: incomplete/ })).toBeVisible();
  expect(screen.queryByText("$123.45")).not.toBeInTheDocument();
  unmount();
  localStorage.setItem("goldys-show-incomplete-notices", "true");
  render(<IncompleteNoticesProvider><LabourCard state={state} /></IncompleteNoticesProvider>);
  localStorage.removeItem("goldys-show-incomplete-notices");
  expect(screen.getByText("$123.45")).toBeVisible();
});

it("keeps loading, failure and permission denial distinct and hides stale wages", () => {
  const reload = vi.fn();
  const { rerender } = render(<LabourCard state={{ loading: true, reload }} />);
  expect(screen.getByText("Loading…")).toBeVisible();
  rerender(<LabourCard state={{ data: summary, loading: false, reload, error: new ApiError("UNKNOWN", "Failed") }} />);
  expect(screen.queryByText("$123.45")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry wages" }));
  expect(reload).toHaveBeenCalledOnce();
  rerender(<LabourCard state={{ data: summary, loading: false, reload, error: new ApiError("NOT_PERMITTED", "Denied") }} />);
  expect(screen.getByText("Not permitted")).toBeVisible();
  expect(screen.queryByText("$123.45")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Retry wages" })).not.toBeInTheDocument();
});
