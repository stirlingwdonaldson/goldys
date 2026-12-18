---
tags:
  - goldys
---
## Project Context & Objectives

Goldy's pub requires a unified data platform to consolidate disconnected operational systems (POS, payroll, inventory, accounting, reservations, order-at-table, social, comms, website) into a reliable single source of truth. The platform must automatically detect overlapping data mismatches between sources and let staff configure how they're resolved, rather than hardcoding resolution logic per source.

It aims to improve on Tenzo's reporting — but note Tenzo plays two roles here, not one: it's the incumbent tool being superseded for reporting/dashboards, **and** a candidate data source in its own right (it already aggregates CTB, Deputy, and likely Lightspeed via its own connectors and exposes a developer API). Don't build a connector against Tenzo without first confirming whether its API returns raw or pre-aggregated data — pre-aggregated is only useful as a cross-check, not as canonical input, since the bitemporal layer needs raw events.

Current product scope and delivery priority are governed by `prd.md` and `srs.md`; implementation capability is summarized in `app-state.md`. This document governs enduring architecture, not historical MVP sequencing.

## Technology Stack

- **Backend:** Java 25, Spring Boot 3.5.0 (confirmed to support Java 25), Spring AI, Spring Data JPA. Built with the committed Gradle wrapper pinned to Gradle 9.5.0 (not an 8.x line) because Gradle itself, not just the Java toolchain it targets, must run on a JVM that can parse Java 25 class files.
- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, Recharts/Tremor, shadcn/ui for the component library. Package manager/runtime: Bun (not npm/yarn) — use `bun install`, `bun run`, `bunx shadcn@latest add <component>`.
- **Database:** PostgreSQL 16+ (authoritative raw bytes in `BYTEA`, derived JSON in `JSONB`, normalized tables for canonical/resolved data). The schema is owned by versioned Flyway migrations (`backend/src/main/resources/db/migration`) with Hibernate set to `validate`, not by Hibernate auto-DDL — because the raw log is append-only and canonical rows are closed rather than overwritten, every schema change needs to be deliberate and reviewable.
- **Architecture pattern:** Ports-and-Adapters (hexagonal) at the connector boundary, so each vendor integration is a swappable adapter behind a common port. "Event-driven" here means an append-only log that downstream jobs poll and replay, not a commitment to message-bus infrastructure (Kafka/SQS) — don't introduce one unless a specific throughput or fan-out problem requires it.

## Data Model: Three Layers

This is the core invariant of the whole system. Every module description below should be read against it.

1. **Raw event log (append-only, immutable).** Every piece of ingested content is stored byte-faithful, exactly as received, before any transformation — regardless of what shape it arrived in. This is _not_ limited to API JSON payloads: it equally covers a CSV export, a scraped HTML/DOM extract, or a manually entered record. Store authoritative bytes in `raw_record.payload_bytes` (`BYTEA`), with their SHA-256, byte length and source metadata. JSONB is derived only; all ingestion uses the shared raw ledger rather than source-specific staging tables. See "Per-Source Ingestion Reality" below — most MVP sources are _not_ clean API JSON, and this layer's design must not assume otherwise.
2. **Bitemporal canonical entity state.** Raw records are mapped to vendor-agnostic canonical entities (e.g. `CanonicalShift`, `CanonicalSaleItem`) so downstream code never depends on a specific vendor's schema. Every canonical table carries `valid_from`/`valid_to` plus `recorded_at`/`superseded_at`, but history is kept by _system time_ (when we recorded it); a fact's business date lives in domain columns such as `trading_date`, and no read takes a valid-time "as of" ([decision](decisions/2026-12-18-canonical-system-time-versioning.md)). Pin this pattern once, here, so every module implements versioning the same way rather than each LLM session inventing its own.
3. **Recomputable resolved views.** Where two or more sources disagree about the same canonical entity, the Reconciliation Engine's output is a _resolved view_, derived from canonical state by applying the currently active resolution rules — it does not mutate canonical rows. Because it's derived, changing a resolution rule and recomputing must reproduce a consistent result without touching history. Reporting, dashboards, and the Automation Hub all read from resolved views, never directly from canonical or raw data.

## Architectural Invariants

