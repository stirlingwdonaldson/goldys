import { afterEach, describe, expect, it, vi } from "vitest";
import { createApi } from "@/lib/api";
import { createDemoStockApi } from "@/lib/api/demo-stock";
import type { InvoiceDetail } from "@/lib/api/types";
import { invoicePdfs, loadInvoicePdfs } from "./invoice-documents";

const TODAY = "2026-12-16";

const invoice: InvoiceDetail = {
  invoiceId: "inv-1", invoiceNumber: "INV-1", supplierName: "Paramount Liquor", invoiceDate: "2026-12-01", dueDate: null,
  totalAmount: 110, purchaseNumber: null, hasPdf: true, pdfStatus: "AVAILABLE", canReadDocuments: true,
  amountExTax: 100, gstAmount: 10, freightAmount: null, lines: [],
};

const jar = { get: () => "abc", header: () => "JSESSIONID=abc", set: () => {}, delete: () => {} };

afterEach(() => vi.unstubAllGlobals());

describe("invoice PDFs", () => {
  it("links each document to the same-origin route, inline and as a download", () => {
    const state = invoicePdfs(invoice, { kind: "ok", value: [
      { documentId: "d1", filename: "a.pdf", linkedAt: "2026-12-01T22:00:00Z" },
      { documentId: "d2", filename: null, linkedAt: "2026-12-02T00:00:00Z" },
    ] });
    expect(state).toMatchObject({ kind: "ok", documents: [
      { id: "d1", name: "a.pdf", detail: "Linked Wed 2 Dec", openHref: "/stock/invoices/inv-1/documents/d1", downloadHref: "/stock/invoices/inv-1/documents/d1?download=1" },
      { id: "d2", name: "Invoice PDF" },
    ] });
  });

  it("shows denial and missing PDFs instead of a dead link", () => {
    expect(invoicePdfs({ ...invoice, canReadDocuments: false }, null)).toEqual({ kind: "denied", what: "this invoice's PDFs" });
    expect(invoicePdfs(invoice, { kind: "denied" })).toEqual({ kind: "denied", what: "this invoice's PDFs" });
    expect(invoicePdfs(invoice, { kind: "error" })).toEqual({ kind: "error", what: "this invoice's PDFs" });
    expect(invoicePdfs(invoice, { kind: "ok", value: [] })).toMatchObject({ kind: "missing", reason: expect.stringContaining("isn't linked yet") });
    expect(invoicePdfs({ ...invoice, hasPdf: false }, { kind: "ok", value: [] })).toEqual({ kind: "missing", reason: "No PDF linked yet." });
    expect(invoicePdfs({ ...invoice, invoiceId: null }, null).kind).toBe("missing");
  });

  it("doesn't ask Java for documents the owner can't read", async () => {
    const getInvoiceDocuments = vi.fn();
    const state = await loadInvoicePdfs({ getInvoiceDocuments } as never, { ...invoice, canReadDocuments: false });
    expect(state.kind).toBe("denied");
    expect(getInvoiceDocuments).not.toHaveBeenCalled();
  });

  it("serves a valid demo PDF for every listed document, some invoices having two", async () => {
    const api = createDemoStockApi(TODAY);
    const page = await api.listInvoices({ from: "2026-11-01", to: "2026-12-15" }, 0, 200);
    const listed = await Promise.all(page.items.map(async item => ({ item, documents: await api.getInvoiceDocuments(item.invoiceId!) })));
    expect(listed.some(entry => entry.documents.length > 1)).toBe(true);
    expect(listed.filter(entry => !entry.item.hasPdf).every(entry => entry.documents.length === 0)).toBe(true);
    const { item, documents } = listed.find(entry => entry.documents.length)!;
    const pdf = await api.getInvoiceDocumentPdf(item.invoiceId!, documents[0].documentId, "attachment");
    const bytes = new Uint8Array(await new Response(pdf.body).arrayBuffer());
    const text = new TextDecoder().decode(bytes);
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
    const xref = Number(/startxref\n(\d+)/.exec(text)![1]);
    expect(text.slice(xref, xref + 4)).toBe("xref");
    expect(pdf.contentLength).toBe(String(bytes.byteLength));
    expect(pdf.contentDisposition).toBe(`attachment; filename="${documents[0].filename}"`);
  });

  it("streams the live PDF without buffering and reports Java's refusal", async () => {
    const body = new ReadableStream<Uint8Array>({ start: controller => { controller.enqueue(new Uint8Array([37, 80, 68, 70])); controller.close(); } });
    const fetchSpy = vi.fn(async (url: URL) => url.pathname.endsWith("/d1/pdf")
      ? new Response(body, { headers: { "Content-Type": "application/pdf", "Content-Disposition": 'inline; filename="a.pdf"' } })
      : new Response(JSON.stringify({ code: "NOT_PERMITTED", message: "no" }), { status: 403, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchSpy);
    const api = createApi("live", jar, "http://java.test");
    const pdf = await api.getInvoiceDocumentPdf("inv 1", "d1", "inline");
    expect(pdf.body).toBe(body);
    expect(pdf.contentDisposition).toBe('inline; filename="a.pdf"');
    const [url, init] = fetchSpy.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.toString()).toBe("http://java.test/api/invoices/by-id/inv%201/documents/d1/pdf?disposition=inline");
    expect(new Headers(init.headers).get("Cookie")).toBe("JSESSIONID=abc");
    await expect(api.getInvoiceDocumentPdf("inv-1", "d2", "attachment")).rejects.toMatchObject({ code: "NOT_PERMITTED", status: 403 });
  });
});
