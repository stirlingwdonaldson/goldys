# Inventory parent publication and replay limits

CTB stocktake detail is captured and validated in full before its header or counts
are published. One transaction publishes the header, its present native members and
parent receipt. Wastage uses the same bounded parent receipt and atomic present-line
publication. Raw bytes are retained before interpretation and survive publication failure.

A missing wastage line, a changed member date or a moved stocktake header date holds the
whole parent. A missing valued prior stock member also holds it unless the capture is
provably complete: every advertised row is in the retained pages and the lines agree with
CTB's new total within 5 cents. Then the member is superseded, never deleted
([decision](../decisions/2026-12-24-removed-stocktake-lines.md)). Short captures, totals that
disagree and empty captures after valued members still hold. An absent stock member whose quantity and line value
are both null or zero stays current and is counted in the capture qualification
([decision](../decisions/2026-12-11-ctb-zero-valued-stock-absence.md)). No omission
creates zero. A first empty capture records delivery evidence and
creates no count/waste facts. Native signed stock line IDs, including recipe IDs,
remain unchanged; wastage retains its existing positive line identity contract.

Parent receipts link every detail page and the stocktake header raw record. Retained
run start and page fetch times establish a local capture interval only. Older or
overlapping accepted intervals are held; existing inventory receipts newer than an
incoming start also hold it, conservatively including historical equal-value receipts.
These checks do not establish upstream revision ordering, source completeness,
physical stock completion, replacement/deletion semantics or accounting correctness.

`inventory_parent_capture` retains the published or held outcome. Failed writes roll
back header and members together; the same complete manifest can retry a transient
publication failure after ordering and membership checks. Repeating a published
manifest does not manufacture versions or overwrite a later correction. The [retained parent recovery operator](ctb-inventory-capture-recovery.md) provides
bounded exact-capture preview/apply and actor audit evidence after a restart. Other hold
reasons require evidence review. A recapture with the same content digest as the latest
held capture, while canonical facts are unchanged, is recorded in
`inventory_parent_capture_observation` against that hold instead of creating another
held capture and failure. The source run/failure remains visible through
connector health and retained failure history; a later unrelated success is not closure.

The opt-in `app.stock-wastage-canonicalize=true` individual-page replay is now withheld
before scanning or writing. Enabling it fails explicitly with
`INVENTORY_REPLAY_WITHHELD`; keep it disabled for ordinary application startup.
Historical recovery must first reconstruct reviewed complete parent/page groups with
their original header and dates. No historical repair or source withdrawal is authorized
by the live publication path. Stocktake 41's independent header/detail discrepancy
and previously retained obsolete membership still require source controls and a
separately reviewed recovery. Stock observations are not continuous balances or actual COGS.

Canonical inventory numeric equality uses the existing PostgreSQL `numeric(14,4)`
storage equivalence, including its half-away-from-zero ties. This prevents distinct
recaptures of the same high-precision source values from manufacturing versions after
DB storage rounds them. Parser inputs, raw bytes and parent manifest precision are
unchanged; a change at the stored fourth decimal still produces a new version. This
is not an accounting materiality threshold or a source rounding/aggregation policy.
