# Lightspeed bounded offline rehearsal — 2 December 2026

This prepares W1 of the [incomplete-data programme](../../../docs/plans/incomplete-data-2026-12-02/README.md#w1--p0-recover-reviewed-lightspeed-merchandise-history). It does not authorize production repair, source retrieval or deployment.

## Fresh retained-byte and baseline evidence

[Baseline summary](baseline-summary.json) records all thirteen original file hashes, byte lengths, row/quantity/gross/tax controls and a fresh read-only production snapshot at **13:15 Melbourne**. Python's CSV parser independently checked 411,260 distinct source identities and per-file controls against the committed [reviewed manifest](../../../backend/src/main/resources/lightspeed-history-20261126.json).

The snapshot contains **41,743 current rows and 19 earlier versions**, leaving **369,517 missing identities**. No current target-date identity lies outside the manifest and no manifest identity conflicts on date/site. All fourteen financial differences match the exact reviewed version/raw/value preconditions, and ten source-name differences are retained. All eight distinct referenced raw payloads have valid byte hashes and lengths. Payment and headline controls are captured separately; their figures are never added to merchandise sales.

The audited helper forced default and transaction read-only, repeatable read, 30-second statement timeout, 1-second lock timeout and 15-second idle timeout. Original rows, SQL containing source IDs and diagnostics stay private in `/tmp/goldys-lightspeed-private-20261202c`, mode 0700. The summary contains aggregates/hashes only. Baseline SHA-256 is `9a7c81efd5a815d18b33a8853f38057e444603010e949544dfedf20ee60fc8be`; all-history fixture SHA-256 is `34c6c89dafebe5703fa1f843330c0b85380be97da5d6a1ae9b54d2ee7b641eca`.

A [second read-only snapshot](recheck-summary.json) at **13:24 Melbourne** found identical current/history hashes, all original-file hashes, payment/headline controls and correction preconditions. It checks raw references for current and historical versions, records production Flyway version 126/checksum, and binds the capture script hash.

## Repeatable capture and isolated rehearsal

`capture.py` uses only the existing [audit.read](../historical-coverage/audit.py) helper against the explicitly selected `goldys-prod-postgres-1` container. It accepts only a new output directory immediately beneath `/tmp`, uses restrictive permissions, checks original hashes/controls and rejects duplicate source IDs, unexpected current identities, date/site conflicts or invalid raw references. It captures manifest identities even when their stored date is outside the approved dates. SQL goes through a private file and stdin, never a huge process argument. Raw integrity work deduplicates raw IDs before hashing their bytes.

```sh
python3 ops/audits/lightspeed-rehearsal-20261202/capture.py \
  --output /tmp/goldys-lightspeed-private-NEW
python3 -m unittest discover -s ops/audits/lightspeed-rehearsal-20261202 -p 'test_*.py'
cd backend
env -i PATH="$PATH" GOLDYS_HISTORY_FULL_REHEARSAL=true \
  GOLDYS_HISTORY_BASELINE=/tmp/goldys-lightspeed-private-NEW/baseline.ndjson \
  ./gradlew test --tests '*LightspeedHistoryFullRehearsalIntegrationTest.fullReviewedManifestThroughAuthenticatedOperation'
```

The opt-in test uses a PostgreSQL 16 Testcontainer and mocked HTTP authentication/CSRF. It explicitly disables CTB scheduling, Tanda startup/scheduled sync, SFTP, all known opt-in import/replay runners, and mocks unrelated projection/classification startup runners. The process receives an empty application environment. There is no live application server or source fetch. The shared PostgreSQL test configuration supplies the disposable database connection.

The baseline and complete historical fixture are checked against their captured hashes, and the committed manifest hash is checked before use. Missing/correction expectations come from fresh previews and identity sets; historical insert counts are not the acceptance oracle. Unapproved version/value differences still fail closed. The test checks bounded progress, retained current facts after missing-only insertion, unchanged older histories, preservation of all nonfinancial correction fields, exact source identities/date/quantity/gross/tax, original-byte provenance, empty retries, annual totals, daily projection parity and historical product quantities.

Historical raw payloads are not copied into the disposable fixture. The test temporarily drops its local canonical→raw FK and restores it `NOT VALID`; every newly inserted recovery row must have real locally persisted bytes. This fixture procedure is forbidden in production.

## Approval and rollback boundary

Production remains held pending independent company/site association or explicit acceptance of the documented site-96181 qualification; deployed operation/version and request/time limits; approved backup/restore checkpoint; fresh per-file/per-mode previews; and explicit approval naming these thirteen hashes, date scope, missing-only phase and separately reviewed financial corrections. The current operation commits at most 2,000 changes/request in 25-row batches; partial progress requires fresh previews before retry.

There is no recovery undo endpoint. A rollback of newly inserted facts must not fabricate zero sales; a reviewed, tested bitemporal withdrawal/compensation procedure is an additional pre-apply hold.

Rollback first stops further approved application and reconciles committed IDs to the baseline. Uncommitted batches roll back normally. Committed repairs require reviewed compensating bitemporal successors, retaining raw bytes and prior versions, followed by affected projection reconciliation. An older binary alone does not undo data changes; whole-database restoration must not overwrite unrelated concurrent work.

Date-only source observations remain sale-closed dates; no historical timestamps or 02:00 boundary are invented. Product numbers remain blank; source names are not cross-source dish identities. Ten observed name differences remain retained. Sauce modifiers are not meals. Source-empty 28 January and 25 December remain unobserved. Independent monthly controls and lifetime source completeness are still absent.

## Verification

Five offline capture-safeguard tests pass, including fractional financial corrections and stale-version rejection. Focused recovery integration/parser tests pass. The full rehearsal and required backend suite are recorded below when complete. No production writes, source fetches, credentials/environment-file reads, production Compose actions, push, merge or deployment occurred.

### Full private-data result

[Aggregate rehearsal result](rehearsal-summary.json): **passed**, 921.904 test seconds; Gradle wall time **15m 33s**. The actual Java parser/manifest accepted **411,260 / 411,260 unique retained source observations (100%)**, with zero held/rejected observations in this reviewed population. This is a retained-byte hit rate, not a vendor completeness claim.

| Control | Observed |
| --- | ---: |
| Missing identities inserted | 369,517 |
| Reviewed financial successors | 14 |
| Current identities | 411,260 |
| Total versions, including retained history | 411,293 |
| Earlier pre-existing versions retained unchanged | 19 |
| Original current rows preserved in missing-only phase | 41,743 |
| Retained source-name differences | 10 |
| Financial/date mismatches | 0 |
| Metadata/history mismatches | 0 |
| New/corrected current facts with original-byte provenance | 369,531 |
| Daily projection mismatches | 0 |
| Facts/versions added by empty retries | 0 |
| Bounded apply requests | 205 (192 missing; 13 correction) |
| Explicit empty retry calls | 26 |
| Total apply calls | 231 |

All 26 file/mode combinations completed. 2025 quantity is 454,317; gross $6,440,790.38; tax $583,412.68. Historical merchandise checks retain the separately named products and `No Parma Sauce` modifier. The local full-test XML is retained privately at `/tmp/goldys-lightspeed-private-20261202c/full-rehearsal-report.xml`.

Focused normal recovery tests: three executed, zero failures/errors/skips. Parser tests: nineteen discovered, eighteen executed successfully, one pre-existing environment-gated `measuresRetainedReportCoverage` test skipped. The full opt-in rehearsal has no skipped tests and validates the actual thirteen retained originals. Five offline capture-safeguard tests pass. The coordinator owns the final combined focused/full backend checks after other programme changes are ready; those results are separate from this observed rehearsal.

The count limits do **not** bound total runtime, lock waits or memory. Production approval must name finite HTTP/proxy request, database statement/lock and overall resource/elapsed-time stop limits, and verify partial-progress behavior under those limits. The current manifest operation sets no explicit write-transaction timeout. The 15-minute local result is not a production estimate or evidence that live proxy/concurrency limits are safe. Production execution remains held until these operational limits and backup/recovery conditions are reviewed.
