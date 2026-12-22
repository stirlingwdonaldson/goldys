# Deployment

How to run Goldy's locally and in production on this VM, and how to serve it
from `platform.swd.sh`.

## Prerequisites

- Docker 23+ and Docker Compose v2+ (this VM has Docker 29 / Compose v5).
- For dev only: JDK 25, Bun 1.4.2.

## Development

Postgres runs in Docker; the apps run natively for hot reload.

```bash
docker compose up -d                      # Postgres on host 5433
cd backend && ./gradlew bootRun           # backend on :8080
cd frontend && bun run dev                # frontend on :3000, proxies /api to :8080
```

Backend defaults assume a native Postgres on 5432; point the compose'd instance
explicitly if needed:

```bash
SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5433/goldys ./gradlew bootRun
```

## Time zone

Business dates — "today" for dashboards/tools, the CTB scheduled cron, reservation
trading dates, and the CTB statement/watermark windows — are evaluated in a single
venue time zone, `app.venue.timezone` (default `Australia/Melbourne`). Override it
with `APP_VENUE_TIMEZONE` in `.env.prod` if the venue moves. `opentable.timezone`
defaults to the venue zone but stays separately overridable (`OPENTABLE_TIMEZONE`)
for back-compat.

## Production

For the existing VM, use the [durable deployment migration and cutover runbook](deployment-independence.md)
for issue #326. Its live cutover remains pending; generic checkout commands below
are not an approved upgrade or rollback procedure for that installation.

```bash
cp .env.example .env.prod                 # fill in POSTGRES_PASSWORD and any connector tokens
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
```

This builds and runs the full stack — `web` (published on `${PORT:-3000}`),
`frontend`, `backend`, `postgres`, `sftp`, and the `timesfm`, `opentable-browser` and
`product-classify` sidecars. Only `web`, the owner view, is reachable from the host. It
serves `/`, proxies `/api` to `backend` and `/classic` to `frontend`, the previous app,
which is built with `NEXT_BASE_PATH=/classic` and publishes no port. Both apps share the
backend session cookie. The proxy origins are baked into the `web` image at build time,
so rebuild `web` after renaming either service. See
[the routing decision](../decisions/2026-12-17-owner-view-default-route.md).

## Replace Ask Goldy's with Pi

Follow the [existing-account Pi rollout](../../ops/pi-production/README.md) once
before enabling `APP_WORKSPACE_ENABLED=true`. The same flag configures the backend
and frontend build; the existing login, database and public domain remain in use.
The `pi` Compose profile adds a loopback-only TLS worker bridge. A separate persistent
SSH tunnel connects the analysis VM, so no public edge changes are required.
Files/sandbox tools remain disabled pending their separate production acceptance.

## Staging / second instance (a different port)

To run an isolated second instance alongside production (e.g. to preview a
feature branch), check out the branch and start it with a distinct project name
and port. The project name is what keeps its containers and database volume
separate from production:

```bash
git checkout <branch>                      # e.g. feature/frontend-data-screens
COMPOSE_PROJECT_NAME=goldys-dev PORT=3001 \
  docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
```

This runs a full copy on `http://<VM-IP>:3001` with its own database
(`goldys-dev_goldys_pg_data`), leaving `platform.swd.sh` (port 3000) untouched.
Point a separate tunnel/domain (or just the port) at it to preview. To stop it
without touching production:

```bash
COMPOSE_PROJECT_NAME=goldys-dev \
  docker compose --env-file .env.prod -f docker-compose.prod.yml down
```

## Pointing platform.swd.sh at it

1. In your DNS/edge (Cloudflare or equivalent), create an A/AAAA record for
   `platform.swd.sh` pointing at this VM's public IP, with TLS/proxy enabled.
2. Forward (origin rule) to `http://<VM-IP>:${PORT}` where `${PORT}` matches the
   `PORT` in `.env.prod` (default `3000`).
3. Confirm `https://platform.swd.sh/api/health` returns `{"status":"UP"}`.

