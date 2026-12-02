# Ingestion reliability — local implementation

Execution contract: [revised prompt](execution-prompt.md). This work authorizes no production operations, retrieval or historical repair. PR294 is merged at base b3c28bd2; it distributes a standalone operator only. Retained production observations identify PR293/V127, dated 2 December; no fresh deployment verification was performed here. All changes below are locally implemented and independently reviewed; the main backend full gate passed. Nothing in this task was published or deployed.

## Defect and prevention matrix

| Boundary | Evidence/classification | Prevention or existing protection | Recovery and remaining limits |
|---|---|---|---|
| Ordinary Lightspeed push raw → parse | Current crash window: ordinary push completed SUCCESS before parsing. Synthetic interruption regression uses existing ingress API. Historical October exception remains unknown. | Explicit processing-required push stays RUNNING until terminal stage; restart exposes RUN_INTERRUPTED. Raw-only Z-report remains capture-only. | Inspect exact retained raw/run/stages. No automatic retry. Reviewed single-raw missing-only recovery preserves existing facts; corrections require separate guarded approval. |
| Failed processing transaction → status | Failed stage previously saved in caller transaction while failure record used a separate transaction; aborted caller can lose stage evidence. | Failed stage, failure record and push completion now commit together separately. Later success cannot erase failure history. | Reconcile canonical facts before retry after unknown outcome. Stage success does not certify asynchronous projection completion. |
| Concurrent run completion/failure | Reproduced race contract: completion can count zero failures before a concurrent failed stage commits, then overwrite PARTIAL with stale SUCCESS. | Per-run row locks serialize lifecycle/counter/raw mutations; recovery enumerates UUIDs in consistent order and rechecks state under lock. | No multi-instance worker lease or automatic resumption; single-instance drain remains the rollout constraint. |
| Legacy sale-item replay | Current code used unrestricted canonical record for older raw, allowing newer facts to be replaced. | Unsafe broad startup replay fails before scanning. Direct legacy backfill holds without writing facts. | Keep legacy flag false; use separately approved exact-raw insert-only recovery. Existing facts are excluded, never corrected implicitly. |
| CTB waste capture → parent publication | Current code accepted short/empty pages against advertised totals; malformed data became empty; conflicting duplicate identities could be receipt-deduplicated silently. Synthetic regressions, not historical diagnosis. | Validate shape, native IDs, explicit stable counts, page occurrences, requested parent and full JSON duplicate agreement before atomic parent write. Raw pages survive a hold. | Ordinary scheduled/manual capture still examines newest60 parents; complete retry uses inventory receipts. Older backlog remains held; broad stock/waste replay is not a safe authorization substitute. |
| CTB waste retry | Existing inventory receipts serialize accepted observation order with facts; tests cover older/equal/unseen-older observations and ties. | Unchanged facts are no-ops; older accepted raw cannot restore previous values. No new retry scheduler. | Reception order is not a vendor revision guarantee. A newly retrieved stale source response cannot be identified solely by its fetch time. Source deletions remain unsupported. |
| Invoice supplier relationship | Existing scoped header with same business fields can retain missing supplier links on fresh valid CSV. Historical population gaps do not prove fresh line-parent creation failure. | Explicit supplier-code CSV observation can create a relationship-only successor on the exact scoped identity. Conflicting known links hold; financial/enrichment fields and valid interval preserved. | Repeated delivery is idempotent. No number-only orphan resolver, historical scan or automatic parent-arrival repair added. Ambiguous legacy associations require qualified preview and separate authority. |
| Stocktake membership | Canonical history is additive; retained capture membership differs. Source replacement/deletion authority remains unproved. | Existing complete-page/conflicting-duplicate validation and visible count-completeness qualification retained. | No membership mutation. Transport completeness does not justify retiring absent facts; zero-value absent members cannot explain a nonzero header residual. |
| Tanda | Held candidate has guarded capture/publication and date-paged rebuild; absent from current main. | Separate acceptance worktree uses complete held candidate, never fragments. Full connector/runner/status tests supplement constituent tests. | Legacy revision/team evidence remains null; ordinary legacy refresh holds. Vendor semantics, rollout pause acceptance, history and payroll gates remain open. |

