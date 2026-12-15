const NEXT_STEPS: Record<string, string> = {
  MISSING_PDF: "Compare the invoice with the supplier’s original. Retrieve the missing PDF through invoice collection, then recheck.",
  AMBIGUOUS_PDF: "Compare the PDF’s supplier, invoice number and date with the invoice before choosing a link. A number alone may identify more than one supplier’s invoice.",
  INVOICE_AMOUNT_BASIS_UNVERIFIED: "Compare line amounts, discounts, GST and freight with the original invoice. Do not change amounts merely to make totals balance.",
  INVOICE_HELD_FOR_REVIEW: "Inspect the identity or revision described in the check. Held data stays outside reporting until the underlying issue is resolved.",
  LLM_EXTRACTION_FAILED: "Inspect the original PDF, then retry extraction. A completed retry only clears the check if extraction and invoice matching succeed.",
  PDF_UNPARSEABLE: "Check whether the PDF is readable and contains selectable text. Retry extraction or obtain a readable supplier copy.",
  PDF_ONLY_LINE: "Compare this PDF line with the export. Check whether it is an annotation, a missing purchase line or an ambiguous match before approving it.",
  CSV_ONLY_LINE: "Compare the export line with the supplier PDF and correct missing or mismatched source evidence.",
};
export function invoiceNextStep(type: string): string {
  return NEXT_STEPS[type] ?? "Inspect the retained evidence and the check detail before making a correction or retrying collection.";
}
