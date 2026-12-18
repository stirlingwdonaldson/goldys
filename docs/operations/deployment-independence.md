# Deployment independence: issue 326

This is a prepared change and an **unexecuted production cutover**, not a live
remediation claim. Keep [#326](https://github.com/stirlingwdonaldson/goldys/issues/326)
open until the final live checks below are recorded. Push, merge, installation,
service recreation, admission changes and deletion each retain their separate
approval requirements. This runbook supersedes checkout-based upgrade/recreation
commands for the migrated installation only after acceptance.

## Observed baseline, 9 December 2026

The [secret-safe inventory](deployment-inventory-2026-12-09.json) records exact
immutable image IDs, Compose input labels, working directories, runtime users,
mounts, published ports and worker systemd input paths. It was refreshed after the
storage audit. The issue had no comments when implementation started. Origin/main
was freshly fetched at `eef671b3`; task branch `codex/deployment-retention` is separate
from the production checkout. Production was not restarted, deployed or altered.

| Runtime | Observed identity / launch facts |
|---|---|
| Backend | `f9f226ee857d…`, user `app`; separate Compose chain ending in `.worktrees/release-recent-data-evidence-20261208/release.json`; default + OpenTable CDP networks |
| Frontend | `86171756f983…`, user `node`; chain ending in `ask-goldys-pr323/frontend.json`; host `192.168.4.50:3000` |
| Bridge | `f55678e74058…`, user `101:101`, read-only; independent two-file chain; loopback `127.0.0.1:18444`; external TLS pair |
| Worker | `11b0986cccf7…`, user `65532:65532`, read-only, host networking; systemd `goldys-pi-production.service`, four image-input drop-ins |
| Postgres | `a3b7f434b2dc…`; named volume `goldys-prod_goldys_pg_data`; health check; no published host port |
| SFTP | `7e439fabeae5…`; host port 2222; existing data/SSH host-key volumes |
| Forecast | `66980b360a91…`; named `goldys-prod_timesfm_cache`; health check |
| Classification | `10c8fa6a0ae6…`; named `goldys-prod_classify_model_cache`; health check |
| OpenTable browser | `bd9cc955deb8…`, user `browser`; persistent profile; private CDP + egress networks |

All Compose services had `unless-stopped`; worker restart is managed by systemd.
Backend and frontend do not have Docker health checks, so running containers alone
are insufficient acceptance. Supporting-service Compose labels point at the main
checkout. Backend/frontend labels describe the files **used at their last creation**;
they are not proof of the next operator's command or the current contents of those
files. Do not concatenate all labels into one global override chain: later backend
inputs can accidentally override frontend/supporting-service configuration.

The stopped `goldys-failed-run-rehearsal-app-v2` used image `a7981cba92da…` and its
database was also stopped. That image is rehearsal evidence, **not** a successful
production deployment. The running backend still used `f9f226ee857d…` during the
refreshed inventory. Recheck immediately before cutover; a later release invalidates
this selection. Neither image creation order nor a merged PR proves deployment.

External runtime dependencies observed (references only; contents were not read):

- Backend Tanda token: `/home/stiring/.config/goldys-secrets/tanda-token` →
  `/run/secrets/tanda-token`, read-only.
- Bridge TLS: `/etc/goldys-pi/tls/server.crt` and `server.key` → `/etc/pi/`, read-only.
- Worker CA: `/opt/goldys-agent/production-ca.crt`; credential mounts from
  `/run/goldys-pi-production/model-api-key` and `worker-token` into `/run/credentials`.
- Worker stable environment: `/etc/goldys-agent/production-worker.conf`.
  The effective EnvironmentFiles also included `recovery-0a1a521b/worker-image.conf`,
  two December 7 worktree image files, and `ask-goldys-pr323/worker-image.conf`.
  These are actual systemd launch inputs until the input list is replaced.
- Installed unit/helper paths, credential provisioning, public routing, DNS,
  TLS trust, monitoring and any existing tunnel remain external dependencies.
  This VM's unit list did not establish the state of a tunnel/monitor on another host.

The repo's worker unit describes the launch/security contract, but installed
ExecStart/drop-in content was not dumped because it can contain environment values.
Before approval the operator must reconcile the effective unit's command, limits,
preflight/drain hooks, credential names and helper paths against the reviewed unit.
No worker unit replacement is proposed: only its environment-file input list changes.
Likewise, actual rendered production Compose configuration was not exported during
implementation. Behavior parity with real configuration is an explicit cutover gate.

## Durable layout and migration preparation

Use `/opt/goldys-deploy/sets/<unique-release-id>/` for immutable bundles and
`/mnt/backups/<unique-release-id>/` for archives. Keep an append-only success ledger
at `/opt/goldys-deploy/success-ledger.json`. There is no dependence on a mutable
`current` symlink. External secrets/environment/certificates stay at their existing
durable paths; do not read, copy, print or version them. If an environment path is
itself in a historical folder, stop and arrange a separately authorized secret
provisioning operation with the operator. Do not solve it by copying credentials.

Before any production operation:

1. Obtain publication/merge approval separately; wait for observed checks on the
   actual published SHA. No PR exists until push is authorized. Run offline tests
   and the two-daemon synthetic launch/archive rehearsal in
   [tooling instructions](../../ops/deployment/README.md). Do not use production's
   Docker socket for that rehearsal.
2. Obtain a read-only template-consolidation/preparation approval. Refresh inventory
   with `python3 ops/deployment/inventory.py` into a private evidence directory.
   Compare images/paths against this baseline. Resolve any concurrent deployment;
   establish one operator/window and prevent overlapping release commands.
3. Make one private recipe for the **current** complete set. For each Compose
   service use its own recorded `working_directory`, ordered `config_files` list
   and immutable `image` from the fresh inventory. Include all eight services.
   A source filename in provenance does not need to remain after acceptance.
   Use the observed worker ID and stable worker environment path. Record exact
   schema version/data-contract compatibility and private verification references.
   Input templates must contain secret references, never inline credentials.
   Do not pass `.env.prod` to `create`; do not use interpolated `compose config`
   output as input. The tool invokes Compose with `/dev/null`, a clean shell
   environment, `--no-interpolate` and `--no-env-resolution`.
4. Review all runtime file dependencies from the normalized template. Populate
   `external_paths` with those exact source paths/expressions (binds, service
   env-files and top-level file-backed configs/secrets). Relocate **non-secret**
   runtime assets from historical directories into the version directory or a
   stable `/etc`/`/opt` path using a reviewed template override, preserving owner,
   mode and read-only status. Credentials/certificates remain references. Do not
   erase profiles, admission/replay pauses, networks, volume identities or permissions.
5. Establish the preceding three **successful** production sets from dated
   deployment/owner-verification records. Reconstruct each complete service/worker
   configuration and compatibility notes, not merely an old backend tag. Unknown
   historical success/configuration blocks cleanup. This implementation does not
   fabricate that history; the observed image tags alone were insufficient.
6. For each of these four sets record usable database backup metadata and restore
   verification. The existing HDD is `/mnt/backups`, observed as `/dev/sdb`, ext4.
   `migration-manifest.jsonl` at
   `/mnt/backups/ssd-backups-moved-20261209/` maps original paths to destinations,
   byte sizes and SHA-256. Use those destinations in `database_backups`; do not
   reference now-removed SSD sources. Entries named `*.incomplete.dump` are not
   usable restore sets even if their transport checksum matches. A manifest entry
   proves a moved copy's integrity, not schema compatibility or a successful restore.
   Hash the selected destination and verify its byte count; require existing
   restore evidence or obtain a separately approved isolated restore rehearsal.
   Do not open/query the dump, connect read-write to production or restore it here.
7. Generate the bundles at their **final** installation paths. Install only trusted
   reviewed source/tooling; preserve root ownership and non-world-writable paths.
   Do not edit an existing bundle in place. Example after installation approval:

   ```sh
   RELEASE=current-20261209-reviewed
   B=/opt/goldys-deploy/sets/$RELEASE
   python3 /path/to/reviewed/ops/deployment/bundle.py create /private/current-recipe.json "$B"
   python3 "$B/bundle.py" verify "$B"
   findmnt --mountpoint /mnt/backups -o TARGET,SOURCE,FSTYPE
   python3 "$B/bundle.py" archive "$B" /mnt/backups "$RELEASE" unix:///tmp/approved-disposable-verifier.sock
   ```

   Repeat with separately named prior-success bundles and correct recipes. Archive
   verification must load the bytes into an independent disposable daemon where
   those IDs are absent before loading. Do not remove local images yet. Retain
   complete private evidence, including effective unit/drop-in metadata and durable
   installed worker helper versions/checksums; no secret contents in these records.
   Record all four sets in actual success order only after their evidence is accepted.
   Verify `retention` returns current plus three preceding successes. Missing mount,
   missing images, corrupted archive, incompatible schema or incomplete set means
   **stop; retain all originals**.

## Exact cutover sequence requiring approval

Approval must name the final bundle paths, environment-file path, service list,
worker input drop-in, maintenance window/operator, and any temporary admission
change. The following commands are prepared; none were executed. Replace the
private environment path with the existing approved absolute path; never copy it.
The approved baseline and pause/resume bundles must pin **the same running images**;
this is configuration migration, not an application release.

1. Create durable sibling pause and resume bundles from the same reviewed recipe.
   Pause changes only backend `APP_WORKSPACE_ACCEPTING_JOBS=false` in a final
   template overlay. Resume is the exact prior effective admission setting, not
   an assumed `true`. Review parity privately: compare each normalized original
   service to its bundled counterpart using the same separately supplied existing
   environment, suppress rendered values, and report only changed field paths.
   Only build removal/image pinning/path relocation may differ. Compare project,
   explicit resource names, port bindings (especially `192.168.4.50:3000`), profile
   activation, health checks, replay/refresh flags, users, limits and security options.
   This real-configuration check requires approval to consume the existing secret
   source through Compose; it was deliberately not done during implementation.
2. Approve pause/recreation and drain. From installed durable bundles:

   ```sh
   B=/opt/goldys-deploy/sets/current-20261209-reviewed
   PAUSED=/opt/goldys-deploy/sets/current-20261209-paused
   ENVFILE=/absolute/existing/operator-confirmed/environment-file
   python3 "$PAUSED/bundle.py" update "$PAUSED" "$ENVFILE" backend
   sudo env GOLDYS_SPRING_ORIGIN=https://localhost:18444 python3 /opt/goldys-agent/check-worker.py --drained
   ```

   Wait for accepted work to finish or its owner to Stop it; do not bypass a failed
   drain or alter job rows. On failure keep admission paused and stop here. Obtain
   separate approval for any required recovery action. Once drained:

   ```sh
   sudo systemctl stop goldys-pi-production.service
   ```

3. Preserve existing unit/drop-in **configuration only**, securely and without
   credential/environment-file contents, under the private maintenance evidence.
   Install the new input-list drop-in last in systemd ordering:

   ```sh
   sudo install -d -m 0755 /etc/systemd/system/goldys-pi-production.service.d
   sudo install -m 0644 "$B/worker-inputs.conf" \
     /etc/systemd/system/goldys-pi-production.service.d/zzzzz-durable-inputs.conf
   sudo systemctl daemon-reload
   systemctl show goldys-pi-production.service -p FragmentPath -p DropInPaths -p EnvironmentFiles
   ```

   Expect only the stable `/etc/goldys-agent/production-worker.conf` and
   `$B/worker-image.conf` in the **effective** EnvironmentFiles. Keep original
   drop-ins untouched for reversal. Verify other unit properties/preflight hooks
   are unchanged and the selected image matches the running baseline. The worker
   remains stopped; do not invoke the worker updater or rotate certificates/tokens.
4. Recreate frontend and bridge only from the durable baseline, with backend still
   paused. Recreating the same pinned images is nevertheless a service operation:

   ```sh
   python3 "$B/bundle.py" update "$B" "$ENVFILE" frontend pi-bridge
   ```

   Supporting services already run from checkout paths; replacing their labels
   requires separate approval because Postgres/browser/SFTP recreation has its own
   availability/session consequences. Recreate only approved services, one at a
   time in dependency order (`postgres`, `sftp`, `timesfm`, `product-classify`,
   `opentable-browser`), verifying exact existing named volumes/network bindings,
   health and access after each. Use the same `update` command with that one service.
   Never `down`, `--remove-orphans`, `--build`, `--renew-anon-volumes` or `-v`.
5. Verify private bridge token/TLS readiness using the installed preflight, actual
   served certificate/trust, worker credentials and installed scripts through the
   normal established mechanism (no token output). Then, with approval:

   ```sh
   sudo systemctl start goldys-pi-production.service
   systemctl is-active goldys-pi-production.service
   python3 "$B/bundle.py" update "$B" "$ENVFILE" backend
   ```

   The final command restores the reviewed original backend admission state.
   Recheck readiness after backend recreation. If originally paused, leave it
   paused. Normal backend recreation can invalidate in-memory login sessions;
   sign in with the same existing account. Never activate preview or sandbox tools.

## Live verification and deletion gate

Refresh the field-specific inventory and require unchanged immutable image IDs,
runtime users/permissions, bind references, all volume/network identities and
published ports. Each recreated service's Compose labels must now list one durable
`compose.json`, with no historical files. Worker effective EnvironmentFiles must
have no historical paths. Verify health checks for Postgres/forecast/classification;
verify the external app health endpoint, frontend API proxy, private bridge/TLS,
worker readiness and monitoring. Verify an existing owner's login, a dated reporting
answer against the dashboard, history and admission behavior. Do not invent an
owner acceptance result or send external notifications without authorization.

Test a separately approved same-image service recreation using only the installed
bundle and existing external references. Historical folders must not be passed to
any launch command. Use syscall/path auditing or an isolated fixture copy to prove
absence; do not rename live directories merely to test this. Worker restart must
resolve only durable inputs. Complete supporting-service recreation verification
before declaring the old checkout disposable.

Record observed schema version/data compatibility and accepted verification in the
success ledger. Run `retention` again with HDD mounted and require the current plus
three prior verified complete sets. Check SHA-256 and load evidence for all selected
archives, and all referenced moved backups. Storage cleanup is **a separate approval**
after these gates, listing exact paths/images. Eligible directories are only those
with no remaining Compose/systemd/helper/bind/backup-reference dependencies and no
unmerged/uncommitted work to preserve. This can include historical release trees
and named temporary release worktrees from the inventory; it does not authorize
removing them now. Never delete `/etc` secrets/TLS, `/opt/goldys-agent`, Docker named
volumes, OpenTable profile, retained backups, current/four retained bundles or
private evidence. No tool in this change deletes retained sets or local images.

## Reversal

Before starting, retain the old launch commands in the private operator record,
all original input files and the original systemd state. On any failure keep
admission paused, drain before stopping the worker, and do not clean anything up.
If only the worker input change failed, stop production worker, remove **only** the
new `zzzzz-durable-inputs.conf` after reversal approval, daemon-reload, and verify
that the original EnvironmentFiles list returns. Keep credentials, CA and all old
drop-ins untouched. Start the worker only after its old preflight passes.

For Compose migration reversal use the privately recorded **per-service** original
command/ordered file list and original env-file/project/directory, with the same
pinned running image IDs, `up -d --no-deps --no-build --pull never` and only the
approved services. Do not recreate from an arbitrary historical base alone. If
old input contents changed during the window, stop and reconcile rather than
assuming their labels reproduce the prior configuration. Restore the original
admission state only after health/owner verification, and recheck the worker.
A retained complete durable bundle is preferable when it has passed compatibility
checks; invoke its own launcher with its absolute path. Worker archive copies need
a reviewed drop-in regenerated for the stable installation path before use.

This migration changes no application/schema version. If images/schema also changed,
this reversal no longer suffices: require a separately reviewed compatible image set
or separately approved quiesced database restore. Loading images does not undo
Flyway migrations or data changes. Never downgrade/repair Flyway or remove volumes.

## Verification status

Twelve offline synthetic regressions passed locally with real Compose parsing. They
cover merge/path parity after historical source deletion, missing/tampered bundles,
mutable IDs, external path allowlisting, missing mounts, archive corruption, mocked
load/identity failures, contaminated verifiers, retention after expiry and bounded
update commands. These archive-load unit tests use mocks; they are not real tar-load
or launch evidence. The two-daemon rehearsal and CI job are implemented but unrun.
Rootless daemon setup on this VM could not proceed because `newuidmap`/`newgidmap`
are absent. Automatic approval review rejected a host-daemon rehearsal because
isolation was insufficient; it was not executed. No fallback to production occurred.

Independent code review identified retention-after-expiry, verifier image
contamination, CLI dispatch, release-ID validation and sensitive-expression issues.
All were corrected with regressions; final independent review approved the local
implementation, with daemon rehearsal and production parity explicitly unchecked.
Repository link/requirement/skill checks, comment ratchet, workflow YAML parsing
and diff whitespace checks passed. The task was rebased onto freshly fetched
`7154d142` after a concurrent frontend-only merge; no application source was changed. No environment files were read, and no credential values were printed or saved
in evidence/bundles. The initial inventory subprocess requested full Docker inspect
metadata before filtering it; this may have read credential-bearing environment
metadata in process memory, contrary to the requested restriction. That was an
implementation-session mistake. Subsequent inventories use only field-specific
Docker templates. Automatic review also rejected a proposed broader metadata read;
that rejected command was not executed. No publication or production mutation
occurred, and no live remediation/rollback success is claimed.
