# Collection query index

Read-only collection queries used on 8 December 2026. Rerunning observes current state; it does not reconstruct the historical cutoff.

The transaction blocks in [evidence-queries.sql](evidence-queries.sql) appear in
this order:

1. `recent-runs`
2. `run-detail`
3. `schema-probe`
4. `link-probe`
5. `landed`
6. `extra-evidence`
7. `final-evidence`
8. `rule`
9. `stock-identity`
10. `stock-value`

Only SQL comments moved here; executable queries are unchanged.
