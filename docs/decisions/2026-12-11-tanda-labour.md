# Tanda labour: hourly sync, accepted baseline and known totals

Owner decisions of 11 December 2026 (data pipeline fix programme, Phase 3), applied to the
Tanda feed. Evidence: `docs/operations/data-pipeline-map.md` defects 7, 8, 11, 14, 17 and 27.

## What changed and why

- **Sync is on, hourly.** `tanda.sync-enabled` defaults to `true` (`TANDA_SYNC_ENABLED`),
  cron `0 15 * * * *` (`TANDA_SYNC_CRON`). Capture had been stopped since 2 Dec 09:15 UTC.
  An environment value of `false` still overrides the default. Tests switch it off in
  `backend/src/test/resources/config/application.properties`, because every Spring test
  context would otherwise start a real Tanda pull on startup.
- **The 650 pre-V128 facts are an accepted baseline.** They carry no source revision or
  native team ID, so the V128 guard held every capture that touched them, permanently through
  the all-dates team-label check. A fact with a null `source_updated_at`, `native_team_id` or
  `team_updated_at` can only be legacy, because the guarded path rejects such inputs. Any
  verified capture now supersedes it, and its label is treated as the current name of
  whichever native team now carries that label. No canonical row is edited in place and no
  revision is invented; the legacy rows stay as superseded history.
- **Absence from a complete capture withdraws.** V128 held the whole capture whenever a prior
  in-window fact was absent. Rosters are deleted in Tanda routinely (91 on 1 Dec), and
  PENDING shifts and draft rosters now drop out by rule, so every hourly capture would hold.
  A capture only publishes after every planned page is retained, hash-checked and ends on a
  short page, so an absent fact was deleted, unpublished or not approved in the source. It is
  superseded and recorded in `tanda_labour_capture_withdrawal` (V151). A wrongly absent fact
  comes back on the next hourly capture. Empty membership still holds. The owner has not
  ruled on this explicitly; it is listed as an open decision.
- **Coverage starts 23 Nov 2026** (`TANDA_COVERAGE_START`). The capture window never starts
  earlier, so earlier facts are neither refreshed nor withdrawn. The projector ignores Tanda
  facts before that date, so 9-22 Nov report no labour (not received) instead of $0.
- **Only approved, published work counts.** (Shifts: replaced on
  [22 December](2026-12-22-tanda-unapproved-shifts.md).) Shifts with `status` `PENDING` and rosters with a
  null `last_published_at` are not mapped. Tanda documents only `PENDING` and `APPROVED`; any
  other or missing status, publication field or `leave_request_id` fails validation rather
  than being guessed.
- **Paid leave cost counts.** A shift with a `leave_request_id` becomes measure `LEAVE`
  (V151 widens the check constraint): source cost in actual cost, no worked hours.
- **Known totals plus an incomplete count.** One unknown shift used to blank its
  department-day, the day and every period containing it. Department-days now hold the sum of
  known values; `incomplete_shift_count` / `incomplete_roster_count` (V151) count worked or
  leave observations and rosters whose hours or cost are unknown. A value is null only when
  nothing is known. Labour metrics add a notice with the count.
- **FOH/BOH.** FOH = `1. FOH Managers`, `2. Bar`, `3. Floor`, `4. Bussy`; BOH =
  `5. Kitchen Managers`, `6. Kitchen`, `7. KP`; Admin is in neither.
- **No staff request.** The `users` endpoint has no field selection, and with this token it
  returns bank, tax, date-of-birth and passcode data that nothing reads. The request is
  removed. Already-retained raw copies are unchanged (raw is append-only).

## Shortcuts

- shortcut: team mapping is a constant in `DerivedMetricExecutor`; move it to venue settings
  if the owner renames or adds teams.
- shortcut: a held capture still fails the run (`TANDA_PUBLICATION_HELD` is not a note type);
  the run-semantics slice owns `IngestionFailure.NOTE_TYPES`.
