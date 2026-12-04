# CTB invoice resolution review, 4 December 2026

## C1: each original attempt is eligible for bounded review

At **4 December 2026 22:43:54.395103 Melbourne**, a new parent-agent read-only
snapshot evaluated every run retaining digest
`8a7c56bf911c020ee7989a51d7f8f4c534b81bf4a423a05f5607d39eca07650b`
whose start preceded recovery run `1fd5c256-beee-4419-bfcf-f7c71f2aabcb`.
There are **806 distinct runs, 806 raw references; all 18 gates passed for each**.
This strengthens the earlier aggregate failure counts; those counts alone did not
establish individual eligibility. It does not establish resolution was applied.

The [per-run register](invoice-resolution-eligibility.json) records every run/raw
pair and each gate result. Its SHA-256 is
`568149833b187ad01ff1e6345472214ac20bcf486631ff9c39be0fbe6b4d4fcf`.
The [bounded SQL](invoice-resolution-eligibility.sql) enumerates candidates before
applying gates, so ineligible runs would remain visible. Both read-only settings
were observed on; the existing audit helper supplied repeatable-read READ ONLY,
rollback and statement/lock/idle-transaction timeouts. Raw bytes were compared in
the database and were not returned by this query. No production query was executed
by the invoice subagent; the parent executed the prepared capture runner.

The gates mirror #316's `IngestionIncidentService.resolve`: distinct runs; same
source and connector; later completed recovery with accepted status; original
failure status; exactly one raw on each side; matching fetcher, digest and bytes;
original processing failure and allowed qualifications; every failed processing
stage successfully recovered; no disallowed recovery failures or failed stages;
and successful canonicalization/enrichment. Recovery raw is
`372e92f3-73c4-4609-9471-fff0be7a03f1`. The earlier parser probe established
40 invoices / 175 lines and no `Unknown`; this query does not reparse them.

## Proposed application and stopping conditions

Scope is exclusively the 806 registered original runs, each linked to the stated
recovery. After separate deployment and production-write approval, use the existing
owner-authorized resolution endpoint per run. First establish that the deployed
artifact/schema actually contain #316 and any reviewed safeguard changes; the prior
runtime inspection found V137 and no resolution service. Obtain a fresh evidence
snapshot and explicit actor identity. The runtime service must recheck every gate
transactionally; a snapshot is not a bypass or an application credential.

The effect is an immutable incident-resolution evidence link. It does not ingest,
retry, publish, alias, rewrite money, edit historical run/failure/stage rows or
certify invoice completeness. Preserve existing canonical versions, later
observations and raw bytes. Verify each selected run's returned recovery link,
unchanged historical outcomes and audit actor/time. Preserve unselected incidents
and any current delivery holds. Stop on gate drift, unexpected failures, missing
permission/schema/provenance, a conflicting existing resolution, or any candidate
outside the register; do not broaden to all CTB failures or the other digest.
Existing resolution state was not queried because the inspected schema lacks the
table. Application and idempotency behavior require fresh verification after deployment.

## C2: preserve the hold and the successfully imported second invoice

Digest `2a6e7cbdec051401ce97b5e087374c4b1198f877a962ae0ed5b61c7f9fb94194`
contains two invoices / nine lines. Position 1 is Good Bar Trade's `Unknown`, six
lines, historical date 1 October 1989 and $165.30. Its enduring supplier-qualified
identity is unestablished. Amount equality with `INV102334` is not identity proof.
No alias, date correction, legacy orphan reassignment or file retirement is proposed.
Obtain the original supplier invoice or a CTB correction/audit trail connecting the
exact export occurrence and document to supplier, number, date, outlet/document
context and source lines. Owner/source-provider review must establish whether this
is a correction, duplicate or invalid source record before a bounded remedy exists.

Position 2, Paramount `5772205`, is already present: canonical
`886688ee-a2b7-4133-8b61-e0f1433eeae7`, logical
`35b05979-bd59-38e6-8400-e3e66c807332`, raw
`29fa734c-80dd-4493-9151-2c472d0fd91e`, three current lines,
$587.99 ex-tax and $646.78 including-tax header. Preserve this parentage and money.
The importer already catches expected identity/revision holds per invoice and
continues; a new continuation patch is unnecessary. A changed corrected export
or success of Paramount alone cannot satisfy whole-payload byte-identical recovery.
Deferred polls are not successful processing. The existing PDF gap-recovery service
requires established identity and cannot establish Good Bar's identity.

## Local verification and limits

Existing `SupplierInvoiceIdentityIntegrationTest` exercises a sanitized version of
the observed two-invoice/nine-line shape, both placeholder and legacy collision
holds, two retries, retained raw bytes, partial outcomes and later invoice import
with $646.78 header. No production-code defect or missing recovery primitive was
established in this invoice workstream, so no invoice code or tests changed.
The private runner passed Python compilation; local assertions verified 806 unique
run IDs and every one of the 18 gates true before writing the safe register.

The saved incident investigation supplies the earlier parser/control evidence;
this workstream did not rerun those probes, query PDF identity history again or
reconcile every present canonical value. Backend/frontend suites were not rerun
for this documentation-only change. No resolution, replay, production mutation,
source fetch, deployment, push or merge was performed by this workstream. Material
remaining risks are deployment provenance, evidence drift, unknown upstream
completeness and Good Bar's unestablished identity. See the
[original investigation](README.md) and [review procedure](../../operations/ingestion-health-evidence.md).
