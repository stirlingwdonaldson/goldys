# Old app routes: what is retired and what is not kept

**Status:** Accepted 2026-12-16 by the owner. The full map is in
[the information architecture](../design/information-architecture.md#old-app-route-map).

Every route in `frontend/app/(app)/` has a place in the owner-view app except four, which are
retired. No route stays in the old app, so `frontend/` can be retired once the owner view is
live.

## Retired

- `/entity-map` and `/flow-lab`: static concept diagrams with no data and no actions.
- `/design` and `/design/example`: the old app's dev-only gallery, already hidden in
  production. `/components` in `web/` replaces it.

## Moved rather than retired

These were candidates for retirement or for staying in the old app:

- **Issued-report archive and corrections** go to Data › Issued reports. The information
  architecture's condition for a Reports page (a UI for report history and corrections) is
  met, but opening an old report or correcting one is too infrequent to rank as a job.
- **Custom dashboards** go to Data › Saved views, not Jobs, so they do not compete with Home.
- **The full exception queue** (`/my-work`) becomes Data › To review. Home's Needs you shows
  only headline exceptions.

## Consequences

- The backend's platform map links source nodes to `/logs`; that link must point at
  Data › Sources.
- Old invoice links (`/invoices/...`) need redirects to the invoice record sheet at cutover.
- Runbooks that name old routes (`/weekly-report`, `/settings/users`, `/products`) need
  updating at cutover.
- The forced password change must be ported before cutover.
