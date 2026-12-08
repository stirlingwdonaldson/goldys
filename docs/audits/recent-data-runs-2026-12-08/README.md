# Recent data run investigation — 8 December 2026

## Scope and method

Read-only production investigation, starting 8 December at 12:27 AEDT. Run window:
1 December 12:27 through 8 December 12:27 AEDT (seven days), including all sources
and connectors with recorded runs, followed by current-state landing and identity checks collected later the same day. Each session enforced `default_transaction_read_only=on`,
explicit READ ONLY transactions and bounded statement/lock timeouts. No credentials,
environment files, source requests, production replay, deployment or database writes.
Mutable capture/publication states are observations at collection, not reconstructed
states at the run cutoff. Source completeness and external job availability cannot be
inferred from internal success or absence of admission records.

Latest retained runtime observation: `554cc163f16d4c5690ed944566839801d93fc88d`,
7 December 21:07 AEDT, clean build. Investigation/fix starts from merged main
`fb93f3e5`. The deployed revision includes PR #319's parser guard and the #320/#321
recovery/accounting changes. None of the local fixes described here is deployed.

## Findings and landing

653 recorded runs: 273 SUCCESS, 67 PARTIAL, 313 NO_NEW_DATA. No FAILED runs in this
window; PARTIAL is where processing/coverage failures appear. Wrapper and child runs
are separate records, not independent scheduled jobs. Failure events must likewise
not be added as independent incidents.

| Dataset | Runs/outcomes in window | What landed / what did not |
| --- | --- | --- |
| CTB daily pull (`ctb-revenue`) | 3 success, 4 partial | Revenue captures on 5–8 December published 488/490/492/494 rows. Today's run retained 383 payloads; 111 current product-sale facts for 7 December trace to it. Failures are scoped to stocktakes and, today, sale-recipe links. |
| CTB sale-recipe links | Part of daily pull | Today retained only first 200 of advertised 710 observations; no link batch published. All 156 positive first-page observations exactly match current canonical facts. 510 remaining observations were not fetched, so unseen changes cannot be ruled out. Latest canonical link version is 7 December 04:36:59 AEDT. |
| CTB inventory parents | 29 held COUNT + 6 published COUNT + 60 published WASTE per run, 5–8 December | Each held set retained 87 pages; the latest holds preserve 14,327 prior count members. Latest candidates contain 13,781 row occurrences / 13,718 distinct parent/member identities: 695 prior identities absent, 86 new. Those are identity-set comparisons, not an approved correction or a full field/date parser rehearsal. |
| CTB invoice CSV | 6 success, 25 partial | 25 unchanged-file attempts generated 25 identity-hold and 25 canonicalization-stage events. A separate 16 SFTP wrapper failures overlap the child failures. Latest fresh file published 5 invoices / 48 lines. The accepted sibling invoice 5772205 exists with 3 current lines totalling $587.99 ex tax. Invalid `Unknown` identity remains held. |
| CTB PDFs | 66 success | All 66 have ENRICHED SUCCESS stage evidence. Current invoice records updated in the window: 66 headers and 282 lines across 66 parents; dates span January–December. These are current version counts, not 66 newly created invoices or proof of complete purchase history. |
| CTB SFTP wrapper | 142 success, 16 partial, 313 no-new-data | Latest accounting contains one HELD CSV plus one COMPLETE CSV and five COMPLETE PDFs. Six successful processing attempts and six acknowledgements. Held delivery was imported from prior failure evidence (attempt_count=0), not lost history. Ordinary polling now defers it without repeated canonical processing. |
| Lightspeed insights / deleted sales / payments | 7 success each | Parsed and canonicalized each day. Sale lines and payments reconcile to their resolved projections on every completed date 1–7 December. No pending payment, sale-item, deleted-sale or receipt-evidence generations at inspection. |
| Lightspeed sale items | 7 partial | All 7 PARSED/CANONICALIZED SUCCESS; failures are missing receipt-number qualifications, not rejected financial rows. 11,510 current sale lines across 1–7 December; every line lacks a receipt number, none lacks tax. |
| Lightspeed receipt mapping + scope | 7 partial each | Mapping PARSED/CANONICALIZED SUCCESS, but both retain RECEIPT_EVIDENCE_UNVERIFIED. Do not treat a scope companion as another failed financial delivery or as verified receipt completeness. |
| Tanda | 34 success, 1 partial | Legacy run on 1 December interrupted by restart after 44 pages. No modern labour capture receipts exist. Last publication 2 December 20:15 AEDT: 430 roster facts (23 Nov–16 Dec), 220 worked facts (9 Nov–2 Dec). Recent runtime definitions explicitly disable sync. Future roster dates do not prove fresh observations; worked data is stale. |
| OpenTable | 1 success | 2 December run retained 14 reservation and 4 review payloads; 1,188 current reservation versions updated in window. Last review recorded 2 December. This integration is owner-assisted, not an unattended daily schedule. No later run or failed run observed; freshness after 2 December is unverified. |

