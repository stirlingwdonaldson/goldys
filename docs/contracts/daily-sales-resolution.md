# Daily sales agreement and rounding tolerance

Owner policy, 3 December 2026: where retained daily sales amounts differ within the
rounding tolerance, use the configured source-priority rule. Hold the result if no
eligible priority is configured. This does not authorize changing a source amount.

A daily sales reconciliation unit contains gross, net and GST together. An explicit
date override takes precedence. One source remains single-source. Multiple sources
with exactly equal known amounts agree without selecting a preferred source.
Unknown values remain unknown; a known zero never agrees with an unknown value.

For differing observations, compare the maximum minus minimum across **all** sources
for each of gross, net and GST. Every comparable field must fit the threshold. The
default is 0.01 in the source monetary unit; the current daily-sales standing rule
may set `agreementTolerance` to a nonnegative amount with at most four decimal
places and ten integer digits. An omitted threshold preserves the current rule threshold, or uses the documented
default for a new rule. This lets existing clients edit priority without silently
resetting a threshold they do not expose.
All-unknown fields stay unknown and do not independently establish financial
completeness. No averaging, field mixing or numerical rounding is performed.

Within tolerance, only a `priority` rule with a named source present in the received
observations may select a result. Priority order chooses that source's unchanged
gross/net/GST bundle. No rule, a manual/custom rule, or a priority containing no
present source holds the date as an unresolved conflict. Outside tolerance, the
existing explicit conflict-rule behaviour remains in force; it is not labelled as
tolerance agreement. Exact agreement and explicit overrides do not claim tolerance use.

The existing permission-gated `/api/reconciliation/rules` endpoint accepts and returns
the optional threshold. Editing a rule closes the old rule and appends its successor;
rule save/delete recomputes daily projections. This provides a future threshold-editor
boundary. A UI editor is not implemented by this change; it must preserve permissions,
validate this contract and explain the effect on historical recomputation.

A tolerance-selected resolved row persists its applied threshold and selected source.
Provenance displays the retained source observations, the actual persisted resolved
amount, selected source and applied threshold, even while a later rule change awaits
projection. Sales semantic time-series notices identify the affected dates and state
that tolerance was applied and source amounts were retained unchanged. Widgets and
exports must preserve these notices. Exact agreement is distinguished from a
priority-resolved difference; tolerance use does not imply independently verified
source coverage or operational acceptance.

This policy applies only to daily sales. Product-sale agreement, source identity,
receipt observation timestamps, missing-data qualifications and source evidence are
unchanged. Source priority and tolerance do not establish source completeness.
