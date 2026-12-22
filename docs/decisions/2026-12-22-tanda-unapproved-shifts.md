# Count finished Tanda shifts before they are approved, and label them

Owner decision, 22 December 2026. It replaces "only approved work counts" in the
[11 December decision](2026-12-11-tanda-labour.md). Draft rosters stay excluded.

**Observed (production, read-only).** For 7–13 December Tanda held 101 shifts costing
$24,405. 64 of them were still `PENDING`, so reports showed $8,657 with nothing marked
incomplete. 7 December showed no wages and 8 December showed $230.

**Decision.**

- A `PENDING` shift with a start time is published as worked, with `awaiting_approval`
  set. Department-days carry `unapproved_shift_count`, labour metrics add a notice, and
  the Labour page names the days.
- Empty `PENDING` shifts and `PENDING` leave are not mapped. A shift still open on the day
  of the capture is not mapped. On an earlier day it counts as incomplete.
- Tanda edits breaks on unapproved shifts without changing `updated_at` (64 of 489 pending
  revisions since 11 December). A published fact still awaiting approval therefore accepts
  a change at an equal revision, as a new bitemporal version. An approved fact still
  accepts only a cost change, and any other difference holds the capture.

## One bad row must not stop labour

54 captures between 14 and 20 December failed validation and froze labour figures. Replaying
the retained bytes gave two causes:

- **Rosters with no start time.** Three published ones blocked every capture for two days.
  They have no date or hours, so they are now skipped. A prior version is withdrawn.
- **`last_costed_at` changing during a capture.** The same shift is returned by each day of
  its pay period, and the copies had to be identical. Now only the fields that make a fact
  must match, and the later copy wins. Repeated copies of a `PENDING` shift may differ.

A shift that ends before it starts, runs over 48 hours or has breaks longer than itself now
has unknown hours and cost and counts as incomplete. Missing fields, unknown statuses and
unknown teams still hold the capture, because they suggest a changed source contract.
A held capture records the reason, not only the failure type.

## A failed sync is not a missing day

Data completeness marks a day `FAILED` when a run on that day failed and was never resolved,
even if a later capture delivered the data. The Labour, Home and Sources pages read that as
"sent nothing". They now treat a failed day as missing only when an expected dataset has no
records.

## Not covered

Shifts that were rostered but never entered in Tanda timesheets are not flagged. For
7–13 December that is 48 staff-days, about $15,100 at rostered cost.