The [initial snapshot](initial-evidence.json) preserves the observed run/stage totals,
runtime revision and failed-page metadata. [Collection SQL](evidence-queries.sql) records
the read-only queries; rerunning them observes current state, not the historical cutoff.

Detailed current-state evidence: [run classifications and capture outcomes](run-detail.txt),
[canonical/resolved comparison](landed.txt), [membership and other landing](extra-evidence.txt),
and [final link comparison and held delivery](final-evidence.txt). These contain aggregate
metadata, no source payloads or staff/customer details.

## Root causes and safe fixes

### 1. New CTB link regression — local code fix

PR #319 (`da623569`) changed `CtbSaleRecipeLinkParser` to reject
`saleItemRecipeId <= 0`. CTB's actual endpoint emits negative unlinked observations.
Failed raw ID `7540927b-5b69-4821-9413-9c108e408e1c`, SHA-256
`4592806eb55b617b4a6346596dada9e4c11e16a2bfc3c0508e26d1c97342d6c1`, 46,748 bytes,
has 156 positive rows and 44 negative rows, all with `recipeId=-1`, inactive.
The original guard fails the retained-page regression. It is not a login, network,
rate-limit, malformed-JSON or missing-array failure.

Blindly accepting signed IDs into canonical history would reintroduce a distinct
identity problem. Across the four-day retained sample, 577 of 2,323 row occurrences
have negative IDs; all are unassigned/inactive. Of 290 distinct negative IDs, 113
refer to multiple stock codes. Current canonical history already has 683 negative
rows (all negative recipe IDs; none carrying a Lightspeed product ID), among 1,213
current links. These are not 1,213 verified current assignments.

The local fix accepts only the observed unlinked sentinel shape for raw/page
accounting, then publishes positive link IDs after the entire capture validates.
Stock-code product mapping continues for all observations. Malformed identities,
unexpected negative assignments/active values, inconsistent totals, duplicates and
truncation still reject the link batch. Existing negative rows remain unchanged;
no implicit cleanup, product-ID reassignment, positive-link withdrawal or recipe
match is inferred from a negative row. [Boundary decision](../../decisions/2026-12-08-ctb-unlinked-observations.md).

A later authorized deployment and ordinary complete source refresh are required to
verify recovery. Replaying the retained first page alone cannot reconstruct the
missing 510 observations. Even a successful refresh cannot resolve invoice, inventory,
labour or receipt incidents.

### 2. Inventory membership holds — preserve the guard

The latest candidates omit 695 prior parent/member keys and add 86. All 695 missing IDs are positive; none has
a candidate with the same parent, stock code and stock ID. This is not the negative
link-ID issue; see the [additional identity check](stock-identity.txt).

