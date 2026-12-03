# Testing

Reproducible verification for the Goldy's platform. These are the commands CI and
contributors run; re-run the relevant ones after any change that touches the backend,
frontend, or database.

## Prerequisites

- **JDK 25** — the committed Gradle wrapper targets Java 25.
- **Docker** — Testcontainers starts PostgreSQL 16; the current user must be able
  to reach the daemon.
- **Bun 1.4.2** — matches `frontend/package.json` `packageManager`.

Integration tests run against PostgreSQL 16 (`postgres:16-alpine`). No test falls
back to an in-memory database; the suite depends on real JSONB, `BYTEA`, partial
indexes, and PostgreSQL triggers.

## Backend (`backend/`)

```bash
./gradlew fastTest         # unit tests only - no Docker, fast inner loop
./gradlew test             # unit + PostgreSQL integration tests
./gradlew spotlessCheck    # google-java-format check
./gradlew build            # full build
```

`fastTest` skips every suite that starts a PostgreSQL Testcontainer or boots a Spring
context; the full `test` suite is ~2 minutes, so use `fastTest` while iterating and
reserve `test`/`build` for the pre-commit gate. `gradle.properties` enables the build
and configuration caches, so repeating a task with unchanged inputs is a near-instant
no-op.

Testcontainers pins docker-java to API 1.40 by default (see `build.gradle`), which
keeps the client compatible with Docker 29+; override with `-Dapi.version=<version>`
if a specific environment requires it.

## Frontend (`frontend/`)

```bash
bun install --frozen-lockfile
bun run typecheck
bun run lint
bun run test
bun run build
```

`bun run test` runs Vitest (pure-logic and React component tests). It covers the
reconciliation decision/derivation logic and the demo-mode toggle; jsdom is the
test environment.

### Demo mode

Most screens can run against fixtures instead of the backend. `NEXT_PUBLIC_DEMO_MODE`
(default on unless set to `"false"`) picks the default, and the Settings toggle
overrides it per browser (stored in `localStorage` as `goldys-demo-mode`). Both
modes go through the same typed `Api` contract (`frontend/lib/api/types.ts`), with
`demoApi` (`demo.ts`) and `liveApi` (`live.ts`) implementations. A "Demo data" banner
marks fixture data. Fixtures are not production data, so never use them as evidence
of live behaviour.

## Test layout

- `backend/src/test/java/com/goldys/platform/<package>/` mirrors the main packages.
  `*IntegrationTest` classes use `support/PostgresContainerConfiguration` to start a
  real PostgreSQL 16 container.
- `architecture/ArchitectureBoundariesTest` enforces the package dependency rules
  listed in [`../architecture/current-state.md`](../architecture/current-state.md).
  If you add a package or a domain, extend it.
- `DatabaseMigrationTest` applies every Flyway migration to an empty database and
  validates the JPA mappings against the result.
- `src/test/resources/conversational-eval/` and `invoice-pdf-eval/` hold fixture
  sets for the Ask Goldy's tool-selection eval and the invoice PDF extractor eval.
- Frontend tests are colocated `*.test.ts(x)` files run by Vitest.

## CI

`.github/workflows/ci.yml` runs on every pull request and on pushes to `main`:

| Job | Runs |
|---|---|
| Backend | `./gradlew test spotlessCheck build` on Temurin 25 |
| Frontend | `bun install --frozen-lockfile`, then `typecheck`, `lint`, `test`, `build` |
| Docker | builds the backend and frontend images |
| Forecast | CPU tests with fake TimesFM; no model weights |
| Agent guidance | offline documentation/skill checks and helper regression tests |

Run the frontend tests locally before pushing frontend changes, as well as in CI.

## Local database

```bash
docker compose config     # validate docker-compose.yml
docker compose up -d      # PostgreSQL 16 on host port 5433
```

Flyway applies every migration in `backend/src/main/resources/db/migration` on
startup, and `hibernate.ddl-auto: validate` checks that the entities match the
schema. Migrations assume they own the database from V1 onward, so a database
created before Flyway was introduced must be dropped and recreated.

