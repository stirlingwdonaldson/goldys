import { render, screen, fireEvent, within } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { InvoiceMismatches } from "./invoice-mismatches";
const { listInvoiceFlags } = vi.hoisted(() => ({ listInvoiceFlags: vi.fn() }));
vi.mock("@/lib/demo-mode", () => ({ useApi: () => ({ listInvoiceFlags }) }));
function show() {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><InvoiceMismatches /></QueryClientProvider>);
}
describe("Invoice mismatches", () => {
  it("retains PDF-only evidence, unknown fields and searchable detail", async () => {
    listInvoiceFlags.mockResolvedValue([
      { flagType: "PDF_ONLY_LINE", invoiceNumber: "INV-A", stockCode: "BEEF", pdfFilename: "a.pdf", detail: "PDF observation", occurredAt: "2026-12-01T00:00:00Z" },
      { flagType: "CSV_ONLY_LINE", invoiceNumber: "INV-B", stockCode: null, pdfFilename: null, detail: null, occurredAt: "2026-12-02T00:00:00Z" },
    ]);
    show();
    const table = await screen.findByRole("table");
    expect(within(table).getByText("Invoice line only on the PDF")).toBeVisible();
    expect(within(table).getAllByText("—")).toHaveLength(3);
    expect(within(table).queryByText("2026-12-01T00:00:00Z")).not.toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText("Search mismatches, invoice, stock code or PDF"), { target: { value: "BEEF" } });
    expect(within(table).getByText("INV-A")).toBeVisible();
    expect(within(table).queryByText("INV-B")).not.toBeInTheDocument();
  });
  it("shows an explicit empty state without claiming completeness", async () => {
    listInvoiceFlags.mockResolvedValue([]); show();
    expect(await screen.findByText("No open invoice mismatches")).toBeVisible();
    expect(screen.getByText(/does not establish complete/)).toBeVisible();
  });
  it("keeps permission denial separate from an empty collection", async () => {
    listInvoiceFlags.mockRejectedValue(Object.assign(new Error("Denied"), { code: "NOT_PERMITTED" })); show();
    expect(await screen.findByText(/don't have access/i)).toBeVisible();
    expect(screen.queryByText("No open invoice mismatches")).not.toBeInTheDocument();
  });
});
