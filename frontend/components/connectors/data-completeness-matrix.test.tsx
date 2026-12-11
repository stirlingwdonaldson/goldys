import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { DataCompleteness } from "@/lib/api";
import { CompletenessDaySheet } from "./completeness-day-sheet";
import { DataCompletenessMatrix } from "./data-completeness-matrix";

const DATA: DataCompleteness = {
  from: "2026-12-02",
  to: "2026-12-03",
  timezone: "Australia/Melbourne",
  generatedAt: "2026-12-04T00:00:00Z",
  sources: [{ source: "LIGHTSPEED", lastRunAt: null, lastSuccessAt: null, expectedEveryMinutes: 1440, stale: true, signInNeeded: false, capturedThrough: null }],
  days: [
    { source: "LIGHTSPEED", date: "2026-12-02", status: "MISSING", reason: "Nothing published for daily-sales.", runs: 0, landed: 0,
      published: [{ dataset: "daily-sales", records: 0, expected: true, missing: true }], held: [], failed: [], recoveredFailures: 0 },
    { source: "LIGHTSPEED", date: "2026-12-03", status: "FAILED", reason: "Open failure: UNCLASSIFIED_SOURCE_FAILURE.", runs: 1, landed: 1,
      published: [{ dataset: "daily-sales", records: 1, expected: true, missing: false }], held: [],
      failed: [{ type: "UNCLASSIFIED_SOURCE_FAILURE", failureClass: "NON_RECOVERABLE", connectorName: "lightspeed-insights", runs: 1, latestRunId: "run-1" }], recoveredFailures: 0 },
  ],
  salesAgreement: [{ date: "2026-12-03", lightspeed: 1000, lightspeedBasis: "LIGHTSPEED", ctb: null, difference: null, tolerance: 50, conflict: false }],
};

it("shows a missing day as missing rather than zero and opens the selected source-day", () => {
  const onOpen = vi.fn();
  render(<DataCompletenessMatrix data={DATA} selected={null} onOpen={onOpen} />);
  const missing = screen.getByRole("button", { name: /Missing\. Nothing published/ });
  expect(within(missing).getByText("—")).toBeInTheDocument();
  expect(within(missing).queryByText("0")).toBeNull();
  expect(screen.getByText("CTB missing")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Failed\./ }));
  expect(onOpen).toHaveBeenCalledWith("LIGHTSPEED", "2026-12-03");
});

it("explains a failure's class and recovery path with a link to its run", () => {
  render(<CompletenessDaySheet day={DATA.days[1]} freshness={DATA.sources[0]} onClose={() => {}} onCloseAutoFocus={() => {}} />);
  expect(screen.getByText("No recovery path")).toBeInTheDocument();
  expect(screen.getByText(/No known recovery path/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "View run evidence" })).toHaveAttribute("href", "/logs?run=run-1");
  expect(screen.getByText("Nothing held.")).toBeInTheDocument();
});
