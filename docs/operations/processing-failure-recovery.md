# Recovery gates for the 5 December processing failures

This is a review procedure, not authority to replay, change configuration, contact
sources, close incidents or write production data. Preparation uses existing sanitized
metadata and regression fixtures only. Production access and each proposed apply need
separate explicit authorization. Never extract retained source payloads, read real
environment files or copy credentials to assemble this packet.

The [PRD](../prd.md), [SRS](../srs.md), [source-access contract](../connectors/source-access.md),
[identity rules](../connectors/matching-and-identity.md) and
[bounded-resolution decision](../decisions/2026-12-04-ingestion-evidence-resolution.md)
govern recovery. Preserve missing-data and amount-basis qualifications throughout.

## Evidence baseline and prevention

The original evidence remains in the separate investigation checkout at
`/home/stiring/.codex/worktrees/failure-investigation-dec5/goldys/docs/audits/processing-failures-2026-12-05`.
Use its `README.md`, `remediation-draft.md`, `verification.md`, `review.md`, sanitized
`detail-evidence.json`, `remaining-evidence.json` and `inventory-metadata.json` as a
fixed historical baseline; do not edit them. Its window ends at
2026-12-05T09:57:47Z. Later collected mutable statuses are observations at collection,
not reconstructed statuses at that cutoff. This document was checked against main
revision `55340c6134a0bd4aa27f42d4a3f0cb4edd365a52`; later local implementation must be
verified separately and does not change the historical verdict.

Stopping automatic unchanged-byte permanent retries is prevention. Finite transient
retry budgets and improved attempt accounting are also prevention. None establishes
invoice identity, stocktake withdrawal authority or recovery of a legacy Tanda
population. Passing fixture tests, deployed safeguards and subsequent successful
runs do not close any of these three incidents.

## Common review packet and stop conditions

For each incident, retain a separate packet with original run/raw/capture IDs,
digests, delivery references, affected occurrence or parent IDs, build identity,
source qualifications and evidence gaps. Record proposed bounded changes and exact
expected counts, identities, dates, amounts, units and raw/version lineage. Capture
before/after controls for unrelated accepted records as well as affected records.
Keep source facts, inferred relationships and business approvals distinguishable.

A proposed apply must demonstrate in an isolated PostgreSQL 16 rehearsal: atomicity
at the existing publication boundary, immutable historical evidence, repeat-application
idempotency, failure/rollback behavior and rejection of stale observations after a
newer publication. Rollback means preserving prior state on failed publication; a
committed change needs a separately reviewed history-preserving correction, never
canonical deletion or editing an applied migration.

Stop when identity, page membership, native revisions, absence authority or expected
controls cannot be established. Record the precise missing proof rather than choosing
an inferred value. Preview success establishes only what its verified inputs support;
it grants no publication or completeness authority. Do not batch unrelated incidents
into one approval or use broad replay/startup flags as a substitute for a bounded plan.

## I1 — exact held invoice occurrence

The observed CSV digest is
`2a6e7cbdec051401ce97b5e087374c4b1198f877a962ae0ed5b61c7f9fb94194`;
the reproduced raw record is `d443d727-fd6d-45ea-8dd0-76d5a400587e`.
It parsed as two invoices/nine lines: position one/six lines was held by the
placeholder identity guard; the independent position two/three lines could proceed.
There were 29 attempts of these bytes in the window, not 29 distinct invoice incidents.
The probe did not verify current database parity of the accepted sibling.

1. Bind the review to that digest and occurrence position, retaining all original
   attempts and failures. Establish the supplier-qualified invoice number and source
   date independently from trustworthy source evidence. `Unknown`, filename digits,
   export position, similar amounts and an old date cannot supply identity. Check
   supplier code versus unverified name fallback, outlet/document context and legacy
   parent ambiguity under the existing identity rules.
