# Historical population resolution review

## Evidence and result

All 63 populations remain **blocked on specific population proof**. None is established repaired or eligible for dismissal. No source fetch, replay, resolution, deployment or production mutation was performed. This workstream inspected private retained metadata only; the lead agent separately executed bounded read-only aggregate queries using the existing audit helper.

The original [evidence](evidence.json) and [identifier register](identifiers.md) preserve the earlier snapshots. [Population scope evidence](population-scope-evidence.json) adds every run's exact distinct request references, original metadata hash, and canonical lineage aggregates without payloads or person fields. The additional lineage snapshot was 4 December 2026 22:44:22 Melbourne, with both read-only settings observed on. It is separate from the original snapshot, not a shared atomic snapshot. The lineage query covered `canonical_daily_sales`, `canonical_product_sales`, `canonical_sale_item`, `canonical_stocktake`, `canonical_stock_count`, `canonical_labour_entry` and `canonical_reservation` (not every raw-only or source-fact dataset). There were 97 aggregate lineage rows across these seven tables, zero linked revenue/inventory/Tanda capture receipts and zero non-null typed failure scopes for the selected 63 runs. Absence of a receipt/stage is not proof that no canonical work occurred.

## Each CTB revenue run

**B0:** no retained bytes; blocked on original source request/window authority. **B1:** bytes retained; blocked on complete source/page/member/publication proof. All 60 have null input watermarks, no retained processing stages and no linked revenue capture manifest. Raw counts cover all connector datasets. Fetcher `ctb-revenue` also carries sale-item pages, so its count is not a daily-revenue entry count. A date range below gives actual reference extrema and distinct reference count, not an inferred requested range. The JSON preserves the complete reference set.

Canonical column gives all original-raw-linked versions/current versions, summed across the seven audited domains; it is lineage only, not source equivalence or projection proof. Domains/counts are separate in JSON. Unchanged observations may be no-ops with earlier raw lineage; zero does not establish absence. Supersession/current counts cannot establish field equality without source membership and field comparison.

| Run | All raws | Revenue raws/null refs | Sale-item references | Canonical versions/current | Class |
|---|---:|---:|---|---:|---|

