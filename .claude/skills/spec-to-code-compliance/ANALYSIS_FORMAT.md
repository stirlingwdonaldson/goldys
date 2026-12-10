# Analysis format

One file per requirement, named after its ID. Adapted from Trail of Bits
`spec-to-code-compliance` (CC BY-SA 4.0).

The ID is the document's own requirement ID (`ACC-001`, `BR-003`: letters, a hyphen,
three digits, as indexed in `docs/requirements/dispositions.md`). A requirement without
one takes `<doc>-<n>` from its file name and step-1 order, such as `app-state-3`. Run as
a `cleanup-audit` lens, each divergence also becomes one ledger row with its own
`<area>-<n>` ID; the requirement ID goes in that row's Location.

```markdown
## ACC-001: <the requirement in a few words>

> "<the requirement quoted verbatim>"
> (docs/srs.md, Weekly reporting)

**Verdict:** partial · confidence: high

**What this demands:** the property that has to hold, concrete enough to look for.
Name the quantities and where they come from.

**Where enforcement lives:** `path/File.java:80-85`, what it checks and against what,
which paths reach it and which do not.

**Paths walked:**
- `<route>` → `<Class.method>`: qualified when a source is stale. ✓
- `<export route>` → `<Class.method>`: writes 0 for a missing day. ✗ the gap.

**Searched:**
- `<pattern>` → 14 hits: 9 in reporting, 5 in tests
- `<pattern>` in `<path>` → 0 hits

**How the verdict was reached:** why this verdict and not the adjacent one. For `absent`,
why the searches are exhaustive rather than merely unsuccessful.

**Open questions:** what could not be established, and what would settle it.
```

Cite code as `path:line` or `path:start-end`; quote the document verbatim. Every claim
cites a line or sits in Open questions; "probably", "seems to" and "should be" each become
one or the other. Length follows the code: a one-line enforcement takes one line to confirm.
Leave a section out only when it is empty, and say so.

The record returned to the orchestrator holds only: ID, verdict, confidence, failing paths,
file path of the analysis.
