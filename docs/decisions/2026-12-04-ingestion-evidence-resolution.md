# Bounded ingestion incident resolution

Resolution in `IngestionIncidentService` requires a single retained payload on each run,
identical bytes and successful recovery of every originally failed processing stage.
This deliberately leaves multi-payload and changed-payload incidents unresolved: a later
success alone cannot establish recovery of their affected population. Historical outcomes
and failure evidence remain immutable. See the [review procedure](../operations/ingestion-health-evidence.md).

V138 links companion scope evidence only through explicit parent IDs already retained by
the receipt importer. Malformed or unmatched scope evidence remains unlinked rather than
creating a guessed relationship.

## Comment policy audit

Both comments below are Decision Records. Their rationale is preserved above; only the
two comment-only source lines were removed. No executable statements or baseline entries
changed. Other existing comments were outside this review.

- `backend/src/main/java/com/goldys/platform/ingestion/IngestionIncidentService.java:111`:
  “Only an entire single-payload processing incident can be closed by this bounded proof.”
- `backend/src/main/resources/db/migration/V138__ingestion_incident_evidence.sql:23`:
  “Recover only explicit links written by the receipt importer; malformed evidence stays unlinked.”
