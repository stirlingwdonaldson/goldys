# Documentation source-code comment audit

Original locations refer to `1307122d`. SQL evidence and the hash-reviewed owner
preview script remain byte-for-byte intact. Their retained safety decisions are
also summarized in [ADR 0007](decisions/0007-audit-and-mockup-comment-decisions.md).

| Original location | Category | Action | Original text |
| --- | --- | --- | --- |
| `docs/audits/sales-payment-2026-11-12/audit.sql:1` | Decision Record | retain dated evidence; preserve reviewed bytes | -- Dated audit. Run only against an authorized database connection. |
| `docs/audits/sales-payment-2026-11-12/audit.sql:6` | Tautology | retain dated evidence; preserve reviewed bytes | -- days |
| `docs/audits/sales-payment-2026-11-12/audit.sql:9` | Tautology | retain dated evidence; preserve reviewed bytes | -- measure |
| `docs/audits/sales-payment-2026-11-12/audit.sql:16` | Tautology | retain dated evidence; preserve reviewed bytes | -- screenshot |
| `docs/audits/sales-payment-2026-11-12/audit.sql:26` | Tautology | retain dated evidence; preserve reviewed bytes | -- residuals |
| `docs/audits/sales-payment-2026-11-12/audit.sql:33` | Tautology | retain dated evidence; preserve reviewed bytes | -- special |
| `docs/audits/sales-payment-2026-11-12/check-settlement.test.ts:1` | Tautology | delete | /** Dated audit reproduction; retains the original fixture and now verifies the corrected behavior. */ |
| `docs/design/ui-direction-mockups.html:6` | Tautology | delete | /* Layout: a long reference doc; full-bleed mockup "screens" (always light, they show the product) between narrow prose columns. */ |
| `docs/design/ui-direction-mockups.html:8` | Tautology | delete | /* page chrome */ |
| `docs/design/ui-direction-mockups.html:24` | Decision Record | move to ADR 0007 | /* the proposed product palette, used inside mockups (deliberately light: Phase 1 is light-mode only) */ |
| `docs/design/ui-direction-mockups.html:80` | Tautology | delete | /* six moves */ |
| `docs/design/ui-direction-mockups.html:87` | Tautology | delete | /* mockup frame */ |
| `docs/design/ui-direction-mockups.html:97` | Tautology | delete | /* ===== product mockup styles (fixed light palette) ===== */ |
| `docs/design/ui-direction-mockups.html:199` | Tautology | delete | /* pins */ |
| `docs/design/ui-direction-mockups.html:204` | Tautology | delete | /* reconciliation */ |
| `docs/design/ui-direction-mockups.html:253` | Tautology | delete | /* data health */ |
| `docs/design/ui-direction-mockups.html:277` | Tautology | delete | /* rules canvas */ |
| `docs/design/ui-direction-mockups.html:301` | Tautology | delete | /* doc tables & code */ |
| `docs/design/ui-direction-mockups.html:319` | Tautology | delete | /* heuristics */ |
| `docs/design/ui-direction-mockups.html:382` | Tautology | delete | <!-- ============ MOVES ============ --> |
| `docs/design/ui-direction-mockups.html:426` | Tautology | delete | <!-- ============ OVERVIEW MOCKUP ============ --> |
| `docs/design/ui-direction-mockups.html:566` | Tautology | delete | <!-- ============ RECON MOCKUP ============ --> |
| `docs/design/ui-direction-mockups.html:687` | Tautology | delete | <!-- ============ DATA HEALTH ============ --> |
| `docs/design/ui-direction-mockups.html:767` | Tautology | delete | <!-- ============ RULES CANVAS ============ --> |
| `docs/design/ui-direction-mockups.html:804` | Tautology | delete | <!-- ============ TOKENS ============ --> |
| `docs/design/ui-direction-mockups.html:881` | Tautology | delete | <!-- ============ COMPONENTS ============ --> |
| `docs/design/ui-direction-mockups.html:909` | Tautology | delete | <!-- ============ AUDIT ============ --> |
| `docs/design/ui-direction-mockups.html:961` | Tautology | delete | // Sparklines: one scale per tile, endpoint emphasised, optional flagged (disputed) point. |
| `docs/design/ui-direction-mockups.html:981` | Decision Record | move to ADR 0007 | // Net sales by day ($k). Saturday this week is disputed (Lightspeed figure shown). |
| `docs/design/ui-direction-mockups.html:1009` | Tautology | delete | // 30-day ingestion strips. |
| `docs/design/ui-direction-mockups.html:1022` | Tautology | delete | // Pins toggle. |
| `docs/design/ui-direction-mockups.html:1032` | Tautology | delete | // Copy tokens. |
| `docs/plans/incomplete-data-2026-12-02/evidence-queries.sql:1` | Decision Record | retain dated evidence; preserve reviewed bytes | -- Dated read-only evidence queries, 2 December 2026. Run only through audit.read -- with default_transaction_read_only=on, repeatable-read and bounded timeouts. -- SELECTs only; no source fetch, replay or approval manifest. |
| `docs/plans/incomplete-data-2026-12-02/evidence-queries.sql:5` | Tautology | retain dated evidence; preserve reviewed bytes | -- snapshot |
| `docs/plans/incomplete-data-2026-12-02/evidence-queries.sql:8` | Tautology | retain dated evidence; preserve reviewed bytes | -- headline_gaps |
| `docs/plans/incomplete-data-2026-12-02/evidence-queries.sql:11` | Tautology | retain dated evidence; preserve reviewed bytes | -- headline_quality |
| `docs/plans/incomplete-data-2026-12-02/evidence-queries.sql:14` | Tautology | retain dated evidence; preserve reviewed bytes | -- lightspeed_2025 |
| `docs/plans/incomplete-data-2026-12-02/evidence-queries.sql:17` | Tautology | retain dated evidence; preserve reviewed bytes | -- retained_2025 |
| `docs/plans/incomplete-data-2026-12-02/evidence-queries.sql:20` | Tautology | retain dated evidence; preserve reviewed bytes | -- ctb_detail_gaps |
| `docs/plans/incomplete-data-2026-12-02/evidence-queries.sql:23` | Tautology | retain dated evidence; preserve reviewed bytes | -- ctb_costs |
| `docs/plans/incomplete-data-2026-12-02/evidence-queries.sql:26` | Tautology | retain dated evidence; preserve reviewed bytes | -- classification |
| `docs/plans/incomplete-data-2026-12-02/evidence-queries.sql:29` | Tautology | retain dated evidence; preserve reviewed bytes | -- labour |
| `docs/plans/incomplete-data-2026-12-02/evidence-queries.sql:32` | Tautology | retain dated evidence; preserve reviewed bytes | -- invoice_links |
| `docs/plans/incomplete-data-2026-12-02/evidence-queries.sql:35` | Tautology | retain dated evidence; preserve reviewed bytes | -- invoice_lines |
| `docs/plans/incomplete-data-2026-12-02/evidence-queries.sql:38` | Tautology | retain dated evidence; preserve reviewed bytes | -- invoice_flags |
| `docs/plans/incomplete-data-2026-12-02/evidence-queries.sql:41` | Tautology | retain dated evidence; preserve reviewed bytes | -- stock_headers |
| `docs/plans/incomplete-data-2026-12-02/evidence-queries.sql:44` | Tautology | retain dated evidence; preserve reviewed bytes | -- stock_lines |
| `docs/plans/incomplete-data-2026-12-02/evidence-queries.sql:47` | Tautology | retain dated evidence; preserve reviewed bytes | -- stock_raw_shape |
| `docs/plans/incomplete-data-2026-12-02/evidence-queries.sql:50` | Tautology | retain dated evidence; preserve reviewed bytes | -- stock_raw_comparison |
| `docs/plans/lightspeed-minimal-release-2026-12-02/preview-only-owner.js:1` | Decision Record | retain dated evidence; preserve reviewed bytes | // Preparation only. Review exact bytes before owner-session loading or invocation. |
| `docs/plans/lightspeed-minimal-release-2026-12-02/preview-only-owner.js:2` | Tautology | retain dated evidence; preserve reviewed bytes | // Loading defines the API and performs no request, file selection or download. |
| `docs/plans/lightspeed-minimal-release-2026-12-02/preview-only-owner.js:3` | Tautology | retain dated evidence; preserve reviewed bytes | // Invoke once in an existing owner session: await goldysHistoryPreviewOnly.collect() |
| `docs/plans/lightspeed-minimal-release-2026-12-02/preview-only-owner.js:166` | Tautology | retain dated evidence; preserve reviewed bytes | // Validate the complete selection before the first production request. |
| `docs/plans/lightspeed-minimal-release-2026-12-02/preview-only-owner.js:186` | Decision Record | retain dated evidence; preserve reviewed bytes | // Normal in-page CSRF request handling. Never return, print or persist this value. |
| `docs/plans/lightspeed-minimal-release-2026-12-02/preview-only-owner.js:219` | Decision Record | retain dated evidence; preserve reviewed bytes | // Full private evidence remains in this page; this return value contains no source rows or tokens. |