2. Require an exact six-line correspondence, including duplicate occurrence controls,
   source quantities, amounts, signs, units and header context. Preserve missing
   values; do not invent dates, balance amounts, merge suppliers, authorize omitted-line
   deletion or turn on complete-snapshot policy. Current metadata/fixtures do not
   establish the missing identity: recovery remains blocked on that proof.
3. Rehearse only a reviewed, bounded correction/import path that retains original raw
   lineage. Check all three accepted sibling lines and their parent/enrichment/version
   controls before and after; they must remain unchanged. Demonstrate that repeating
   the correction adds no business versions and older evidence cannot overwrite newer facts.
4. A changed file is a new evidence population. Explicitly relate its proven corrected
   occurrence to the original hold; changed bytes or another successful invoice cannot
   silently resolve it. The existing automatic bounded incident resolution requires a
   single payload, identical bytes and every originally failed stage recovered. It
   cannot certify this changed-identity repair; keep it open unless a separately reviewed,
   supported closure mechanism records exact recovery proof.

The [25 November procedure](ingestion-recovery-2026-11-25.md) documents existing
invoice retry behavior. The new local delivery policy separates ordinary Run now admission from exact,
one-shot retry authorization. Run now does not bypass a durable hold or retry budget.
Do not retry unchanged bytes merely to seek success. Explicit authorization does
not bypass validation or make the placeholder safe.

### Local exact retry authorization

The local API exposes `GET /api/connectors/sftp-deliveries?page=0` under the existing
`connectors` READ permission. It returns bounded delivery evidence without payload
bytes. Review the exact delivery ID, digest, state, version and original run/raw
correlation. `GET /api/connectors/sftp-deliveries/{deliveryId}` uses the same READ
permission to inspect bounded attempt, occurrence-hold and retry-authorization
history; honor each truncation flag rather than treating a bounded list as complete.
No title or product role implies permission.

`POST /api/connectors/sftp-deliveries/{deliveryId}/retry` requires `connectors` WRITE,
the normal authenticated session/CSRF protection and a body containing the exact
`expectedVersion` and nonblank `reason`. The authenticated actor UUID is supplied
by the server. This authorizes one later ordinary-poll admission; it performs no
synchronous download or source request. Core admission records the authorization
and retains original attempt/failure history. Only HELD, EXHAUSTED and DEFERRED deliveries can receive authorization; ACK_PENDING
continues under ordinary admission. A stale version, completed delivery, active processing
or uncertain acknowledgement claim must be rejected; obtain fresh evidence instead
of reopening a possibly running attempt. Concurrent/repeated authorizations must
not multiply the one-shot allowance. Source/canonical guards remain binding.

These endpoints are local implementation, not a production activation claim. Exact
retry permission does not establish recovery or authorize incident closure.

## I2 — the 29 held stocktake parents

Use only the 29 COUNT captures enumerated in `remaining-evidence.json` and
`inventory-metadata.json` for run `2f8af6ee-a2b8-4fe3-a551-2aeca11f4ec8`.
Those exact capture UUIDs, native parent IDs, manifest hashes, header raw IDs and
ordered page UUIDs are the allowlist; do not select every HELD capture dynamically.
They retain 87 pages and protect 14,327 prior members. That number is not the count
missing, moved or rejected in the candidate. Supported negative native IDs are not
an identity defect and must not be filtered out.

1. Assemble one row per allowlisted parent from existing metadata: original header
   identity/date, capture/manifest identity, ordered page ordinals, raw hashes and
   lengths, advertised totals and prior-member controls. Reconcile exactly 29 parents
   and 87 pages. Do not reconstruct page membership from adjacent timestamps.
2. Before proposing publication, require measured retained-source parser coverage,
   complete ordered page populations and a per-parent native-ID comparison separating
   unchanged, added, corrected, missing and moved-date members. Compare full fields
   and both old/new dates. Existing fixtures exercise guards; they do not supply the
   unmeasured live candidate membership or parser hit rate. No payload extraction or
   new source calls are authorized here, so missing measurements remain explicit gates.
