import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import LogsPage from "./page";
import type { ConnectorStatus } from "@/lib/api";

const failed: ConnectorStatus = {
  source: "CTB",
  connectorName: "ctb-revenue",
  lastRunAt: "2026-10-02T12:00:00Z",
  status: "failed",
  failureCount: 1,
  runnable: true,
  failure: {
    type: "AUTH_FAILED",
    message: "CTB login failed",
    at: "2026-10-02T12:00:05Z",
    stackTrace: "java.lang.RuntimeException: boom\n\tat Foo.bar(Foo.java:1)",
  },
};

let rows = [failed];

vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...await importOriginal<typeof import("@tanstack/react-query")>(),
  useQuery: () => ({ data: rows, isPending: false, error: null, refetch: async () => {} }),
}));

describe("LogsPage", () => {
  beforeEach(() => { rows = [failed]; });
  it("expands only the selected connector when a source has several connectors", () => {
    rows = [failed, { ...failed, connectorName: "ctb-wastage", failure: { ...failed.failure!, stackTrace: "SECOND_STACK" } }];
    render(<LogsPage />);
    const revenue = screen.getByRole("button", { name: "Show Cooking the Books ctb-revenue log details" });
    const waste = screen.getByRole("button", { name: "Show Cooking the Books ctb-wastage log details" });
    expect(revenue.getAttribute("aria-controls")).not.toBe(waste.getAttribute("aria-controls"));
    fireEvent.click(revenue);
    expect(screen.getByText(/RuntimeException: boom/)).toBeInTheDocument();
    expect(screen.queryByText("SECOND_STACK")).not.toBeInTheDocument();
    fireEvent.click(waste);
    expect(screen.queryByText(/RuntimeException: boom/)).not.toBeInTheDocument();
    expect(screen.getByText("SECOND_STACK")).toBeInTheDocument();
  });

  it("renders a table row and reveals the stack trace when expanded", () => {
    render(<LogsPage />);
    expect(screen.getByText("Cooking the Books")).toBeInTheDocument();

    expect(screen.queryByText(/RuntimeException: boom/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Cooking the Books"));
    expect(screen.getByText(/RuntimeException: boom/)).toBeInTheDocument();
  });
});

vi.mock("@/lib/demo-mode", () => ({ useApi: () => ({}), useDemoMode: () => ({ demo: true }) }));
