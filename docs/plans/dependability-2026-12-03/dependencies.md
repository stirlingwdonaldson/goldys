# Decisions, evidence and approval dependencies

No policy values are inferred. Existing decisions remain on GitHub; [issue snapshot](evidence/issues.json) records current bodies.

| Kind | Required input or action | Owner | Gate |
| --- | --- | --- | --- |
| Business | Independent controls and source/accounting definitions for all held data (#235); bounded issuance contract approved below | Pub owner | 1, 4, 5 |
| Business | Expected-feed deadlines/escalation and delivered routing to the user (primary) and Harrison Black (backup); report-delivery decisions remain distinct (#239) | Owner and technical operator | 7 |
| Business | Retention/legal holds and off-host recovery ownership; zero loss for app/DB crashes approved, no RTO threshold | Owner | 6, 7 |
| Business | Four completed weekly cycles approved; retain real elapsed evidence | Owner | 8 |
| Evidence | Independent source populations/controls, source-supported revision/absence semantics and current retained samples | Source custodian | 1–4 |
| Evidence | Exact deployed revision/schema, backup/off-host capability, alert delivery and current capacity | Authorized operator | 6–8 |
| Authorization | Push/PR publication, merge, deployment, source calls beyond existing permission, production inspection/repair and operational drills | User, for exact prepared operation | Release and operational acceptance |

Manager grants, customer liabilities, labour/stock/accounting definitions remain open; keep existing unavailable states and owner-only defaults. Their exclusion from an accepted scope requires explicit owner acceptance.

## Owner answers — 3 December 2026

- Acceptance scope: “it accurately works with all of the data we have right now”. Do not silently narrow to sales/purchases or certify unknown source completeness. All currently held data must retain accurate meaning, provenance, missingness and qualifications. Unsupported financial derivations remain unavailable under the SRS.
- Operational responder: the user. Harrison Black is the owner-nominated backup (follow-up answer).
- Recovery: “there should be no data loss”; treat zero loss of committed data as the required result. Covered failure scenarios are application/database crashes; recovery architecture still needs evidence. Do not substitute periodic-dump RPO for zero loss.
- Downtime: user says it does not matter; no RTO acceptance threshold is required. Record measured time without imposing an invented deadline.
- Observation: four completed weekly cycles accepted. Do not synthesize elapsed cycles.

The initial answer did not specify issuance; the follow-up below resolves its bounded contract. Retention/legal holds, source delivery deadlines remain unset; the backup responder is now named. Current grants and unavailable states continue. These remaining questions do not block independent integrity work.

## Follow-up owner decisions

- Manual owner-only weekly report issuance approved: retain exact displayed figures, qualifications and Excel file. Corrections create a linked version with a required reason. Originals remain subject to current permissions. This resolves the bounded #236 contract for implementation of #237; no tracker update or external sending is authorized.
- Zero data loss covers application/database crashes only, not loss of the VM. Full-service restore and off-host evidence remain requirements in the original programme, but do not infer a zero-loss VM-disaster objective.

- Further owner answer: Harrison Black is the backup operational responder. This names ownership; contact routing, delivered alerts and acknowledgement remain unverified. No message to either responder is authorized by this decision.
