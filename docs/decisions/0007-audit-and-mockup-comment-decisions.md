# Preserve audit execution boundaries and mockup qualifications

The dated SQL audits under `docs/audits/sales-payment-2026-11-12/` and
`docs/plans/incomplete-data-2026-12-02/` require an authorized read-only connection,
repeatable-read consistency and bounded timeouts. They gather evidence rather
than fetching sources, replaying records or approving recovery. The latter query
file is part of hash-pinned historical evidence, so its bytes remain unchanged.

The hash-reviewed `preview-only-owner.js` in
`docs/plans/lightspeed-minimal-release-2026-12-02/` defines its API without sending
requests on load. Loading or invoking it still requires the separately authorized
owner-session procedure. Its CSRF token remains in-page and is never printed,
returned or persisted. Full private evidence stays in-page; the returned summary
contains neither source rows nor tokens. Preserve the reviewed script's bytes.

`docs/design/ui-direction-mockups.html` deliberately uses a light product palette
because the first product phase is light-only. The illustrative daily sales chart
uses thousands of dollars and marks Saturday's Lightspeed value as disputed;
these are mockup values and qualifications, not production evidence.