- **Immutable raw ingestion:** store ingested content exactly as received (any shape — API JSON, CSV, scraped page extract, manual entry) before transformation, to protect against vendor schema drift and to preserve an audit trail independent of how the data was obtained.
- **Bitemporal canonical decoupling:** all external data maps to vendor-agnostic canonical entities versioned by system time, so downstream code is unaffected if a provider is swapped and past states remain queryable as of any time we recorded them.
- **Recomputable resolution:** the Reconciliation Engine writes resolved views derived from canonical state, not in-place edits — resolution rule changes must be replayable against history.
- **Field-level, UI-configurable reconciliation:** conflicts are surfaced and resolved at the individual field level (e.g. `quantity_sold` from Lightspeed vs. CTB, not "this order disagrees somehow"), and resolution rules are authored through a UI by non-engineers — not hardcoded in Java or config files shipped with a deploy.
- **Restricted, tool-mediated AI access:** the conversational AI assistant answers questions through registered tools over the semantic layer, including approved metric discovery and bounded compositions of existing metric queries. It never generates freeform SQL or submits arbitrary fields, filters or joins. [Governed conversational planning](decisions/0001-governed-conversational-planning.md) records the accepted direction and remaining semantic work before broader relational exploration; the current tool contract remains enforced.
- **JSON-driven UI generation:** when building dashboards, the assistant outputs standard JSON widget specifications for the frontend to render, rather than generating executable frontend code directly.
- **Connector isolation:** each vendor integration lives behind a common port interface; swapping or adding a source should never require changes outside its adapter.
- **No write-back to source systems:** every connector is one-way, source → platform, permanently — at no phase does the platform write corrected data, updates, or any other payload back into Lightspeed, CTB, OpenTable, or Tanda. Automation Hub's outbound actions (e.g. Slack alerts, exports) are not write-backs to a connected source system and remain the only write path this platform has. This is a permanent architectural constraint, not an MVP-only deferral (see [PRD boundaries](prd.md#boundaries)).

## Build Order & Design Prerequisites

These are sequencing constraints, not suggestions — building modules out of this order creates rework because later pieces assume the earlier ones already exist in a fixed shape.

1. **Shared scaffolding before parallel module work.** Before any connector or module is built in parallel, four pieces must exist and be locked: the raw-log staging envelope (source, fetch method, content type, raw payload, fetched-at), the bitemporal base entity/repository pattern, the tool-calling framework for AI access, and the JSON widget schema. If each of these is instead defined ad hoc by whichever module happens to need it first, later modules will diverge from it rather than reuse it, and the divergence surfaces as integration bugs rather than design discussion.
2. **Entity-matching strategy is a required design step, not an implementation detail.** The Reconciliation Engine assumes two records from different sources can be identified as describing the same underlying event before it can compare their fields — but nothing else in this doc says how that matching happens when sources don't share a common ID. This must be explicitly designed (e.g. what keys, tolerances, or fuzzy-matching rules identify "the same entity" for each entity type) before the Reconciliation Engine is implemented, not discovered inside its implementation.
3. **AI tool-calling uses a fixed, enum-validated parameter surface.** Each tool exposed to the conversational AI takes a bounded set of dimensions, metrics, and filters validated against a whitelist — not arbitrary field names or free-text filter expressions. A tool that accepts open-ended parameters is freeform query generation with extra steps, and defeats the point of the tool boundary.
4. **Ingestion failure must be observable, not just ingestion success.** Any connector must surface when it fails to fetch or fails partway through, as a first-class state in the raw log (not merely an absence of new rows). Silent ingestion gaps will otherwise surface later as apparent reconciliation mismatches, which is the wrong layer to be debugging a connector failure from.
5. **Reporting and dashboards read only from resolved views, never from canonical or raw tables directly**, even before the Reconciliation Engine's UI is built out — this keeps the read path stable regardless of how much of the resolution logic exists yet.

## Per-Source Ingestion Reality (flag before designing a connector)

Design assumptions about API access must be checked against what is available. Several sources have no public API or only partial access; current paths and limitations live in `docs/connectors/source-access.md`.

