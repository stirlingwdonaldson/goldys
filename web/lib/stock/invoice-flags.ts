import type { InvoiceIngestFlag } from "@/lib/api/types";

const KIND_LABEL: Record<string, string> = {
  PDF_ONLY_LINE: "Line only on the PDF",
  PDF_CSV_MISMATCH: "PDF and export disagree",
  MISSING_PDF: "No PDF linked",
  AMBIGUOUS_PDF: "PDF not linked to one invoice",
  SCANNED_PDF: "Scanned PDF, not read",
  PDF_UNPARSEABLE: "PDF couldn't be read",
  LLM_EXTRACTION_FAILED: "PDF couldn't be read",
  INVOICE_EXPORT_INCOMPLETE: "Export is missing lines or a total",
  SCHEMA_DRIFT: "Export has columns Goldy's doesn't know",
  INVOICE_AMOUNT_BASIS_UNVERIFIED: "Discount or amounts not confirmed",
  INVOICE_HELD_FOR_REVIEW: "Held for review",
};

export function invoiceFlagLabel(flagType: string): string {
  const known = KIND_LABEL[flagType];
  if (known) return known;
  const words = flagType.replaceAll("_", " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function invoiceFlagDetail(flag: InvoiceIngestFlag): string | null {
  const detail = flag.detail?.trim();
  return detail ? detail.charAt(0).toUpperCase() + detail.slice(1) : null;
}

export const needsChecking = (flag: InvoiceIngestFlag) => flag.flagType !== "PDF_ONLY_LINE";

export interface FlaggedInvoice {
  key: string;
  invoiceNumber: string | null;
  pdfFilename: string | null;
  flags: InvoiceIngestFlag[];
}

export function flaggedInvoices(flags: readonly InvoiceIngestFlag[]): FlaggedInvoice[] {
  const groups = new Map<string, FlaggedInvoice>();
  flags.forEach((flag, index) => {
    if (!needsChecking(flag)) return;
    const key = flag.invoiceNumber ? `invoice:${flag.invoiceNumber}`
      : flag.pdfFilename ? `pdf:${flag.pdfFilename}`
      : `flag:${flag.flagType}:${flag.occurredAt}:${index}`;
    const group = groups.get(key);
    if (group) group.flags.push(flag);
    else groups.set(key, { key, invoiceNumber: flag.invoiceNumber, pdfFilename: flag.invoiceNumber ? null : flag.pdfFilename, flags: [flag] });
  });
  return [...groups.values()];
}

export function flaggedName(group: FlaggedInvoice): string | null {
  return group.invoiceNumber ? `Invoice ${group.invoiceNumber}` : group.pdfFilename ? `PDF ${group.pdfFilename}` : null;
}
