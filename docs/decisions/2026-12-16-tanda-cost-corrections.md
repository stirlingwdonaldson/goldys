# Tanda cost-only changes at an equal revision publish as corrections

Owner decision, 16 December 2026.

**Observed.** From 13 December 2026 20:15 every hourly Tanda capture was held with
"Equal source revisions conflict", and worked labour after 12 December stopped reaching
reports. The latest held capture differed from published facts on 17 facts (7 worked shifts,
10 rosters, 6 staff, 23 November–20 December). For every one, `updated_at`, start, finish,
hours, staff and team were identical; only `cost` differed. Three November shifts of 7.08,
9.42 and 8.00 hours had all been published at 404.8583 (10 h × 40.49); Tanda now reports
40.49 × actual hours. Other differences were small rate changes (about 1.3–1.5 per shift) and
roster costs moving −22 to +18. Tanda recalculates cost without bumping the shift or
schedule `updated_at`.

**Decision.** At an equal source revision, a fact that matches the published fact in every
field except `scheduled_cost`/`actual_cost` is accepted as a source cost correction. It
supersedes the published version through the normal bitemporal path, so the earlier cost
remains in history (`superseded_at`) and the capture membership receipt records the new one.

**Unchanged.** Any non-cost difference at an equal revision (hours, start, finish, staff,
team, date, measure) still holds the whole capture. Stale revisions, newer-generation and
scope rules are unchanged. The in-capture envelope check (repeated pay-period envelopes of
the same shift within one capture must be identical) is unchanged.

**Consequence.** If Tanda alternates costs between captures without a revision change, each
alternation records a new version. That history is visible rather than hidden, and the
latest capture's cost is what reports show.

**Amended 22 December 2026:** facts awaiting approval and repeated envelopes in one capture
follow [a looser rule](2026-12-22-tanda-unapproved-shifts.md).
