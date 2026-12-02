# Thirteen-scope Lightspeed control assessment

Observed offline: 2026-12-02T17:13:30.470344+11:00. No new production query. Machine-readable fields, exact input/control paths, full hashes, fresh row/identity counts and Decimal sums: [lightspeed-control-matrix.json](lightspeed-control-matrix.json).

**Result: all thirteen scopes partially satisfied; none fully satisfied.** “Satisfied” below applies only to a specific aggregate check, not recovery authorization. The pre-existing dossier's “Missing” independent-window control is compatible with partial support from dependent reports; do not rewrite its historical bytes.

## What the controls actually contain

- `/home/stiring/goldys-lightspeed-handoff-20261126/original-downloads/Sales By Product.csv`; SHA-256 `52a62301dc9c079daac9d9b06e7ef51b886cac504998f38e1bdf14865b6fe8d2`; 430 bytes; 4 product-label rows plus one total. Quantity **4**, gross **36**, tax **3.27**, derived net **32.73**. Product-row sums equal the total row and corresponding sale-line sums.
- `/home/stiring/goldys-lightspeed-handoff-20261126/original-downloads/Sales By Product (1).csv`; SHA-256 `cf66aa9c20eb2d566fe25fba1f58e9d7b25473b1ca908efeafcae6a03ef3aa77`; 64,938 bytes; 706 product-label rows plus one total. Quantity **454317**, gross **6440790.38**, tax **583412.68**, derived net **5857377.70**. Product-row sums equal the total row and corresponding sale-line sums.

Control headers: product name, quantity, total inc tax, total tax, cost inc tax, quantity share, sales share and gross profit %. There is **no net field, date, site/account ID, receipt-line ID, refund/discount/adjustment field**. Net is gross minus tax; agreement with original explicit net is an arithmetic reconciliation, not an independently observed net control. Cost and profit columns are not accepted as recovery controls; notably the annual reported cost exceeds revenue and requires its own basis investigation before any cost use.

## Provenance, filters and independence

Retrieval narrative: `/home/stiring/goldys-lightspeed-handoff-20261126/goldys-history-manifest.md` (full hash in JSON), dated retrieval 26 November. It records Product sales dashboard → Sales By Product, site **Goldy's Tavern**, inclusive Sale Closed Date for the day/year, all other filters “any value” including status, unformatted download and custom 5,000-row cap. Observed 4/706 product rows fall below that cap; this rules out reaching the requested cap, not upstream omissions. These filters are **narrative evidence**, not embedded CSV metadata or freshly verified saved-query/screenshots. No additional platform access was performed.

Original sale-line queries used Australia/Melbourne and half-open Sale Closed Date ranges, no explicit site/status/product filter, All results, no payment or Product Salelines Product ID join. All inspected originals carry site 96181. Site name→96181 is inferred from the same signed-in account; company name/ID and independent association remain unconfirmed. Control report timezone was not confirmed. Neither date-only report proves the venue's02:00 trading boundary; do not shift calendar-date facts automatically.

These are separately executed reports at a different aggregation grain in the **same Lightspeed Insights system**, sharing measures and potentially the same semantic model and source omissions. They provide useful cross-report agreement, not independence from source-system/semantic/filter errors. The CSV alone cannot prove query lineage or that the controls were independently configured. A different filename provides no independence. Product labels are not permanent product or receipt-line identities. Equal annual totals permit offsetting monthly errors, swaps, omitted/duplicated equal-value records and shared upstream errors. Matching a four-product day is stronger window-specific aggregate corroboration, but still not receipt-line identity proof.

## Matrix

Shared statuses for every row: retained-original hash/row/ID checks **satisfied locally**; filter provenance and site/date qualification **partial**; independent receipt-line population control **missing**; adjustment components/treatment control **missing**. Selected CSVs lack adjustment fields; zero adjustment is not inferred and financial totals must not be adjusted again. The controls below do not establish discounts/refunds/cancellations inclusion beyond the documented any-status filter. Signed quantity totals preserve the original signs, but net cancellation can mask omissions.

Each source path is `/home/stiring/goldys-lightspeed-handoff-20261126/original-downloads/goldys-melbourne-sale-lines-<scope>.csv`. Full supporting-control path/hash appears above and in each JSON record.

