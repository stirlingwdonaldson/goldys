# Canonical facts are versioned by system time, not bitemporally

**Status:** Accepted 2026-12-18. Narrows the bitemporal commitment in
[system-context.md](../system-context.md).

Canonical tables carry `valid_from`/`valid_to` and `recorded_at`/`superseded_at`, but
writers fill `valid_from` with the recorded instant (for example
`CanonicalDailySalesService`), so both axes hold system time. The real-world date of a
fact lives in domain columns such as `trading_date`, and no read takes a valid-time
"as of". We keep it that way: canonical history answers "what did we know, and when?"
through `recorded_at`/`superseded_at`, and business dates stay ordinary columns.

True valid time would pay off only if sources sent back-dated corrections that we must
query by effective date. None do today; Tanda revisions and Lightspeed corrections
replace a fact for the same business date. Building and testing a second time axis for
every canonical table, with overlap constraints and as-of reads, costs far more than it
returns.

## Consequences

- New canonical tables keep the `BitemporalEntity` columns for uniformity, and
  `valid_from` keeps its current meaning. Do not read business meaning into it.
- Reproducing what an owner was shown is the job of issued reports, which already
  persist their figures, definition and calculation versions, not of valid-time reads.
- If a source starts sending effective-dated corrections, revisit this decision for that
  domain alone rather than retrofitting every table.