The backend relies on forwarded headers to build correct absolute URLs (login
redirects). Ensure your edge sends `X-Forwarded-Proto: https` (Cloudflare does by
default) and preserves `X-Forwarded-Host`.

Restrict the origin port: if the edge reaches this VM over a tunnel (e.g.
`cloudflared`), set `BIND_ADDRESS=127.0.0.1` in `.env.prod`. Otherwise leave it on
`0.0.0.0` but firewall the `${PORT}` to the edge's IP ranges only — an open
plain-HTTP origin bypasses TLS and access controls.

After going live, smoke-test a full login and confirm the browser lands back on
`https://platform.swd.sh/` (never `http://backend:8080/...`).

## Accounts and the first administrator

Login is email + password, handled by the backend (`/api/auth/login`, session
cookie). There is no external identity provider and no public sign-up. Owners
create accounts from `/settings/users`; new and reset accounts must change their
temporary password at first login.

`V105` promotes every existing account to `ALL × OWNER`, so an upgraded database
keeps its users. A **fresh** database has no owner, and `/api/users` needs one, so
bootstrap the first account once with a bcrypt hash and force a password change:

```bash
HASH=$(htpasswd -bnBC 10 "" 'temporary-password' | tr -d ':\n')
# docker compose exec -T postgres psql -U goldys -d goldys -c "insert ..."
```

```sql
INSERT INTO user_account
  (id, email, password_hash, display_name, department, seniority,
   active, must_change_password, created_at, updated_at)
VALUES
  (gen_random_uuid(), 'owner@example.com', '<paste bcrypt hash>', 'Owner',
   'ALL', 'OWNER', true, true, now(), now());
```

Sign in once, change the password, then add the rest of the team from
`/settings/users`.

Permission grants are table-driven `(department, seniority, resource)` rows
seeded by migrations (`V6`, `V13`, `V18`, `V23`, `V26`, `V105`). Today only
`ALL × OWNER` holds grants; BOH/FOH-specific rows wait on the stakeholder
field-to-role mapping (see `docs/prd.md` Open Questions). No seniority is
special-cased in code.

> OIDC was replaced by the email + password flow (`V7`/`V8`); no OIDC references remain in code or config.

## Database

Postgres data lives in a named Docker volume (`goldys-prod_goldys_pg_data` for the
production stack). The schema is owned by Flyway migrations and applied
automatically on backend startup.

The dev and prod stacks use different Compose project names (`goldys` vs
`goldys-prod`), so their containers and volumes are separate. To reset the dev
database:

```bash
docker compose down -v                      # dev only — safe
```

Never run the equivalent against the prod stack (`docker compose --env-file
.env.prod -f docker-compose.prod.yml down -v`) — it deletes the production
database.

## SFTP drop (invoice ingestion)

CTB's Custom Invoice Export is pushed by CTB over SFTP into a small `sftp`
container in this stack; the backend polls that container and ingests the files.
Both sides share one chrooted user.

Setup:

1. In `.env.prod`, set `SFTP_PASSWORD` (required), and optionally `SFTP_USER`
   (default `ctb`) and `SFTP_PORT` (default `2222`).