| `e7245662-4904-4538-aaaf-ba26f84be65a` | 0 | 0/0 | unknown | 0/0 | B0 |
| `209bff51-d1df-487c-ae2d-427e561f9925` | 0 | 0/0 | unknown | 0/0 | B0 |
| `b0eeea9d-80d7-4653-a379-7f642ba42db7` | 0 | 0/0 | unknown | 0/0 | B0 |
| `847b662a-ccdb-42ab-acbf-8704834b8e7e` | 0 | 0/0 | unknown | 0/0 | B0 |
| `2c15d5f8-4537-44ab-a5fc-8d529878a700` | 0 | 0/0 | unknown | 0/0 | B0 |
| `89468f6b-d8a2-4e66-b548-ba9338716d11` | 0 | 0/0 | unknown | 0/0 | B0 |
| `8973e6bf-e669-4d31-a7d8-a074364cfc16` | 0 | 0/0 | unknown | 0/0 | B0 |
| `4134cb39-e876-48eb-aa2d-0d4f05e1b883` | 0 | 0/0 | unknown | 0/0 | B0 |
| `8b477773-bd6f-4e4e-b2d7-f461ba279f32` | 0 | 0/0 | unknown | 0/0 | B0 |
| `87e4a4f7-6530-43bd-beed-7bb0daef6243` | 0 | 0/0 | unknown | 0/0 | B0 |
| `0307cb54-d2b1-4337-9bff-dff789339737` | 0 | 0/0 | unknown | 0/0 | B0 |
| `c4ba38bb-4cf7-4e83-b461-d6f674f59d25` | 0 | 0/0 | unknown | 0/0 | B0 |
| `607f4a2e-42ae-4526-926d-bfbfb3439c31` | 0 | 0/0 | unknown | 0/0 | B0 |
| `35599c29-20d1-4172-bf35-4cec4275da0b` | 0 | 0/0 | unknown | 0/0 | B0 |
| `167142e5-c7d0-4bbc-ac69-0502dea9ba69` | 0 | 0/0 | unknown | 0/0 | B0 |
| `45a35389-6f88-41a5-b943-cca0caad33dd` | 0 | 0/0 | unknown | 0/0 | B0 |
| `6bb17e4f-aac6-4345-9eea-f9410963c09e` | 107 | 97/97 | unknown | 179/160 | B1 |
| `bf8647b9-ec58-4973-8379-8d548149cce0` | 107 | 97/97 | unknown | 10/1 | B1 |
| `567573a9-5b69-482b-8a5c-94ed3a7275c1` | 107 | 97/97 | unknown | 28/2 | B1 |
| `ff46b157-78a8-472c-9c83-c6783ef95546` | 107 | 97/97 | unknown | 142/135 | B1 |
| `2f11aeea-e662-480f-b609-6d13c2a0941e` | 107 | 97/97 | unknown | 8/8 | B1 |
| `5929ef92-bbb2-4d34-8f57-dde0beb24041` | 107 | 97/97 | unknown | 184/184 | B1 |
| `53169c24-4af1-4390-a3ad-63c0a48c78e0` | 107 | 97/97 | unknown | 200/200 | B1 |
| `1bfab3fb-125c-4d9d-85d1-ff05467b4854` | 107 | 97/97 | unknown | 186/186 | B1 |
| `a6fd8fae-e038-4006-a705-a8436cbbcaf9` | 0 | 0/0 | unknown | 0/0 | B0 |
| `5dcf83bd-3a99-439d-9d7d-89392860df4d` | 35 | 3/2 | 2026-07-19 (1) | 1/1 | B1 |
| `90435676-8821-41e6-9263-0572b8a31722` | 35 | 3/2 | 2026-07-20 (1) | 1/1 | B1 |
| `b1c97bc9-fc41-4b5e-9278-e9c2dac02f54` | 35 | 3/2 | 2026-07-21 (1) | 1/1 | B1 |
| `b109d53f-a2e2-47fb-a88e-eab2c02ab5e2` | 35 | 3/2 | 2026-07-22 (1) | 1/1 | B1 |
| `e6219b72-819a-46dd-bd4a-b54ed580649a` | 35 | 3/2 | 2026-07-23 (1) | 1/1 | B1 |
| `6682b688-5294-403c-972c-490bf0cd4f36` | 35 | 3/2 | 2026-07-24 (1) | 1/1 | B1 |
| `fdb2830f-1deb-40d8-853e-6822539764c5` | 0 | 0/0 | unknown | 0/0 | B0 |
| `e7fffc96-1486-4cc7-8b76-146bc98c0ff3` | 36 | 4/3 | 2026-07-25 (1) | 2/1 | B1 |
| `c9530244-3ed0-44bf-8f39-ff4904b1a0a0` | 108 | 16/3 | 2026-07-25 … 2026-08-06 (13) | 1648/1647 | B1 |
| `a80834a2-b477-44bf-afcf-ea90ddb39bb9` | 107 | 96/3 | 2026-07-25 … 2026-10-23 (91) | 10539/10462 | B1 |
| `94fb403d-155d-4d3b-8542-506413249ba5` | 9681 | 96/3 | 2026-07-25 … 2026-10-23 (91) | 79/32 | B1 |
| `e0a30c6e-2875-4358-9db1-a7ae11e61d2b` | 9681 | 96/3 | 2026-07-26 … 2026-10-24 (91) | 66/66 | B1 |
| `682faa54-6eb5-4ffd-adf3-f1ce4c852d4f` | 90 | 90/3 | 2026-07-26 … 2026-10-18 (85) | 1/0 | B1 |
| `fc11c9be-b3c8-4c5d-8244-807fc8e81def` | 9680 | 95/3 | 2026-07-27 … 2026-10-25 (90) | 1/1 | B1 |
| `f7b2e911-210d-4882-be76-49fcd5cf2a48` | 9681 | 96/3 | 2026-07-28 … 2026-10-26 (91) | 146/146 | B1 |
| `a6d80ac2-c9f1-4ca8-9b37-8e946011898b` | 9737 | 96/3 | 2026-07-29 … 2026-10-27 (91) | 140/140 | B1 |
| `b86b241b-8cca-4628-8c0f-c295baf72ba7` | 280 | 94/0 | 2026-07-30 … 2026-10-28 (91) | 111/111 | B1 |
| `60b06bcb-a26a-4d3d-9460-6e6f6c329395` | 283 | 97/3 | 2026-07-31 … 2026-10-29 (91) | 131/131 | B1 |
| `1d689457-bff4-4b9d-853e-0fe594dfa3c7` | 0 | 0/0 | unknown | 0/0 | B0 |
| `ef6fd72a-ba8e-4545-bc81-481fa9d1ce70` | 283 | 97/3 | 2026-08-02 … 2026-10-31 (91) | 305/305 | B1 |
| `e9b1ffa4-7a36-49c2-9819-ccca558ba002` | 283 | 97/3 | 2026-08-03 … 2026-11-01 (91) | 196/196 | B1 |
| `188a8c6d-f8c8-48b0-af8c-ab0e0a9a743f` | 281 | 96/3 | 2026-08-04 … 2026-11-02 (90) | 158/158 | B1 |
| `8be83187-285f-43e4-bd2c-cc4d53b30dfe` | 361 | 97/3 | 2026-08-05 … 2026-11-03 (91) | 8771/7184 | B1 |
| `f51ff7cb-6eb8-4c17-97ea-013f00210286` | 361 | 97/3 | 2026-08-06 … 2026-11-04 (91) | 772/0 | B1 |
| `74ce0158-36c2-4a9f-adf1-66051acc7706` | 365 | 97/3 | 2026-08-07 … 2026-11-05 (91) | 1370/511 | B1 |
| `689d52e7-f926-4eb7-a40b-6ed06f6224b3` | 365 | 97/3 | 2026-08-08 … 2026-11-06 (91) | 1026/174 | B1 |
| `3eb979ed-afe8-472e-85d1-921e9f472989` | 366 | 97/3 | 2026-08-09 … 2026-11-07 (91) | 963/178 | B1 |
| `8b4cfaf5-e69b-42c0-a45a-e17a0a3d9dad` | 368 | 98/3 | 2026-08-10 … 2026-11-08 (91) | 991/206 | B1 |
| `007119df-b9b2-410d-9e1e-984ad5b9e0dc` | 371 | 98/3 | 2026-08-11 … 2026-11-09 (91) | 1843/386 | B1 |
| `ad2cfce1-e06b-40da-8d08-f9a1fee669a4` | 371 | 98/3 | 2026-08-12 … 2026-11-10 (91) | 1543/707 | B1 |
| `9510b4ed-b367-4586-b361-dc6aee1abe08` | 371 | 98/3 | 2026-08-13 … 2026-11-11 (91) | 1018/184 | B1 |
| `d3b3cb29-47e3-46f7-8d38-48d541bee02f` | 371 | 98/3 | 2026-08-14 … 2026-11-12 (91) | 983/168 | B1 |
| `cc8dd81a-22c4-4556-a40f-d0b3cae09540` | 371 | 98/3 | 2026-08-15 … 2026-11-13 (91) | 964/160 | B1 |
| `436ab86b-f668-4e4c-b7e3-f4b64d7f9004` | 371 | 98/3 | 2026-08-16 … 2026-11-14 (91) | 991/175 | B1 |
| `8c9015ee-f157-4ba4-97bc-8200e0384d32` | 373 | 99/3 | 2026-08-17 … 2026-11-15 (91) | 1009/205 | B1 |

