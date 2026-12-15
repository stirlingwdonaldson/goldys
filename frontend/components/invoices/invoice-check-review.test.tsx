import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { InvoiceCheckReview } from "./invoice-check-review";
const api = vi.hoisted(() => ({ getInvoiceCheck: vi.fn(), acceptInvoiceCheck: vi.fn(), retryInvoiceCheck: vi.fn() }));
vi.mock("@/lib/demo-mode", () => ({ useApi: () => api }));
const detail = { flag: { id: "check-1", flagType: "INVOICE_AMOUNT_BASIS_UNVERIFIED", invoiceNumber: "INV-1", occurredAt: "2026-12-01T00:00:00Z" }, documents: [], invoiceId: null, canAccept: true, canRetry: false, sourceAccess: true };
beforeEach(() => { vi.clearAllMocks(); api.getInvoiceCheck.mockResolvedValue(detail); api.acceptInvoiceCheck.mockResolvedValue(undefined); });
function show() { render(<InvoiceCheckReview id="check-1" onClose={() => {}} onRestoreFocus={() => {}} />); }
it("requires a reason and explains that accepting does not release data", async () => {
  show(); const accept = await screen.findByRole("button", { name: "Accept documented exception" });
  expect(accept).toBeDisabled();
  expect(screen.getByText(/does not verify amounts/)).toBeVisible();
  fireEvent.change(screen.getByLabelText("Reason and evidence checked"), { target: { value: "Checked original; known qualification accepted" } });
  fireEvent.click(accept);
  await waitFor(() => expect(api.acceptInvoiceCheck).toHaveBeenCalledWith("check-1", "Checked original; known qualification accepted"));
  expect(await screen.findByText(/Exception accepted. Data qualifications/)).toBeVisible();
});
it("shows mutation failures without claiming acceptance", async () => {
  api.acceptInvoiceCheck.mockRejectedValue(new Error("You do not have permission"));
  show(); await screen.findByRole("button", { name: "Accept documented exception" });
  fireEvent.change(screen.getByLabelText("Reason and evidence checked"), { target: { value: "Checked" } });
  fireEvent.click(screen.getByRole("button", { name: "Accept documented exception" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("You do not have permission");
  expect(screen.queryByText(/Exception accepted. Data qualifications/)).not.toBeInTheDocument();
});
it("keeps denied evidence visibly denied", async () => {
  api.getInvoiceCheck.mockRejectedValue(Object.assign(new Error("Denied"), { code: "NOT_PERMITTED" }));
  show(); expect(await screen.findByText(/don't have access/i)).toBeVisible();
  expect(screen.queryByRole("button", { name: "Accept documented exception" })).not.toBeInTheDocument();
});
