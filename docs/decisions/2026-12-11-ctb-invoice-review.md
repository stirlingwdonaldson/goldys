# CTB invoice review: placeholders, the 'Unknown' merge and shared PDF numbers

Evidence: `docs/operations/data-pipeline-map.md` (branch `codex/data-pipeline-map`), defects 12, 13 and 18 (with
the §5.1 corrections). Owner decisions of 11 December 2026 bind this change.

## Placeholder invoices are held, not corrected

CTB exports placeholder values as if they were real: invoice number `Unknown` and date
`1/10/1989`. Production had two current invoices dated 1 October 1989 (Coles 274758141,
$24.82 ex tax; Sophie Drodge `# 00226`, $275) and one held `Unknown` (Good Bar Trade, $165.30).

- `InvoicePlausibility` holds an invoice whose number is a placeholder or whose date is before
  2020-01-01 or more than 60 days after today in Melbourne. 2020-01-01 is the owner's floor;
  the earliest real CTB invoice is dated 28 October 2025, so no real invoice is near it. The 60-day ceiling
  allows forward-dated supplier invoices.
- The placeholder-number list is the observed `Unknown` plus a few tokens that carry no
  identity (`N/A`, `NA`, `None`, `Null`, `TBA`, `TBC`, and values with no letter or digit).
  No other placeholder was observed in 1,709 invoices. Short real numbers such as `67`, `70`
  and `73` pass.
- A hold is the existing `INVOICE_IDENTITY_WITHHELD` note, so it never fails a run
  ([run notes](2026-12-11-run-notes.md)). The note detail gives the reason. An
  `INVOICE_HELD_FOR_REVIEW` flag also puts it in the owner's work queue; the frontend falls
  back to a generated label for this flag type.
- No date is guessed. The Coles PDF filename suggests 13 September 2026, but the owner reviews
  that; nothing infers it.

V154 applies the same date rule to current rows: it supersedes the two 1989 invoices and their
14 current lines ($299.82 ex tax) and raises two flags. Superseding without a successor is the
house retraction (`supersedePdfOriginLines` does the same). Re-ingesting the same export holds
them again, so they cannot reappear silently.

## The one wrong cross-supplier merge is split

On 8 October, legacy number-only identity put Dog Street's 11 September invoice `Unknown`
($275: chicken twists $200, roo pops $75) and Garagiste's 7 July invoice `Unknown` ($203.76)
under one logical id. The current header is Garagiste's, the $200 line was not current, and the
$75 line had no parent. So September purchases were $200 short and $75 had no supplier.

V154 creates Dog Street's header under its supplier-scoped identity (`name:dog street::Unknown`,
the id today's CSV path would derive) and puts both lines under it. It supersedes the orphaned
$75 line and leaves Garagiste on the legacy id. The literal UUIDs and line references in the
migration are checked against the Java derivation in
`CtbInvoiceCorrectionMigrationIntegrationTest`. Each block is guarded by the exact production
state, so a rerun, or any other database, changes nothing.

The owner's rule holds placeholder numbers for review, so V154 also raises an
`INVOICE_HELD_FOR_REVIEW` flag for each current placeholder-numbered invoice (Dog Street $275 and
Garagiste $203.76). Its wording says the invoice is still published but its identity needs review.
They stay current because superseding them would drop $478.76 of real July and September
purchases with no release path to restore them. Whether to keep them published or withdraw them is
an open owner decision, not settled here. A later re-ingest of an export containing them records a
hold note for the new copy only; the published rows stay as they are. `INV-4416` is one supplier
under two name spellings with an identical invoice, so it stays merged.

## A filename that names one invoice beats a shared number

Invoice `73` exists for Bijhan Shayan and Suzan Dlouhy. Suzan's PDF arrived with a filename
that matches exactly one current invoice. Enrichment still rejected it, because the bare number
was ambiguous. The delivery was parked HELD.

When the number is ambiguous and the filename is the `PDF` value of exactly one current
invoice, enrichment now links the PDF to that invoice's logical id and matches lines by
`invoice_logical_id`. Annotations (`invoice_note` is keyed by number) and gap recovery
(number-keyed) are skipped on this path. Shortcut: they stay number-only. Upgrade them when a
shared-number invoice needs PDF notes or PDF-only line recovery. With a shared number and no
unique filename, the PDF is still rejected as ambiguous.

`ops/recovery/ctb-invoice-review-retry-pdf-73.sh` authorizes the retry of the parked delivery
after deploy (owner-run).

## November ctb-invoices failures (defect 12)

Every invoice in the two looping payloads is current: all 40 from `8a7c56bf`, with line counts
and line sums matching the bytes, and Paramount 5772205 from `2a6e7cbd`. The only exception is
Good Bar Trade `Unknown`, which is held by rule. No data change is needed.

`ops/recovery/ctb-invoice-review-run-evidence.sql` (read-only) lists each open failed
ctb-invoices run with:

- `strict_recovery_run_id`: a later run over byte-identical bytes (same fetcher, sha256 and
  `payload_bytes`) with CANONICALIZED SUCCESS, no FAILED stage and notes only.
- `same_bytes_run_id`: the earliest later notes-only run over the same bytes that is strict or
  published invoices from them.
- `held_notes`: the hold notes on that run, which stay open as known gaps.

On 11 December this gave 344 `8a7c56bf` runs with a strict proof (run `1fd5c256`) and 450
`2a6e7cbd` runs with same-bytes publication (run `ea3366d5`, CANONICALIZED recorded FAILED by
pre-f08a8030 code, Good Bar Trade held). Closing runs is the platform slice's script.

## Parser hit rate

The parser was run over all 52 distinct retained invoice CSV payloads (8 Oct-11 Dec). All 52
parse. 8,496 of 8,496 data rows became lines in 1,709 invoice groups. 5 groups would be held:
Coles and Sophie Drodge (1989 dates), and Dog Street, Garagiste and Good Bar Trade (`Unknown`).
