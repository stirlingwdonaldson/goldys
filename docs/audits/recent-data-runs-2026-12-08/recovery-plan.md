# Recovery continuation — 8 December 2026

## Refreshed evidence and scope

Production metadata was refreshed at 13:01 and 13:02 AEDT using PostgreSQL
repeatable-read READ ONLY transactions, default read-only on, 30-second statement,
1-second lock and 15-second idle timeouts. No source requests, source payload
exports, credentials/environment reads, production writes or Compose operations
were performed. [Snapshot](recovery-refresh.json), [queries](recovery-refresh.sql),
[parent/page controls](recovery-controls.json), [control queries](recovery-controls.sql).
Run these SQL files only through the guarded read-only audit helper/session; their
transaction declarations do not themselves configure connection-level timeouts.

Git fetch and PR inspection confirmed a clean `codex/recent-data-run-failures` at
`5c882c98`, main `fb93f3e5`, and no PR for this fix. Latest recorded runtime remains
`554cc163f16d4c5690ed944566839801d93fc88d`, observed 7 December 21:07 AEDT.
Both runtime revision and main have tree `d7ef483acb7d8ba3320db47660ff4df13efa72b9`.
This is recorded build evidence, not a fresh process binary attestation. The code
fix remains local; recovery is not complete. This continuation changes evidence/docs only.

- Latest CTB pull remains `ce190dc9-4b39-403e-ac63-8151f267dbcd`, PARTIAL.
  Latest link versions remain 7 December; 1,213 current facts include 683 legacy
  negative identities. The historical 200/710 page is still insufficient for recovery.
- Same run has 29 held COUNT parents/87 pages, six published COUNT parents and
  60 published WASTE parents. Exact fresh capture IDs, manifests, header raw IDs,
  ordered page IDs/hashes/lengths are frozen in the control file. They protect
  14,327 prior members, dated 9 June–1 December. These are investigation allowlists,
  not approval to publish; the older 5 December runbook allowlist is distinct.
  Earlier measured 695 missing/86 added identities and $507 missing recorded value
  were not recomputed in this metadata refresh. Full-field/date parser coverage and
  source withdrawal authority remain unproven.
- Held invoice delivery `e96a3d9d-df7f-419a-a151-3f726f9d77f8` is HELD, version 1,
  attempt_count/automatic_retries 0. Queue correlation raw
  `29fa734c-80dd-4493-9151-2c472d0fd91e` / run
  `ea3366d5-3591-4009-98fc-083c27c1a05a` differs from the original reproduced raw;
  preserve both histories. Sibling logical parent `35b05979-bd59-38e6-8400-e3e66c807332`
  retains three current lines/$587.99. Aggregate parity alone is not full-version parity.
- Tanda remains disabled in latest schedule evidence: 430 roster and 220 worked facts,
  last recorded 2 December, zero modern capture receipts. OpenTable last ran 2 December.
- All 11,510 sale lines for 1–7 December match a resolved canonical-version row's
  quantity/amount; all lack receipt numbers. This directional check does not detect
  extra orphan resolved rows. Payment amount/tip/count totals match per date. No
  pending sale-item/payment/deleted-sale or receipt projection generations observed.
- Retained report registry has **zero snapshots and zero issues**. No registered
  issue therefore needs correction at this snapshot. Exports, external distributions
  and reports predating the registry remain unknown; no claim of absent impact.

## Bounded approval sequence

Approvals are separate. None is granted by this packet or the handoff. Refresh state
again before each operation; stop for changed branch, unexpected runtime/migrations,
active overlapping runs, changed allowlists, unresolved source proof or failed checks.

### A — publish the reviewed prevention fix

Request approval to push `codex/recent-data-run-failures` containing `5c882c98` plus
this reviewed evidence-only continuation, and open a PR into protected main. Proposed
title: **Accept CTB unlinked observations without creating canonical link identities**.
Describe complete-pagination accounting, positive-only canonical links, preserved product
mapping, immutable legacy negatives and the independent remaining recovery blockers.
No force-push. Attach the PR and observe every required CI check. Local evidence is
2,728 passed/eight opt-in skips, followed by 145 affected tests passed; those are the
prior recorded runs, not new execution in this continuation.

Request merge approval for the exact reviewed PR/head only after CI and mergeability
are observed. Re-review/retest any intervening code change. Merge through GitHub;
never merge locally or write main directly.

### B — deploy the exact merged release

