# Independent security and issuance review

3 December 2026, uncommitted candidate on main `40a301ba`. Fresh Sol reviewer `review_security` inspected actual diagnostics and issuance code; it did not execute tests. Coordinator retained and checked findings against the diff.

Initial blocking findings: CTB pre-runner logs still exposed arbitrary exception messages; diagnostic allowlist discarded legitimate SFTP classification codes. Implementer replaced those logs with static messages and preserved bounded code-owned classifications. Reviewer rechecked both and found them resolved. Shape validation alone is not a confidentiality guarantee: classification values must remain code-owned.

Backend issuance review covered immutable snapshots/bytes, captured operand permissions rechecked before figure reads, owner-default grants, idempotency, concurrent corrections, database constraints and literal spreadsheet text. No additional actionable findings remained. Root also required explicit non-null correction reasons in SQL and immutable-table TRUNCATE guards.

Frontend review covered permission-denied cached figure suppression, frozen values, correction/retry navigation, asynchronous controls and shared accessibility primitives. No blockers found. Demo accepted a reason without a prior issue; coordinator aligned validation with live backend and added a regression assertion. Browser execution and combined tests remain separate evidence, not part of the static review.

This is slice review, not independent final programme acceptance. It does not verify source completeness, actual Excel application compatibility, live permissions, restore or delivered alerts.
