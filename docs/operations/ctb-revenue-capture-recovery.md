# Retained CTB revenue capture recovery

The authenticated recovery API retries one already complete retained revenue capture. It does not
fetch CTB, infer missing pages, reconstruct legacy captures, withdraw missing members, or bypass
stale/overlap and membership holds. Both operations require the existing `connectors:WRITE` grant;
current seeded grants are owner-only. Ordinary session authentication and CSRF protection apply.

1. POST `/api/connectors/ctb/revenue-capture-recovery/preview` with `captureId` (UUID). Inspect
   `status`, `retryable`, exact `manifestSha256` and ordered `rawIds` (1–250 pages).
2. POST `/api/connectors/ctb/revenue-capture-recovery/apply` with that same `captureId` and
   `manifestSha256`. CAPTURED and publication-failed HELD captures are eligible; PUBLISHED
   captures accept an exact idempotent retry. Changed manifests and policy-held/stale captures reject. The transaction reacquires the daily-sales
   lock and rechecks current publication guards before publishing all dates atomically. Retained raw
   bytes are SHA/length checked, limited to 4 MB/page and 32 MB/capture, with contiguous page membership
   and at most 200 rows/page (250 pages). The original manifest and durable row values must agree
   exactly; trailing decimal zeroes are insignificant. Verification preserves source precision;
   canonical daily-sales amounts retain their existing four-decimal database representation.
3. Inspect returned status and the retained `ctb_revenue_recovery_attempt` audit row. Each accepted
   attempt records actor UUID, timestamp, capture, approved hash and outcome. REQUESTED is committed
   before execution, so interruption leaves visible evidence of an unfinished attempt. A later
   preview determines capture state; exact retries of an already published capture return its
   published status and record another audit attempt without publishing facts again.
   Failures retain the prior complete manifest and facts; retry begins again with preview.

No production recovery was performed while implementing this operator. A successful bounded retry
proves neither upstream completeness nor a full-service restore.

Failure-history responses retain up to 100 validated dataset/date/parent scopes per run with
`failureScopeCount` showing the complete durable count. Every scope includes its historical-safe
classification and retained raw UUIDs. Full typed scopes remain in the nullable JSONB
`ingestion_failure.failure_scopes` column; legacy rows remain unscoped. This metadata never derives
from exception messages, and historical messages and stack exception text remain withheld.
