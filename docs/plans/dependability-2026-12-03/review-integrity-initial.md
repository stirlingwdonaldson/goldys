# Independent integrity review — initial

Reviewer: fresh-context `gpt-6.1-sol`, task `review_integrity`; base `40a301ba`, uncommitted A1/C1 slices, 3 December 2026. Read-only review of actual tests/code, no execution.

Verdict: REQUEST CHANGES on A1. At `CtbRevenueCapturePublisher.java` original lines 174–206, A contains IDs 1=10 and 2=20 on a date, later B contains only ID1=10. Aggregation replaces 30 with 10 despite absence lacking withdrawal authority. Hold lost/reassigned accepted members and test partial loss/moves. Also add distinct-value A→B→historical-A coverage. Existing empty capture case did not cover partial member loss.

C1 receipt projection: no blocking findings from inspection. Transaction-coupled enqueue, independent atomic refresh, durable state and generation acknowledgement align with acceptance. Worker reconstruction is tested, not a full-service restart drill.

Implementer assigned remediation; re-review pending. This review is not a programme acceptance verdict.
