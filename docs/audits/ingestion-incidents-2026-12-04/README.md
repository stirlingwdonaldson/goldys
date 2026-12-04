# Historical ingestion incidents: evidence review, 4 December 2026

Follow-up: [resolution matrix and local implementation](resolution.md). The original
investigation below remains a record of its earlier snapshots; the follow-up adds
per-run eligibility and identity membership without claiming historical data repaired.

## Result and scope

The seven distinct Lightspeed payloads remain unresolved. Local reproduction identifies two
rejection paths, but the binary deployed at the original failure times is not established.
The two CTB invoice payloads must be treated separately: the 40-invoice payload has exact-byte
successful processing evidence; the two-invoice payload still holds Good Bar Trade's `Unknown`.
Paramount `5772205` is present with the expected three lines and amounts. Recovery of the 60 CTB
revenue failures and three interrupted connector populations is not established.

No ingestion, resolution, source fetch, production write, deployment, push or merge was performed.
No credential or real environment file was read. This report does not certify historical data repaired.

Repository analysis uses refreshed main `bd4ea322` (PR #316), in a separate clone at
`/tmp/goldys-ingestion-investigation`, branch `codex/historical-ingestion-investigation`.
The original checkout was not changed. Initial fetch there was filesystem-denied; refresh succeeded
in the independent clone. The app attachment tool declined this clone because it requires a linked
worktree; the clone remains a separate checkout as required.

## Evidence and method

- [Identifier register](identifiers.md): all 14 Lightspeed run/raw pairs and all 60 CTB revenue run IDs.
- [Machine-readable evidence](evidence.json): digests, stages, timestamps, invoice controls,
  affected-run capture summaries and recovery checks. Original payloads and customer/staff data are excluded.
- First incident snapshot: **4 December 2026 16:35:04 Melbourne**; follow-up captures were separate
  snapshots during the same investigation. These are not one globally atomic database snapshot.
- The existing [audit helper](../../../ops/audits/historical-coverage/audit.py) forced
  `default_transaction_read_only=on`, explicit repeatable-read READ ONLY, rollback, 30-second statement,
  one-second lock and 15-second idle-transaction timeouts. Both read-only settings were observed on.
- Nine selected payloads (seven Lightspeed, two CTB) were copied privately, then SHA-256 checked
  against retained digests. Samples, query scripts, complete raw metadata and the runtime JAR are
  in `/tmp/goldys-ingestion-private` (directory mode 0700), outside Git. This is local temporary
  evidence, not a durable backup. Retain/re-capture it through an approved private evidence process.
- One initial cross-ledger comparison failed without a complete result; it supplies no evidence.
  A narrower metadata query and bounded exact-byte invoice comparison succeeded afterward.

The supplied diagnosis was a starting observation. Fresh counts supersede its attempt count,
not its earlier snapshot: **1,292** partial CTB CSV attempts now, versus the supplied 1,291.
Attempts are not invoice counts.

## Runtime revision: independently inspected, exact commit unresolved

The running backend container is `95a19ab4c9aa0e2b6f8b39c26b1293452465fa606459ebc620f6ec7b44b921a6`,
started `2026-12-04T00:11:24.44075721Z`. Its immutable image ID is
`sha256:d08024d258be0219c66a6e03ea8dd5af3b90bf811f72d23898f8cd454e2771d2`.
The OCI revision label says `1307122d341acbc10d84e99eed7ce96943255913`.

Independent inspection of `/app/app.jar` found SHA-256
`e9383130868558e5837ac4a25318d615d1eca6c75fa50861c16e760e9e4f5cc8`.
It contains `CtbRevenueCaptureRecovery`, `IngestionDiagnostics` and V137, but no
`IngestionIncidentService` or V138. Neither `git.properties` nor `build-info.properties` is present;
the manifest identifies only `0.1.0-SNAPSHOT`. The database's latest migration is V137 and its
`ingestion_run` lacks the processed/deferred columns added by #316.

Thus **#316's implementation is not present in the inspected running artifact/schema**. Do not
call its evidence/resolution routes assuming deployment. The packaged recovery features provide
stronger capability evidence than the label, but do not identify an exact source commit. Obtain
build provenance binding this JAR/image digest to a commit to establish that revision. Historical
October–November deployment manifests/artifacts are separately needed; today's container and
Git commit dates cannot establish which parser executed those old runs.

## L1–L6: payment-joined Lightspeed payloads, twelve runs

See L1–L6 in the identifier register. Each digest occurs in exactly two retained sale-item runs;
all have `application/json`, UTF-8, fetcher `lightspeed-sale-items`, null delivery reference,
one `PARSED/FAILED` stage, no retained stack trace and zero canonical sale-item versions linked
to that raw ID. Across all seven digests, the ledger search returned only the original 14 runs;
there is no later same-digest sale-item run supplying recovery evidence.

| Payload | First capture, Melbourne | CSV rows | Distinct receipt-line values | Source closed-date values |
|---|---|---:|---:|---|
| L1 `c305450c…` | 28 Oct 06:03 | 1,278 | 1,278 | 26–27 Oct |
| L2 `ee4ff3e5…` | 29 Oct 06:04 | 1,609 | 1,608 | 27–28 Oct |
| L3 `b5206f62…` | 30 Oct 06:03 | 1,961 | 1,960 | 28–29 Oct |
| L4 `1fba768f…` | 31 Oct 06:03 | 3,318 | 3,316 | 29–31 Oct |
| L5 `7c963f26…` | 1 Nov 06:07 | 4,847 | 4,845 | 30 Oct–1 Nov |
| L6 `780810ba…` | 2 Nov 06:07 | 3,824 | 3,823 | 31 Oct–1 Nov |

These exact bytes share a header schema containing `Saleline Payments Sale Number` and ten
`Payment Data` columns. The current runtime parser, main's parser, and the parser source at
`9d6b7429` (#219, committed 27 October) all reject them at `requireReceiptLineGrain`, before row
parsing, with the unsafe-payment/product-join error. The historical ingest service at that commit
calls this guard inside the failed PARSED-stage boundary. Local execution used the real Java
parser and retained envelope bytes, not repository fixtures. The historical parser was compiled
against available runtime dependencies; this is not a recreation of the historical deployed binary.

**Established:** these payloads violate the inspected grain contract. Duplicate receipt-line
values occur in five of six files, but the guard rejects even L1 without duplicates. Duplicates
therefore are not established as the thrown exception. Direct parser-only execution can read all
six files, but bypassing the guard is not safe acceptance or evidence of successful ingestion.

**Hypothesis:** the unsafe-grain guard caused the twelve historical failures. The retained stage
is consistent with it, and code existed before them, but missing runtime provenance/exception text
prevents a definitive historical attribution. Repository fixtures and later imports add no such proof.

**Recovery proposal:** keep these bytes held. Obtain source report configuration and a validated
receipt-line-grain export for each affected business-date population, including site/timezone and
independent totals. Compare exact identities and financial controls against current and historical
canonical facts before approving missing-only recovery. No automatic deduplication or payment-join
aggregation. Obtain explicit business approval for any changed-value correction and preserve newer
observations. Generic #316 resolution cannot prove changed-byte population recovery.

## L7: shortened-header Lightspeed payload, two runs

Digest `c4804e549376c28abedb28dc6c3cd4df05210f955a034209fccd96ba09c1e57e`,
693,296 bytes, captured 2 November at 17:35. Raw IDs are
`f3c49f69-8b22-4074-8e41-28c65c2859b8` and `6f1724d7-d58e-40be-83e7-4c13d18c2dc0`.
The envelope's CSV has 114 columns, a leading unnamed column, then `Receipt Line ID` and
`Sale Closed Date` instead of the qualified headers expected by the parser. It has 1,042 rows,
1,042 distinct receipt-line values and closed-date value 28 October.

The three inspected parser variants pass the header grain guard but fail with
`Missing column 'Sales Data Receipt Line ID'`. This is a **reproduced schema incompatibility**;
it is not evidence of missing source rows or a proven historical deployed exception.
Shortened names also evade the qualified-name grain test, so merely accepting header aliases
would require a complete schema/grain review. No permissive alias fix was introduced.

Recovery requires the original export definition, confirmation of every shortened column's
meaning and grain, site/timezone evidence, and financial/identity comparison with current facts.
Prefer a corrected approved source export. Do not label a changed export byte-identical recovery.

## C1: 40-invoice CSV, 806 earlier partial attempts

Digest `8a7c56bf911c020ee7989a51d7f8f4c534b81bf4a423a05f5607d39eca07650b`,
52,154 bytes, example raw `007f48a6-7b3a-474b-bcc2-67393fe069dd`.
The 806 partial attempts span 5 November 05:00 through 13 November 14:15 Melbourne.
They have no delivery reference. The actual Java CTB parser returns **40 invoices / 175 lines**,
and no `Unknown` invoice. Do not associate these attempts with Good Bar's held identity.

Recovery candidate: run `1fd5c256-beee-4419-bfcf-f7c71f2aabcb`, raw
`372e92f3-73c4-4609-9471-fff0be7a03f1`, 13 November 14:30, `SUCCESS`,
`PARSED/SUCCESS` and `CANONICALIZED/SUCCESS`. The selected original and recovery runs each contain
one raw payload; database comparison confirms byte equality. The follow-up comparison finds
806 earlier processing-canonicalization failure rows on identical bytes and 924 invoice-revision
qualification rows (multiple held invoices can produce multiple qualifications per attempt).

This establishes later successful processing of this exact payload. It does not independently
reconcile every current invoice version or establish upstream completeness. After #316 is
approved/deployed, review each original run against the service's full same-source/connector,
single-payload, allowed-failure and stage-proof conditions. Apply explicit resolutions only after
separate approval. Do not bulk-dismiss the other payload or edit historical failure rows.

## C2: Good Bar held identity, 486 partial attempts

Digest `2a6e7cbdec051401ce97b5e087374c4b1198f877a962ae0ed5b61c7f9fb94194`,
3,250 bytes, two invoices / nine lines. There are 450 attempts without a delivery reference and
36 with `sftp:/upload/c3ca5168-f6c9-49ca-9835-281694be725e.csv`.
Latest capture in this snapshot is 4 December 13:30. Exact private payload tested:
`02fe1b59-8478-41aa-92d0-696bfc7ec435`; earlier retained example
`017cea39-57cb-44a0-b0a9-d7243edec631`.

**Invoice position 1 of 2:** Good Bar Trade, blank supplier code, invoice `Unknown`, date
1 October 1989, $165.30, six lines. Latest held run
`7c845bf4-7cd3-41a1-ac1f-f74083eddc44`, raw
`865f0379-7c30-4736-9f22-ce4db5679339`, explicitly records this position and continuation.
The exporter supplied a PDF filename, but exact filename lookup found no `invoice_pdf_link` and
no PDF raw record under the checked bare/SFTP source references. This does not prove the PDF
is absent under another historical identifier.

**Authoritative enduring identity remains unestablished.** `Unknown` is a placeholder, not an
invoice identity. Separately, current `INV102334`, raw
`420b1f1d-f930-47a5-9750-49bf37ba96b7`, is dated 19 November and has six lines totalling $165.30.
The equal amount does not establish equivalence. Obtain the actual original supplier invoice or
CTB correction/audit record tying this exact export occurrence/PDF to a supplier-qualified number,
date, outlet/document context and corrected source lines. The owner/source provider must decide
whether the old delivery is a corrected invoice, duplicate export, or invalid source record.
No amount-only alias, date repair, legacy orphan reassignment or file retirement is authorized.

**Invoice position 2 of 2:** Paramount Liquor `5772205` is independently verified present.
Canonical ID `886688ee-a2b7-4133-8b61-e0f1433eeae7`, logical ID
`35b05979-bd59-38e6-8400-e3e66c807332`, raw
`29fa734c-80dd-4493-9151-2c472d0fd91e`; recorded 25 November 21:24 Melbourne;
three current lines, $587.99 ex tax, $646.78 including-tax header. Preserve these facts.
The importer catches identity/revision holds per invoice and continues; local parsing asserts
both invoice positions and all nine lines. No code change to this continuation is needed.

**Recovery support:** keep the precise held occurrence visible. A corrected source export can
use normal invoice ingestion after identity review and separate production approval. The existing
PDF gap recovery service addresses missing lines for established identities; it cannot invent this
identity. No successful processing run exists for the held digest. Deferred unchanged-byte polls
are neither processing nor recovery. #316's whole-payload resolution cannot close this partially
held file solely because Paramount succeeded or a changed-byte Good Bar export arrived.

## H1: CTB revenue's 60 historical failures

The [register](identifiers.md) enumerates all 60, 2 October–15 November Melbourne:
10 authentication, 10 fetch, 25 schema mismatch, 13 truncation and two interruption failures.
Nineteen runs retained no raw records; 41 retained some. All input watermarks are null and none
has retained processing stages. There are 3,230 `ctb-revenue` raw pages (1,370 distinct digests)
across these runs, plus many other datasets acquired by the same connector. A connector run is
not a single revenue payload or a known complete business-date population.

No `ctb_revenue_capture` manifest is linked to these failed runs. Therefore the bounded
[revenue capture recovery](../../operations/ctb-revenue-capture-recovery.md) cannot recover these
legacy runs merely by choosing their IDs. It requires an existing complete capture manifest,
contiguous membership, byte checks and publication guards; it explicitly does not reconstruct
legacy capture boundaries. Authentication/fetch failures with no bytes require source-side
request/window evidence, not retained-byte replay.

**Recovery remains unverified for each of the 60 runs.** Obtain request endpoints/parameters,
page boundaries, advertised totals and terminal-page evidence per failed dataset. Compare source
IDs/dates/amounts with canonical history and present projections, accounting for supersession.
For truncated or unscoped populations obtain a new reviewed complete source capture; matching
some retained pages or a later successful connector does not prove the missing remainder recovered.
Owner decision: approve bounded historical scope and source authority before any replay/correction.

## H2–H4: interrupted populations

| Incident | Established capture | Missing proof / bounded next step |
|---|---|---|
| CTB detail `26cc8653-1467-4b44-bdb0-05b7aca73b0a`, 12 Oct 18:02 | One `ctb-stocktake-detail` raw: `adeaca1b-62eb-459b-b761-37eac4621bda`, 586,081 bytes, SHA `843060fb78b7318892709fb415216fe542f52f8a399426a3072a9975a763bdb8`; `UNEXPECTED` with retained `IllegalStateException`, plus `RUN_INTERRUPTED` | No processing stages. Establish requested stocktake parents and page membership, then parent/child canonical publication and field-level correspondence. This is stocktake detail, not the July product-sale-detail recovery population. No global backfill. |
| OpenTable `6dc5313a-3119-4c24-adf6-37ee6b9aa187`, 13 Oct 18:28 | 140 distinct `opentable-reservations` payloads, 48,748,778 bytes; input watermark `FULL` | No processing stages or terminal output watermark. `FULL` is a request marker, not proof all pages arrived. Obtain exact request window/restaurant scope, pagination termination and source reservation IDs; compare versions and current projection without name-based guest matching. Do not infer recovery of reviews or menu data from reservation pages. |
| Tanda `03ee2740-99cf-4fe0-9068-ce826c6bb512`, 1 Dec 14:15 | 44 raws: locations 1, departments 1, users 1, schedules 10, leave 1, timesheets 30 | No processing stages. Obtain capture-generation/window/page receipts and publication membership for this run; compare native shift/schedule identities, revisions, team/location scope, measures and published facts. Legacy unreceipted pages cannot be relabelled as ordered V128 captures. Later refresh success and matching totals alone are insufficient. |

These three populations remain unverified. The run/raw metadata manifests are retained privately;
per-run counts and manifest hashes are in the safe evidence file. No raw OpenTable/Tanda person
payloads were exported for this investigation. Generic single-payload processing resolution rejects
interruption incidents and cannot establish recovery here.

## Validation, implementation decision and remaining risk

Exact-byte SHA checks passed for all nine selected payloads. Database byte-for-byte comparisons
also confirmed all seven Lightspeed pairs. Java 25 local probes reproduced both
Lightspeed rejection paths against main's parser, the running JAR parser, and #219 parser source.
The real CTB parser passed assert-enabled checks for 40/175 without `Unknown`, and 2/9 with
`Unknown` first and `5772205` second. No Spring application or ingestion writer was started.

No confirmed new code defect warrants a patch: rejecting unsafe grain and placeholder identity
is required behavior; accepting the shortened schema needs source-contract validation. The
historical loss of exception context is already addressed by current processing diagnostics,
but cannot retroactively recover traces. No new source adapter or recovery bypass was designed.

Docs-only validation passed: `python3 ops/agents/check.py` checked 1,092 local link targets,
19 source hashes, 217 requirement dispositions, 19 skills and 32 installed hashes.
An independent documentation reviewer found no actionable errors against saved evidence and query
definitions; the reviewer did not query production or rerun probes.
Backend/full frontend suites were not run because application code was unchanged. The local
probes do not validate database writes, historical deployment identity, upstream completeness or
all current canonical values. Runtime provenance, Good Bar identity and source-population proofs
remain the material blockers. Any future resolution, replay, deployment or publication needs
separate approval and a fresh evidence check.
