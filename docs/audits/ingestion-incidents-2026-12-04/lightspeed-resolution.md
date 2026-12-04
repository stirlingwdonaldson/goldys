# Lightspeed incident resolution assessment, 4 December 2026

The seven payloads remain held. No connector change is justified by the inspected evidence.
The six payment-joined exports are correctly rejected; the seventh has an unverified shortened
schema. A fresh bounded identity-history comparison finds **every observed receipt-line key
already has exactly one current canonical version**. This rules out a demonstrated missing-key
repair for this bounded set; it does not prove the financial observations are correct or recovered.

## Evidence and reproduced behaviour

Payload labels, complete digests and fourteen run/raw pairs are in the
[identifier register](identifiers.md). The [original investigation](README.md) distinguishes
reproduced behaviour from the unproven parser deployed at the historical failure times.

This review compiled the current source parser, envelope and value/exception classes against
the privately retained runtime dependency jars. It executed the Java parser on all seven exact
retained envelopes, then asserted six unsafe-grain rejections and one missing-header rejection.
SHA-256 digests and every stored row/distinct-key count were independently reproduced locally.
Private probe output is `/tmp/goldys-ingestion-private/lightspeed-resolution-probe.txt`.
No raw customer/staff values or original envelopes are included here.

- L1–L6: `requireReceiptLineGrain` rejects the qualified payment-join fields before parsing.
  L1 has unique IDs and still fails: uniqueness does not establish safe financial grain.
  Existing `unsafeJoinColumnsAreRejectedEvenWithOnlyOneUniqueLine` covers this invariant;
  the ingest-service test covers retained raw evidence and the rejected processing boundary.
- L7: the grain guard finds no qualified forbidden field; parsing fails because
  `Sales Data Receipt Line ID` is missing. A leading unnamed field and shortened names
  do not establish a safe alternate schema. Passing the grain guard is not approval.
