# W0 Lightspeed control dossier — 2 December 2026

The thirteen selected files are fully cross-referenced below; **all remain held for
independent window controls and scope qualification**. This completes the local
evidence crosswalk requested by [next phase A](next-phase.md#ordered-first-tranche),
not W0 source acceptance or authorization to apply W1. The [PRD](../../prd.md),
[SRS](../../srs.md), [source access](../../connectors/source-access.md) and
[identity contract](../../connectors/matching-and-identity.md) govern.

## Evidence and date basis

[Machine dossier](../../../ops/audits/next-phase-controls-20261202/dossier.json)
retains each full SHA-256, byte length and window, sourced from the committed
[immutable manifest](../../../backend/src/main/resources/lightspeed-history-20261126.json)
and [retained-original aggregate](../../../ops/audits/lightspeed-rehearsal-20261202/baseline-summary.json).
[Offline reproduction](../../../ops/audits/next-phase-controls-20261202/README.md)
pins inputs and reuses the [lifetime inventory](../../../ops/audits/lifetime-coverage/README.md).
No original CSV was opened or rehashed in this task; the dossier binds their
previously recorded original hashes rather than claiming fresh original-byte verification.

Every selected export uses source-observed Australia/Melbourne **sale-closed
calendar dates**, retaining signed quantities and supplied gross/tax. Net is
gross less tax in the manifest. No event instant or 02:00 trading boundary is
inferred. Payments retain their own date-only payment-created basis; legacy
reconciliation-date headline observations cannot silently become comparable
sale-closed controls. CTB's POS-derived sales are a dependent feed. Regular hours
confirmed in November 2026 cannot explain historical absent dates.

All files report site 96181. The documented 35 receipt-evidence batches associate
it with Goldy's Tavern, but upstream company association remains unconfirmed.
Dated account/site/company evidence or explicit acceptance of the site qualification
is still required. First-use and end-of-use remain unknown for every dataset;
23 November 2020's earliest retained observation is not an inception date.

## Per-file coverage check

File names are `goldys-melbourne-sale-lines-<window>.csv`. Exact hashes and source
financial/quantity controls are in the machine dossier; hash prefixes below are
navigation aids. Canonical rows/days are the dated 12:49 inventory's monthly
sale-item observations, **not fresh candidate counts**. The 13:15 rehearsal baseline
separately records the same combined 41,743 selected current rows, but this does
not prove current production state or authorize subtracting counts into write plans.

| Selected window | SHA-256 prefix | Source rows / observed days | Dated canonical rows / days | Independent window control |
| --- | --- | ---: | ---: | --- |
| 2023-12-31 only | a0f7754d108b | 4 / 1 | unavailable for selected day | Missing |
| 2025-01-01–31 | 3db16d4f5071 | 32,076 / 30 | 2,595 / 30 | Missing |
| 2025-02-01–28 | 29dd9634bdfd | 29,793 / 28 | 2,214 / 28 | Missing |
| 2025-03-01–31 | 4d114b92645b | 32,772 / 31 | 2,609 / 31 | Missing |
| 2025-04-01–30 | 9dba2c058487 | 29,359 / 30 | 2,625 / 30 | Missing |
| 2025-05-01–31 | 0acb33d686b9 | 36,276 / 31 | 3,087 / 31 | Missing |
| 2025-06-01–30 | 76f2edf7a6f7 | 31,331 / 30 | 2,756 / 30 | Missing |
| 2025-07-01–31 | 5d7c961b871c | 31,361 / 31 | 4,062 / 31 | Missing |
| 2025-08-01–31 | 1e519009aa3f | 35,806 / 31 | 3,932 / 31 | Missing |
| 2025-09-01–30 | fc6bfebb9d8f | 32,965 / 30 | 2,596 / 30 | Missing |
| 2025-10-01–31 | 23ee0c60a16a | 36,162 / 31 | 2,882 / 31 | Missing |
| 2025-11-01–30 | 888683cb807a | 39,858 / 30 | 7,037 / 30 | Missing |
| 2025-12-01–31 | 6dabf7b212c2 | 43,497 / 30 | 5,348 / 30 | Missing |

Each 2025 month is populated yet known incomplete in the dated baseline. Matching
observed-date counts cannot certify row populations: February contains every
calendar date but only 2,214 canonical rows against 29,793 selected export rows.
A held January, a passing parser or a complete February date grid cannot certify
February or its neighbours. Expected **external** monthly identity populations,
signed quantities, net/tax/gross and adjustments are unavailable for every row.

All 206 headline absence dates remain enumerated verbatim in the machine dossier,
with their original scope and cutoff view; none becomes closure, zero or
before-first-use. The selected exports leave 28 January and 25 December 2025
unobserved (363 observed 2025 dates). They require contemporary closure/verified-empty
evidence; do not add zero facts. The 1 December cutoff is an inclusive completed-day
inventory boundary, not proof of complete receipt. Assessment-day current-feed
receipt/completion remains a separate pending state; it does not erase historical holds.

## Independent-control check

| Evidence class | What it establishes | What remains missing |
| --- | --- | --- |
| Manifest and retained-original hash/control aggregate | Selected byte identity; observed rows, signed units, gross/tax/net, dates/site | Independent expected population and export filter/truncation scope |
| Parser/canonical/daily projection rehearsal | Retained bytes can produce the expected selected observations deterministically | External source completeness or independent monthly reconciliation |
| Recorded 2025 annual controls | Dated runbooks report matching annual units 454,317, gross 6,440,790.38 and tax 583,412.68 | An independently attributable window control package; yearly agreement cannot certify months |
| CTB POS-derived sales | Useful dependent-feed discrepancy evidence | Independent sales authority; do not count a POS echo twice |
| Dated canonical monthly rows/date grid | Observed population and visibly partial months | Missing identities accepted for apply today; historical closure and first use |

For **each** selected window, obtain independently attributable scope/date/filter
evidence plus identity count/list (or a justified identity control), signed quantity,
net/tax/gross and adjustment controls on the same basis. Retain their capture times,
hashes, source/report definition and residuals; explain independence rather than
renaming CSV recomputations as source controls. None is supplied by this dossier.
Product Number is blank throughout the manifest; product names remain source
observations, including modifiers, rather than enduring cross-source dish identities.

## Recovery gate check

The [receipt rehearsal](../../../ops/audits/lightspeed-rehearsal-20261202/receipt-rehearsal-summary.json)
records 411,260 parsed observations, 369,517 missing inserts and fourteen separately
scoped financial successors with 14,792 asserted receipts. These are dated isolated
forward-rehearsal results. Full-population compensation and simultaneous compensation
of one receipt were not separately rehearsed; no production apply is established.

W1 remains held until the independent controls and site qualification are accepted,
fresh per-file/per-mode previews and full-state digests are prepared under separate
private-data authorization, deployed limits/binary are attested, and a recovery-specific
backup/restore/compensation checkpoint is agreed. Exact approval must name hashes,
windows, **MISSING only**, expected changes/holds and limits. Re-preview after partial
progress or concurrent change. Financial corrections require their own later scope
and approval. Completing this list of gaps does not satisfy those gates.

## Verification and limits

The new six-test offline suite, fourteen existing inventory tests and exact regeneration
check passed locally. `python3 ops/agents/check.py` passed 802 local links, 19 source
hashes, 217 dispositions, 18 skills and 32 installed hashes; static checks do not
verify remote links, anchors or host registration. The input lock caught a continuation-link change
to the historical plan README; its original pinned bytes were restored rather than
changing the historical lock/baseline. Changed input bytes or rules invalidate this
dossier even when numeric totals match.

No source retrieval, production read, private original/archive read, application
replay or backend/frontend suite ran for this dossier. Material risk remains that
plausible daily/monthly subtotals conceal missing identities and historical scope.
