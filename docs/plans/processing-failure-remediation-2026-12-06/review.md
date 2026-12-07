# Independent review

Fresh-context GPT-6.1 Sol review followed `docs/agents.md` and the correctness reviewer
persona. The reviewer inspected the integrated diff, investigation evidence and acceptance
criteria independently; the implementation lead retained architectural responsibility.

Final verdict: **APPROVE**, no remaining Critical or Required findings.

Follow-up review also approved narrowing the canonical-browse test cleanup to its
canonical populations, preserving raw and processing evidence guards.
It approved four further fixture-isolation corrections: unique run/source selection
for failure-detail tests and context-owned fresh PostgreSQL databases for raw-browse
and Tanda acceptance tests. Exact assertions remain intact; no production guard was
bypassed.

Corrections reviewed before approval:

- Preserve the longest nested retry-after hint through wrapped transient failures.
- Make a recorded occurrence hold dominate later transient failures.
- Protect recovery evidence against TRUNCATE, including cascading truncation.
- Validate retained-byte association before canonical processing.
- Exercise the real poller/importer seam with the sanitized invoice fixture, restarted
  recovery service, changed bytes and unrelated files.
- Carry known occurrence holds in a typed exception when qualification or failure-stage
  persistence fails. Persist the occurrence receipts and HELD outcome atomically; if that
  transaction also fails, retain the blocked PROCESSING claim. The injected-failure
  caller-path regression covers both initial evidence-write failures.

The reviewer also confirmed that schedule/projection evidence retains explicit cutoff and
completeness qualifications. Review was static: tests and builds were performed by the
implementing session and are recorded separately in [verification](verification.md).
Review does not authorize publication, deployment or recovery. Live source completeness
and recovery of existing data remain unproven and gated.
