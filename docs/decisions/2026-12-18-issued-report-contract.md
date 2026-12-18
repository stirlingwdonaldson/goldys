# Issued reports: a deliberate owner act, separate from downloading

**Status:** Accepted 2026-12-18 by the owner. Resolves
[#236](https://github.com/stirlingwdonaldson/goldys/issues/236) and item 1 of
[#407](https://github.com/stirlingwdonaldson/goldys/issues/407). Requirements: RPT-001,
FR-002, DR-048, DOC-021.

An **issued report** is a finished week's weekly report that the owner deliberately reviews
and issues. **Download report** is a plain live export: it is not issued, not retained and
leaves nothing behind. This reverses the information architecture's earlier rule that every
download is recorded as an issued report.

## The contract

- **Meaning.** Issuing keeps the exact result the owner reviewed. It certifies neither that
  the data is complete nor that the report was sent to anyone. Whatever was missing is in
  the retained qualifications.
- **Cutoff and status.** Only finished weeks can be issued: from Monday, once Sunday's
  trading day has closed. There is no provisional or final status and no wait for sources.
  A source that arrives late is handled by a correction. A week-to-date report is never
  issued.
- **Authority.** Owner only (`weekly-report.issuance`, `ALL × OWNER`). Issuing is the
  sign-off: the issuer is recorded and there is no separate approval step. Managers get
  it only once the manager mapping is decided.
- **What is retained.** The full `weekly-report-v1` result (rows, targets, assessments
  including withheld and unavailable figures, field notes, wastage, stock counts), the exact
  workbook with its SHA-256, the definition and calculation versions, and who issued it
  and when. Retained reports are immutable.
- **Corrections.** One original per range of whole weeks. A correction covers the same
  range, links to the issue it replaces and needs a reason of 1–2000 characters. The
  original is kept, so corrections form a chain. The reason is what explains the change;
  there is no automatic figure-by-figure diff for now.

This is the contract `V133__retained_weekly_reports.sql` and `WeeklyReportIssuance` already
implement, except the finished-week rule, which the backend does not enforce yet.

## Downloads

- A download renders the workbook for the period in view without writing a snapshot.
  Downloads are not logged.
- An unfinished week's file says **"Week to date"** in its title row; days still to come
  are blank, never zero. The `complete_week` column the information architecture proposed
  is not needed.
- A month or range downloads the whole weeks that overlap it, up to 13, in the existing
  layout (a summary sheet plus one sheet per week), and the file names the weeks it covers.
  A calendar-month report would be a new report definition and a separate decision.
- Every area page's Download exports the same weekly report for the period in view.

## Considered options

- **Every download is an issued report.** Rejected: the backend allows one original per
  range, so a mid-week download would take the week's slot and the closed week could only
  go out as a "correction"; a second download the same day would be refused. Snapshots are
  immutable, so every click would leave a permanent row.
- **Log downloads in Audit without retaining them.** Rejected as unneeded; nothing asks
  who downloaded what.
- **Provisional then final.** Rejected: a late source is a correction with a reason, which
  says more than a status flag.