The single current access reference is [`connectors/source-access.md`](connectors/source-access.md). Lightspeed uses scheduled-report webhooks; CTB uses internal AJAX plus invoice SFTP; OpenTable uses assisted-session JSON pulls with CSV fallback; Tanda replaces Deputy (owner direction, 26 November 2026), with validated roster/worked-shift observations and optional hourly refresh; see [Tanda setup](connectors/tanda.md). MarketMan is a possible one-time history input. Prove real sample/schema access before extending any path; do not treat historical API possibilities as implemented connectors.

## Key System Modules

|**Module**|**Core Functionality**|
|---|---|
|**Reconciliation Engine**|Detects field-level discrepancies between canonical entities from different sources; staff configure resolution rules through a UI (priority-by-source, manual override, custom logic); writes recomputable resolved views, never edits canonical data in place.|
|**Conversational BI**|AI interface that clarifies the user's reporting goal via conversation, then calls a fixed set of purpose-built tools over the semantic layer (resolved views) to fetch data, and emits JSON widget specs for the frontend to render as dashboards/reports. Shares its tool-calling and semantic-layer infrastructure with Smart Exporter rather than duplicating it.|
|**Automation Hub**|Defines triggers (conditions evaluated against resolved-view data, not raw or canonical state) that fire workflows/actions across connected platforms. Any action that writes back to an external system (e.g. posting to Slack, updating a calendar) needs its own auth/permission design — this is a write path, distinct from every other module's read-only ingestion. Scheduled report delivery and condition-based notifications/exports are accepted scope; implementation and operational acceptance remain tracked separately in [app state](app-state.md) and [issues](roadmap.md).|
|**Smart Exporter**|AI-assisted utility using the same tool-calling infrastructure as Conversational BI to extract data and format presentation-ready tables for Excel export.|

## Open Questions / Not Yet Decided

- **User/role model shape is decided; field-to-role mapping is not.** The model is department × seniority. The [PRD](prd.md) limits product scope to owners/managers without granting access; the [SRS](srs.md) and [permission invariant](../.claude/rules/architecture-invariants.md#permission-model-auth) govern enforcement. Manager field/resource grants still need an explicit mapping; new resources remain owner-only until agreed.

## Working Notes for LLM-Authored Code

This codebase is being built primarily by LLM coding sessions, with a Java-proficient human collaborator likely joining later. Favor conventional, idiomatic Java/TypeScript over clever or terse solutions; comment non-obvious decisions (especially bitemporal query logic and reconciliation rule evaluation) rather than relying on the code being self-explanatory to whoever picks it up next.

## Approved single-source evidence query boundary (16 October 2026)

Governed business metrics continue to read resolved projections through the semantic layer.
The owner's single-source evidence exception permits the bounded Data Explorer query registry to
expose invoice/line observations and CTB product-sale source facts as `CANONICAL_DIRECT`, labelled
with source basis and unverified coverage. This does not make them reconciled COGS or business
metrics. Financial observations require the financial grant; every query operand is authorised.
The raw ledger is never exposed to this executor. Saved query widgets retain those qualifications.
No generic query tool is added to Ask Goldy's. The executor uses a SELECT-only database role in an
independent read-only transaction; it cannot fall back to the application's normal privileges.

### Private exploratory workspace attachments

ADR 0002 distinguishes private temporary investigation attachments from authoritative
source ingestion. The disabled Pi workspace may retain their original bytes and
private generated artifacts in `workspace_file`; no such upload is a business fact or
source-ledger promotion. A future promotion must use the existing byte-faithful
`IngestionService` boundary. The raw ledger remains append-only. Files, derived output
and native context retain the thread's whole-policy restriction; ownership alone does
not bypass the explicit private-file, wages and account-information permission checks.
Production sensitive-file classification and hold/backup obligations remain unresolved.

The owner-approved conversation archive recovery exception (25 November 2026) uses the explicit
`conversational.archive-recovery` READ permission, seeded only for `ALL × OWNER`.
Current conversation access, active-account checks and ownership still apply. This permits
reading older legacy transcripts and owned Pi investigation history with unknown or changed policy stamps; it never re-stamps
them or permits model-context reuse, publication or private-file access. Revoking the
recovery permission reinstates the historical-content fence.
