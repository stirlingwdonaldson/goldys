# Processing-failure prevention: local implementation brief

Authority: [PRD](../../prd.md), [SRS](../../srs.md), [system context](../../system-context.md).
The implementation starts from main `55340c6134a0bd4aa27f42d4a3f0cb4edd365a52`.
The separate investigation checkout retains the original 5 December audit, evidence,
verification and review unchanged. Its proposals are evidence inputs, not new business policy.

## Problem and required result

One unchanged invoice export was attempted 29 times, producing 58 invoice failure events
and nine temporally correlated wrapper events. Six invalid-identity lines remain held;
three independent sibling lines can process. Stocktake membership holds and Lightspeed
coverage qualifications are safety behavior, not defects to suppress. One interrupted
legacy Tanda capture has no exact recovery proof.

Owners need permanent source holds distinguished from bounded transient execution
recovery, immutable occurrence evidence, and an honest execution denominator. Report
readers must retain source qualifications independently of execution completion.

## Decisions and independently verifiable slices

1. **Permanent holds and finite recovery** (no dependencies): one focused delivery
   recovery module owns byte identity, atomic admission, original/attempt correlation,
   classification and completion. Retain existing upload wrappers and per-invoice
   canonical transactions; process retained bytes without a second capture. Persist
   occurrence position, accepted/held line counts and fixed reasons. Changed bytes form
   distinct evidence and never close old incidents.
2. **Exact explicit retry** (depends on slice 1): existing connector permission gates,
   authenticated actor, exact delivery/version and reason authorize one attempt. Ordinary
   manual polling uses automatic admission policy. Authorization retains an audit receipt,
   does not resolve incidents, and never bypasses validation.
3. **Operational accounting** (independent, integrates poll links after slice 1): retain
   observations for CTB scheduled pull, Tanda scheduled pull and CTB SFTP, plus attempts
   for existing four dated projection queues and receipt-evidence queue. Expose bounded
   authorized evidence reads. Separate due slots, attempts, ingestion outcomes and projection
   readiness. Definitions, callback associations and missing admission are qualified by
   observation coverage and an explicit cutoff; no historical configuration is invented.
4. **Recovery procedures** (independent; apply blocked): retain separate source-specific
   gates for invoice identity, stocktake candidate measurements/withdrawal authority and
   original Tanda capture proof. See [recovery gates](../../operations/processing-failure-recovery.md).

Schemas are serialized as V140 delivery recovery and V141 attempt accounting. No source
connector port, identity policy, stocktake publication authority, business permissions or
reporting completeness threshold changes. No frontend or source parser expansion is planned.

The finite engineering policy is original attempt plus at most three automatic retries,
with 1/5/30-minute minimum delays at the next eligible poll, respecting longer explicit
server backoff. The current quarter-hour schedule normally makes these 15/15/30 minutes.
This is not a business SLO. Unknown, policy, schema and authentication failures require
review rather than being presumed transient. Budget consumption occurs at admission and
survives restart. In-flight attempts cannot be taken over by elapsed time or restart;
uncertain interrupted work stays retained and blocked, including ordinary explicit retry.
This deliberately avoids unsafe lease expiry without fencing every canonical write.

## Verification contract

Use PostgreSQL 16/Testcontainers and actual SFTP/importer caller paths with the existing
sanitized two-invoice/nine-line fixture. Prove held six/accepted three, sibling continuation,
immutable raw/failure evidence, unchanged holds after cooldown/restart, distinct corrected
bytes, permission/audit checks, finite delays/exhaustion, concurrent admission and rollback
at the invoice boundary. Simulated interruptions must not reset budgets or admit duplicate
writers. Failed acknowledgement must not rerun successful canonical processing.

Prove projection failure history survives later success, pending generations remain pending,
and a controlled scheduled window distinguishes disabled, admitted, overlap and absent
admission without claiming an exhaustive historical denominator. Preserve report qualifications
and exact-payload incident-resolution restrictions. Synthetic transport/crash tests establish
implementation behavior, not source completeness or live parser hit rates.

Required completion: focused checks, `./gradlew test spotlessCheck`, documentation checker,
fresh-context Sol review, corrections and material correction review, atomic local commits.
Record observed results separately in verification. No production changes, source calls,
replay, issue publication, push, merge or deployment are authorized.
