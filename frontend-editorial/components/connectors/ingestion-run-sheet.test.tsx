import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { IngestionRunSheet } from "./ingestion-run-sheet";

const getIngestionRun = vi.fn();
vi.mock("@/lib/demo-mode", () => ({ useApi: () => ({ getIngestionRun }), useDemoMode: () => ({ demo: false }) }));
beforeEach(() => { getIngestionRun.mockReset(); });

it("loads the requested run, shows missing evidence and keeps companion and recovery links exact", async () => {
  window.history.replaceState(null, "", "/logs?failurePage=2&run=held");
  getIngestionRun.mockResolvedValue({ runId: "held", source: "CTB", connectorName: "ctb-invoices", recordedStatus: "PARTIAL", startedAt: "2026-12-04T00:00:00Z",
    reasons: [{ type: "INVOICE_IDENTITY_WITHHELD", message: "Invoice 1 of 2 withheld", at: "2026-12-04T00:00:01Z" }],
    failures: [{ type: "INVOICE_IDENTITY_WITHHELD", message: "Invoice 1 of 2 withheld", at: "2026-12-04T00:00:01Z", scopes: [], note: true }],
    stages: [{ stage: "CANONICALIZED", outcome: "FAILED", dataset: "ctb-invoices", at: "2026-12-04T00:00:01Z" }], rawRecords: [], moreRawRecords: false,
    companionRunIds: ["scope"], recoveryRunId: "recovery", acquired: 1, processed: 0, deferred: 0 });
  render(<IngestionRunSheet />);
  expect(await screen.findByText("Recorded outcome: PARTIAL")).toBeInTheDocument();
  expect(screen.getByText("Run flow")).toBeInTheDocument();
  expect(getIngestionRun).toHaveBeenCalledWith("held", { signal: expect.any(AbortSignal) });
  expect(screen.getByRole("link", { name: "View companion scope evidence" })).toHaveAttribute("href", "/logs?run=scope");
  expect(screen.getByRole("link", { name: "View verified recovery run" })).toHaveAttribute("href", "/logs?run=recovery");
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(window.location.search).toBe("?failurePage=2");
});

it("shows permission denial without run details", async () => {
  window.history.replaceState(null, "", "/logs?run=denied");
  getIngestionRun.mockRejectedValue(new ApiError("NOT_PERMITTED", "Denied"));
  render(<IngestionRunSheet />);
  expect(await screen.findByText("You don't have access to run evidence")).toBeInTheDocument();
  expect(screen.queryByText(/Recorded outcome:/)).not.toBeInTheDocument();
});

it("renders absent historical poll counters as not recorded", async () => {
  window.history.replaceState(null, "", "/logs?run=legacy");
  getIngestionRun.mockResolvedValue({ runId: "legacy", source: "CTB", connectorName: "ctb-sftp", recordedStatus: "SUCCESS", startedAt: "2026-12-04T00:00:00Z",
    reasons: [], failures: [], stages: [], rawRecords: [], moreRawRecords: false, companionRunIds: [], recoveryRunId: null, acquired: 1, processed: null, deferred: null });
  render(<IngestionRunSheet />);
  expect(await screen.findByText(/processed: Not recorded; deferred: Not recorded/)).toBeInTheDocument();
});
