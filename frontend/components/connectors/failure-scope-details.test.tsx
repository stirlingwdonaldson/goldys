import { describe, expect, it } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { FailureScopeDetails } from "./failure-scope-details";

describe("failure scope details", () => {
  it("keeps unavailable historical scope explicitly unverified", () => {
    render(<FailureScopeDetails scopes={[]} runId="old-run" />);
    expect(screen.getByText("Unverified")).toBeVisible();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
  it("shows separate failed dates, classifications and retained references", async () => {
    render(<FailureScopeDetails runId="retained-run" total={103} scopes={[
      { scope: "sale-items:2026-10-21", failureType: "CONNECTOR_SCHEMA_MISMATCH", retainedRawIds: ["00000000-0000-0000-0000-000000000001"] },
      { scope: "sale-items:2026-10-22", failureType: "SOURCE_FETCH_FAILED", retainedRawIds: [] },
    ]} />);
    expect(screen.getByText("103 recorded scopes")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Failed scopes for run retained-run" }));
    expect(await screen.findByText("sale-items:2026-10-21")).toBeVisible();
    expect(screen.getByText("sale-items:2026-10-22")).toBeVisible();
    expect(screen.getByText("00000000-0000-0000-0000-000000000001")).toBeVisible();
    expect(screen.getByText("No retained raw reference recorded.")).toBeVisible();
    expect(screen.getByText(/not a verified missing business population/)).toBeVisible();
    expect(screen.getByText(/Showing 2 of 103 recorded scopes/)).toBeVisible();
    fireEvent.keyDown(screen.getByText("sale-items:2026-10-21"), { key: "Escape" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Failed scopes for run retained-run" })).toHaveFocus());
  });
});
