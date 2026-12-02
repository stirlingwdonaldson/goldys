# Independent CTB wastage review — 2 December 2026

**APPROVE by inspection after the native-ID and parser-redaction fixes. No remaining
required finding in the reviewed CTB change.** Runtime verification belongs to the
coordinator: the coordinator reports 103 focused tests passed and the full backend
suite is running. This reviewer did not execute tests or independently attest those
results. Final full-suite and format outcomes must be recorded before release claims.

## Scope and evidence

Read-only review of the working diff in `/tmp/goldys-ingestion-reliability`, based
on supplied current main `b3c28bd2`. Reviewed `CtbClient`, `CtbConnector`,
`CtbWastageParser` and their three matching test files, plus the transactional
`CanonicalWastageIngest`/`CanonicalWastageService` boundary and current source-access
guidance. The reviewer did not implement these CTB changes. No production, source
retrieval, credential/environment/private-backup access, external communication,
tests/build or code edits were performed for this review. This report is its only write.

## Pagination and parent publication

Both wastage endpoints now require an explicit integral, nonnegative, int-range
`totalCount`; missing/null/string/fractional/overflow values become invalid rather
than falling back to the returned array size. Each captured page enters the raw sink
before connector-level shape/count validation. Header and detail pages require a
data array, stable advertised total and exact expected occurrence count. Existing
page bounds remain. Duplicate header identities reject the incomplete population.

Detail capture retains every accepted page of one parent before constructing its
publication batch. Every parsed line must identify that requested parent and have a
positive line ID. Conflicting repeated line identities hold that parent; identical
JSON observations collapse without inventing a second fact. Reasons, null costs and
each selected line's actual page raw ID survive mapping. Only after validation does
the existing transactional `recordAll` writer accept the batch. Another parent can
continue through the existing per-parent failure collection. No absence retires a
previous canonical member and no history is deleted.

Tests inspected include a genuine 450-row/three-page fixture, second-page empty or
changed/invalid-total failures, wrong parent, conflicting duplicate and malformed
shape, retained page assertions and no canonical batch call on failure. Existing
bad-parent isolation remains covered. These tests exercise the connector boundary;
they do not prove vendor snapshot consistency or external completeness.

## Resolved identity finding

The earlier required finding was numeric coercion: the proposed header path used
`canConvertToInt` followed by `asInt`, permitting fractional IDs to select a different
parent; detail parsing could overflow a larger integer into another positive ID.
The final header path calls the same checked integer parser as detail. Integral
numbers must fit int range; accepted integer strings pass `Integer.parseInt`;
fractional or overflowing inputs fail before publication. Existing positive-ID and
requested-parent checks remain. Regression cases explicitly cover fractional and
overflowing headers without any detail request, and overflow in both detail identity
fields. This finding is resolved by inspection.

## Parser failure privacy

Invalid dates, required integers and decimals now produce fixed field/reason text.
Rejected source values and `NumberFormatException` causes are removed. Malformed JSON
also has fixed text and no retained parser cause, closing the path by which an error's
stack trace could otherwise expose source fragments despite a safe outer message.
Inspected sentinel regressions assert both message redaction and absence of causes,
including malformed JSON. Existing raw evidence remains the diagnosis source.

## Remaining limits

This approves the bounded ordinary-ingestion guard by inspection, not historical
recovery or source population acceptance. The newest-60 detail selection remains;
this does not revisit all historical waste or recover the handoff's missing 270
identities. Stable totals and page lengths cannot independently establish coherent
vendor snapshots or absence/deletion authority. Historical exact-byte recovery,
financial corrections, stock membership decisions and deployment require their
separate controls and authorization. No new sample hit rate, production timing or
external completeness claim was established here.

Skipped: all test/build execution, live API/DB/UI checks, source guarantees and
production operations. Material residual risk is mistaking validated captured
pagination for verified full source history; the implementation does not grant that
authority.
