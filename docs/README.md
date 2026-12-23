# Project documentation

Read the smallest reference that answers the task.

| Need | Authority |
|---|---|
| Product scope and priority | [PRD](prd.md) |
| Behaviour and acceptance | [SRS](srs.md) |
| What exists and its limits | [App state](app-state.md) |
| Outstanding work and decisions | [GitHub issue index](roadmap.md) |
| Full requirement detail by ID | [Scoped source records](requirements/README.md) |
| Shared business meanings | [Glossary](../GLOSSARY.md) |
| Architecture and constraints | [System context](system-context.md), [current packages](architecture/current-state.md), [backend invariants](../.claude/rules/architecture-invariants.md) |
| Source access and identity | [Access paths](connectors/source-access.md), [matching](connectors/matching-and-identity.md), [OpenTable](connectors/opentable.md) |
| Metrics and AI/UI contracts | [Metric catalogue](metrics/catalog.md), [AI tools](contracts/ai-tool-boundary.md), [widgets](contracts/widget-spec.schema.json), [dashboards](contracts/dashboard-document.schema.json) |
| UI changes | [Design entry](../DESIGN.md), [visual direction](design/ui-direction.md), [interaction system](design/design-system.md), [UI handoff and sorting inventory](design/ui-handoff-implementation.md) |
| Operations | [Testing](operations/testing.md), [deployment](operations/deployment.md), [durable deployment cutover](operations/deployment-independence.md), [Pi workspace rollout](operations/pi-workspace-rollout.md), [weekly-report accuracy reviews](operations/weekly-report-review.md), [CTB detail recovery](operations/ctb-product-detail-recovery.md), [database review fixes](operations/database-review-fixes-2026-12-03.md), [database safeguards follow-up](operations/database-review-followup-2026-12-03.md) |
| Comment cleanup | [Policy and lint](operations/comment-policy.md), [audit](comment-audit.md) |
| Agent workflow | [Skills](agents/skills.md), [portal sign-in](agents/portal-access.md), [GitHub tracker](agents/issue-tracker.md), [domain docs](agents/domain.md), [review commands](agents.md) |
| Durable choices | [Owner scope decisions](decisions/2026-11-04-product-scope.md), [governed conversational planning](decisions/0001-governed-conversational-planning.md), [Pi workspace decision](decisions/0002-pi-agent-workspace.md), existing files in `decisions/` |
| Pi workspace | [Ask Goldy’s Pi proposal and evidence](design/ask-goldys-pi-workspace-proposal-2026-11-15.md) (implemented/deployed core; [current acceptance evidence](operations/pi-production-followup-2026-11-16.md)) |
| Dated evidence | [Historical ingestion incidents, 4 December 2026](audits/ingestion-incidents-2026-12-04/README.md), [Incomplete-data plan, 2 December 2026](plans/incomplete-data-2026-12-02/README.md), [Reporting readiness, 1 December 2026](audits/reporting-readiness-2026-12-01/README.md), [Historical coverage and recovery plan](../ops/audits/historical-coverage/README.md), [Sales/payment discrepancy audit](audits/sales-payment-2026-11-12/README.md), [CTB stock/cost audit](audits/ctb-stock-cogs-2026-11-03/README.md), [historical archive](archive.md) |

Update definitions in place when approved behaviour changes. GitHub owns delivery
status; PRD/SRS remain reference contracts. Detailed source snapshots and dated
audits preserve evidence, not current approvals. Current code never overrides an
architectural invariant merely by disagreeing with it.

- [Tanda setup and validation](connectors/tanda.md) — replaces Deputy; secure token entry and capture limits.

Daily-sales amount selection: [agreement and rounding tolerance](contracts/daily-sales-resolution.md).