Classification: current code defects are distinct from historical causes; all injected failures are synthetic. Existing sanitized waste rehearsal cannot prove original reason fidelity. This work uses synthetic non-person reasons and existing fixtures, and does not publish the 270 retained identities or any of the thirteen Lightspeed files.

## Failure contracts and operator examples

Lightspeed: HTTP request → immutable raw run → parse → per-line canonical transaction → processing stage. Projection uses after-commit date enqueue and debounced rebuilding. A crash after raw retention leaves RUNNING, then startup closes it with RUN_INTERRUPTED/PARTIAL. Canonical writes may have partially committed; no full-file atomicity claim is made. Missing-only recovery is safe across partial progress because it never replaces existing keys. Correction requires separate exact-version policy. The status means processing observation, not external source or financial completeness.

CTB: real runner → independent dataset attempts → raw header/detail pages → validated newest60 parent captures → transactional canonical waste batch and inventory receipts → resolved inventory view. A short second page retains both pages, records CONNECTOR_TRUNCATED, writes no facts for that parent and permits another parent to succeed; overall run stays PARTIAL. Corrected fresh capture within the ordinary scope may succeed; earlier run/failure history remains. Polling does not promise historical coverage. A retained older parent needs a separately reviewed bounded recovery design/selection: the current broad replay cannot prove original page/request membership and is not approved here.

Invoice: same exact supplier-qualified CSV plus unchanged amounts can complete a missing supplier relationship once. A conflicting known supplier link yields INVOICE_IDENTITY_WITHHELD and retains raw evidence. Neither a shared number nor later parent arrival alone authorizes linking an orphan.

Operators use existing connector health/status and retained ingestion run/failure/stage evidence. Latest-run health is not a comprehensive unresolved-backlog registry: later unrelated successful delivery can supersede its headline; retain exact failed run/raw IDs when investigating. No new dashboard, failure queue or falsely comprehensive backlog count is introduced.

## Rollout and rollback (not executed)

1. Review and publish separately approved commits through protected main. These main-based slices require no migration. Review the legacy replay flag before deploying: enabling it now intentionally prevents startup rather than running unsafe recovery.
2. Drain in-flight ingestion before a single-instance restart. Startup interruption accounting is not a multi-instance lease protocol; concurrent old/new publishers remain an operational constraint. Do not enable any backfill, recovery or source-capture flags as part of rollout.
3. Confirm ordinary new deliveries expose intermediate/failed state and terminal processing correctly. Validate existing connector status access using authorized accounts. No original historical file is automatically promoted because it exists on disk.
4. Keep held Tanda lineage separate. Its migration/legacy-refresh/vendor gates remain governed by the existing release-readiness decision; acceptance tests do not authorize rollout.
5. Rollback software only after stopping/draining ingestion; retain raw evidence, failure history and any recovery receipts. Reverting lifecycle changes reopens the crash/status defect. Do not run legacy replay on rollback or delete ledger/history. No data compensation is part of this change.

## External evidence and exclusions

Original Lightspeed exception and first waste omission remain unknown. Original-field fidelity across all retained waste/invoice data, stock complete-snapshot authority, Tanda revision/deletion/page coherence, and independent monthly Lightspeed controls remain unproven. No fresh production read is needed for these local fixes. Any future operational baseline must be separately bounded and authorized.

No production query/write, backup access, replay, source retrieval, deployment, push, merge or external message was performed. No financial-completeness, historical-repair or payroll-acceptance claim follows from passing local tests.

Independent static review: [findings and dispositions](independent-review.md). Raw automated reports: [initial quality](quality-initial.txt), [final quality](quality-final.txt), [API edit check](edit-check.txt). The final quality gate remains flagged (32 gating findings across 91 report rows), individually reviewed; no suppression or threshold change.

