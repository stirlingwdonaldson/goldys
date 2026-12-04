# Runtime provenance and resolution review, 4 December 2026

The parent's refreshed read-only inspection observed container
`95a19ab4c9aa0e2b6f8b39c26b1293452465fa606459ebc620f6ec7b44b921a6`,
started `2026-12-04T00:11:24.44075721Z`, image
`sha256:d08024d258be0219c66a6e03ea8dd5af3b90bf811f72d23898f8cd454e2771d2`.
Its JAR SHA-256 remains
`e9383130868558e5837ac4a25318d615d1eca6c75fa50861c16e760e9e4f5cc8`.
The JAR lacks `IngestionIncidentService`, V138, `git.properties` and build-info.
The refreshed database snapshot at 22:43:58 Melbourne still has latest migration V137.
Thus #316 is not deployed in this inspected runtime; an image tag or label cannot supply
its exact source revision. This workstream did not access production.

## Build change

Gradle packages `git.properties` and Spring Boot build-info. Revision comes from Git in
the actual checkout, with the whole checkout's tracked/untracked dirty state. Missing Git,
missing repository or failed status detection produce explicit `unknown` values. A dirty
build identifies its base commit, not an exact clean source revision. The task runs on each
build, including when Gradle reuses its configuration cache.

CI packages the JAR in its checkout and copies that artifact through Docker's `prebuilt`
target. For the same local path run `bash ops/build/backend-image.sh -t <image-tag>` from any
directory. No revision build argument or image label is trusted. Ordinary source-only
`docker build ./backend` remains supported, but honestly records unknown provenance because
its context excludes Git. Existing Compose builds do not automatically gain a known commit.
The helper does not deploy, push or modify Compose. It requires existing local build tooling.

Retain the JAR/image digests alongside extracted embedded metadata after future approved
build/deployment. These fields are build evidence, not a cryptographic attestation, and cannot
retroactively identify the current or historical deployed artifact. Build-info's version alone
is insufficient. Metadata is packaged in the JAR; Spring Boot may also surface it through the existing
authenticated Actuator info endpoint. No new endpoint or permission is added.

## Resolution gates

The parent's fresh exact evaluation found all 806 C1 candidates pass #316's 18 gates.
This is candidate eligibility evidence, not resolution or deployment evidence. C2 remains
held: `Unknown` has no authorized invoice identity. No amount-based alias is justified.
The single-payload, identical-byte, identity, stage-success and later-recovery safeguards in
[the resolution procedure](../../operations/ingestion-health-evidence.md) remain appropriate;
no speculative gate change is included. No resolution/replay/application is performed.

## Verification and limits

`ops/build/test_provenance.py` exercises the actual Gradle task in a disposable repository:
clean checkout, untracked modification, new commit, and removed Git metadata. The repeated
runs verify revision/dirty refresh with configuration caching enabled; CI runs the same check.
A local `bootJar --offline` succeeded and archive inspection found both provenance resources.
`bash -n` and `ops/agents/check.py` passed. The integrated full backend suite and Spotless passed: 2,609 tests, zero failures/errors,
eight skipped. See the [verification record](resolution.md#verification) for the
report-quota failure and successful rerun details. The lead also built the `prebuilt` target successfully from the tested workstream JAR
as the separate local image `goldys-ingestion-provenance-check:local`
(manifest list `sha256:9c7cedcfd15cacfe149416e40bb41fe2c77551af1407178e58c5ed2852de97a3`).
No container was started from that image. Docker runtime execution and GitHub CI remain unverified;
no push, merge or deployment is authorized by this change.
