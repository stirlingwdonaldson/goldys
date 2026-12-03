# Requirements to evidence acceptance matrix

All gates are open. No scope exclusion has been accepted. Synthetic verification never substitutes for source controls or elapsed operation. Requirements below refer to the [SRS](../../srs.md) and exact gates in the [request](request.txt).

| Gate | Authority | Required evidence | Current status / dependency |
| --- | --- | --- | --- |
| 1 Scope and controls | SRS Meaning, Evidence; REL-001–003; request 1 | Named account/site/timezone/basis/horizon; independent completed-week and sparse-history populations; zero unexplained identity/lineage residual | OPEN: historical assessment only; all currently held data in owner scope; current independent controls still needed (#235/#236) |
| 2 Ingestion integrity | SRS Evidence, Source boundary; request 2 | PostgreSQL duplicate/overlap/A→B→A/correction/moved-date/withdrawal tests; complete capture publication | OPEN: CTB revenue capture publication/replay/member holds verified; inventory atomic publication and precision regression locally tested; live source controls and absence/date semantics remain required |
| 3 Failure and catch-up | SRS Source boundary; REL-006; request 3 | Boundary interruption, malformed page, timeout/429/session expiry, beyond-window recovery and durable exception tests | OPEN: durable receipt/dated queues, retained failure health/history and safe diagnostics locally tested; source-specific beyond-window catch-up controls remain required |
| 4 Reporting trust | SRS Meaning, Access, REL-003/004, RPT-002 | Same authorized question across API/tool/dashboard/weekly/export; null/zero/denial/conflict/scope cases; independent controls | OPEN: coherent fail-closed projection read guards and frozen export parity locally tested; independent all-held-data controls still required |
| 5 Issuance | RPT-001/002; REL-005 | Issue A, correction B linked to A, reopen original result/qualifications/export; current access checks | OPEN operationally: approved owner-only immutable issuance/correction API and UI locally tested and independently reviewed; complete combined backend suite passes; authorized runtime evidence pending |
| 6 Recovery | SRS Evidence; request 6 | Receipt-bound replay/rebuild parity; isolated complete service restore with roles/raw/history/app/report checks; demonstrate zero committed-data loss on application/database crashes; record elapsed recovery (no RTO threshold) | OPEN: bounded fsync-enabled DB and actual child-JVM crash tests pass; prior data-only restore is insufficient; authorized full-service drill still needed |
| 7 Operations | RPT-003; request 7 | Delivered actionable alerts for expected feeds/processing/projections/backups; named primary/backup; measured headroom | OPEN: user is primary and Harrison Black is backup; optional projection monitor and receipt metrics tested/reviewed locally; deadlines, verified routing, delivered alerts and capacity remain unverified |
| 8 Observed operation | request 8 | Owner-approved four completed weekly cycles with accepted payroll/stock cycles and exception disposition | OPEN: four cycles approved; no elapsed operation asserted |
| 9 Independent acceptance | request 9; docs/agents.md | Fresh Sol review of exact integrated revision and evidence, no blockers; coordinator verification | OPEN: substantial slices independently reviewed and blocking findings fixed; fresh Sol combined code/evidence review clears local blockers; final operational evidence remains missing |

## Reopened-loop acceptance disposition — 4 December 2026

The nine operational gates remain open; no scope exclusion is approved. Earlier
combined-suite/review statements above describe the previous candidate. The active
source candidate is `c6a9efb40d21a0361be9b7d554140fb7f84c0eca`; the full backend run passed2599 tests (8 gated skips), zero failures/errors and Spotless.

| Gate | Local evidence / remaining next action | Responsible person |
| --- | --- | --- |
| 1 | No new independent population/date/site/basis/horizon controls; obtain authorized controls across all currently held data | Owner/source custodian |
| 2 | Revenue/inventory exact retained reconstruction, holds, precision and idempotent retries tested; real correction/absence/withdrawal controls remain absent | Source custodian |
| 3 | Actual multi-date runner failures preserve typed scopes; 101 scopes persist while API returns first 100 plus total. Bounded audited retained recovery and interruption retries tested; authorized outage/catch-up evidence remains needed | Authorized operator |
| 4 |952 frontend checks and5 synthetic browser cases pass; independent cross-surface business controls remain absent | Owner/report reviewer |
| 5 | Concurrent-original guard, source-fact correction/original workbook and cached permission revocation regressions pass; authorized runtime issue A/B remains required | Owner |
| 6 | Receipt post-refresh acknowledgement failure/retry explicitly tested; full isolated service restore with authorized artifacts and measured recovery remains absent | Authorized operator |
| 7 | User/Harrison Black named only; delivery, acknowledgement, feed deadlines and capacity evidence still absent | Owner and authorized operator |
| 8 | No real completed weekly cycle evidence added; four required | Owner |
| 9 | Fresh Sol reviewer verified the full combined source/evidence and cleared local blockers. Final operational evidence remains absent | Coordinator and fresh Sol reviewer |

The smallest external step after local engineering closes is exact candidate
publication approval under [release-review](release-review.md). Publication alone
closes none of these operational gates and authorizes no merge, deployment, source
query or drill. Restore/deployment/alert packets must be completed with actual
artifact identities, isolated targets/resource limits and approved routing before
those separate actions can be authorized.
