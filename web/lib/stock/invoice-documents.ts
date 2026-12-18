import type { DocumentListState } from "@/components/tables/document-list";
import type { InvoiceDetail, InvoiceDocument, ReportingApi } from "@/lib/api/types";
import { load, type Loaded } from "@/lib/sales/sales";
import { dayLabel, venueToday } from "@/lib/url-state/period";

const WHAT = "this invoice's PDFs";

export function invoicePdfHref(invoiceId: string, documentId: string, download = false): string {
  return `/stock/invoices/${encodeURIComponent(invoiceId)}/documents/${encodeURIComponent(documentId)}${download ? "?download=1" : ""}`;
}

function missingReason(invoice: InvoiceDetail): string {
  if (invoice.pdfStatus === "UNRESOLVED") return "A PDF arrived but isn't matched to this invoice yet.";
  if (invoice.hasPdf) return "The supplier named a PDF, but it isn't linked yet.";
  return "No PDF linked yet.";
}

function linkedOn(linkedAt: string): string | undefined {
  const date = new Date(linkedAt);
  return Number.isNaN(date.getTime()) ? undefined : `Linked ${dayLabel(venueToday(date))}`;
}

export function invoicePdfs(invoice: InvoiceDetail, documents: Loaded<InvoiceDocument[]> | null): DocumentListState {
  if (invoice.canReadDocuments === false) return { kind: "denied", what: WHAT };
  if (!invoice.invoiceId || !documents) return { kind: "missing", reason: "This invoice can't be matched to its PDFs yet." };
  if (documents.kind !== "ok") return { kind: documents.kind, what: WHAT };
  if (!documents.value.length) return { kind: "missing", reason: missingReason(invoice) };
  const invoiceId = invoice.invoiceId;
  return {
    kind: "ok",
    documents: documents.value.map(document => ({
      id: document.documentId,
      name: document.filename ?? "Invoice PDF",
      detail: linkedOn(document.linkedAt),
      openHref: invoicePdfHref(invoiceId, document.documentId),
      downloadHref: invoicePdfHref(invoiceId, document.documentId, true),
    })),
  };
}

export async function loadInvoicePdfs(api: ReportingApi, invoice: InvoiceDetail): Promise<DocumentListState> {
  const readable = invoice.canReadDocuments !== false && invoice.invoiceId;
  return invoicePdfs(invoice, readable ? await load(api.getInvoiceDocuments(invoice.invoiceId!)) : null);
}
