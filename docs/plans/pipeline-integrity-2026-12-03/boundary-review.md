# Independent final pipeline boundary review

Verdict: APPROVE after re-review of `4999e8cb` (see final section), subject to root's combined verification. No unresolved Critical or Required findings established.

Reviewed integrated diff `1307122d..9bb80025` in `/home/stiring/.codex/worktrees/pipeline-integrity/goldys`, original request, audit ledger/reports and prior independent reviews. This reviewer is independent of all three author groups. No implementation edits, delegation, production/source operations or heavy tests were performed.

## Required — daily-only tolerance leaks across editable rule domains

`frontend/components/rules/rule-editor.tsx:103` always submits `initial.agreementTolerance`, although the Entity control remains editable. Open a live daily-sales rule (whose DTO supplies effective default 0.01 or its configured threshold), select Product sales and a valid product field, then save. The payload contains `entityType=product_sales` plus a non-null daily-only threshold. `ResolutionRuleService.validate` rejects this previously valid editor interaction. Preserve a threshold only for a selected daily-sales rule, without transferring the old domain's policy into another domain; add a regression using a daily initial rule and a product selection.

Related boundary mismatch: `frontend/lib/api/demo.ts:1553,1590` defaults every product rule to 0.01, whereas live product rule views return null and live mutation validation rejects a supplied threshold. Restrict demo default/preservation to daily sales and cover product creation and domain changes. This is part of the same domain-scoping correction.

Root notified and author revision requested. Resolved by revision `4999e8cb` as recorded below.

## Re-review — 4999e8cb

APPROVE. Inspected the exact four-file revision in `/tmp/goldys-pipeline/reporting`. The editor now preserves applied tolerance only while both selected and initial entity are daily sales; daily-to-product selection therefore submits no threshold. Demo creation defaults only daily sales, product views return null, and updates preserve an omitted threshold only from an existing daily rule. Object.assign evaluates the new value object before mutating the existing entity, so the domain guard examines the prior domain correctly.

The new isolated editor regression exercises the original daily-to-product state transition and inspects its submitted domain, field and omitted threshold. Its native Select test double narrows the check to application state/payload rather than asserting Radix focus behavior; existing real-component editor tests remain unchanged and retain daily threshold-preservation coverage. Demo regressions cover daily default, product default, both domain transitions, and the existing configured-threshold preservation case. No further blocking defect found. Author reports 54 focused tests passing; these were inspected, not rerun by this reviewer while root owns the backend slot. Full frontend verification and actual browser focus/keyboard behavior remain root-owned/unverified here.

## Boundary inspection

- Raw response bytes are persisted before CTB validation and OpenTable parser use, including rejected attempts. CTB strict UTF-8 validation avoids downstream encoding reinterpretation. OpenTable raw-specific rejection/truncation qualifications append durable failure evidence; saturated parent facts are withheld while complete child windows publish. Recovered retry qualifications remain PARTIAL intentionally.
- V129 only rejects UPDATE/DELETE of ingestion stages. Current stage paths append observations, including repeated/failed retries; no mutation-dependent retry path was found. Migration test checks both rejection and repeated insert. Raw/canonical mutation contracts are not broadened.
- Sale-date correction emits the former date within the transaction and the incoming date through the normal record wrapper; AFTER_COMMIT queues therefore invalidate both. Flusher synchronization preserves enqueue during recompute, excludes duplicate concurrent in-flight dates, retains failures during retry and clears them after success. Gauges disclose process-local queue scope and do not certify freshness.
- Tolerance policy persists selected source and applied threshold with the resolved amount. Exact agreement, priority-backed tolerance, outside-threshold rules and missing values remain distinct. Semantic sales notices survive ratio/difference/department derivation, tool presentation and dashboard qualification composition; existing observation CSV composition includes result notices. No arithmetic rounding or inferred source precedence was introduced.
- Comparison tools prepare chart and supported TOTAL reads together; ToolDispatcher authorizes the immutable query list and all metric operands before execution. Derived TOTAL queries retain common-day/zero-denominator semantics rather than summing ratios. DAY-only stock charts explicitly omit unsupported summaries/deltas. Summary notices/provenance remain in ToolResult even when summary series are omitted.
- Composite keys include result position, metric and encoded dimension identity, avoiding overlapping-date collisions and dimension-order reassignment. Period roles are applied only at the explicit comparison boundary. Frontend flatten/table consumers use those keys and retain null/missing values.
- Unsupported saved-dashboard comparisons are rejected on ordinary save, preserved on historical restore, and visibly explained at render after metric authorization. Per-widget removal and dashboard-level None supply repair paths; saved-query widgets retain their distinct documented filter behavior.
- Daily/product conflict exception reconciliation is scoped and retains continuously open timestamps; override evidence checks retain authorization first. General historical replay remains explicitly held, with supported missing-key recovery insert-only.

## Verification and limits

Read relevant changed tests and callers plus AGENTS.md, docs/agents.md, reviewer persona, architecture invariants/current-state, PRD/SRS/system context, source-access/matching references and DESIGN guidance. Prior authors/reviewers' executed outcomes are not independently executed by this reviewer. Root owns combined backend/frontend/documentation gates; no competing suites were launched.

Specific strength: integration keeps acquisition evidence, publication state and semantic qualifications separate; neither successful retry nor zero queue counts erase uncertainty about source completeness.

Unchecked: production/live source access, credentials, deployed migration behavior, CI/publication, browser/manual keyboard verification, full completed-week REST/export equivalence, exhaustive canonical-table database protection, real multi-thread stress execution and all historical/programmatic mutation paths. Source completeness, valid-time policy, process-local readiness and broader canonical defense remain documented material limitations. This review does not grant push/merge/deploy authorization.