The 19 B0 runs cannot be replayed from the ledger. For the 41 B1 runs, retained metadata does not supply endpoint/page boundaries, advertised totals or terminal-page proof. All 3,230 revenue-fetcher pages remain evidence rather than complete legacy captures. Null references cannot acquire dates from reception time or adjacent page order. Do not manufacture capture manifests. Other retained datasets in these runs are enumerated in JSON; a revenue manifest would not certify them.

## Interrupted populations

| Run | Retained scope | Classification and missing proof |
|---|---|---|
| CTB detail `26cc8653-1467-4b44-bdb0-05b7aca73b0a` | One `ctb-stocktake-detail` raw `adeaca1b-62eb-459b-b761-37eac4621bda`, 586,081 bytes; digest `843060fb78b7318892709fb415216fe542f52f8a399426a3072a9975a763bdb8`; null source reference | Blocked: parent/header, requested pages, advertised totals, source identities and field correspondence unproved. Not July product-sale-detail recovery. |
| OpenTable `6dc5313a-3119-4c24-adf6-37ee6b9aa187` | 140 distinct half-month reservation request labels, January 2020–October 2025 inclusive; 48,748,778 bytes; input `FULL` | Blocked: restaurant scope, actual requested remainder, pagination totals/termination, native reservation membership and field correspondence unproved. `FULL` is not completeness. |
| Tanda `03ee2740-99cf-4fe0-9068-ce826c6bb512` | 44 responses: locations 1, departments 1, users 1, schedules 10, leave 1, timesheets 30 | Blocked: original generation, native location/team scope, pagination termination, revision and publication membership unproved. Modern V128 ordering cannot be assigned retroactively. |

