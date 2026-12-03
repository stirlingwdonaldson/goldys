# Operational verification preparation

This is a preparation record, not authorization or an executable production runbook. Reuse the [existing database follow-up](../../operations/database-review-followup-2026-12-03.md), [testing guide](../../operations/testing.md) and receipt-bound historical recovery operators. The current source candidate and migration hashes are pinned in [release review](release-review.md). Local test timings are evidence, not deployed recovery timings.

## Release review packet

Retain the candidate commit, diff, migration checksums, complete local test results and independent reviews. Refresh main/PRs before publication to detect migration-number collisions. User approval is required for the exact push, then merge and deployment operations; passing local tests supplies no CI result. Observe actual PR checks only after an authorized push.

For a candidate deployment, the operator must establish current app/schema versions, drain old writers, take a verified recoverable checkpoint, apply the exact reviewed forward migrations and start only the matching candidate. Old binaries do not participate in new publication/retry protocols. Validate source runners and replay defaults before enabling them. No historical data repair is bundled with this release.

Rollback must preserve newly retained capture/queue evidence. Do not drop migrations or restore a whole database over subsequent legitimate writes. Prefer stopping affected admission and a reviewed forward fix; an old-binary fallback needs an isolated compatibility rehearsal and explicit consequences for pending work. Record failed-state evidence before any separately authorized recovery.

## Full isolated restore packet

Owner requires zero committed-data loss for application/database crashes and no RTO threshold; whole-VM loss is outside that zero-loss objective. Operator supplies backup identity/cutoff, matching application artifacts, protected off-host retrieval/key procedure and isolated resource budget. Do not read backups or real secrets until access is authorized. Restore roles/ACLs and database into isolated PostgreSQL 16 with production connectivity and source/replay runners disabled. Record timestamps for retrieval, restore, application boot, full projections and authorized report/export availability.

Verify Flyway checksums and raw hashes/lengths, canonical current identities/history, rules/overrides, restored grants and permission denial; rebuild resolved projections and compare approved report controls. Include pending projection work and held capture receipt recovery. Check authorized API/export equivalence and retained issued A/B using the candidate issuance implementation. Calculate RPO from evidence cutoff, not archive modification time; measure RTO through usable service, not pg_restore exit. A data-only restore or checksum is insufficient.

## Alerts and observation packet

The user is the primary responder. Harrison Black is the backup. Obtain source deadlines before judging timeliness. In an approved isolated environment, inject missed feed, parse/publication failure, projection refresh failure and missed backup. Retain delivered message identity, safe source/domain/window/raw reference, assigned responder, acknowledgement and recovery outcome. Successful later runs must not close an unrelated earlier scope.

After exact deployed version/schema and accepted source/report scope are established, record each real completed weekly cycle with independent source controls, exceptions, report issue IDs and approved exclusions. Four completed weekly cycles are owner-approved; include accepted payroll/stock cycles. Synthetic accelerated runs cannot supply elapsed observation.

## Remaining barriers

Independent controls and source absence semantics; independent report controls (#235), source deadlines and verified responder routing, retention and recovery evidence, access to protected backups/current runtime evidence, explicit publication/operational approvals and real observation time. This document does not certify operational acceptance.

## Source-control preparation

Before requesting a repair, enumerate every currently held source population and its full retained date/identity range. For each, retain account/site, supplied dates or qualified timestamps/timezone, measure basis, source export identity, capture interval, native member counts and independent control totals across the entire held population. Include a representative completed week and known incomplete historical interval for detailed lineage diagnosis; those examples do not replace exhaustive population controls. Match native identities through raw, canonical history, resolved selection and semantic/API/tool/report/export outputs; explain every residual. Calendar coverage alone is not a population control.

Current exact scopes must be refreshed through the existing read-only audit/operator paths after explicit access authorization; old assessment counts are not repair targets. The Lightspeed product webhook has no evidenced scope in its retained fixture, so publication must remain held until the real report/envelope configuration is supplied and validated. CTB omitted members must remain held until replacement/withdrawal authority is evidenced. Neither constraint authorizes historical changes.

The approval packet must name the isolated target, resource limits, exact candidate commit/migration checksums, source/backup artifact identities, disabled outbound connectors and authorized read-only controls before any protected restore rehearsal. No deployment or monitor activation is bundled with approval to publish a PR.

## Retained-capture recovery review packets (4 December increment)

Use the maintained [revenue operator](../../operations/ctb-revenue-capture-recovery.md)
and [inventory parent operator](../../operations/ctb-inventory-capture-recovery.md)
for exact complete retained captures only. These packets define authenticated
preview/apply requests, immutable approval hashes, limits, current permission gates,
actor/outcome evidence, interruption handling and safe repeated execution. No source
requests or arbitrary historical page regrouping are included. Local regressions
do not authorize applying either operator to production or historical data.

A production recovery approval must identify one capture UUID, its preview and hash,
its current held/failed state, independent expected results and an authorized
recoverable checkpoint. The operator rechecks ordering/membership holds at execution;
a stale approval is not permission to override them. Preserve the original failed
run alongside the recovery attempt, even when the attempt succeeds.
