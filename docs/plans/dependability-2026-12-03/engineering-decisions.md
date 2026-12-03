# Engineering boundaries

These are implementation invariants, not business policy.

CTB revenue receipts preserve raw page IDs, observed native row identity and exact decimal contributions, including filtered-out observations. A receipt proves membership in that local capture, not upstream population completeness. Local capture order can reject retained historical replay; it cannot establish upstream revision, withdrawal or completeness semantics. Empty or absent rows must never manufacture zero or withdraw existing facts. Existing canonical facts without a new receipt require an explicit ordering safeguard.

Receipt projection work belongs in the same transaction as canonical receipt evidence so rollback cannot enqueue phantom work. A committed request survives a refresh failure or restart. Receipt refresh and generation acknowledgement use separate transactions: the three materialized views commit together first, then the queue acknowledges. An interruption in between retains pending work and requires a repeat refresh. Completion acknowledges only the generation selected for that refresh; newer committed requests remain pending. Projection completion time is never source coverage/capture freshness. A database outage can prevent recording failure diagnostics but must leave already committed work pending.

Safe ingestion diagnostics discard uncontrolled exception messages, causes and serialized traces rather than trying to recognize every secret. Retain safe classification, run identifiers, static operator guidance and message-free stack locations. Historical append-only evidence is not rewritten. This change does not prove all unrelated application logging is free of secrets.

CTB first-use adoption after V131: equal existing gross/GST/net totals can establish a new observed membership baseline, and genuinely new dates can publish. Changed or missing legacy dates without manifests remain held for source-evidenced adoption/recovery. Subsequent loss or reassignment of accepted native IDs holds the whole capture, including when the old date remains populated. This prevents implicit withdrawal while source absence semantics are unknown; it does not retrospectively certify legacy population completeness. No repair or adoption operation has been authorized.

Report issuance identity is the existing complete report range (`from`, `to`), matching
history and correction validation. A transaction-scoped advisory lock serializes
different drafts of that range before checking for an original. Retrying the same
issued draft remains idempotent; any other draft requires explicit prior linkage
and a reason. Definition/calculation versions remain retained evidence, not an
escape from correction linkage for the same range.

Retained failure scopes are diagnostics, not a verified missing population. Fixed
dataset keys, dates, native parent IDs and UUID references can survive redaction;
uncontrolled source messages and exception causes cannot. Historical rows without
that typed evidence remain explicitly unverified.

The dated retry initial-delay property defaults to zero, preserving the original
startup behaviour. Tests set one hour, verify actual registered delays, then cancel
the five scheduled retries before exercising controlled interleavings. The retry
interval remains two seconds.