- The current guard and qualified-header contract are consistent with the documented
  [source safeguards](../../connectors/source-access.md#source-evidence-guards-27-october-2026).
  Historical exception attribution remains a hypothesis until historical deployed-binary or
  exception evidence is obtained. These reproductions do not identify that binary.

## Bounded history comparison

The parent investigator executed the prepared SELECT under explicit read-only settings;
this workstream performed no production operation. Snapshot: **4 December 2026 22:43:58.690844
Melbourne**; both transaction and default read-only settings were observed `on`.
The safe aggregate [snapshot](lightspeed-membership-evidence.json) is retained with this report;
the identity query inputs remain private.

The query used exact observed source keys, joined only to `source_system = LIGHTSPEED` and
`source_record_ref` in `canonical_sale_item`. It considered all retained canonical versions,
without filtering to the failed raw IDs. Distinct identity membership is a diagnostic count;
no financial rows were deduplicated, aggregated or selected for ingestion. Payload populations
overlap, so their counts must not be summed as a distinct affected population.

| Payload | CSV rows | Observed keys | Keys with one current version | All historical versions | Latest recording, Melbourne |
|---|---:|---:|---:|---:|---|
| L1 `c305450c…` | 1,278 | 1,278 | 1,278 | 1,278 | 2 Nov 19:17:48 |
| L2 `ee4ff3e5…` | 1,609 | 1,608 | 1,608 | 1,608 | 2 Nov 19:17:48 |
| L3 `b5206f62…` | 1,961 | 1,960 | 1,960 | 1,960 | 2 Nov 19:21:29 |
| L4 `1fba768f…` | 3,318 | 3,316 | 3,316 | 3,316 | 2 Nov 19:23:29 |
| L5 `7c963f26…` | 4,847 | 4,845 | 4,845 | 4,845 | 2 Nov 19:23:29 |
| L6 `780810ba…` | 3,824 | 3,823 | 3,823 | 3,843 | 3 Nov 06:05:26 |
| L7 `c4804e54…` | 1,042 | 1,042 | 1,042 | 1,042 | 2 Nov 17:29:44 |

Every payload has zero keys with no canonical history, zero historical-only keys, zero keys
with multiple current versions, and zero keys whose retained canonical versions have different
trading dates. The last measure compares canonical versions with each other, **not** dates in
the rejected source rows. L6 has twenty additional historical versions; their precise keys,
changed fields, authority and supersession chain have not been examined. L7 membership uses
its shortened `Receipt Line ID` literally and remains conditional on confirming that field's meaning.

This narrows recovery: none of the observed keys currently demonstrates an absent identity.
Earlier evidence that failed raw IDs created no canonical rows does not imply their identities
are absent from other observations. Amounts, quantity, tax, cost, adjustments, site, metadata,
raw provenance and resolved projection equivalence were not compared by this membership query.
A later recording timestamp is neither source completeness nor financial recovery evidence.

## Per-payload action, preconditions and stop conditions

All seven remain unresolved; no replay, canonical update or incident-resolution write is proposed
on current evidence. Preserve the original failure records and all current/newer observations.

| Payload | Reviewed replacement population required | Action after obtaining authoritative evidence | Stop conditions |
|---|---|---|---|
| L1 | 26–27 Oct, original report/site/timezone and independent controls | Compare 1,278 observed keys and financial measures with current/history and a verified receipt-line export | Payment/product join remains; source population or controls unproved; any changed value lacks explicit correction approval |
| L2 | 27–28 Oct, same source proof | Compare 1,608 observed keys, including repeated source-key occurrence, without collapsing financial rows | Same conditions; repeated-row meaning unresolved |
| L3 | 28–29 Oct, same source proof | Compare 1,960 observed keys and the repeated occurrence | Same conditions; repeated-row meaning unresolved |
| L4 | 29–31 Oct, same source proof | Compare 3,316 observed keys and both repeated occurrences | Same conditions; population boundaries or repeated-row meaning unresolved |
| L5 | 30 Oct–1 Nov, same source proof | Compare 4,845 observed keys and both repeated occurrences | Same conditions; population boundaries or repeated-row meaning unresolved |
| L6 | 31 Oct–1 Nov, same source proof | Compare 3,823 observed keys, repeated occurrence and twenty additional historical versions | Same conditions; prior supersession authority or newer observations not accounted for |
| L7 | 28 Oct; original complete export definition, all shortened-field meanings, site/timezone and grain | Prefer corrected approved export; compare 1,042 provisional keys and financial controls | Any alias/grain ambiguity; unnamed-field meaning unresolved; date/site/financial mismatch unapproved |

These dates describe retained source values, not proof of complete business-day coverage.
For every payload, request independently controlled source totals and report filtering/join
configuration. A replacement export changes bytes and requires a population-level review;
it cannot establish byte-identical successful processing of these original envelopes.
If reviewed new evidence reveals missing identities outside the observed set, define a separate
bounded missing-only plan. Any correction of an existing key requires explicit authority,
bitemporal preservation and protection of newer observations. Never divide by payment counts,
aggregate joins, discard repeated rows or infer sale numbers from receipt-line prefixes.

Generic whole-payload resolution needs its own qualifying successful exact-byte processing evidence
and deployed capability. The original audit found no later same-digest sale-item run. This fresh
snapshot still reports schema V137, so it supplies no basis for assuming V138 incident routes exist.

## Verification and limits

Passed local assert-based real-sample reproduction for all seven payloads, hashes and row/key
counts; reviewed existing parser/ingest regression coverage. No new production logic or tests were
needed because no confirmed implementation defect was found. Documentation validation (`python3 ops/agents/check.py`) passed: 1,095 links, 19 source hashes,
217 dispositions, 19 skills and 32 installed hashes. The first manual compile missed `ConnectorFailureScope`; adding
the existing dependency allowed compilation and all seven reproductions to complete successfully.

Skipped: full Gradle/backend suites (documentation-only change), source access/re-export, financial
reconciliation, canonical-to-resolved comparison, historical deployment provenance, and all writes,
pushes, merges and deployments. Financial recovery and full population completeness remain unverified.
