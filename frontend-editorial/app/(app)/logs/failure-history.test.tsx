import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ApiError } from "@/lib/api/errors";
import { FailureHistory } from "./failure-history";

const mocks = vi.hoisted(() => ({ list: vi.fn(), push: vi.fn() }));
vi.mock("@/lib/demo-mode", () => ({ useApi: () => ({ listConnectorFailures: mocks.list }), useDemoMode: () => ({ demo: false }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }), useSearchParams: () => new URLSearchParams() }));

describe("retained failure evidence", () => {
  it("shows retained run references without implying a verified missing population", async () => {
    mocks.list.mockResolvedValue({ items: [{ runId: "old-failed-run", source: "CTB", connectorName: "ctb-api", status: "FAILED", startedAt: "2026-10-20T17:00:00Z", completedAt: null, failureType: "CONNECTOR_FETCH_FAILED", failureAt: "2026-10-20T17:01:00Z", failureCount: 2, scope: "UNKNOWN" }], hasMore: true });
    render(<FailureHistory />);
    expect(await screen.findByText("old-failed-run")).toBeVisible();
    expect(screen.getByText("Unverified")).toBeVisible();
    expect(screen.getByText(/includes recovered deliveries/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Newer failures" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Older failures" }));
    expect(mocks.push).toHaveBeenCalledWith("/logs?failurePage=1", { scroll: false });
  });
  it("shows permission denial without a failure table", async () => {
    mocks.list.mockRejectedValue(new ApiError("NOT_PERMITTED", "Not permitted"));
    render(<FailureHistory />);
    expect(await screen.findByText("You don't have access to retained failure evidence")).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
