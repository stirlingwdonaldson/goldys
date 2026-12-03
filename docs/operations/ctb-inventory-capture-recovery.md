# Retained CTB inventory parent recovery

This operator retries an already retained, complete COUNT or WASTE parent capture.
It makes no source request and accepts no replacement payload, inferred date or
individual raw page. It does not establish source completeness or authorize
withdrawal of absent members. Existing ordering, missing/moved-member and legacy
receipt holds remain binding.

## Review packet

Use the capture UUID and its exact `manifest_sha256` from the retained inventory
parent capture evidence. The operator requires `connectors` WRITE permission and
the normal authenticated session and CSRF protection. No new permission grant is
created. Do not extract credentials or operate production under this document.

Send `POST /api/connectors/ctb/inventory-parent-recovery/preview` with:

```json
{"captureId":"<retained capture UUID>","manifestSha256":"<64 lowercase hexadecimal characters>"}
```

Review `capture` (kind, native parent, status, qualification, original header and
ordered page UUIDs), `members`, `retryable` and `sha256`. Preview is read-only. It
loads only the retained capture's original pages, verifies their recorded checksums
and lengths, reconstructs original inputs with the existing CTB parsers and checks
the exact retained manifest digest. It requires explicit advertised page totals and
complete ordered populations. Bounds are 250 pages, 50,000 occurrences, 4 MB per
page and 32 MB combined detail bytes. A metadata-only query checks source, parent,
recorded length and database byte length before fetching any payload bytes into the
application. Read and audit transactions have 60-second timeouts. Unsupported or incomplete evidence fails
closed; create a separate reviewed investigation rather than editing retained bytes.

A publication attempt requires CAPTURED or HELD with the exact retryable
publication-failure qualification. Integrity/order/membership HELD captures cannot apply. An exact PUBLISHED retry returns
PUBLISHED without writing canonical facts again. `retryable`
means eligible to attempt; current publication guards may still hold the attempt.

## Apply and evidence

After exact review, send `POST /api/connectors/ctb/inventory-parent-recovery/apply`:

```json
{"record":{"captureId":"<same UUID>","manifestSha256":"<same manifest hash>"},"approvedPreviewSha256":"<preview sha256>"}
```

Apply reloads and reconstructs the evidence and rejects changed approval hashes.
The approval hash binds immutable capture identity, manifest, pages and member count;
status and qualification remain visible in preview but are checked separately at apply.
This allows the original exact approval to identify a successful response-loss retry.
Before publication it retains a new `ctb-inventory-parent-recovery-plan` raw JSON
record containing the authenticated actor UUID and approved preview. Its processing
run remains RUNNING until terminal processing evidence; application interruption
therefore leaves an observable unfinished plan. Successful publication records a
CANONICALIZED SUCCESS; failure records CANONICALIZED FAILED. Publication still uses
the existing parent advisory lock and all current ordering and membership guards.
A newer publication after preview can therefore hold this attempt. No manual
acknowledgement, hold bypass or canonical deletion is provided.

A successful response returns `recoveryPlanRawId` and `status: PUBLISHED`. Preserve
that plan UUID, capture UUID and both hashes with the investigation. Confirm the
expected current canonical lineage and downstream projection availability separately;
publication success is not a source-population completeness claim. A later exact repeat
returns PUBLISHED with a new audit plan without reapplying canonical facts. On a failed attempt, retain the failure evidence
and obtain a fresh preview before deciding on another attempt. A crash after
publication but before its success stage can leave a RUNNING plan beside PUBLISHED
capture evidence; an exact retry can confirm PUBLISHED without rewriting facts; preserve the original
unfinished plan for investigation.

This is a local implementation/runbook, not production activation or operational
acceptance. No source access, deployment, historical repair or production operation
is authorized here.
