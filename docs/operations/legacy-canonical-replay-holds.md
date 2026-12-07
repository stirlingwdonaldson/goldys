# Legacy canonical replay holds

These opt-in startup properties fail before reading raw payloads or writing canonical
facts:

| Property | Operator error code |
|---|---|
| `app.opentable-reviews-canonicalize=true` | `OPENTABLE_REVIEW_REPLAY_WITHHELD` |
| `app.recipe-cost-canonicalize=true` | `RECIPE_COST_REPLAY_WITHHELD` |
| `app.recipe-ingredients-canonicalize=true` | `RECIPE_INGREDIENT_REPLAY_WITHHELD` |

Enabling one stops startup with the named hold. Leave the legacy replay property
unset or false for ordinary application startup. Changing production configuration
or performing a historical repair requires separate authorization.

These writers compare incoming values with the current canonical version. Replaying
older A followed by newer B when B is already current can manufacture fresh B→A→B
versions. Interrupted review replay can leave A current. The hold preserves all
existing raw records and canonical versions, including the current B; it does not
repair previous replay effects.

The `opentable-reviews` fetcher also contains review CSV exports and rejected JSON
or HTML responses. A shared fetcher name or JSON content type does not establish
that a payload is eligible review evidence. Withholding the complete legacy runner
holds all these formats explicitly instead of trying to reinterpret or skip them.

Historical recovery remains unavailable through these flags. A separately reviewed
recovery implementation must establish eligible evidence, durable observation
identity (including unchanged observations), and ordering protection before writing.
Sorting raw payloads or selecting only the latest value does not establish those
guarantees. Normal imports and current source capture remain subject to their own
validation and publication controls.

Rich OpenTable CSV imports use processing-push capture: raw bytes are retained
before parsing, and parse/canonical failures remain durable processing failures.
Valid header-only files finish with an explicit empty outcome; an absent header
fails validation. An empty import establishes no deletion or source-absence authority.
Menu CSV processing validates retained rows and completes the `ENRICHED` stage;
it has no canonical menu mapping. The deprecated thin CSV importer remains raw-only.
