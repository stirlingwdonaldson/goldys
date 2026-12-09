# Proposed UI area: records needing review

Owner request, 9 December 2026: flag these cases in a report so they can be reviewed
in a separate UI area. This is a product proposal, not implemented UI or permission
approval. The owner does not currently recognize the held invoice; do not present
identification as an outstanding owner commitment.

The first record to flag is the Good Bar Trade CSV occurrence with placeholder
invoice number `Unknown`, displayed date 1 October 1989, $165.30 and six lines.
Its actual identity/date are unknown. Link delivery
`e96a3d9d-df7f-419a-a151-3f726f9d77f8`, digest
`2a6e7cbdec051401ce97b5e087374c4b1198f877a962ae0ed5b61c7f9fb94194`, occurrence 1,
and the [source request](source-evidence-requests.md). State that the independent
Paramount `5772205` sibling was accepted and remains protected (three lines/$587.99
ex tax, header $646.78 inclusive). The whole file must not be labelled missing or fixed.

Each review item should show:

- Source and affected record/population, observed date versus unverified business date,
  and a plain-language reason it needs review.
- Accepted versus held portions, exact raw/capture/delivery links, original evidence
  and repeated-attempt count without counting attempts as distinct business records.
- Last verified evidence time, data/report qualifications and the exact missing proof.
- Source-evidence collection or supported preview as the next action. Apply/retry is
  unavailable until its source and approval gates are met; a preview is not recovery.
- Separate business-data outcome and incident status, with append-only decision/audit
  history. Marking a review item acknowledged must not clear a hold or alter facts.

Include stocktake missing/changed-member cases, rejected Lightspeed reports,
unacquired historical responses and interrupted/correlation-unknown captures as
distinct reasons. Do not call every blocked or qualified observation a faulty source
record: some are missing evidence, unsupported report grain or legitimate missingness.
Group the 498 attempts of the held invoice by digest/occurrence while retaining all
run links; group stocktakes by native parent/capture and preserve observation dates.

Use existing Goldy's shared components, permission enforcement and visible denied /
missing states when implemented. Product scope does not grant managers access. Do not
expose raw customer/staff data, credentials or unrestricted parser exception text.
No “retry all”, inferred invoice identity, automatic deletion of absent stock or
one-click generic resolution should be offered.

Acceptance: the held six-line invoice is findable in plain language; its accepted
sibling remains visible and unchanged; the UI distinguishes evidence needed from a
confirmed implementation defect; every action follows existing authenticated service
and fresh-preview gates. Backend/UI implementation, design review and tests require a
separate bounded delivery slice following DESIGN.md. No new issue was published.
