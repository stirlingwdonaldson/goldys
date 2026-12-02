# Regression evidence references — no new tests executed

`regression-evidence.json` is a metadata-only capsule of observed production state, not a raw payload, executable fixture, correction manifest or proof of historical cause. It binds the source `parity.json` hash and17:05 Melbourne timestamp. No original private bytes were modified or copied into this handoff. Existing sanitized inputs remain in their original protected location; sanitized business data is not automatically public.

## Lightspeed failed parsing stages

Observed raw UUIDs `4005cbc2-6464-43d5-a979-b58782c454c3` and `154d8cef-a26d-4a86-acd5-832b913d73b2` share original hash `c3bda72763ffa8638d1608309a685e008e376cc20f75a28abc394e2ccf7cb182`. The capsule includes run IDs and failed PARSED timestamps10 October 17:13:42/17:19:06, and empty linked failure-detail results. This is a historical failure-state example; there is no evidenced minimal reproducer for the original exception.

Existing synthetic behavior reference:
`/tmp/goldys-next-phase/backend/src/test/java/com/goldys/platform/ingestion/PushProcessingIntegrationTest.java`
- `failedWebhookParseKeepsExactBytesAndCannotRemainSuccessful`: synthetic `incomplete-json`; exact retained bytes, PARTIAL status, PROCESSING_PARSED_FAILED.
- `laterSuccessfulStageDoesNotEraseTheFailureHistory`: later success preserves failure history.

Existing current-grain regression:
`/tmp/goldys-next-phase/backend/src/test/java/com/goldys/platform/connectors/lightspeed/LightspeedSaleItemCsvParserTest.java`, `unsafeJoinColumnsAreRejectedEvenWithOnlyOneUniqueLine`: synthetic L1 row with each payment/product-join column; expects UNSAFE_REPORT_GRAIN. This protects today's boundary. **Neither test reproduces or diagnoses the October exception.** Future regression should preserve this distinction and never fabricate a timeout/malformed-row cause from absent logs.

## Unpublished waste

Existing sanitized real-input directory:
`/tmp/goldys-ctb-waste-sanitized-20261202`
Manifest:
`/tmp/goldys-ctb-waste-sanitized-20261202/manifest.json`
Documentation:
`/tmp/goldys-next-phase/ops/audits/ctb-waste-retained-20261202/README.md`
Test:
`/tmp/goldys-next-phase/backend/src/test/java/com/goldys/platform/connectors/ctb/CtbRetainedWasteParserRehearsalTest.java`

Existing opt-in rehearsal checks89 derivative hashes/270 unique identities, source date/quantity/unit-cost and provenance IDs; no canonical writes. `peopleInvolved` is removed and `reason` becomes null.68 populated people fields and115 populated reasons were excluded. Therefore this fixture can prove identity/date/numeric parser behavior, **not reason fidelity or original-byte acceptance**. Do not feed it to a production repair. No private free-text reason is included here.

Fresh capsule verifies89 original raw hashes and270 still-missing identities; representative `wastage:10:68` traces to raw `f8056881-d62c-4bea-b30a-3b010b2e2a93`, hash `26c33ca117ab49132b22696b1fb43e5a3dea5d15cff55ff3befd3b0605e23833`. Its original reason is empty; other 115 have populated reasons. Zero comparison differences with zero matched canonical rows are vacuous. Sum 7,668.4746 is source unit costs, not total waste value.

Future bounded publication regression requirements: original full-field/provenance preservation; unchanged existing facts; duplicate/retry idempotence; conflicting later baseline hold; atomic failure/receipt and compensation behavior; synthetic non-person reason preservation paired with authorized original-field parity. These are requested acceptance properties, not implemented tests or proof of initial omission cause.

## Invoice relationships

Existing sanitized CSV:
`/tmp/goldys-next-phase/backend/src/test/resources/fixtures/ctb/invoice-identity-hold.csv`
Existing tests:
`/tmp/goldys-next-phase/backend/src/test/java/com/goldys/platform/connectors/ctb/InvoiceRelationshipRehearsalIntegrationTest.java`
`/tmp/goldys-next-phase/backend/src/test/java/com/goldys/platform/connectors/ctb/InvoiceRelationshipPreviewIntegrationTest.java`
Design:
`/tmp/goldys-next-phase/docs/plans/incomplete-data-2026-12-02/invoice-repair-design.md`

The rehearsal seeds synthetic legacy relationships around sanitized source evidence in isolated PostgreSQL, then checks financial/enrichment/history preservation, structural successors, retries/reordering/subset retention and supplier collision holds. Preview tests check full-state/decision digests, missing/changed/ambiguous holds, bad hashes, supplier collisions, repeated occurrences and null versus zero. Their setup truncates isolated test tables: **never run them against production**. This handoff ran neither suite.

Observed representative: line version `0002d72a-8ddd-490a-97f3-4da31c1f6377`, candidate header `53305750-1d3a-4856-82f5-cf609b713c32`, common raw `9f06e990-0439-4485-96bb-3e8ba74d7855`, verified hash `fad6025a77d96beb8c232eeb0ee49175f2c13aca1b409a25fda524ccba14738f`. Invoice numbers, supplier names and original CSV rows are omitted. Shared raw/date plus candidate header does not prove full supplier/line correspondence. The capsule supports an orphan-state regression, not a ready-to-apply link.

Future apply tests must cover mutation-boundary authorization, fresh full-state/proposal revalidation under locks, exact allowed relationship-only changes, stale/ambiguous/PDF-enriched holds, all-or-nothing transaction/receipt, retries and compensating successors. Existing preview/rehearsal success is not evidence that this apply operation exists.

`reference-hashes.json` pins the existing test/fixture/manifest/design references for review without copying their private contents. No repository fixture or test was added.