## Verification

All runs were serialized, offline with one Gradle worker, Java25/Gradle9.5.0 and PostgreSQL16 Testcontainers for integration tests. The local runner supplied an explicit environment with connector scheduling, SFTP and Tanda synchronization disabled, no inherited source credentials/replay flags, and no live LLM model. No production database or source transport was used.

| Run | Discovered tests | Failures / errors / skips | Result |
| --- | ---: | --- | --- |
| Main focused unit | 146 | 0 / 0 / 0 | Passed |
| Main focused PostgreSQL | 103 | 0 / 0 / 0 | Passed |
| Retained sanitized waste parser | 49 | 0 / 0 / 0 | Passed: 270 identities across 89 pages accepted, zero held/rejected; original reasons excluded |
| Unchanged-main selected unit regressions | 73 | 23 / 0 / 0 | Expected failures reproduced; two control cases and 48 architecture checks passed |
| Unchanged-main selected PostgreSQL regressions | 57 | 9 / 0 / 0 | All nine selected defect cases failed as intended; 48 architecture checks passed |
| Main full `spotlessApply test spotlessCheck` | 2306 | 0 / 0 / 8 | Passed in 7m 21s; 2298 executed tests passed |
| Held Tanda focused path | 52 | 0 / 0 / 0 | Passed: three new path cases and 49 architecture checks |

Counts overlap between runs and must not be added. Exact synthetic failing-before cases and full-suite skipped names are in [machine-readable results](regression-results.json). The baseline was a disposable archive of b3c28bd2 with only the selected regressions copied in and the concurrency-service constructor adapted to its old signature. Failures reproduced false SUCCESS after raw persistence, a concurrent status overwrite, incomplete waste publication, unsafe legacy replacement and missing/conflicting supplier links. This establishes current defects, not historical root causes.

The eight main full-suite skips are two live CTB access cases, retained stock capture, retained waste parser, invoice PDF LLM evaluation, full Lightspeed history rehearsal, retained Lightspeed report coverage and live conversational LLM evaluation. The retained sanitized waste parser was explicitly run separately; no original reason-fidelity claim follows. Other skipped runs need source access, historical operation or external services outside this task's authorization.

Independent Sol reviews cover shared lifecycle/race changes, invoice relationship changes, final CTB changes and the separate Tanda full path. Required findings were fixed before the full gate. See [review dispositions](independent-review.md) and [final CTB review](ctb-review.md). The quality report remains flagged with 32 gates; no suppression, test weakening or clean quality-gate claim. Documentation checks passed 786 local link targets, 19 source hashes, 217 requirement dispositions, 18 skills and 32 installed hashes; `git diff --check` passed. These static checks do not certify host registration, link anchors or workflow behaviour.

## Local commit and release groups

Main-based branch: `codex/ingestion-reliability`, worktree `/tmp/goldys-ingestion-reliability`, base b3c28bd2.

- `5e583dd5`: required push lifecycle, failure durability/redaction, per-run serialization and unsafe legacy replay hold, with regressions.
- `0bcdaa4c`: strict complete CTB waste parent capture and parser diagnostics, with regressions.
- `ed4acefb`: exact qualified invoice supplier-link completion and conflict hold, with regressions.
- Documentation commit follows these slices and records their evidence and operating limits.

The CTB and invoice production changes have independent domain scope. Their current acceptance tests were verified on the combined branch; splitting/cherry-picking releases requires running the target branch's checks. The lifecycle and Lightspeed changes are one cohesive group. No migrations or frontend changes are included.

The Tanda test-only extension remains on `codex/tanda-ingestion-acceptance` in `/tmp/goldys-tanda-ingestion-acceptance`, based on the intact held candidate a9ec4e63. It is not a main-based implementation or release authorization. Its separate acceptance document records final test results and the unchanged deployment holds.

No CI verification was requested or observed for these local commits. Production, live/vendor semantics, original-field fidelity and frontend checks were not performed; frontend code is unchanged.
