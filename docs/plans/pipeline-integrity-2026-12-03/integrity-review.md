# Independent integrity review

**Verdict: APPROVE for the reviewed scope, subject to root's combined verification.**

Reviewed target: `/tmp/goldys-pipeline/integrity`, `1307122d..0a0bdf26`. This is a fresh independent read-only code review; only this review artifact was written. No Critical or Required defects established.

## Findings

No actionable blocking findings in the reviewed diff.

Optional — `backend/src/test/java/com/goldys/platform/application/TrustServiceIntegrationTest.java:90`: the projection-lag regression updates the disposable total directly rather than recording newer canonical observations or changing a rule without projection. It proves the important persisted-value read but does not independently exercise the actual lag trigger or persisted threshold versus newer rule metadata. Add a test that retains a tolerance-selected row, changes current source evidence and/or policy with projection intentionally withheld, and asserts the old persisted amount/source/threshold plus the separately newer evidence. The implementation's tolerance branch already uses persisted source/threshold, so this is a coverage improvement, not an established behavior defect.

## Original triggers and boundaries

- **2:** Broad sale-item replay is already withheld at the supplied base; `LightspeedSaleItemReplayRunner` rejects before scanning and `LightspeedSaleItemIngestService.backfill` emits held failure. Exact-raw recovery uses `recordMissing`, which locks identity and refuses an existing key. A/B repeated replay does not create revisions through these supported recovery paths. The disposition correctly does not claim general ordered replay exists.
- **3:** Prior-date event is published within the correcting transaction, before supersession; listener handles AFTER_COMMIT. Incoming date still comes from the normal `record` wrapper. The committed CSV regression flushes pending dates and compares incremental projection with full rebuild while retaining two canonical versions.
- **6/13:** Daily full rebuild no longer bulk-deletes shared exceptions. It includes existing daily exception dates for stale cleanup and retains continuing first-open rows. Product rebuild maps existing exceptions by date/product, removes retained conflicts from the stale set, updates their status, and deletes only remaining scoped rows. Product resolver remains unchanged, including its independent tolerance behavior.
- **10:** Daily unsupported field keys fail before persistence. Product keys intentionally remain product-specific or `*`, matching its projector. Inventory date and labour date/department checks run after the existing mutation permission check and before supersession/save. Evidence-backed zero is not rejected as absent. No override-only observation policy was introduced.
- **11:** Exact agreement, priority-backed tolerance, override and outside-tolerance conflict rules are distinguished. Range checks cover max minus min over all sources independently for gross/net/GST. Mixed unknown/known fails agreement; all-unknown retains null. Within tolerance, manual/custom/absent/ineligible priority holds. Priority chooses a present source's unchanged bundle, independent of incoming source order. Product semantics are separate.
- **11 threshold/API:** numeric(14,4), nonnegative checks, updatable=false rule field, application precision/scale validation, new-rule default .01 and old-client omission preserving the prior effective threshold agree with the documented contract. Both new columns are nullable for existing rows; new Flyway migrations do not rewrite raw/canonical evidence. Threshold is daily-only.
- **11 provenance/notices:** actual amount comes from the resolved semantic query; tolerance source and threshold come from persisted resolution state. Base sales notices identify dates/source/threshold and preserved source amounts. Ratio, difference and department-derived paths now collect operand notices and deduplicate them without changing their arithmetic. The sales tool uses the metric query boundary. End-to-end frontend/export retention remains root's integrated verification responsibility.
- **15:** Reviewed ordinary daily/product/sale-item/reservation writer inputs and construction: recording time is used for both axes; source business dates or reservation occurrence are separate fields and do not independently establish a source revision-effective instant. Deferral is justified; no fabricated timestamp fix is warranted. Receipt observation-time semantics were not changed.
- **16:** V129 blocks stage UPDATE/DELETE while allowing repeated INSERT observations; application stage paths append. BitemporalEntity permits only one monotonic supersession through its method, and immutable mapped provenance fields are updatable=false. This is appropriately described as defense in depth; JPA annotations are not claimed as database-wide canonical immutability. Canonical database enforcement remains deferred, not fixed.
- **Corrected null nonfinding:** no normal Lightspeed missing-amount ingestion defect is demonstrated. The change leaves projector coercion untouched and explicitly records the unverified programmatic/legacy exposure.

## Verification and limitations

Inspected changed tests and affected production code/contracts, including AGENTS.md, portable review contract/persona, architecture invariants/current-state, PRD/SRS, source-access/matching references, migration recipe and the new daily policy contract. No heavy test command run by this reviewer, per coordination instruction. Author's 114/80 passes are author-reported and are not presented as independently executed results. Root must run combined full backend checks and verify the integrated frontend DTO/demo and notice rendering/export path.

Specific strength: the patch separates tolerance from authority, preserves the selected source bundle unchanged, and keeps the actual applied threshold in the disposable projection so future policy edits cannot silently relabel that decision.

Skipped/not checked: production data, credentials, real-source measurement, deployments, publication/CI, exhaustive canonical-table mutation audit, external destructive rebuild history, and full end-to-end consumer flows. Remaining material risks are operational/source acceptance and combined integration verification, not a confirmed blocker in this diff.