The OpenTable run has 12,262 original-raw-linked reservation identities/versions, all current in the lineage snapshot. This establishes some publication to canonical, not complete reservation population or resolved publication. CTB detail and Tanda have no original-raw-linked canonical versions in the seven queried tables; unchanged/no-op observations or other raw lineage remain possible. All three lack retained processing stages and linked capture receipts.

OpenTable labels cover all 140 half-month slots in 70 consecutive months, from `2020-01-01..2020-01-15` to `2025-10-16..2025-10-31`. These establish retained request labels only: each response can still be partial. Verify source `reservationId`, venue-local visit time, category/walk-in status and party size against superseded/current canonical versions and resolved publication. Do not match guests by name or claim reviews/menu recovered from reservations.

Tanda schedule requests cover seven consecutive windows, 2 November–15 December 2026. The weeks starting 23 November, 30 November and 7 December retain page 2; the other four retain page 1 only. The 30 daily timesheet requests cover 2 November–1 December, all page 1. Department/user/leave requests are page 1; leave spans 2 November–15 December. Page size is 100. These references do not prove later pages unnecessary. Verify native `tanda:schedule:<id>`/`tanda:shift:<id>`, independent roster/worked measures, source and team revisions, native scope and published members. Missing measures remain missing. Legacy null revisions cannot be filled from capture time.

CTB detail identity requires parent-qualified `stocktake:<stocktakeId>:<lineId>` and dates from its header. `stocktakeDetailId` and capture time cannot supply them. The original request/header linkage and all page totals are required before evaluating exact original-entry duplicates under the current accepted policy. Existing inventory recovery requires an already complete parent receipt; it cannot bootstrap this unscoped page.

## Proposed action scope and safeguards

The concrete next action for all listed IDs is **evidence acquisition and comparison only**. For B0 obtain original endpoint, tenant and requested window or an explicitly approved new historical scope. For B1 obtain each dataset's page boundaries/totals/termination, native members, dates/measures and authority, then compare canonical history and projections. For the three interruptions obtain the specific missing proofs above. No existing retained-capture apply action is eligible: zero relevant receipts were found. No production action is requested by this packet.

Once source authority and exact bounded scope are independently established, prepare a separate approval packet for a normal guarded new capture or an existing eligible complete receipt. Expected effects must identify exact native members and verified changed fields; no absence withdrawal, hold bypass or global backfill. Verify original lineage, supersession, current field values, published receipt membership where supported, and resolved projection readiness separately. A successful new capture does not certify the original population or authorize dismissal automatically.

Preserve original raw bytes/digests, failure/stage history, canonical versions, overrides, prior publications and the private evidence packet before temporary files expire. Stop on missing parent/tenant/page evidence, hash mismatch, conflicting duplicate identity, unproved source revisions, changed approval preview, stale publication or projection readiness failure. Never delete ledger/failure rows or infer repair from later success, overlap or matching totals.

## Verification and remaining limits

Local assert-based metadata checks cover exactly 60 CTB runs plus the three named interruptions, the 19/41 split and 3,230 revenue-fetcher pages. Documentation validation uses `python3 ops/agents/check.py`. No application code changed, so backend/frontend suites were skipped. Row-level source identities and field equivalence, upstream completeness, historical deployment and final resolved publication remain unverified; original-raw canonical counts are the bounded evidence available, not recovered-population certification.
