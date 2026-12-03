# Durable projection monitoring and recovery

Projection publication and source capture are separate evidence. A captured payload
or successful connector run does not establish that its resolved reads are current.
This runbook covers pending/failed projection work, not source completeness or an
approved freshness deadline.

## Signals

The existing meters expose `goldys_projection_pending` and
`goldys_projection_failed`, tagged with one of `payments`, `sale_items`,
`deleted_sales`, `reservations`, or `receipt_evidence`. Receipt evidence represents
one whole-projection work item, not the number of changed source records. Its
in-flight count is unknown and has no published gauge.

A pending generation is retained until acknowledgement commits after successful
publication. Dated publication and acknowledgement share a transaction. Receipt
materialized views refresh together in a separate transaction before acknowledgement;
an interruption between those commits leaves pending work for a safe repeat refresh.
A newer request must survive an earlier generation's acknowledgement.
Failed counts describe unpublished failed work. A missing, invalid, nonfinite or
unreachable metric is unavailable evidence, never a healthy zero.

Pending counts alone are informational. This change sets no pending-age,
missed-feed, source freshness, notification deadline or recovery-time threshold.
Business reads that depend on unfinished publication return
`RECOMPUTATION_PENDING`; unrelated measures remain available. See the
[ingestion integrity contract](ingestion-integrity-2026-12-03.md) for the distinct
capture/processing stages and retained failure evidence.

## Recovery

1. Identify the affected domain and scope using the qualified application error,
   durable work evidence and sanitized logs. Retain the failure and its generation;
   do not manually acknowledge work or erase a failed scope to clear a signal.
2. Investigate the actual failure class and underlying dependency. Transient
   projection failures retry automatically. Source schema, identity, ordering or
   population problems need their own evidence and bounded source workflow; a
   rebuild cannot repair incorrect canonical facts.
3. Confirm the intended generation published, pending/failed work cleared, and the
   affected semantic/API result is available with its original qualifications.
   Successful processing of an unrelated or newer scope does not resolve an older
   retained source failure.
4. Record investigation and outcome with the responder. Restart, historical replay,
   repair, deployment or production database changes require their own exact
   authorization; this document does not authorize them. Preserve source freshness
   and provenance through any approved rebuild.

The user is the primary responder; Harrison Black is the nominated backup. Human
acknowledgement and escalation acceptance remain open. For source-specific repair,
use the maintained [invoice recovery](ingestion-recovery-2026-11-25.md) or
[Lightspeed history recovery](lightspeed-history-recovery.md) workflow only when its
scope and prerequisites apply.

## Optional monitor activation proposal

No production monitor, environment file or alert destination was changed by this
implementation. The projection probe is disabled unless the operator explicitly
configures `GOLDYS_PROJECTION_METRICS_URL` with the approved HTTPS metrics URL.
No endpoint value is assumed. Unset the variable to disable this optional probe.

The proposed value must identify a directly reachable endpoint serving the five
fixed queue domains. URLs containing credentials, query strings or fragments and
HTTP/redirect destinations are rejected. The existing Pi monitor CA validates TLS;
no workspace token is sent. Although the application permits `/actuator/prometheus`,
actual proxy routing and endpoint exposure must be verified separately.

After approval, configure that optional variable through the existing monitor
installation process, retaining the current Sentry credential mechanism. Fixture
tests prove parsing and envelope construction only. Confirm healthy counts, an
injected failed projection, unavailable metrics and recovery in isolated staging
before activation. Then separately verify actual delivery to the agreed responder
and acknowledgement; a successful HTTP envelope response proves neither.

Failures produce fixed messages containing only domain/counts and this runbook
reference. Events use a stable `goldys-projection` plus domain fingerprint for
Sentry grouping. Repeated events may still be sent on each existing monitor cycle;
notification deduplication and acknowledgement depend on the configured Sentry
rules and operator acceptance. Grouping is not a claim of exactly-once delivery or
automatic incident closure. An unavailable feed uses its own fixed failure message
and never publishes fabricated counts.

The event envelope identity follows the [Sentry envelope item contract](https://develop.sentry.dev/sdk/foundations/envelopes/envelope-items/).
Protocol conformance tests do not establish delivery to this deployment.