| Scope | Overall | Original SHA-256 | Rows | Quantity / net / tax / gross | Window-specific control and reason |
|---|---|---|---:|---|---|
| 2023-12-31 | Partially satisfied | `a0f7754d108b726e88cb773de9979397f700dd74a3b5292ab619be7fd226ccc1` | 4 | 4 / 32.73 / 3.27 / 36.0 | Day quantity/gross/tax aggregate satisfied; net derived. Identity, adjustments, control timezone/account qualification missing. |
| 2025-01 | Partially satisfied | `3db16d4f507173bf2d0ed8efb234d3a2549b432fa5635da4cf6cfc727bb69d15` | 32,076 | 35154 / 445833.68 / 44444.51 / 490278.19 | Monthly control missing. Annual report supports twelve scopes jointly only; cannot isolate this month. |
| 2025-02 | Partially satisfied | `29dd9634bdfde0e60e3732b34bec15ff726e41bdcc8de3530e0b0f097ccedfeb` | 29,793 | 31946.0 / 394644.81 / 39328.65 / 433973.46 | Monthly control missing. Annual report supports twelve scopes jointly only; cannot isolate this month. |
| 2025-03 | Partially satisfied | `4d114b92645b9ecb97fd923b6b752d1165943a3a09595783fda3fe14e0fd11d6` | 32,772 | 37352.5 / 460321.87 / 45830.39 / 506152.26 | Monthly control missing. Annual report supports twelve scopes jointly only; cannot isolate this month. |
| 2025-04 | Partially satisfied | `9dba2c05848739468105d820da6d292758cf1bf9c6ddaf07cf1b5832ca853317` | 29,359 | 32138 / 421527.52 / 42036.19 / 463563.71 | Monthly control missing. Annual report supports twelve scopes jointly only; cannot isolate this month. |
| 2025-05 | Partially satisfied | `0acb33d686b980255173d36068ae74c35e6adfe528c639bc1366f28b2e6cb5ed` | 36,276 | 40948.0 / 518004.81 / 51666.63 / 569671.44 | Monthly control missing. Annual report supports twelve scopes jointly only; cannot isolate this month. |
| 2025-06 | Partially satisfied | `76f2edf7a6f73163a09a69305187626e8b77149d9f9f51e9b7467529976b7c3b` | 31,331 | 34054 / 444185.44 / 44314.94 / 488500.38 | Monthly control missing. Annual report supports twelve scopes jointly only; cannot isolate this month. |
| 2025-07 | Partially satisfied | `5d7c961b871c8bb353793daf24411746a64fdc1fa0ded50230a42ea58d05d939` | 31,361 | 34384.5 / 434154.36 / 43297.89 / 477452.25 | Monthly control missing. Annual report supports twelve scopes jointly only; cannot isolate this month. |
| 2025-08 | Partially satisfied | `1e519009aa3f5f970177378d8079ee39e4801e489ba64b4da886201142eac8c4` | 35,806 | 39136 / 514502.30 / 51310.36 / 565812.66 | Monthly control missing. Annual report supports twelve scopes jointly only; cannot isolate this month. |
| 2025-09 | Partially satisfied | `fc6bfebb9d8f7440211f137d55346f5fd93c2e2043ae78652fb93da3b456abec` | 32,965 | 36778.0 / 472632.44 / 46979.07 / 519611.51 | Monthly control missing. Annual report supports twelve scopes jointly only; cannot isolate this month. |
| 2025-10 | Partially satisfied | `23ee0c60a16acea6d03027deeb5162788e9bca40447ced3166fbe1f98ce4e2ac` | 36,162 | 39111.5 / 508751.57 / 50574.83 / 559326.40 | Monthly control missing. Annual report supports twelve scopes jointly only; cannot isolate this month. |
| 2025-11 | Partially satisfied | `888683cb807a74db1004247f100f39745022e704ccdde43b1d5840a69f087873` | 39,858 | 44533.5 / 587622.31 / 58454.21 / 646076.52 | Monthly control missing. Annual report supports twelve scopes jointly only; cannot isolate this month. |
| 2025-12 | Partially satisfied | `6dabf7b212c2891f8318e938e617afc2995fe1a3669e0b57a9ca2dbca8269d0a` | 43,497 | 48781 / 655196.59 / 65175.01 / 720371.60 | Monthly control missing. Annual report supports twelve scopes jointly only; cannot isolate this month. |

Annual originals sum to quantity454,317, net5,857,377.70, tax583,412.68 and gross6,440,790.38 exactly. The day sums to4/32.73/3.27/36.00. No original deficiency was found requiring replacement.28 January and25 December2025 remain unobserved, not certified closure or zero. None of this authorizes production recovery or fourteen financial corrections.
