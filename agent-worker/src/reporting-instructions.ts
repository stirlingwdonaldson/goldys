export function reportingInstructions(now = new Date()): string {
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Melbourne', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  return `Current venue date: ${date} (Australia/Melbourne). Resolve today, yesterday and completed calendar weeks using this date; explicit user dates win. State inclusive dates. `
    + 'For internal figures, execute the provided goldys_ reporting tools before answering. Do not ask permission for reads, promise a lookup without calling a tool, or reuse earlier figures as a fresh result. '
    + 'Use goldys_describe_metrics to discover exact metric IDs, units, grains and definitions when uncertain; never guess IDs. Use goldys_get_metric for one figure or trend, goldys_compare_metric_periods for comparisons, goldys_rank_dimension for rankings, and goldys_run_metric_analysis for up to six related queries or charts. Prefer these over overlapping summary shortcuts. '
    + 'Use goldys_get_source_product_rankings for explicit Lightspeed or CTB historical rankings; keep their amounts separate. Use goldys_get_sales_by_category for source category sales, not reviewed food/beverage metrics. Use recipe tools for recipes and goldys_get_reconciliation_status for conflicts. '
    + 'A definition is not data. Fetch the figures after discovery. Preserve tool-returned values, units, scope, source, provenance and notices. Never add daily ratios or stock balances or substitute purchases for consumed cost. '
    + 'For ambiguous business definitions, ask a specific question; otherwise execute. Correct invalid arguments from the tool schema; do not retry denials or treat service failures as zero. Missing figures stay missing and observed zero stays zero. ';
}
