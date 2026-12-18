# Report screens are served from a Redis cache

On 15 December 2026, `/weekly-report` took 18 seconds to show data. A Lighthouse run gave it
70 for performance: `GET /api/reports/weekly` took 17.8 s and
`GET /api/reports/actual-observations` took 11.5 s, while the rest of the page loaded in under
0.3 s. Owner decision, 15 December 2026: add Redis so these screens load almost instantly,
ahead of profiling the underlying queries.

- **Scope.** Only the two report screen endpoints use the cache, through
  `WeeklyReportService.cachedReport` and `ActualObservationReportService.cachedReport`.
  `report` stays a fresh computation, because weekly report issuance snapshots it and an
  issued report must never contain cached data.
- **Permissions.** Every request validates its parameters and requires every resource the
  report reads before it looks in the cache. Entries therefore hold role-independent data.
  `WeeklyReportTargets.forWeek` skips its own check because the caller has already required
  target READ.
- **Keys.** Each key includes the venue date as well as the requested window, so
  day-dependent wording, such as the "range includes today" notice, never outlives its day.
- **Freshness.** `ReportCacheWarmer` recomputes the default views (last four complete weeks;
  last 30 days) every `app.report-cache.refresh-interval`. Overwriting those entries bounds
  their staleness by the refresh interval rather than the TTL. Other windows expire after
  `app.report-cache.ttl`. Saving weekly targets clears the weekly cache after commit, so a
  concurrent read cannot re-cache the old targets. `generatedAt` is when the cached report
  was computed.
- **Serialisation.** Each cache has a typed Jackson serialiser built from the API's
  `ObjectMapper`. The cached JSON matches the response shape, and no polymorphic type
  metadata is read back from Redis.
- **Deploys.** The warmer clears both caches on startup, so a new build never reads entries
  written for an older report shape.
- **Failure.** `ReportCache` treats Redis as an accelerator, never a source of truth: a read,
  write or clear error logs a warning and the report is computed instead. Redis client
  timeouts are 250 ms, and the Redis health indicator is disabled, so an outage does not
  mark the backend unhealthy.
- **Storage.** Redis runs as a cache only: no persistence, 128 MB, least-recently-used
  eviction, no published ports.

Known limit: the metric queries behind these reports are still slow. The warmer runs them in
the background on every refresh. Profiling and fixing those queries remains open work.

Operations: [deployment](../operations/deployment.md#report-cache-redis).
