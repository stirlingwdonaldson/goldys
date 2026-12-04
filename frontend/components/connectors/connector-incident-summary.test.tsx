import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ConnectorIncidentSummary } from "./connector-incident-summary";

it("links history and held deliveries to their own runs without replacing the latest success", () => {
  render(<ConnectorIncidentSummary connector={{ source: "CTB", connectorName: "ctb-invoices", lastRunAt: null,
    status: "success", failureCount: 0, runnable: false, evidence: { runId: "latest", recordedStatus: "SUCCESS", qualifications: [],
      unresolvedRuns: 2, oldestUnresolvedRunId: "old", oldestFailureAt: "2026-10-28T00:00:00Z", heldDeliveries: [{ runId: "held", reason: { type: "INVOICE_IDENTITY_WITHHELD", message: "Invoice 1 of 2 withheld", at: "2026-12-04T00:00:00Z" } }] } }} />);
  expect(screen.getByText(/Latest execution: success/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "View oldest unresolved run" })).toHaveAttribute("href", "/logs?run=old");
  expect(screen.getByRole("link", { name: "View held delivery" })).toHaveAttribute("href", "/logs?run=held");
  expect(screen.getByText("Invoice 1 of 2 withheld")).toBeInTheDocument();
});
