# Durable deployment bundles

Issue [#326](https://github.com/stirlingwdonaldson/goldys/issues/326). Production
migration and success evidence: [cutover runbook](../../docs/operations/deployment-independence.md).
These tools do not discover, read or copy environment files or credentials during
bundle creation. Inputs must be reviewed Compose **templates**, never rendered
production configuration. Do not put secrets in recipes, compatibility notes or ledgers.

A bundle contains one normalized `compose.json`, its own `bundle.py` launcher,
`manifest.json`, and optional worker image/environment-file drop-in. It is an
immutable version directory, not a symlink that changes under a running command.
Service recreation needs the bundle, installed Docker/Compose, the declared
external runtime paths and separately provisioned environment. No source checkout
or build context is needed. Build new images separately, then pin their IDs in a
new recipe. Changing a bundle after creation makes checksum verification fail.
Checksums establish integrity, not authenticity; use reviewed, trusted artifacts.

`create` delegates Compose merging to the installed Compose version, retaining
interpolation expressions and resolving paths relative to each service's original
base directory. It takes a separate ordered input chain for each service because
production services were last recreated with different chains. It removes builds
and pins images; it preserves service configuration, profiles, environment
expressions, health checks, dependencies, ports and resource names. Conflicting
shared resource definitions fail closed. Runtime files remain external and must
match an explicit allowlist. Relocate any non-secret historical runtime assets to
durable paths in the source template before creating the bundle; do not copy secrets.
Build-only secrets disappear with build contexts. Compose `label_file`, unresolved
`extends`/development settings and inline config/secret content are refused.

Minimal **synthetic** recipe (use absolute paths):

```json
{
  "project": "synthetic-deployment",
  "compatibility": "Synthetic fixture only; image rollback does not downgrade a database.",
  "services": {
    "app": {
      "directory": "/tmp/synthetic-source",
      "files": ["compose.json", "release.json"],
      "image": "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
    }
  },
  "external_paths": [],
  "database_backups": [],
  "worker": {
    "image": "sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    "environment_file": "/etc/synthetic/worker.conf"
  }
}
```

Optional worker input replacement resets only the accumulated `EnvironmentFile`
list and reinstates the durable base file plus the pinned image file. It does not
replace the effective unit, ExecStart, credentials, certificates, installed helper
scripts or any other drop-ins. Review those separately before installation. The
worker drop-in is tied to the bundle's absolute installation path; generate there,
not in a temporary directory and subsequently move it. Retained archive copies
are not installed paths: use the original stable bundle path or regenerate the
worker drop-in at a new approved installation path before rollback. Existing
worker updater/drain requirements continue to apply.

```sh
python3 ops/deployment/bundle.py create /tmp/synthetic-recipe.json /tmp/synthetic-bundle
python3 /tmp/synthetic-bundle/bundle.py verify /tmp/synthetic-bundle
```

After separate service-operation approval, the `update` command takes exactly one
bundle, one external absolute env-file path and an explicit service list. It checks
image availability/configuration before `up -d --no-deps --no-build --pull never`.
The lock excludes simultaneous updates across sibling version directories. This
command does not pause admission, drain, stop/start the worker, prove health or
record success; those are mandatory operator steps in the runbook. Update supporting
services explicitly in dependency order only if separately approved.

Each database backup entry has `path`, `sha256`, `bytes`, and `restore_verification`
(a private restore evidence reference). Whole-stack bundles with a `postgres` service
require backup metadata before archive/retention verification. `archive` requires an
actual separately mounted filesystem, verifies backup bytes there, saves every
service and worker image by immutable ID, computes its SHA-256, loads the tar on a
**different disposable daemon with no containers and none of the expected images**,
and checks every loaded image ID. It publishes the archive directory only after
all checks pass. It never removes local images. Reserve enough HDD space before
running it. A failure leaves production and prior archives untouched.

```sh
python3 /opt/goldys-deploy/sets/RELEASE/bundle.py archive \
  /opt/goldys-deploy/sets/RELEASE /mnt/backups RELEASE unix:///tmp/disposable-verifier.sock
```

The verifier is an operator-provisioned, local disposable daemon, never a socket
alias for production. Expected images must be absent before each load; clean only
that disposable daemon between repetitions. `archive.json` records actual load
verification and the bundle manifest hash. Keep secrets and environment files
outside these archives. External credential/certificate paths are references,
not copies, and must be provisioned for rollback separately.

An append-only operator ledger is a JSON array in actual successful-deployment
order. Example entry: `{"release":"release-id","status":"successful",
"verification":"private evidence reference: health, owner smoke, schema, timestamp"}`.
Record failures with `status: "failed"`; never derive success from tags or build time.
Repeated deployments need new unique IDs. A rollback is a new success record with
its actual complete chosen configuration, not a reordering of old history.

```sh
python3 /opt/goldys-deploy/sets/RELEASE/bundle.py retention \
  /opt/goldys-deploy/success-ledger.json RELEASE /mnt/backups
```

Retention checks the current set and preceding three **successful** sets, their
complete bundles, image archives and referenced database backups. Fewer than three
previous successes, corrupt/missing archives or an absent mount means delete
nothing. Older sets are reported as eligible only; the tool deletes nothing.
Failed/in-progress/later records are never eligible. Keep the ledger even after
separately approved expiry. Do not remove a shared backup still referenced by any
retained set, or configuration still used by systemd/Compose/runtime bind mounts.

Offline tests use actual Compose parsing with synthetic inputs. The launch rehearsal
requires two explicitly supplied disposable Unix sockets and a mounted test backup
filesystem; it refuses default production socket paths. It builds a tiny static
BusyBox fixture without pulling images, removes historical sources, launches all
four bundles and rolls back/restores them, loads all four archives independently,
and checks retention. It cleans only its random synthetic project/image, leaving
archive evidence on the test mount. Run it only where `/bin/busybox` is static.

```sh
python3 -m unittest discover -s ops/deployment -p 'test_*.py' -v
python3 ops/deployment/rehearse.py --source-host unix:///tmp/test-source.sock \
  --verifier-host unix:///tmp/test-verifier.sock --backup-mount /mnt/test-backups
```

CI provisions two daemons with separate data/exec roots and sockets, no default
bridge or iptables management, and a mounted tmpfs backup filesystem. The tmpfs
proves mount guarding; production archives/backups must use the real HDD.

CI pins Compose v5.5.1 using the official release artifact and its published
SHA-256, installed globally only on the disposable runner. This matches the
observed local/production parser. Compose v2.38.2 on the default runner rejects
the unexpanded short bind syntax; no production-template rewrite is needed.
See the [decision record](../../docs/decisions/2026-12-09-deployment-compose-parser.md).
