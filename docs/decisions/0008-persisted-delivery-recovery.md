# Persisted delivery recovery without automatic ownership takeover

An unchanged permanently held invoice cannot acquire identity from elapsed time. A
focused delivery recovery module owns durable byte-scoped admission and bounded retry,
while canonical validation and per-invoice transactions retain their existing authority.
Persisted in-flight claims are never reclaimed by a timer or restart: interrupted work
remains actionable but blocked until its outcome can be established without another writer.

Three independently developed designs compared callback-owned processing, explicit
reserve/finish tokens, and CTB-local orchestration with an importer-owned result. Select
callback-owned lifecycle with retained-raw importer processing: callers do not carry
admission/completion ordering, while existing upload callers retain their wrapper. Explicit
reserve/finish exposed too much protocol for one caller; a general workflow engine added
scope without resolving source identity. Deleting the selected module would scatter budget,
correlation, classification and authorization rules back across these callers.

A lease or dedicated PostgreSQL session lock alone cannot fence a worker that loses its
lock connection but continues writing through another connection. Automatic takeover
would therefore require ownership fencing inside every affected canonical/PDF transaction.
That is disproportionate to the evidenced failure. Fail-closed persisted ownership permits
only one admitted writer, consumes budget before effects, and preserves uncertain attempts
rather than inventing safe replay. This trades automatic crash recovery for bounded,
reviewable uncertainty. An explicit retry cannot override an in-flight claim.

Terminal demonstrably transient failures permit three automatic retries after the original,
with minimum 1/5/30-minute delays enforced at the next poll and longer explicit backoff
respected. This is an engineering bound, not an upstream or business SLO. Identity/revision,
policy, authentication, schema and unknown failures require review. Manual polling uses
the same policy; exact terminal-delivery retry retains actor/reason and one-use authorization.
Changed bytes create distinct evidence; no successful delivery automatically resolves an old
incident. Successful processing and remote acknowledgement are distinct phases.

Scheduled admission and projection attempt evidence are also distinct from source
completeness and reporting readiness. Retain allowlisted runtime configuration observations,
qualify callback-to-slot associations and never reconstruct unobserved historical flags.
Projection failure history survives later success; current generations still govern readiness.