After A, prepare the exact merge-SHA release directory, image identities and command
list for separate deployment approval. Use the isolated-release workflow in
[data-correctness release](../../operations/data-correctness-release-2026-10-16.md),
adapted to current migration head; its historical expected version 82 is **not** a
current preflight value. This fix adds no migrations, flags or frontend changes.
Verify current Flyway checksums and actual image/build provenance read-only first.

Approval must explicitly cover `goldys-prod` backend maintenance/replacement,
normal startup projection rebuilding, backup/restore rehearsal as needed by the
release workflow, webhook retry/retention arrangements, and pausing/resuming the
previous CTB/SFTP schedules. Keep sidecars/database/volumes unchanged. Preserve old
image identity and history; never roll back data by deleting canonical/raw records.
No source pull is implicit in deployment approval. Keep source jobs paused through
validation; Tanda sync and publication remain disabled for this release. Recheck the
current overlay rather than assuming the old maintenance overlay disables Tanda.
Do not print or copy real configuration; the approved operator path consumes it.

Post-deploy gates: exact approved build observed, health/startup projection completion,
no new unexpected processing failures, unchanged protected invoice/stocktake controls,
and current reporting qualifications. Healthy processes do not establish data recovery.
The exact executable deployment packet is pending merged SHA and current preflight;
this is not a ready-to-run deployment authorization request.

### C — one ordinary CTB refresh after verified deployment

Request separate approval for **one full CTB connector run**, authenticated existing
`POST /api/connectors/CTB/run`, using its normal watermark. It also refreshes revenue,
product sales, raw invoices, reference data, stocks, stocktakes, wastage and recipes;
there is no link-only public control established here. Confirm no overlapping run.
Do not substitute replay of raw `7540927b-5b69-4821-9413-9c108e408e1c`.

Retain the resulting run/raw IDs, hashes, advertised total and page populations.
Require all pages, unchanged advertised totals within capture, accepted duplicate/
identity checks and terminal completeness. The new total may differ from historical
710; never force it to 710. Only positive link identities publish, negatives count
as observations and can map nonblank stock codes; none creates durable negative links.
Verify published positive facts/raw lineage and resolved recipe matching, preserved
legacy negative rows and unrelated held-parent/sibling controls. Existing stocktake
holds can legitimately leave the overall run PARTIAL. Preserve historical failures.
Do not claim that this recovers the unseen historical 510 observations: it establishes
only a new complete observation. Report the exact positive/unlinked populations.

### D — stocktake authority and rehearsal, before any apply proposal

Use the 29 fixed captures in `recovery-controls.json` (run above), not all current
HELD captures. Obtain explicit authorization for bounded retained-byte parser
inspection in place and, separately if needed, owner/vendor source evidence collection
for those exact parents. Export sanitized controls only. Measure all 87 pages and
compare every field, duplicate occurrence, native identity, header date and old/new
business date. Existing metadata does not supply this parser rehearsal.

Require source correction/withdrawal authority for each of the 695 missing members,
including the $507 recorded value, and confirm additions/changed retained quantities,
unit costs and line values. A later timestamp or complete pagination does not grant
withdrawal authority. No guard removal or current apply endpoint can override these
membership holds. Once evidence exists, implement only the supported bounded policy,
with PostgreSQL 16 regression coverage for atomic failure, exact changes, stale capture
rejection, repeated apply no-op and unchanged unrelated COUNT/WASTE/revenue controls.
Obtain independent review and a new exact apply approval. No production apply is
currently ready for approval.

### E — invoice source correction, before any retry/import proposal

Request owner-supplied trustworthy supplier-qualified invoice number/date and exact
six-line correspondence for occurrence one of digest
`2a6e7cbdec051401ce97b5e087374c4b1198f877a962ae0ed5b61c7f9fb94194`.
If obtaining it requires source access, approve that bounded retrieval separately.
No automatic external communication is authorized. Check supplier code, outlet,
duplicate lines, units, signs, quantities, amounts and source dates; leave unknowns
missing. Neither sibling number nor amount similarity establishes the held identity.

Before proposing import, preserve full sibling/header/line/enrichment/version controls,
relate original and queue raw IDs by verified digest/occurrence, rehearse corrected
bytes as distinct evidence, and demonstrate atomicity/idempotency/stale rejection.
Do not retry unchanged bytes or use version-1 retry authorization to bypass identity.
Retain immutable original failure history. Changed bytes cannot use identical-byte
automatic incident closure; any closure mechanism needs separate supported proof/review.
No production correction/import is ready for approval.

### F — Tanda fresh capture and legacy incident are separate

