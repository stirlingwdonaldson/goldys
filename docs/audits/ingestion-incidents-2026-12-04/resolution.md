# Historical ingestion resolution work, 4 December 2026

## Outcome and evidence boundaries

The original local investigation commit `4c40cf04` is preserved in this branch's
ancestry, based on refreshed main `bd4ea322` (#316). The original
[report](README.md), [identifiers](identifiers.md) and [evidence](evidence.json)
remain intact apart from a follow-up navigation link. New read-only snapshots are
separate observations, not an atomic extension of the original snapshot.

Four GPT-6.1 Sol workstreams investigated Lightspeed, CTB invoices, historical
populations and runtime provenance. Only the lead executed production reads,
using the existing bounded helper with `default_transaction_read_only=on`,
explicit repeatable-read READ ONLY and rollback. No production data, ingestion,
resolution or deployment was changed. No push or merge occurred. Private payloads,
customer/staff fields, runtime binaries and query intermediates remain outside Git.

## Recovery matrix

| Incident / distinct payload | Classification | Evidence and remaining limit |
|---|---|---|
| L1–L6, six payment-joined Lightspeed payloads / twelve runs | Blocked on source contract and financial comparison | Every observed receipt-line key has exactly one current canonical row; no absent keys were demonstrated. Grain remains unsafe, and membership does not prove equal financial facts or upstream completeness. |
| L7, shortened-header payload / two runs | Blocked on source schema and grain authority | All 1,042 candidate keys match current rows, but shortened identity semantics remain unverified. No permissive aliases or replay. |
| C1, digest `8a7c56bf…`, 806 original attempts | Eligible for reviewed resolution | All 806 individually pass all 18 #316 gates against recovery run `1fd5c256-beee-4419-bfcf-f7c71f2aabcb`. Exact-byte later processing is proven; whole business-population completeness is not. Deployment and separate approval remain prerequisites. |
| C2 position 1, Good Bar `Unknown`, digest `2a6e7cbd…` | Blocked on authoritative identity and source disposition | Obtain original document/correction lineage for this exact occurrence. Amount equality is not identity. |
| C2 position 2, Paramount `5772205` | Proven present for this invoice only | Earlier evidence establishes three current lines, $587.99 ex-tax and $646.78 header. Preserve these facts; they do not resolve the whole two-invoice payload. |
| H1, 60 CTB revenue runs | Blocked on per-run scope, page completeness and authority | No linked capture manifests or processing stages; inspect the per-run matrix. Existing canonical lineage is partial evidence, not recovery of a complete population. |
| H2, CTB detail `26cc8653-1467-4b44-bdb0-05b7aca73b0a` | Blocked on parent/page and publication proof | One retained stocktake-detail payload; no complete capture receipt. |
| H3, OpenTable `6dc5313a-3119-4c24-adf6-37ee6b9aa187` | Blocked on complete request and terminal-page proof | 140 retained reservation payloads have canonical lineage; neither this nor `FULL` proves complete capture. |
| H4, Tanda `03ee2740-99cf-4fe0-9068-ce826c6bb512` | Blocked on capture authority, membership and publication proof | 44 payloads; no modern capture receipt may be fabricated for legacy pages. |

No business-data replay is currently classified as safely recoverable pending
approval. C1's proposed action records already-observed processing recovery; it
would not repair or republish business facts. No complete historical population is
certified repaired by this work.

## Reviewable actions

- [Lightspeed per-payload findings and stop conditions](lightspeed-resolution.md).
- [Invoice action plan](invoice-resolution.md), including the exact
  [806-run gate register](invoice-resolution-eligibility.json) and
  [reproducible SQL](invoice-resolution-eligibility.sql).
- [Historical per-run population review](population-resolution.md).
- [Runtime provenance and release prerequisites](provenance-resolution.md).

C1 is the only concrete production resolution proposal: after separately approved
and verified #316 deployment, review precisely the registered run IDs and recovery
ID, recheck all gates transactionally with the owner-authorized endpoint, and
verify immutable resolution links and unchanged historical outcomes. Stop on any
scope/evidence drift, conflicting existing link, permission failure or unexpected
business-data change. Do not widen it to C2, acquisition failures or interruptions.
The source-specific reports define the evidence needed before any further recovery
action can be specified; they do not authorize source fetches or writes.

## Runtime observation

The lead recopied `/app/app.jar` from the running backend into private temporary
storage. Its SHA-256 remains
`e9383130868558e5837ac4a25318d615d1eca6c75fa50861c16e760e9e4f5cc8`.
Container `95a19ab4c9aa0e2b6f8b39c26b1293452465fa606459ebc620f6ec7b44b921a6`
started `2026-12-04T00:11:24.44075721Z`, image ID
`sha256:d08024d258be0219c66a6e03ea8dd5af3b90bf811f72d23898f8cd454e2771d2`.
The JAR still lacks `IngestionIncidentService`, V138, `git.properties` and
`build-info.properties`. The separate schema snapshot at **22:43:58 Melbourne**
still reports V137. Thus #316 is absent from this observed runtime/schema, not
merely unconfirmed from an image label. This says nothing definitive about the
parser binary deployed at the original incident times.

## Verification

The independent fresh-context evidence reviewer compared all 806 invoice entries
and 97 population-lineage aggregates with the private captures and found no
actionable findings. Original identifiers/evidence remain unchanged. The reviewer
did not query production or execute the parser probes. Final build checks and
provenance review are recorded here after integration.
