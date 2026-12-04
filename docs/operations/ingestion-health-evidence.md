# Ingestion health evidence and bounded resolution

Connector health separates the latest execution outcome, coverage qualifications, unresolved
retained incidents and held SFTP deliveries. A successful canonicalization with only
`SALE_ITEM_METADATA_UNOBSERVED` or `RECEIPT_EVIDENCE_UNVERIFIED` is successful processing with
coverage notes. The original run status, failure rows, raw bytes and stage evidence are unchanged.
A later success does not clear historical incidents. Historical failure pagination still lists
all retained attempts, including qualified and recovered runs; it is not a missing-invoice count.

Receipt scope evidence is linked to its parent raw import. V138 recovers explicit parent IDs from
bounded existing scope JSON; malformed/unmatched evidence is left unlinked, never guessed. New
imports record the link directly. Scope records remain available through run details, rather than
appearing as separate connectors. Coverage and timezone safeguards remain in place.

For CTB CSVs, repeated failed attempts at identical bytes are represented once in health. SFTP
holds distinguish different payloads at a reused path. A later same-path successful processing of
identical bytes supplies recovery evidence; a no-work or deferred poll does not. Poll details
separate acquisition, processing and deferred counters. Older polls lack separate processing and
deferral counters; these remain null and display “Not recorded”. New polls initialize measured counts to zero.

## Review and resolution

`GET /api/connectors/runs/{runId}` requires connectors READ. It returns the original outcome,
safe classified reasons, processing stages, up to 100 raw references/digests, companion links and
any explicit recovery link. It does not return payload bytes, credentials or arbitrary historical
exception messages. Data health and retained history link to this exact run in the Logs sheet.
Missing stages or diagnostics cannot establish the root cause of an old failure.

`POST /api/connectors/runs/{failedRunId}/resolution` accepts
`{"recoveryRunId":"<uuid>"}`. Only `ALL × OWNER` receives the new
`ingestion.incident-resolution` WRITE permission. The endpoint does not retry or publish data.
It records an immutable actor/time/run/raw evidence link only after verifying:

- Distinct runs for the same source and connector, each containing exactly one raw payload.
- Byte-for-byte identical payloads and matching fetcher identity, with a later completed processing-success run (coverage-only qualifications are allowed).
- An original processing failure, no unrelated original failure types, no processing failures on recovery,
  and successful recovery evidence for every originally failed processing stage.
- Successful canonicalization or enrichment, rather than raw acquisition alone.

This deliberately cannot dismiss fetch/auth/interruption incidents, multi-payload captures,
partially successful recoveries, or corrections whose bytes/identity changed. They remain pending
until a source-specific proof can establish the affected population. Resolving one run does not
blanket-resolve other incidents. Original outcomes are never edited by resolution.

## Evidence limits, 4 December 2026

The task's supplied read-only production diagnosis used commit `0587fb82`; refreshing origin/main
found no newer merged change. Production was not queried, replayed or modified during this fix.
Image tags alone are not deployment revision evidence: the supplied diagnosis found disagreement
between the image tag and OCI revision label.

The diagnosis reports 14 Lightspeed sale-item parse failures on 28 October–2 November Melbourne
time with no retained stack traces or successful canonicalization on those runs. Repository
fixtures in `backend/src/test/resources/fixtures/lightspeed/separated-feeds/` establish a separately
validated 26 October–1 November sample, not the contents or cause of each failed production run.
Their validation notes describe duplicate receipt observations, ambiguous transaction groups and
unverified completeness. They do not prove that a particular historical parser exception was caused
by any one of those conditions. Root cause and affected population for the 14 runs remain unknown;
no automatic replay is authorized or performed.

The supplied diagnosis reports 39 metadata-qualified runs, latest receipt absence on 2,165 lines
and staff absence on zero lines. Those are coverage observations, not 39 processing incidents.
Similarly, paired mapping/scope (39 + 39) and sales-feed/scope (4 + 4) records are paired evidence,
not independent failing connectors.

The supplied CTB diagnosis reports 1,291 partial attempts across two CSV payloads, Paramount
`5772205` present for $646.78, and invoice 1 of 2 still held for Good Bar Trade's `Unknown` identity.
The importer continues to later invoices. Existing `InvoiceGapRecoveryService` addresses PDF line
gaps for established invoice identities; it cannot determine this held identity. The exact run
sheet exposes the held position/reason, delivery reference and digest for bounded review. No alias
from `Unknown` to `INV102334` is permitted on amount equality. Obtain source correction/identity
evidence before proposing an application; production application needs separate explicit approval.
See the [invoice recovery procedure](ingestion-recovery-2026-11-25.md).

CTB revenue's 60 historical failures, and interrupted CTB detail/OpenTable/Tanda runs, remain
unverified incidents despite later successes. A deployment with no recorded failures after only
one SFTP poll is not verification of the other connector paths. This fix repairs presentation and
review support, not historical business data.
