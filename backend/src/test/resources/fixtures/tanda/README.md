# Tanda account-shaped fixture

Captured with GET-only requests on 26 November 2026. Names/contact details, employee IDs,
notes, awards and metadata are omitted; identifiers are remapped consistently and costs rounded.
Retains source break flags, timestamps, nulls, zero costs, pagination and repeated pay-period envelopes.
Real validation: 223 roster records and 6 unique in-window shifts mapped (229/229); three shifts
have unknown worked hours. The capture contains 11 unique shifts across whole pay periods,
of which five precede the validation window. This fixture is not a payroll reconciliation.

The retained fixture includes numeric `updated_at` on 223/223 roster observations,
11/11 unique worked shifts (44 repeated shift observations) and all seven teams.
This proves field availability in this sample, not globally monotonic vendor revisions,
deleted-member semantics or a coherent multi-request snapshot. Publication regression
tests construct synthetic request/page controls around these observations; they are
not retained real-account capture receipts and do not authorize historical publication.

On 11 December 2026 the fixture gained the publication and approval fields the mapper now
reads: `last_published_at` on every roster (set to its `updated_at`, i.e. published) and
`status: "APPROVED"` with `leave_request_id: null` on every shift. Real captures carry all
three keys (26 Nov-2 Dec production evidence); tests mutate them to cover drafts, PENDING
shifts and paid leave.
