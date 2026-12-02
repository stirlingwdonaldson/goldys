# CTB retained-capture checks — 2 December 2026

## Scope and provenance

[Evidence](evidence.json) retains SELECT queries and aggregate results through the existing forced-read-only audit helper. Initial snapshot: 13:31:26 Melbourne, transaction/default read-only both on. Follow-up queries ran in separate bounded read-only snapshots. No production mutation, source access, credentials, person records or new source export occurred.

Exactly six latest stocktake 41/45 pages were privately retained under `/tmp/goldys-ctb-retained-private-20261202` (0700 directory, 0600 files). Original SHA-256 values were verified after copying through `audit.read`; no original payload contents are committed. Prior aggregate field-key inspection found business stock/UOM fields; the potential owner-template-name field was empty on all 842 entries. Original stock descriptions remain private.

## W2 stock transport and parser rehearsal

Run `python3 ops/audits/ctb-retained-20261202/check_private_stock.py /tmp/goldys-ctb-retained-private-20261202` for the non-Java structural check. [Observed results](stock-structural-results.json): stocktake 41 has three pages, 420 occurrences and 420 distinct IDs; stocktake 45 has three pages, 422 occurrences and 422 IDs. Page sizes match advertised totals; all hashes match; no repeated or conflicting original entry byte slices occurred. This preserves original entry text rather than comparing reserialized JSON.

`CtbRetainedCaptureRehearsalTest` is an opt-in pure Java test using the same private manifest. It invokes the existing occurrence parser and refresh transport validator with mocked canonical facades and synthetic header scaffolding supplying independently observed parent/date context. It cannot write canonical data, replace membership or access sources. Execute with `GOLDYS_CTB_RETAINED_DIRECTORY=/tmp/goldys-ctb-retained-private-20261202` in the serialized test slot. The coordinated Java execution accepted all 420/422 entries with zero held/rejected in these sampled pages; Python structural results alone would not establish parser acceptance.

Successful Java parsing would still leave W2 absence-based replacement semantics held. Partial physical scope, atomic source snapshot meaning, empty-response semantics, immutable historical membership and stale/legacy replay protection remain separate requirements. The extra canonical rows and snapshot 41 source discrepancy are not repaired here.

## W7 recipes: no missing latest complete composition evidenced

All 3,354 retained definition/direct-stock/usage capture groups contain exactly the three endpoint types. Latest complete groups cover 674 recipe IDs. All 674 match current canonical definition header/stocks/usages raw-record lineage exactly; zero missing latest lineage groups. This supports **no composition replay needed for the examined retained groups**. It does not certify external completeness, latest source recipes, all optional sections or historical effective recipe versions. Detailed captures remain dated October evidence.

## W7 waste: bounded processing gap now evidenced

All 2,699 retained waste-detail records have qualified parent refs. Selecting latest retained run per payload parent and comparing source identities yields 1,304 distinct retained rows versus 1,034 current canonical observations. Exactly 270 rows across 89 parents have no current canonical identity; existing matched rows have zero quantity/cost differences after the existing four-decimal storage normalization. The absent rows' source costs sum to 7,668.4746, an observed source-value sum, not actual consumption COGS.

All 270 have source date, quantity, line identity and cost fields; date strings match observed English format with zero weekday disagreement. Business dates span 21 July–17 September, with 241 rows before the present canonical span starts on 10 September. No wastage-labelled ingestion failure was found by the bounded failure query. These controls justify a **retained-data parser/recovery feasibility rehearsal**, not immediate publication or a claim that all 270 are valid recoverable observations. Need exact raw manifest, original byte parser pass, duplicate/conflict and full-field baseline controls, plus per-parent transaction/receipt semantics before a proposed apply.

The earlier source-reference-only and refined payload-parent queries are both retained for transparency; quantities/costs must be compared at persisted scale (otherwise 47 harmless precision differences appear). No historical source capture is needed to investigate this retained processing gap. A future bounded recovery must reuse existing `CtbWastageParser` and canonical facade, preserve old source observations and current financial guards, and must never infer source deletions. Production replay/apply requires its own approved exact scope.

## Verification limits

The private Python original-byte structural check passed. Java parser/refresh and application test execution await the coordinator's serialized test slot. No recipe/waste parser replay was executed, no source membership was retired and no production state changed. Retained parity does not prove external source completeness.

## Coordinated execution

The opt-in `CtbRetainedCaptureRehearsalTest` passed against the six privately retained, hash-verified pages: 420/422 source entries accepted through the existing parser/refresh path. This proves transport/parser behavior for those bytes, not absence-as-replacement semantics or physical valuation. No production repair was applied.