3. Obtain independent source identity/date evidence for moved members. Missing members
   need explicit verified withdrawal/replacement authority and a supported publication
   policy; page termination, later capture time or a human desire to clear a hold is
   insufficient. No such authority is established by this investigation. Preserve the
   complete prior parent atomically while any gate is open, including otherwise valid
   corrections in that held parent.
4. The existing [retained inventory recovery preview](ctb-inventory-capture-recovery.md)
   reconstructs one exact capture and verifies its manifest within bounded limits.
   Its preview is read-only but loads retained bytes internally; invoking it is outside
   this metadata-only preparation. It cannot apply an integrity/order/membership hold.
   Even a valid preview or `retryable` result is subject to current publication guards.
   Do not use the apply endpoint to attempt to override these 29 membership holds.
5. A future separately approved solution must prove full-parent preservation on failure,
   exact reviewed changes on success, newer-observation protection and unchanged unrelated
   COUNT/WASTE parents and published revenue. Record each parent outcome separately;
   unrelated successful parents or the published revenue capture cannot close these holds.

## I3 — interrupted legacy Tanda capture

Run `03ee2740-99cf-4fe0-9068-ce826c6bb512` began on 1 December at 14:15 AEDT.
It retained 44 pages and was marked PARTIAL with `RUN_INTERRUPTED` at restart.
The original runtime, interruption cause and exact affected business population are
unknown. The investigation found no modern labour capture receipt for this run.
Current-container sync/publication were disabled; historical flag state is unverified.

1. Use existing metadata to establish the original requested window, source/location
   binding, request parameters, ordered endpoint/page membership, terminal-page proof,
   raw hashes and capture-start/generation provenance. List unavailable fields explicitly.
   Forty-four pages alone prove neither completion nor a coherent capture.
2. Require native schedule/shift identities, per-fact raw lineage, source revisions,
   native teams and dates, plus an exact comparison with previously published facts
   and any newer observations. Repeated pay-period envelopes are not independent shifts.
   Later successful refreshes do not prove recovery of this run's exact population.
3. Follow the [Tanda capture contract](../connectors/tanda.md): legacy pages without an
   original capture-start receipt cannot be relabelled into a new ordered capture.
   Do not fabricate V128 receipts/generations, infer order from fetch time or bootstrap
   legacy facts by unchanged replay. Missing receipts and revision evidence are hard
   recovery limits, not fields to fill during an apply.
4. If exact proof is unavailable, retain status as recovery unknown/blocked. Any future
   fresh capture is distinct evidence and needs separate source-access/operational
   authorization; it cannot retroactively establish the interrupted population.
   Absence never authorizes withdrawal. Do not enable scheduling/publication or invoke
   compensation as a generic repair. Compensation has its own exact-ID and successor
   proof requirements and separate production approval.

## Closure and reporting

Record prevention verification separately from actual data recovery. For an authorized
future recovery, retain reviewed plan hashes/IDs, actor/reason, exact applied population,
terminal stage outcomes, unchanged sibling controls and canonical/raw lineage. Verify
resolved projections and semantic qualifications separately from canonical publication.
A cleared pending projection or green connector is not source-completeness evidence.

Identify affected report periods and any issued versions from authorized evidence.
Impact remains unquantified in the investigation; do not assert reports were wrong or
unaffected. Preserve previously issued results and qualifications; any required correction
creates a new issued version linked to its predecessor. Other invoice amount-basis,
PDF-only-line and Lightspeed receipt/metadata qualifications remain independent.

Local documentation verification is `python3 ops/agents/check.py`. This procedure
contains no production SQL or execution commands. No source access, production preview,
replay, configuration change, report reconciliation or operational recovery was performed
in preparing it. The invoice identity, stocktake candidate measurements/withdrawal
authority and legacy Tanda capture proof remain the material open risks.
