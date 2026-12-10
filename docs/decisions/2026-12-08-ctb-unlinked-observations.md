# CTB unlinked sale-item observations

The 8 December retained sale-recipe page contains 200 observations: 156 positive
link IDs and 44 negative IDs with `recipeId=-1` and `isRecipeActive=false`.
The positive-only parser guard from PR #319 rejects this established source shape.
Across the four-day retained sample, 113 negative IDs occur against multiple stock
codes. They cannot safely identify enduring canonical recipe links.

Accept exactly this negative-ID/unlinked shape as an observation. Count it in page
population, retain its authoritative raw bytes, and keep source
product mapping keyed by stock code. After all pages validate, publish only positive
link IDs through the existing transaction. Zero, overflow, fractional/string IDs and
negative IDs claiming an assigned/active recipe remain failures. Duplicate identity
checks apply to positive IDs; a repeated negative ID fails only when its stock code or
description differs (amended 11 December 2026 after the 8 December batch rejection).
No skipped row can make a short page complete, and no earlier page publishes before later validation.

Existing negative canonical rows remain historical evidence; this fix neither
reassigns them nor carries their product IDs to another item. Their negative recipe
IDs are already excluded from assigned recipe matching. Missing positive links do
not authorize withdrawal, including when an unlinked observation has the same stock
code. Existing positive identity, supersession, no-op replay, and matching rules stay
in force. Historical cleanup or authoritative unlinking needs a separately evidenced
identity/absence policy; it must not be inferred from source row position.

The sanitized failed-page fixture preserves all 200 row positions, numeric IDs,
sentinel values, booleans and null shapes. Product codes, descriptions, recipe names
and folder names are replaced while preserving equality and blank/null shapes.
The page contains 193 distinct stock codes including a blank code on four rows;
196 nonblank observations (192 distinct codes) remain eligible for product mapping. The integration transport advertises a synthetic
201-row capture to exercise a second page; the original observed total was 710.
See the [investigation](../audits/recent-data-runs-2026-12-08/README.md).
