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

## Capabilities retired with the owner-view parity decisions

Recorded 2026-12-18 with the owner, from
[#407](https://github.com/stirlingwdonaldson/goldys/issues/407). These lived inside routes that
move, but have no place in the owner view:

- **Platform data-flow map** (`/data-health` › How data flows, and the graph in each metric's
  trace sheet). Data › Sources' "Affecting your figures" answers the practical question. The
  `/api/platform-map` endpoint can be removed in a separate cleanup.
- **Unit cost by measure** (`/kitchen`): it adds different products' kilos and litres
  together, so the figure means little.
- **The combined stock counts and waste list** (`/kitchen`): Stocktakes and Wastage cover it.
- **The supplier → invoice → line graph** (`/kitchen`): replaced by Stock & COGS › Suppliers,
  which filters Invoices, whose sheet shows the lines.
- **The Lightspeed / Cooking the Books toggle on the product ranking**: Lightspeed is the
  sales source; comparing sources belongs under Data.
- **Review sentiment trend and source comparison** (`/reviews`): Mentions already counts
  negative reviews, and OpenTable is the only review source.
- **Needs you › Add a note** is deferred rather than retired: it was never built and nothing
  stores notes.

## Moved rather than retired

These were candidates for retirement or for staying in the old app:

- **Issued-report archive and corrections** go to Data › Issued reports. The information
  architecture's condition for a Reports page (a UI for report history and corrections) is
  met, but opening an old report or correcting one is too infrequent to rank as a job.
- **Custom dashboards** go to Data › Saved views, not Jobs, so they do not compete with Home.
- **The full exception queue** (`/my-work`) becomes Data › To review. Home's Needs you shows
  only headline exceptions.

## Consequences

- Old invoice links (`/invoices/...`) need redirects to the invoice record sheet at cutover.
- Runbooks that name old routes (`/weekly-report`, `/settings/users`, `/products`) need
  updating at cutover.
- The forced password change must be ported before cutover.
