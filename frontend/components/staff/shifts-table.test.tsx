import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ApiError, type StaffShift } from "@/lib/api";
import { ShiftsTable } from "./shifts-table";
import { shiftState, unapprovedTitle } from "./staff-shifts";

const shift: StaffShift = {
  id: "1", date: "2026-12-21", status: "PENDING", onLeave: false, staffRef: "tanda:42", staffName: null, department: "2. Bar",
  start: "2026-12-21T05:00:00Z", end: "2026-12-21T11:30:00Z", hours: 6, paidBreakMinutes: 0, unpaidBreakMinutes: 30, breaks: [],
  rosteredStart: null, rosteredEnd: null, rosteredHours: null,
};

const loaded = (shifts: StaffShift[], error: ApiError | null = null) =>
  ({ data: error ? null : { from: "2026-12-21", to: "2026-12-21", shifts }, loading: false, error, reload: () => {} });

describe("ShiftsTable", () => {
  it("lists timesheets in venue time and leaves rosters out", () => {
    render(<ShiftsTable owner state={loaded([shift, { ...shift, id: "2", status: "ROSTERED", staffName: "Rostered Person" }])} />);
    expect(screen.getByText("Tanda ID 42")).toBeInTheDocument();
    expect(screen.getByText("4:00 pm")).toBeInTheDocument();
    expect(screen.getByText("Awaiting approval")).toBeInTheDocument();
    expect(screen.queryByText("Rostered Person")).not.toBeInTheDocument();
  });

  it("locks named shifts for managers and for a refused request", () => {
    const { unmount } = render(<ShiftsTable owner={false} />);
    expect(screen.getByText("Owner only.")).toBeInTheDocument();
    unmount();
    render(<ShiftsTable owner state={loaded([], new ApiError("NOT_PERMITTED", "Not permitted"))} />);
    expect(screen.getByText("Owner only.")).toBeInTheDocument();
  });

  it("does not call a blank Tanda row a pending shift", () => {
    expect(shiftState({ ...shift, start: null, end: null, hours: null })).toBe("No start time");
  });

  it("counts unapproved shifts inside the period only", () => {
    const day = { date: "2026-12-21", department: "2. Bar", scheduledHours: null, actualHours: 124.2, scheduledCost: null, actualCost: null,
      authoritativeSource: "TANDA", hasConflict: false, unapprovedShifts: 16, unapprovedHours: 106.1 };
    const range = { from: "2026-12-21", to: "2026-12-21" };
    expect(unapprovedTitle({ ...range, days: [] })).toBeNull();
    expect(unapprovedTitle({ ...range, days: [day, { ...day, date: "2026-12-22" }] })).toBe("16 shifts (106.1 h) awaiting approval in Tanda");
  });
});