Do not replay the interrupted 44 pages or manufacture V128 receipts. Request a
separate, bounded fresh raw capture only after its exact history window, location,
request budget and capture-only configuration are established and approved. Keep
scheduling disabled and explicitly disable publication (default is true); manual
capture alone is not a read-only action. Token handling stays within the existing
operator path. No credential extraction.

Validate original modern capture-start generation, ordered endpoints/pages, terminal
proof, native shift/schedule/team IDs, dates, source revisions and per-fact raw lineage.
Compare all 650 legacy facts and any newer observations. Legacy null revisions/native
IDs are a hard hold, including unchanged matches; a fresh capture may therefore
still be unpublishable. Restoration may require a separately evidenced identity/
ordering migration, tests and independent review; none is designed or authorized yet.
Retain the old interrupted run as recovery unknown unless its own population can be
proved. No schedule enablement, legacy bootstrap or production publication is ready.

### G — Lightspeed evidence, without financial replay

Request a bounded owner-assisted verified receipt-line/scope export for site 96181,
1–7 December, with native merchandise-line identity, sale-closed date, receipt group
and source scope/termination proof. No payment join, inferred ID prefix or name match.
Inspect it before proposing ingestion. Conflicting receipt groups remain qualified;
existing financial totals are controls, not evidence of receipt completeness.
Existing mapping imports always retain RECEIPT_EVIDENCE_UNVERIFIED; a verified export
alone does not install a qualification-clearance path. No merchandise-line-to-SaleID
bridge is currently verified. Transaction-specific costing/completeness stays withheld
until that separate contract is evidenced and implemented. See the
[separate-feeds contract](../../operations/lightspeed-separated-feeds.md).
Any subsequent apply needs exact manifest/counts, identity correspondence, source
qualification, regression/rehearsal and separate authorization. No financial replay.

### H — OpenTable owner-assisted refresh

Request approval for one **Recent and upcoming** sync through Data health → OpenTable
→ Sync OpenTable, with owner sign-in/challenge handling. This authorizes source access
and normal guarded publication, not a read-only inspection. The implemented scope is
60 days back/18 months forward reservations, 120 days reviews, and full menu metadata.
Record actual requested bounds at execution; do not choose Full history.

Verify new run/raw IDs, window splitting/termination, review totals/pages, accepted
canonical versions and resolved reads; raw-only menu records are expected. Distinguish
raw acquisition time from unchanged canonical version time. Saturated parent windows
can remain qualified even after complete child windows land. Preserve guest/customer
privacy; do not export payloads for the evidence packet.

## Reconciliation and report impact after every authorized recovery

Capture exact before/after identities, values, dates, raw/version lineage and unrelated
controls. Check projection generations **and** resolved identity/amount parity, then
semantic missingness/qualifications and applicable read permissions. Existing failures
remain immutable evidence. An unexpected result stops further recovery; committed
correction uses a new reviewed history-preserving successor, not destructive rollback.

Stocktake impact starts with dates 9 June–1 December, including boundary-dependent
report periods; no $507 weekly adjustment is inferred. Invoice period is unknown until
its date is verified. Labour impacts at least freshness after 2 December and any periods
changed by verified evidence. Receipt limitations cover 1–7 December; link costing and
OpenTable ranges depend on the newly accepted observations. Current weekly-report
scope excludes labour, so do not invent a labour-driven weekly-report adjustment.

Ask the owner for dates/versions of distributed weekly exports, dashboards or operational
reports outside the empty retained registry. Compare verified corrected data against
those exact outputs; preserve issued values/qualifications and create linked correction
versions where supported. Registered-report count must be rechecked after recovery.
The owner answered that external report distribution is unknown; keep its impact
unverified. Historical completeness also remains unverified.

## Verification status

Prior code prevention tests/review: [verification](verification.md). No new code fix
is justified without the missing source authority; no new backend/frontend tests
were added or rerun for this evidence-only continuation. Documentation/static checks (`python3 ops/agents/check.py`) passed: 1,162 local
links, 19 source hashes, 217 requirement dispositions, 19 skills and 32 installed
hashes. `git diff --check` passed. Evidence assertions verified read-only settings,
29 distinct captures, 87 unique contiguous ordered pages with hashes/positive lengths,
14,327 protected members, 11,510 sale-line controls, seven matching payment dates and
zero report issues/snapshots.

A fresh-context code reviewer followed `docs/agents.md` and the code-reviewer persona
and approved this continuation with no Critical or Required findings. They checked
JSON/SQL consistency and approval/source/reporting boundaries; they did not execute
tests, access production or sources, attest binaries, inspect external reports or
review the prior code commit again.

PR, CI, merge, deployment, source pulls and production recovery remain unperformed.
No item is closed because a connector is green.
