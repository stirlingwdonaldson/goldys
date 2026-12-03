# Metric execution admission and unsupported stock summaries

The independent database review found that arbitrary date ranges expand calendars even
for TOTAL or empty results, and summary widgets sum daily closing-stock snapshots.

Catalogue execution now uses the existing source-product ranking selection's 3,661-day
history boundary. This supports weekly, annual, YTD and roughly ten-year analysis without
new retention or period-aggregation policy. Source ranking/export already has its own
bounded history path. Ungrouped product amounts, quantities and trust reduce to bounded daily SQL records;
food/bev SQL sums/counts feed the existing Java classification policy. SQL top-seller
aggregation retains known-value and conflict qualifications. These paths preserve
larger scalar histories rather than rejecting a large observation population.
PRODUCT charts preflight group cardinality and use a SQL sentinel row limit;
overflow rejects the answer rather than silently dropping products. Point and calendar reservations apply to
complete prepared tool plans and saved-dashboard renders; per-product expansion has an
additional group-day guard. Exact technical limits are in the metric catalogue document.
These are application allocation/admission limits, not database latency guarantees.

Closing stock remains DAY_ONLY. Stat/table summaries require approved TOTAL aggregation,
including when older saved documents are reopened. Daily charts still show snapshots.
No last-day or last-known-value policy is inferred. An approved stock period-valuation
policy and representative database performance measurements remain separate work.
