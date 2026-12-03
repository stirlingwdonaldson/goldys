# Independent projection slice rechecks

3 December 2026, uncommitted candidate based on `40a301ba`. Reviewers inspected code without editing or operating production. These are bounded slice reviews, not gate9 acceptance.

## C4 integrity recheck

Independent Sol integrity reviewer found both prior blockers resolved: full rebuilds and dated recomputations acquire the same per-domain transaction-scoped PostgreSQL advisory lock; publisher takes the domain lock before its queue row lock. Publication and acknowledgement remain atomic. At the inspected default READ COMMITTED entrypoints, reads after waiting see newly committed facts.

The controlled test pauses full rebuild after reading A, commits B, observes blocked worker publication, then checks B is published and acknowledged. Readiness fixture now clears `first_pending_at` with acknowledgement. No further actionable findings. Reviewer did not run tests; focused log reports success, but XML was overwritten before retention. Final combined test evidence must establish execution/counts. Direct concurrency regression is payments; other domains checked statically for the shared pattern.

## C5 security review

Independent Sol security reviewer found no actionable blockers in receipt metrics and optional monitor. Unset probe preserves behaviour; configured probe requires HTTPS without credentials or redirects, limits response size, requires ten finite queue counts and treats failures/unavailability as errors. Alerts contain fixed domain/counts, stable grouping and no worker token. Receipt gauges reflect durable generations without an invented in-flight count.

Reviewer inspected tests/runbook without execution or network calls. Endpoint exposure, real delivery, acknowledgement and activation remain unverified. Stable grouping does not prove notification deduplication or incident closure.

## A3 inventory integrity review

Independent Sol integrity reviewer found no blocking findings. Live paths validate
complete parent deliveries before publication; parent receipt retention precedes an
atomic header/count or waste transaction. Failures roll all canonical writes back;
exact manifest retry revalidates ordering and membership. Missing/moved current
members, older/overlapping captures and newer/ambiguous receipt evidence hold the
parent. Published exact replay does not rewrite corrected facts; first-empty capture
creates evidence without count/waste zeros. Individual-page replay fails before scan.

Reviewer inspected signed identities and the retained443-line stock fixture tests,
rollback/retry, partial/empty/moved and concurrent ordering cases. Execution was still
pending during review; this is static review, not an independently run suite.
Upstream completeness, withdrawal authority and historical repair remain unproven.

## C6 application crash and F4 scope hold review

Independent Sol security reviewer found no actionable blockers. C6 uses the real
`PlatformApplication` and main runtime classes, owned PostgreSQL16, a cleared child
environment and disabled external integrations. Only the launched JVM is forcibly
terminated; database continuity and exact committed raw/history/pending evidence
are checked before matching application restart and owner/staff authorization checks.
Reviewer inspected the retained one-test passing XML/log without rerunning it.
This proves one synthetic committed-payment crash scenario, not all-domain crash
safety or operational acceptance.

F4 authenticates before capture, retains original bytes, then records a durable failed
processing stage and returns a static scope error without inventing dates or writing
canonical facts. Focused execution was pending during review. Source-backed scope is
required before publication can be enabled; historic facts remain unchanged.

## A3 precision recheck

Independent integrity reviewer found no blockers. Equality changes apply only to V22/V68 numeric(14,4) fields; comparing scale4 HALF_UP matches PostgreSQL numeric tie rounding including negatives. Inputs, retained bytes and schema are unchanged. New PostgreSQL regression covers negative ties, equivalent recapture without versions and actual fourth-place changes; the original failed assertion remains. Header raw reference must lie inside the retained run interval. Static review only; execution pending.

## C2 typed raw-reference propagation recheck

Independent security reviewer inspected the combined-suite correction: CTB main/detail single and multiple failure aggregation preserves typed UUIDs; stocktake wrappers forward supplied IDs; recipe refresh accumulates them separately. Durable diagnostics use static guidance and UUIDs without reading arbitrary exception messages/causes. The four-case integration regression exercises actual aggregate functions through ConnectorRunner and checks linkage, classification and confidentiality. No further blocker found. Review does not establish that every pre-existing parser validation supplies typed references. Focused execution is recorded separately.

## Combined-suite CSRF and diagnostic compatibility recheck

Fresh final reviewer inspected the issuance API test’s real login cookie/header and missing-token403 assertion; production filters and baseline authentication tests remain unchanged. CtbClient persists raw bytes first, then emits only static guidance plus trusted UUID in message and typed metadata, excluding original response/message/cause. Original raw-reference assertions remain and typed-reference assertions are added. No new blocker found; a corrected complete backend run remains required. Installed helper bytecode confirming test repository replacement is retained under evidence/csrf-test-isolation.