2. In CTB's Custom Invoice Export settings, set:
   - **Export Method** = SFTP
   - **Host name** = this VM's public IP (or whatever host CTB can reach)
   - **Port** = `SFTP_PORT` (default 2222)
   - **User name** = `SFTP_USER` (default ctb)
   - **Password** = `SFTP_PASSWORD`
   - **Folder** = empty (files land in the user's root)
3. Set `CTB_SFTP_ENABLED=true` in `.env.prod` to start polling, then deploy.

The backend reaches the drop over the internal network (`sftp:22`), so there are
no separate `CTB_SFTP_HOST`/`CTB_SFTP_PORT`/`CTB_SFTP_USER`/`CTB_SFTP_PASSWORD`
to set — those are derived from the compose wiring. The poll runs on
`CTB_SFTP_CRON` (default `0 */15 * * * *` — every 15 min, Melbourne) or on demand via
`POST /api/connectors/CTB/sftp/run`.

**Security:** the SFTP port is published on the host so CTB can reach it. The
`sftp` user is SFTP-only (chrooted, no shell). If you know CTB's source IP range,
restrict `${SFTP_PORT}` to it in the host firewall; otherwise rely on a strong
`SFTP_PASSWORD` and note the port is internet-facing.

CSVs are canonicalized (header + lines → COGS) and are authoritative. PDFs are stored
raw, then `InvoicePdfEnrichmentService` extracts their line detail and enriches the
matching CSV lines (joined by the CSV's `pdf_filename`); anomalies are raised as
invoice ingest flags rather than dropped. Gap recovery runs as part of that PDF
enrichment: when the header total reconciles with the PDF line sum but not the CSV
line sum, the missing lines are recorded as `origin='PDF'` canonical lines so COGS is
complete (see `docs/connectors/matching-and-identity.md`).

Gap recovery is **off by default** (`app.ctb-invoice-gap-recovery=false`). It must be
enabled per deploy — `APP_CTB_INVOICE_GAP_RECOVERY=true` in `.env.prod` — before any
PDF-derived lines are created; leave it unset to keep the pipeline read-only over the
CSV lines. Verify on read-only production data before enabling, then decide the
default (enable → verify → default, mirroring `APP_CTB_INVOICE_REENRICH`).

## OpenTable browser (assisted sign-in)

The `opentable-browser` service is a headed Chromium that an owner signs in to GuestCenter with,
through **Data health → Sync OpenTable**; the backend then pulls OpenTable data through it
(`docs/connectors/opentable.md`). No OpenTable credentials are configured anywhere.

Setup:

1. Set `OPENTABLE_API_ENABLED=true` in `.env.prod`.
2. Deploy as usual; compose builds and starts `opentable-browser` alongside the backend.
3. Before the first sync, check (read-only session) that
   `SELECT count(*) FROM canonical_reservation WHERE source_system = 'OPENTABLE'` is 0. If not,
   see the open question in the design spec before syncing.
4. Run a **Full history** sync once, then *Recent and upcoming* as needed.

**Security:** DevTools on the sidecar is full control of the browser and its OpenTable login.

- The sidecar publishes no ports. It shares the internal `opentable-cdp` network only with the
  backend, and reaches the internet through its own `opentable-egress` network that nothing
  else joins. Don't add it to `default`, and never publish 9223.
- The `opentable_browser_profile` volume holds a live OpenTable session. Keep it out of
  backups, and use **Sign out of OpenTable** in the dialog (or remove the volume) to revoke it.
- What the owner types in the live view, including their password, passes through the backend
  in memory only. It is never logged, and Sentry already sends no request bodies
  (`max-request-body-size: none`).

**Session lifetime:** record when GuestCenter first forces a re-login after a sync (the absolute
ceiling isn't visible from the browser) in `docs/connectors/opentable.md`.

## Product classification service (embeddings)

The `product-classify` service is a self-hosted FastAPI sidecar that embeds each product's feature
text into a 384-dim sentence vector (`all-MiniLM-L6-v2`) and clusters them into a dendrogram
(`GET /health`, `POST /embed`, `POST /cluster` on port **8002**, internal-only). The Java backend
calls it behind `EmbeddingServiceHttpClient` when a classification run is submitted from the
`/products` screen. It knows nothing about Goldy's schema or permissions.

Setup:

1. Deploy as usual; compose builds and starts `product-classify` alongside the backend.
2. Wait for it to become healthy — its first start imports `sentence-transformers` and, with
   `CLASSIFY_PREWARM=true`, pre-downloads the ~90 MB model into the `classify_model_cache` volume.
3. Once healthy, set `CLASSIFICATION_EMBEDDING_ENABLED=true` in `.env.prod` and redeploy the
   backend. Until the flag is on, a submitted `CLUSTER`/`FULL` run fails fast, recording the
   message in `classification_run.error_message`.

`ASSIGN`/`FULL` also need the hosted Jev (TypeSafe) classifier; that path stays off until
`CLASSIFICATION_JEV_ENABLED=true` and `CLASSIFICATION_JEV_API_KEY` are set.

**Security:** the sidecar publishes no ports and shares only the internal `default` network with
the backend. The `classify_model_cache` volume holds only model weights, so it can be dropped or
backed up freely.

## Report cache (Redis)

The `redis` service caches the weekly report and actual-observation screens
(`GET /api/reports/weekly`, `GET /api/reports/actual-observations`) so they load without waiting
for the metric queries. It is a cache only: no persistence, 128 MB with LRU eviction, no published
ports. PostgreSQL remains the only source of truth.

- **Permissions are checked on every request** before the cache is read; entries hold
  role-independent report data.
- **Freshness:** the backend recomputes the default views (last four complete weeks; last 30 days)
  every `APP_REPORT_CACHE_REFRESH_INTERVAL` (default `PT5M`); other windows expire after
  `APP_REPORT_CACHE_TTL` (default `PT10M`). Saving weekly targets clears the weekly cache after
  commit. New source data can therefore take up to about five minutes to appear on these two
  screens. The response's `generatedAt` is the time the cached report was computed.
- **Issued weekly reports never use the cache**; issuance snapshots a fresh computation.
- **Startup** clears both caches so a new build never reads an older report shape.
- **Failure:** a Redis outage or error falls back to computing the report (250 ms timeouts) and
  does not affect `/actuator/health`. Turn the cache off with `APP_REPORT_CACHE_ENABLED=false`.

Design reasons: [report cache decision](../decisions/2026-12-15-report-cache.md).

## Upgrading

For the data-correctness release introducing V83–V98, use the
[release runbook](data-correctness-release-2026-10-16.md), including its read-only preflight,
backup/restore rehearsal, paired frontend/backend rollout and replay-disabled overlays.
The generic commands below do not perform those release checks.

```bash
git pull
export SENTRY_RELEASE=$(git rev-parse --short HEAD)   # tags errors with the deployed commit
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
```

Flyway applies any new migrations on backend start.

## Invoice PDF replay (one-off)

When the invoice PDF↔CSV line matcher changes, re-enrich the already-stored PDFs so historical
lines pick up the fix and the `PDF_ONLY_LINE` flags it resolves are retired. The same replay
re-runs gap recovery over the stored PDFs (idempotently — the gap-line identity is content-stable,
so a re-run re-records the same fact and creates no new version):

```bash
# set APP_CTB_INVOICE_REENRICH=true in .env.prod, then
export SENTRY_RELEASE=$(git rev-parse --short HEAD)
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build backend
# UNSET APP_CTB_INVOICE_REENRICH again so it does not re-run on every restart
```

It runs once at startup before the inventory projection rebuild; re-runs are idempotent. Flags are
never deleted — a resolved one keeps its row and is excluded from the default `GET
/api/inventory/flags` view (`?status=all` includes resolved).

## Invoice PDF link backfill (one-off)

The invoice→PDF link (`invoice_pdf_link`) is written on the live enrichment path; PDFs ingested
before that table existed have no link, so the invoices viewer cannot open them. The
`InvoicePdfLinkBackfillRunner` re-derives the link for the already-stored PDFs by parsing each
PDF's own text for its invoice number and recording a `BACKFILL` link when that number resolves to
an invoice the CTB export knows:

```bash
# set APP_CTB_INVOICE_PDF_LINK_BACKFILL=true in .env.prod, then
export SENTRY_RELEASE=$(git rev-parse --short HEAD)
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build backend
# UNSET APP_CTB_INVOICE_PDF_LINK_BACKFILL again so it does not re-run on every restart
```

It runs once at startup before the projection seeder. It is idempotent — an already-linked PDF is
skipped without re-extracting, and linking a raw record that already has a link is a no-op — so a
re-run is safe; a single unreadable PDF is counted as unresolved and logged rather than aborting
the pass.

## Rollback

```bash
git checkout <last-good-tag-or-sha>
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
```

Code rollback requires verified schema and data compatibility. Append-only raw history alone does
not make an old binary compatible with new nullable facts or identity/replay contracts. For V83–V98,
follow the release runbook: prefer a forward fix, or obtain explicit approval to restore the quiesced
database backup and saved image pair. Do not edit applied migrations or use Flyway repair to downgrade.

## Logs & health

Every prod compose subcommand needs `--env-file .env.prod` (the `:?` guards apply
to `config`, `ps`, `logs`, etc., not just `up`):

```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml ps
docker compose --env-file .env.prod -f docker-compose.prod.yml logs -f backend
curl -s https://platform.swd.sh/api/health
```

## Error monitoring (Sentry)

Both apps report to the self-hosted Sentry (`ops-sentry`). Everything is opt-in:
with the `SENTRY_*` values unset the SDKs stay off and the build skips source map
upload, so dev, CI and a bare deploy behave exactly as before.

| Setting (`.env.prod`) | Used by | Notes |
|---|---|---|
| `SENTRY_BACKEND_DSN` | backend | DSN of the `goldys-backend` project |
| `SENTRY_FRONTEND_DSN` | frontend (build + runtime) | DSN of `goldys-frontend`; inlined into the browser bundle |
| `SENTRY_ENVIRONMENT` | both | `production` (default) or e.g. `staging` for a second instance |
| `SENTRY_RELEASE` | both | export the git SHA before `up --build` (see Upgrading) |
| `SENTRY_URL`, `SENTRY_ORG` | frontend build | source map upload; use Sentry's **internal** URL |
| `SENTRY_AUTH_TOKEN` | frontend build | org auth token; passed as a BuildKit secret, never a build arg |
| `SENTRY_FEEDBACK` | frontend build | `true` shows a "Report a problem" button (Sentry User Feedback) |
| `SENTRY_TUNNEL_TARGET` | frontend runtime | optional LAN address the `/monitoring` relay forwards to |

Browser events go to `/monitoring` on this site and are relayed server-side
(`frontend/app/monitoring/route.ts`), because the self-hosted Sentry is plain
HTTP and an HTTPS page cannot call it directly.

What is reported, and what is deliberately not:

- Unhandled backend and frontend errors, plus every **connector failure** (tagged
  `source_system` / `failure_type`, grouped per connector and failure mode). The
  `IngestionFailure` ledger stays the record of truth; Sentry is the alert.
- The CTB 4am pull checks in to the `ctb-scheduled-pull` cron monitor, created
  automatically on first run, so a pull that fails, hangs or never runs alerts.
  If that pull fails with only `CONNECTOR_FETCH_FAILED` (connection, timeout or HTTP
  error, including during login) and persisted no payloads, one `RETRY` admission runs
  after `app.scheduling.ctb.outage-retry-delay` (default 20 minutes), at most once per
  venue day per process. Credential rejection (`CONNECTOR_AUTH_FAILED`) never retries.
- The 6pm CTB stocktake pull (`ctb-stocktakes`, `app.scheduling.ctb.stocktakes-cron`, `-` to
  turn it off) has no cron monitor. Its failures report like any connector failure, and the
  4am pull reads the same counts.
- Request traces for both apps, linked browser → Next.js → Spring.
- Every error response carries `X-Correlation-ID`, also tagged on the Sentry event.
- Never sent: request/response bodies (uploads, webhooks), cookies, user details,
  stack-frame local variables, or raw exception messages from unclassified
  connector faults (they may contain tokens or payload fragments).

## Secrets

All secrets are supplied via `.env.prod`, which is gitignored. Never commit it,
and never bake credentials into an image or a build arg.
