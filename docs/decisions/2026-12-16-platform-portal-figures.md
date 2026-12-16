# Platform-reported figures come from a separate scraper and stay separate evidence

Owner request, 16 December 2026: read resolved figures (COGS, food cost, revenue) from
CTB and Lightspeed themselves, to check ours, to fall back on when ours are missing, and
to see figures we cannot compute. Supplier and competitor sites are a later phase.

- **Separate Python service on Scrapling**, not another Java connector: the reports are
  HTML pages and generated workbooks, and the owner asked for Scrapling. The service
  never touches the database; it posts capture bundles to a token-gated webhook, so the
  raw-ledger-first rule and the Java canonical layer are unchanged.
- **Original document travels with the figures.** The raw record is the bundle, which
  embeds the portal's bytes and their SHA-256. Figures can be re-derived from the raw
  ledger, and the backend refuses a bundle whose document does not match its digest.
- **`CTB_PORTAL` / `LIGHTSPEED_PORTAL` source systems.** Much existing logic keys on
  `CTB` and `LIGHTSPEED`; portal figures must not satisfy completeness, health or
  identity checks meant for connector data.
- **Fail closed on layout change.** Columns and rows are found by label and every report
  reconciles to its own totals before release. Selector self-healing (Scrapling's
  adaptive relocation) is deliberately not used for figures: relocating a numeric column
  by similarity could silently map the wrong value.
- **Comparison at read time, no substitution.** `PLATFORM_ONLY` marks scraper-only
  figures explicitly; `OURS_MISSING` marks where the platform value is the fallback.
  Feeding fallbacks into weekly reports and dashboards is a separate change.
