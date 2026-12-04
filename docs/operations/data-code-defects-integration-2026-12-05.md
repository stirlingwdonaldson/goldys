# Data-code-defects integration, 5 December 2026

The unmerged `codex/data-code-defects` work ending at `b157bdb9` was reviewed against
main `bd4ea322`. The integration carries forward substantive missing safeguards,
with current main's stronger trust and publication boundaries preserved.

- Payment row quarantine, durable import qualifications and explicit row-preserving,
  insert-only recovery are included. A malformed whole report remains held: generic
  replacement cannot establish its original population. Empty or changed-size
  replacements cannot clear it. Broad startup replay and the backfill facade remain
  disabled, preserving main's observation-order safeguard. See the
  [payment contract](sales-payment-comparison.md).
- Department labour rankings now disclose known subtotals, missing/unresolved dates,
  excluded departments and conflicts, including conflicts on rows without measurable
  values. Existing metric range and maximum-output bounds remain enforced.
- The CTB cutoff compares advertised population with fetched page capacity, so one
  unfetched row beyond 250 × 200 fails visibly. Retained pages survive; incomplete
  wastage parents are not published.
- Nullable labour browsing is already handled by main #316: missing fields remain
  absent in the browse map and display as missing. The older branch's explicit-null
  implementation is not reapplied over that fix.
- The broad CTB continuation from `904fb219` is deferred. It would expand scheduled
  source calls from 250 to 10,000 pages (up to 128 MiB / 15 minutes) across endpoints.
  Its older stocktake implementation would also lose main's retained-raw evidence
  and parent publication safeguards if transplanted. The bounded retained revenue
  recovery on main does not establish authority or capacity for that global expansion.
  Review source load, complete-population evidence and current publication contracts
  before proposing it independently; this integration preserves the existing ceiling.

The branch's new, unapplied payment-processing metadata migration is V139. Applied
V129 and all other existing migrations remain unchanged. The migration adds rejection
and explicit resolution metadata; immutable raw bytes remain authoritative.
Recovery uses existing table-driven `connectors` WRITE permission, whose seed is
owner-only. No broader role grant is added. Deploying this feature does not authorize
production correction, replay, source fetching or retrospective data repair.

Independent review found the original whole-report replacement bypass and it was
removed. A second review of the corrected integration and the added ranking/cutoff
changes is part of release verification. Local test results are recorded in the
handoff/PR; fixture and PostgreSQL checks do not prove production data completeness.
