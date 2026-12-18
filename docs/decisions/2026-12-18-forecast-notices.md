# Forecast notices describe gaps, not reconciliation

Owner decision, 18 December 2026. The Plan › Forecast page listed every input metric's raw
notices, including about 90 per-day "sources differ" lines for net sales. Lightspeed is the
daily-sales source of record (see `2026-12-11-daily-sales-source.md`), so those conflicts
don't change what the forecast used. They are reconciliation's work, not the forecast reader's.

## Rule

- A forecast run's input snapshot still stores every metric notice as evidence.
- The run read model replaces the per-metric notices with one plain line per set of missing
  days, built from each input's stored coverage (`dataGaps`). Inputs with the same missing days
  share a line. Food and drink count gaps only from their first labelled day, because item
  labels began on 8 July 2026.
- Model-service warnings are listed separately (`modelNotes`). `notices` stays as both lists
  together for older consumers.
- The food/drink split's 80% coverage is measured from the first labelled day, not the whole
  history. Otherwise a year of history with labels from July could not pass until mid-2027.
- A public holiday with no trading the previous year (Christmas Day 2025 was closed) is
  forecast as an ordinary day and named in the model notes. An uplift with no history would
  be a guess.

## Rejected

Stopping the Lightspeed and Cooking the Books comparison for sales: reconciliation is where a
Lightspeed outage shows up.
