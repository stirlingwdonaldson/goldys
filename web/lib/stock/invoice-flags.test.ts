import { describe, expect, it } from "vitest";
import type { InvoiceIngestFlag } from "@/lib/api/types";
import { flaggedInvoices, invoiceFlagLabel } from "./invoice-flags";

const flag = (flagType: string, invoiceNumber: string | null, pdfFilename: string | null = null): InvoiceIngestFlag =>
  ({ flagType, invoiceNumber, pdfFilename, stockCode: null, detail: null, occurredAt: "2026-12-10T08:00:00Z" });

describe("flaggedInvoices", () => {
  it("leaves out lines only on the PDF and groups the rest by invoice", () => {
    const groups = flaggedInvoices([flag("PDF_ONLY_LINE", "A-1"), flag("MISSING_PDF", "B-2"), flag("PDF_CSV_MISMATCH", "B-2"), flag("PDF_ONLY_LINE", "C-3")]);
    expect(groups.map(group => [group.invoiceNumber, group.flags.length])).toEqual([["B-2", 2]]);
  });

  it("keeps a flag with no invoice number, identified by its PDF", () => {
    const groups = flaggedInvoices([flag("AMBIGUOUS_PDF", null, "scan.pdf"), flag("SCHEMA_DRIFT", null)]);
    expect(groups).toMatchObject([{ key: "pdf:scan.pdf", invoiceNumber: null, pdfFilename: "scan.pdf" }, { invoiceNumber: null, pdfFilename: null }]);
  });

  it("names every kind readably, including ones it doesn't know", () => {
    expect(invoiceFlagLabel("AMBIGUOUS_PDF")).toBe("PDF not linked to one invoice");
    expect(invoiceFlagLabel("NEW_KIND")).toBe("New kind");
  });
});
