# Use the deployed Compose parser for deployment bundle rehearsal

Status: accepted for isolated CI; production operations require separate approval.

The first PR #328 CI run used the runner's Compose v2.38.2. The synthetic,
non-interpolating parse of Goldy's template failed with `too many colons` on the
`${PI_BRIDGE_TLS_DIR:-...}` short bind expression. Local Compose v5.5.1 accepts it.
The production inventory also records historical Compose v5 launches.

CI installs the official Compose v5.5.1 Linux x86_64 artifact on its disposable
runner and checks its published SHA-256 before execution. A global plugin path
ensures clean-environment parser subprocesses and the root-owned disposable
daemons' clients all use the same parser. The helper is never run on production.

A trial long-syntax template rewrite changed no-interpolation path normalization
on v5.5.1, anchoring unresolved variable sources in the worktree. It was reverted
before publication. Preserve the existing production template and use a matching
parser for this migration instead of broadening compatibility with older parsers.
Any future Compose upgrade needs synthetic merge/path and launch/load rehearsal.
