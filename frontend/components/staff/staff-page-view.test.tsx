import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { StaffPageView } from "./staff-page-view";
import { ApiError, type LabourSummary } from "@/lib/api";

const summary: LabourSummary = {
  from: "2026-09-10",
  to: "2026-10-09",
  scheduledHours: 1184,
  actualHours: 1231.5,
  labourCost: 41872.4,
  variance: -47.5,
  hoursPerCover: 0.29,
  labourCostPerCover: 9.86,
  fohLabourCostPercent: 0.1412,
  bohLabourCostPercent: 0.1637,
};

const loaded = (data: LabourSummary | null, error: ApiError | null = null) => ({
  data,
  loading: false,
  error,
  reload: () => {},
});

describe("StaffPageView", () => {
  it("offers Tanda connection guidance without inventing labour figures", () => {
    render(<StaffPageView seniority="OWNER" />);
    expect(screen.getByRole("heading", { name: "Tanda reporting" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open Tanda connection status" })).toHaveAttribute("href", "/data-health");
    expect(screen.queryByText(/Awaiting Deputy/)).not.toBeInTheDocument();
  });

  it("renders roster for everyone and labor cost for an Owner", () => {
    render(<StaffPageView seniority="OWNER" />);
    expect(screen.getByText("Rostering & hours")).toBeInTheDocument();
    expect(screen.getByText("No wages recorded for this period.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /incomplete/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/wage and labour-cost figures are restricted/i)).not.toBeInTheDocument();
  });

  it("offers aggregate wages to managers without individual pay", () => {
    render(<StaffPageView seniority="MANAGER" />);
    expect(screen.getByText("Rostering & hours")).toBeInTheDocument();
    expect(screen.queryByText(/wage and labour-cost figures are restricted/i)).not.toBeInTheDocument();
    expect(screen.getByText(/super and other employment costs excluded/i)).toBeInTheDocument();
    expect(screen.getByText("Named shifts are restricted.")).toBeInTheDocument();
  });

  it("says how many counted shifts still wait for approval", () => {
    render(<StaffPageView seniority="MANAGER" labour={loaded({ ...summary,
      days: [{ date: "2026-09-12", department: "2. Bar", scheduledHours: 120, actualHours: 124.2, scheduledCost: 3600, actualCost: 3700, authoritativeSource: "TANDA", hasConflict: false, unapprovedShifts: 16, unapprovedHours: 106.1 }] })} />);
    expect(screen.getByRole("heading", { name: "16 shifts (106.1 h) awaiting approval in Tanda" })).toBeInTheDocument();
  });

  it("fails closed (locks labor cost) when seniority is absent", () => {
    render(<StaffPageView />);
    expect(screen.getByText("Rostering & hours")).toBeInTheDocument();
    expect(screen.getByText(/wage and labour-cost figures are restricted/i)).toBeInTheDocument();
  });

  it("shows resolved hours and, for an Owner, labour cost", () => {
    render(<StaffPageView seniority="OWNER" labour={loaded(summary)} />);
    expect(screen.getByText("1,231.5 h")).toBeInTheDocument();
    expect(screen.getByText("$41,872.40")).toBeInTheDocument();
    expect(screen.queryByText("Rostering & hours")).not.toBeInTheDocument();
  });

  it("shows permitted aggregate wages to managers", () => {
    render(<StaffPageView seniority="MANAGER" labour={loaded(summary)} />);
    expect(screen.getByText("1,231.5 h")).toBeInTheDocument();
    expect(screen.getByText("$41,872.40")).toBeInTheDocument();
    expect(screen.queryByText(/wage and labour-cost figures are restricted/i)).not.toBeInTheDocument();
  });

  it("treats an all-null summary as awaiting data, not zero", () => {
    const empty = Object.fromEntries(
      Object.entries(summary).map(([k, v]) => [k, k === "from" || k === "to" ? v : null]),
    ) as unknown as LabourSummary;
    render(<StaffPageView seniority="OWNER" labour={loaded(empty)} />);
    expect(screen.getByText("Rostering & hours")).toBeInTheDocument();
  });

  it("shows an explicit permission-denied state when the role can't read labour", () => {
    render(
      <StaffPageView
        seniority="STAFF"
        labour={loaded(null, new ApiError("NOT_PERMITTED", "Not permitted"))}
      />,
    );
    expect(screen.getByText(/don.t have access to labour figures/i)).toBeInTheDocument();
  });
});

it("shows upcoming team rosters even when period totals are missing", () => {
  render(<StaffPageView seniority="OWNER" labour={loaded({ ...summary,
    days: [{ date: "2026-10-10", department: "Kitchen", scheduledHours: 8,
      actualHours: null, scheduledCost: 240, actualCost: null, authoritativeSource: "TANDA", hasConflict: false }]
  })} />);
  expect(screen.getByText("Kitchen")).toBeInTheDocument();
  expect(screen.getByText(/10 Oct/)).toBeInTheDocument();
  expect(screen.getByText("Upcoming")).toBeInTheDocument();
  expect(screen.queryByText("Connect Tanda")).not.toBeInTheDocument();
});

it("keeps recorded figures visible when dates and ratio inputs are unavailable", () => {
  const notice = "labour.actual_hours: Partial coverage: 8 of 30 days";
  render(<StaffPageView seniority="OWNER" labour={loaded({ ...summary,
    notices: [notice, "labour.foh_percent: Ratio unavailable: missing inputs"],
  })} />);
  expect(screen.getByText("1,231.5 h")).toBeVisible();
  expect(screen.getByText("$41,872.40")).toBeVisible();
  expect(screen.getByText(/recorded subtotals, not full-period totals/)).toBeVisible();
  expect(screen.getByText("About these figures")).toBeVisible();
  expect(screen.getByText(notice)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /incomplete/i })).not.toBeInTheDocument();
});

it("retains request failures instead of treating them as no records", () => {
  render(<StaffPageView seniority="OWNER" labour={loaded(null, new ApiError("UNAVAILABLE", "Source request failed"))} />);
  expect(screen.getByText("Couldn't load labour figures")).toBeVisible();
  expect(screen.getByText("Source request failed")).toBeVisible();
  expect(screen.queryByText("No wages recorded for this period.")).not.toBeInTheDocument();
});

it("states worked hours against roster in words and keeps missing hours silent", async () => {
  const { rosterDelta } = await import("./staff-page-view");
  expect(rosterDelta(summary)).toEqual({ label: "47.5 h over roster", direction: "up", tone: "neutral" });
  expect(rosterDelta({ actualHours: 5, scheduledHours: 8 })).toMatchObject({ label: "3 h under roster", direction: "down" });
  expect(rosterDelta({ actualHours: 8, scheduledHours: 8 })).toMatchObject({ label: "On roster" });
  expect(rosterDelta({ actualHours: null, scheduledHours: 8 })).toBeUndefined();
});

it("points conflicting team-days to Reconciliation", () => {
  render(<StaffPageView seniority="OWNER" labour={loaded({ ...summary, days: [{ date: "2026-09-12", department: "Bar", scheduledHours: 8,
    actualHours: 9, scheduledCost: 240, actualCost: 270, authoritativeSource: "TANDA", hasConflict: true }] })} />);
  expect(screen.getByRole("link", { name: "Resolve in Reconciliation" })).toHaveAttribute("href", "/reconciliation");
});
