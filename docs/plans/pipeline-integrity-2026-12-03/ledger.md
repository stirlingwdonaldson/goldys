# Pipeline integrity implementation ledger

Base: 1307122d. Local implementation only; no push, merge, deployment or production/source access authorized.

| Findings | Implementation owner | Independent reviewer (next wave) | Dependencies |
|---|---|---|---|
| 1, 5, 9, 12; assess 14 | connectors (Sol) | review_connectors (fresh Sol) | shared raw sink/run contract; no canonical edits |
| 2, 3, 6, 10, 11, 13; assess 15, 16 and null non-finding | integrity (Sol) | review_integrity (fresh Sol) | canonical events, reconciliation, TrustService; replay guards |
| 4, 7, 8 | reporting (Sol) | review_reporting (fresh Sol) | renderer keys, period summaries, dashboard validation |
| Combined verification and retained evidence inventory | root | fresh final Sol boundary review | integrate only reviewed local commits |

Every finding is revalidated against current main. Reports distinguish implementation, executed tests, inspected evidence and operational acceptance. No author reviews their own work.

Initial findings: broad historical sale replay already disabled; 3/4/6/7/8/10/13 confirmed by implementers. Remaining dispositions pending review.

Verification environment: Java 25.0.4.1, Bun 1.4.2. Gradle sandbox invocation could not write user cache lock; retried with approved escalation for local tests/Testcontainers only.

## Owner decision for finding 11 (3 December 2026)

The owner requests a documented rounding-tolerance policy, a boundary suitable for later threshold-editing UI, and visible disclosure when tolerance has been applied. For differing amounts within tolerance, use the configured source-priority rule; hold if no priority rule can select a source. Integrity owns this extension and its independent-review scope. No source precedence or field mixing is inferred.

Review assignments will use fresh-context Sol agents once implementation slots become available, rather than retaining implementer context through a rotation.