The [bounded value comparison](stock-value.txt) finds one absent prior member with
nonzero quantity and one with nonzero line value; the complete recorded line-value
sum for the missing population is $507. None of these 695 members has a missing
quantity or line value. Among 13,632 retained identities, candidates
change 214 quantities, 594 unit costs and 351 line values (overlapping counts). Those
changes remain withheld with the parent. These are source-candidate differences,
not approved corrections or a quantified weekly-report adjustment; deleting the
missing member or publishing the other corrections needs the same source proof. The guard is
correct to refuse replacement without withdrawal/move authority. Preserve the prior
parents atomically. Fix requires source evidence for changed identities, header dates,
full-field comparisons and separately reviewed absence/withdrawal policy. It is unsafe
to drop the membership check, use row counts as completeness, or claim all 14,327
prior facts are missing. Existing [recovery gates](../../operations/processing-failure-recovery.md)
remain applicable. No parser broadening or stocktake apply is included.

### 3. Invoice identity hold — prevention deployed, identity still unresolved

The old placeholder file is not a valid supplier-qualified identity. Its accepted
sibling is present; held lines must not be merged by amount or filename similarity.
The newly deployed durable queue now keeps it HELD, avoiding unchanged-byte retry
churn. Six newly admitted files completed processing and acknowledgement successfully.
An exact source correction with verified six-line correspondence is still needed;
changing bytes alone must not close the original incident. Do not retry the unchanged
file or clear its hold to make the connector green.

### 4. Tanda interruption and freshness — operational/source proof required

The recorded immediate cause is application restart. Original restart motive and
historical runtime configuration are not established by current observations.
Forty-four raw pages without capture receipts cannot prove completeness or authorize
legacy replay. Sync is currently disabled, not silently failing every hour. Restore
freshness only through a separately authorized capture/publication plan that respects
legacy-population guards; do not enable flags or invent historical receipt provenance.

### 5. Lightspeed partials — keep financial and receipt evidence separate

The financial imports landed. Receipt numbers remain absent, and scope evidence is
qualified. The remedy is a verified source export with stable receipt-line identities,
not assigning guessed receipt numbers or suppressing the qualification. No finance
replay is warranted by these partial statuses alone.

## Reporting impact and execution coverage

Canonical and resolved Lightspeed line totals and payment totals match for each of
1–7 December. Headline daily sales intentionally use the configured `custom: highest`
rule: CTB wins on 4 December ($41,331.93 versus Lightspeed $40,832.27) and 5 December
($60,117.9802 versus $58,036.72). That source-policy difference is not dropped rows or
proof that either source is correct. The rule is unchanged.

Stale labour, held inventory, invoice identity and unverified receipt association
remain material report limitations. Issued weekly-report revisions and real-world
source completeness were not re-certified; this investigation does not claim reports
are wrong or unaffected.

Attempt instrumentation starts on 7 December. At the first snapshot it records 69
CTB SFTP admissions and one CTB pull admission, no observed projection failures,
3 sale-item NOT_REQUIRED selections and 1 payment NOT_REQUIRED selection (duplicate
work is not failed publication). All 13 acknowledged projections completed. Disabled
Tanda definitions are not missed executions. Earlier configuration and external
webhook/scheduler availability cannot be reconstructed from this denominator.
No RUNNING ingestion jobs remained at final inspection.

## Verification and remaining work

See [verification](verification.md) for observed test results and independent review.
All local test transports are synthetic or use the sanitized retained page and
PostgreSQL 16 Testcontainers. No new production source calls or replay occurred.
Publication, CI, deployment and production recovery remain unperformed. Historical
negative-link cleanup, authoritative inventory withdrawals, held invoice correction,
Tanda legacy recovery and receipt completeness require their own evidence and approval.

## Continuation

See the [refreshed evidence and bounded recovery plan](recovery-plan.md) for the
13:01–13:02 AEDT follow-up, report registry check and separate approval gates.