## Authentication in tests

Authentication is email + password (`user_account`, V7). Integration tests create
accounts and roles directly and do not need any external identity provider. See
[`deployment.md`](deployment.md#accounts-and-the-first-administrator) for how a
real deployment gets its first administrator.


## Audit browser regressions

From `frontend/`, run `bun run build` followed by `bun run test:browser`. The Playwright runner
starts the built app on `127.0.0.1:3117` and intercepts every API request with fixtures, so it
never needs a production session or source access. Install the runner's Chromium through
Playwright, or select an existing compatible executable using `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.
The tests cover pending-save edits, dirty exit, explorer Apply/history, shared-read request counts,
and chat cancellation. Traces are retained only on failure under ignored `frontend/test-results/`.
These local fixture checks do not establish production source completeness or operational acceptance.

## Pi worker (local migration slice)

From `agent-worker/`, run `bun install --frozen-lockfile --ignore-scripts`, then
`bun run typecheck && bun test && bun run build`. These synthetic released-SDK
checks need no provider credentials. PostgreSQL workspace lifecycle/auth/schema
checks live in `WorkspaceJobsIntegrationTest`. They do not establish real
sandbox containment or provider billing; see the [implementation evidence](../design/pi-workspace-implementation-2026-11-15.md).

### Workspace preview browser checks

From `frontend/`, build with `NEXT_PUBLIC_WORKSPACE_PREVIEW=true bun run build`, then
run `NEXT_PUBLIC_WORKSPACE_PREVIEW=true bun run test:browser -- workspace.spec.ts`.
The test intercepts all application API calls with synthetic records and starts only
the local frontend server; no Spring worker, provider or production data is used.
Without the build flag the preview entry point remains absent and this test is skipped.
The fixture covers durable reconnect, queued editing/removal, Stop, explicit Retry,
revoked history and desktop/narrow layouts. It does not prove actual worker cancellation
or sandbox containment. Use the existing worker/backend tests for their respective seams.


## Agent guidance

From the repository root, using Python 3.12+ and the pinned comment lexer:

```bash
python3 -m pip install -r ops/agents/requirements.txt
python3 -m unittest discover -s ops/agents -p 'test_*.py' -v
python3 ops/agents/check.py
python3 ops/agents/comments.py
```

The checks cover local inline Markdown file targets, preserved requirement source
hashes, complete/unique dispositions and category counts, the shared skill symlink,
inventory, invocation policies and pinned installed hashes. Preserved source docs
are hash-checked rather than link-rewritten. Historical code links should pin their
original revision when files have moved. Remote URLs, heading anchors, prose
cross-references and live host discovery remain manual checks. For changed workflow
behaviour, use the cases in [Agent skills](../agents/skills.md#maintaining-and-verifying-guidance).

When deliberately adapting a pinned skill, review its diff and update only the
changed `installed_files` hashes in `docs/agents/matt-skills.lock.json`. Keep the
upstream commit and `upstream_files` hashes intact. Compute a replacement with
`sha256sum .claude/skills/<skill>/<file>`; the check fails until the recorded installed
hash agrees. Hash agreement establishes provenance, not behavioural correctness.

Generic Codex-only frontmatter validators may reject the preserved Claude
`disable-model-invocation` field. Keep the native metadata: the project checker
cross-checks it against OpenCode and Codex invocation policies. Static checks do
not replace a host registration smoke check.

The Claude Java hook uses `ops/agents/format_java.py` to pass only the edited file
inside this checkout to Spotless's IDE hook, matching OpenCode's file-scoped
formatter. Regression tests use a fake formatter and temporary files; they check
path containment and error propagation without running Gradle. Full backend
completion still requires `test spotlessCheck`. Neither formatter configuration
nor command deny lists establish a production isolation boundary.

The repository-wide [comment policy](comment-policy.md) uses an exact shrinking
baseline and CI comparison against the base commit; use `--prune` after cleanup.
