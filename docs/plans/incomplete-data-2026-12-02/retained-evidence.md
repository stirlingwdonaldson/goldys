# W7 retained OpenTable and recipe evidence — 2 December 2026

> Later evidence supersedes the pending selected-page checks below: the finalized
> [lineage handoff](lineage-evidence/implementation-handoff.md) verifies 286 selected
> OpenTable IDs and the 1 December projection, plus exact current lineage for 674
> recipe compositions. No recovery is required for those checked scopes. This is
> not full external completeness or freshness acceptance.


Existing committed aggregates support a bounded assessment now. OpenTable needs
run-to-canonical controls; the latest retained recipe compositions already match
canonical lineage and provide no reason to replay them. Neither finding establishes
external lifetime completeness. This assessment implements the evidence portion of
[next phase W7](next-phase.md#follow-on-gates-retain-w0w10-dependencies)
without source capture or private payload access.

## OpenTable receipt check

The [12:49 aggregate snapshot](aggregate-snapshot.json) reports the last recorded
`opentable-api` run as SUCCESS, 12 November 21:31:03–21:33:50 Melbourne, with 39
fetched and persisted deliveries. Its latest processing-stage rows are null-stage /
null-outcome: 272 reservation deliveries, 60 review deliveries, 43 menu-item
deliveries and two menu deliveries. Null stage metadata does not prove rejection
or canonicalization. One historical RUN_INTERRUPTED failure on 13 October is
historical evidence, not proof of today's unresolved fault.

The [later source-feasibility aggregate](source-feasibility-evidence.json) records:

| Fetcher | Retained deliveries | Latest capture (Melbourne) |
| --- | ---: | --- |
| opentable-reservations | 286 | 2 December 12:55:09.767859 |
| opentable-reviews | 64 | 2 December 12:55:21.010284 |
| opentable-menu-items | 43 | 12 November 21:33:47.594689 |
| opentable-menus | 2 | 12 November 21:33:50.278187 |

The 12:55 reservation/review receipts supersede the earlier stale-receipt claim.
No matching later run record, selected-window/page manifest, parse accepted/held/
rejected counts or canonical comparison is present in these committed aggregates.
The earlier SUCCESS run cannot be assigned to the later receipts. Delivery counts
are not reservation/review counts; subtracting snapshots does not measure missing
business observations. Menu data is intentionally raw-only, not a failed import.

## OpenTable canonical/population check

The earlier snapshot retains 25,444 current reservations on 1,068 observed dates,
5 December 2020–9 May 2027; 1,250 reviews on 848 dates, 5 March 2021–12 November
2026; and 186 guests. Resolved reservation days have 1,473 rows on the same 1,068
observed dates. Equal date spans do not prove per-reservation field parity or
external completeness. Future reservations do not attest feed freshness.

The [access contract](../../connectors/opentable.md) supplies verified schema and
capture behavior, not a receipt manifest for this particular later run: reservations
use half-month windows split when a 1,000-row response is full, reviews page by 25
through advertised totalCount, and unchanged reservation responses may reuse earlier
raw bytes. Therefore a defensible run manifest must include reused raw observations
as well as newly stored deliveries. The configured full-history start 2020-01-01
is a request boundary, not account/dataset inception.

Before recommending another pull, obtain separate authorization for a bounded
retained-evidence comparison: exact completed run and restaurant/window/request/page
scope; original raw IDs/hashes and reused responses; source identity deduplication;
parser accepted/held/rejected counts with reasons; full modeled-field comparison
to current canonical versions and their lineage; status/party-size/date controls;
projection residuals and an independent expected source population. Missing, partial,
over-limit, ambiguous revision or unproven empty windows remain held. This task
does not obtain that private evidence or authorize a pull. Do not infer session
expiry from the previous capture gap.

Use [identity rules](../../connectors/matching-and-identity.md#reservation-canonical_reservation):
reservationId and review ID determine identity; reservation guest links are not
guessed from masked contact details or names. Preserve cancellations/no-shows and
venue-local visit dates. Booked party size is not independently verified attendance,
and Lightspeed covers echo OpenTable party size rather than independently confirming it.

## Recipe capture-group check

The [13:31 retained-control aggregate](../../../ops/audits/ctb-retained-20261202/evidence.json)
records 3,354 composition groups, zero incomplete groups and 674 latest complete
groups. All 674 have exact current canonical header/direct-stock/usage raw-record
lineage; zero latest groups lack that exact lineage. The saved query groups by
explicit source capture reference, requires exactly three records and three endpoint
types, selects the latest complete group per recipe by capture time, and joins all
three raw UUIDs to current canonical definitions. This is stronger than matching
recipe counts, but remains an aggregate lineage check rather than a fresh byte/hash
or full-field parser audit.

The source-feasibility aggregate separately records 3,354 deliveries for each of
`ctb-recipe-definition`, `ctb-recipe-direct-stocks` and `ctb-recipe-usages`, all with
explicit capture refs. Latest detailed captures are 27 October approximately 05:49
Melbourne (26 October UTC); later list capture on 2 December 04:41:46 does not
refresh ingredients, yields or costs. The [source contract](../../connectors/source-access.md#complete-recipe-observations-2026-10-23)
requires same-capture successful composition responses and separate optional-section
evidence. Never merge groups or infer historical effective versions from today's costs.

**No replay is justified for the examined 674 compositions.** There is no demonstrated
missing latest retained composition to repair. External recipe population, current
detail freshness, full modeled-field parity, catalog coverage, optional-section
coverage and historical cost effectiveness remain unproven. A new source refresh
requires exact source-capture approval; an optional-section repair needs its own
missing-evidence demonstration. Unsupported equipment/ingredient-method schemas
remain unsupported, and zero nutrition or unchecked allergens establish no dietary
suitability. This assessment runs no recipe replay or parser.

## Reproduction and limits

[Dossier JSON](../../../ops/audits/next-phase-controls-20261202/dossier.json) retains
the raw aggregate rows, snapshot times and relevant recipe lineage/capture controls
with exact committed input hashes. [Offline checks](../../../ops/audits/next-phase-controls-20261202/README.md)
ensure that fresh receipts cannot become invented later parity or external population.
No live source/database query, person-level payload, application test suite or replay
was used. The material remaining risk is mistaking freshness, aggregate lineage or
successful transport for accepted business population and field fidelity.
