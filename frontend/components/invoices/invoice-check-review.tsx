"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/lib/demo-mode";
import { invoiceFlagLabel } from "@/lib/work-queue";
import { invoiceNextStep } from "@/lib/invoice-resolution";
import { formatDateTime } from "@/lib/format";
import { QueryRegion } from "@/components/states/query-region";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/option-select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";

export function InvoiceCheckReview({ id, onClose, onRestoreFocus }: { id: string | null; onClose: () => void; onRestoreFocus: (event: Event) => void }) {
  return <Sheet open={id !== null} onOpenChange={open => { if (!open) onClose(); }}>
    <SheetContent className="overflow-y-auto sm:max-w-2xl" onCloseAutoFocus={onRestoreFocus}>
      <SheetHeader><SheetTitle>Review invoice check</SheetTitle><SheetDescription>Inspect the evidence, retry extraction or accept a documented exception.</SheetDescription></SheetHeader>
      {id ? <Review key={id} id={id} /> : null}
    </SheetContent>
  </Sheet>;
}
function Review({ id }: { id: string }) {
  const api = useApi();
  const cache = useQueryClient();
  const query = useQuery({ queryKey: ["invoice-check", id], queryFn: ({ signal }) => api.getInvoiceCheck(id, { signal }) });
  const [reason, setReason] = useState("");
  const [documentId, setDocumentId] = useState("");
  const [message, setMessage] = useState("");
  const mutation = useMutation({ mutationFn: async (action: "accept" | "retry") => {
    if (action === "accept") { await api.acceptInvoiceCheck(id, reason); return "Exception accepted. Data qualifications and held records remain unchanged."; }
    return (await api.retryInvoiceCheck(id, documentId, reason)).message;
  }, onSuccess: async result => {
    setMessage(result);
    await Promise.all([cache.invalidateQueries({ queryKey: ["invoice-check", id] }), cache.invalidateQueries({ queryKey: ["listInvoiceFlags"] }), cache.invalidateQueries({ queryKey: ["use-work-queue"] }), cache.invalidateQueries({ queryKey: ["invoice-detail"] }), cache.invalidateQueries({ queryKey: ["connectorRunHistory"] })]);
  } });
  const detail = query.data;
  return <div className="mt-6 space-y-5"><QueryRegion query={query} subject="invoice check">
    {detail ? <>
      <h3 className="font-medium">{invoiceFlagLabel(detail.flag.flagType)}</h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt>Invoice</dt><dd>{detail.flag.invoiceNumber ?? "Not identified"}</dd>
        <dt>PDF</dt><dd className="break-all">{detail.flag.pdfFilename ?? "Not available"}</dd>
        <dt>Stock code</dt><dd>{detail.flag.stockCode ?? "Not identified"}</dd>
        <dt>Detected</dt><dd>{formatDateTime(detail.flag.occurredAt)}</dd>
      </dl>
      <p className="whitespace-pre-wrap break-words text-sm">{detail.flag.detail ?? "No additional check detail was recorded."}</p>
      <p className="text-sm text-muted-foreground">{invoiceNextStep(detail.flag.flagType)}</p>
      {detail.invoiceId ? <Button asChild variant="outline"><Link href={`/invoices/id/${encodeURIComponent(detail.invoiceId)}`}>Inspect supplier invoice</Link></Button> : <p className="text-sm text-muted-foreground">No unique invoice is linked to this check.</p>}
      {!detail.sourceAccess ? <p role="status" className="text-sm">You do not have permission to inspect source PDFs or retry extraction.</p> : null}
      {detail.documents.length ? <div className="space-y-3">
        <OptionSelect label="PDF evidence" value={documentId} options={detail.documents.map(doc => ({ value: doc.documentId, label: doc.filename ?? doc.documentId }))} onChange={setDocumentId} className="w-full" />
        {documentId && detail.invoiceId ? <Button asChild variant="outline"><a href={`/api/invoices/by-id/${encodeURIComponent(detail.invoiceId)}/documents/${encodeURIComponent(documentId)}/pdf`} target="_blank" rel="noreferrer">Open selected PDF</a></Button> : null}
      </div> : <p className="text-sm text-muted-foreground">No attributable retained PDF is available for extraction retry.</p>}
      {detail.flag.acceptedAt ? <div role="status" className="space-y-2 rounded-lg border p-4 text-sm"><p className="font-medium">Accepted exception · {formatDateTime(detail.flag.acceptedAt)}</p><p>Reviewer: {detail.flag.acceptedBy}</p><p className="whitespace-pre-wrap break-words">{detail.flag.acceptanceReason}</p><p>Underlying data qualifications and holds remain in effect.</p></div> : null}
      {detail.canAccept || detail.canRetry ? <div className="space-y-3 border-t pt-4">
        <Label htmlFor="invoice-review-reason">Reason and evidence checked</Label>
        <Textarea id="invoice-review-reason" value={reason} maxLength={2000} onChange={event => setReason(event.target.value)} disabled={mutation.isPending} placeholder="Record what you checked and why this exception is acceptable, or why extraction should be retried." />
        <p className="text-xs text-muted-foreground">Accepting closes the review task. It does not verify amounts, supply missing evidence or release held invoices. Retrying sends the selected PDF’s extracted text to the configured invoice model and may update invoice enrichment.</p>
        <div className="flex flex-wrap gap-2">
          {detail.canAccept ? <Button disabled={!reason.trim() || mutation.isPending} onClick={() => mutation.mutate("accept")}>{mutation.isPending && mutation.variables === "accept" ? "Accepting…" : "Accept documented exception"}</Button> : null}
          {detail.canRetry ? <Button variant="outline" disabled={!reason.trim() || !documentId || mutation.isPending} onClick={() => mutation.mutate("retry")}>{mutation.isPending && mutation.variables === "retry" ? "Extracting…" : "Rerun invoice LLM"}</Button> : null}
        </div>
      </div> : !detail.flag.acceptedAt ? <p role="status" className="text-sm">Review actions are unavailable for this check or your permissions.</p> : null}
      <Button asChild variant="outline"><Link href="/data-health#invoice-recovery">Invoice collection and run retries</Link></Button>
      {mutation.error ? <p role="alert" className="text-sm text-destructive">{mutation.error.message}</p> : null}
      {message ? <p role="status" className="text-sm">{message}</p> : null}
    </> : null}
  </QueryRegion></div>;
}
