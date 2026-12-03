# Frontend comment audit

Scope: every tracked file under `frontend/`, including tests, configuration, styles and Docker build instructions. TypeScript syntax-aware comment ranges include JSX comment expressions; an independent Pygments lexer pass additionally found and accounted for empty-block and final-property trailing comments; CSS and Docker comments are inventoried separately. URLs, regexes, strings and CSS selectors are not comments. Generated build output and dependencies are excluded. Adjacent line comments form one comment. Reviewed 1305 comments: 881 Decision Record, 421 Tautology, 1 Excuse, 2 Stale.

The stale product-fixture note claimed that no product-list endpoint existed; `liveApi.listProducts` now calls `/api/reconciliation/products`. The stale workbook note attributed the local writer’s literal-cell limitation to OOXML itself; ADR 0004 records the narrower implementation scope. The Excel row-height cap is a platform constraint, not deferred implementation work. Synthetic demo and jsdom substitutes are deliberate test boundaries, recorded as decisions.

Locations below are original source locations. Decision records are preserved in [ADR 0004](decisions/0004-frontend-comment-decisions.md), grouped by source path and audit ID. Machine directives, generated-file notices and third-party attribution remain for their semantics. Existing intentional empty catch blocks are permitted explicitly by ESLint; their rationale moved to ADR 0004.

| ID | Original location | Category | Action |
| --- | --- | --- | --- |
| FE-0001 | `frontend/Dockerfile:1` | Decision Record | Retain machine directive / generated-file notice / attribution |
| FE-0002 | `frontend/Dockerfile:2` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0003 | `frontend/Dockerfile:6` | Tautology | Delete |
| FE-0004 | `frontend/Dockerfile:10` | Tautology | Delete |
| FE-0005 | `frontend/Dockerfile:16` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0006 | `frontend/Dockerfile:21` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0007 | `frontend/Dockerfile:26` | Tautology | Delete |
| FE-0008 | `frontend/Dockerfile:32` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0009 | `frontend/Dockerfile:36` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0010 | `frontend/Dockerfile:51` | Tautology | Delete |
| FE-0011 | `frontend/Dockerfile:54` | Tautology | Delete |
| FE-0012 | `frontend/Dockerfile:62` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0013 | `frontend/Dockerfile:68` | Tautology | Delete |
| FE-0014 | `frontend/app/(app)/dashboard/dashboard-page.test.tsx:45` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0015 | `frontend/app/(app)/dashboard/page.tsx:24` | Tautology | Delete |
| FE-0016 | `frontend/app/(app)/dashboard/page.tsx:28` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0017 | `frontend/app/(app)/data-health/page.tsx:62` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0018 | `frontend/app/(app)/data-health/page.tsx:145` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0019 | `frontend/app/(app)/data-health/page.tsx:206` | Tautology | Delete |
| FE-0020 | `frontend/app/(app)/data-health/page.tsx:317` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0021 | `frontend/app/(app)/data-health/page.tsx:346` | Tautology | Delete |
| FE-0022 | `frontend/app/(app)/data-health/page.tsx:349` | Tautology | Delete |
| FE-0023 | `frontend/app/(app)/data/data-page.test.tsx:104` | Tautology | Delete |
| FE-0024 | `frontend/app/(app)/error.tsx:7` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0025 | `frontend/app/(app)/flow-lab/page.tsx:19` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0026 | `frontend/app/(app)/forecasting/forecast-chart.test.ts:19` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0027 | `frontend/app/(app)/forecasting/forecast-chart.test.ts:22` | Tautology | Delete |
| FE-0028 | `frontend/app/(app)/forecasting/forecast-chart.test.ts:40` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0029 | `frontend/app/(app)/forecasting/forecast-chart.ts:3` | Tautology | Delete |
| FE-0030 | `frontend/app/(app)/forecasting/forecast-chart.ts:6` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0031 | `frontend/app/(app)/forecasting/forecast-chart.ts:8` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0032 | `frontend/app/(app)/forecasting/forecast-chart.ts:10` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0033 | `frontend/app/(app)/forecasting/forecast-chart.ts:14` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0034 | `frontend/app/(app)/forecasting/forecasting-page.test.tsx:18` | Tautology | Delete |
| FE-0035 | `frontend/app/(app)/forecasting/forecasting-page.test.tsx:74` | Tautology | Delete |
| FE-0036 | `frontend/app/(app)/forecasting/forecasting-page.test.tsx:121` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0037 | `frontend/app/(app)/forecasting/forecasting-page.test.tsx:128` | Tautology | Delete |
| FE-0038 | `frontend/app/(app)/forecasting/forecasting-page.test.tsx:133` | Tautology | Delete |
| FE-0039 | `frontend/app/(app)/forecasting/forecasting-page.test.tsx:159` | Tautology | Delete |
| FE-0040 | `frontend/app/(app)/forecasting/forecasting-page.test.tsx:161` | Tautology | Delete |
| FE-0041 | `frontend/app/(app)/forecasting/forecasting-page.test.tsx:165` | Tautology | Delete |
| FE-0042 | `frontend/app/(app)/forecasting/forecasting-page.test.tsx:169` | Tautology | Delete |
| FE-0043 | `frontend/app/(app)/forecasting/forecasting-page.test.tsx:187` | Tautology | Delete |
| FE-0044 | `frontend/app/(app)/forecasting/forecasting-page.test.tsx:191` | Tautology | Delete |
| FE-0045 | `frontend/app/(app)/forecasting/forecasting-page.test.tsx:194` | Tautology | Delete |
| FE-0046 | `frontend/app/(app)/forecasting/forecasting-page.test.tsx:212` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0047 | `frontend/app/(app)/forecasting/forecasting-page.test.tsx:217` | Tautology | Delete |
| FE-0048 | `frontend/app/(app)/forecasting/forecasting-page.test.tsx:253` | Tautology | Delete |
| FE-0049 | `frontend/app/(app)/forecasting/forecasting-page.test.tsx:282` | Tautology | Delete |
| FE-0050 | `frontend/app/(app)/forecasting/page.tsx:47` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0051 | `frontend/app/(app)/forecasting/page.tsx:62` | Tautology | Delete |
| FE-0052 | `frontend/app/(app)/forecasting/page.tsx:69` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0053 | `frontend/app/(app)/forecasting/page.tsx:95` | Tautology | Delete |
| FE-0054 | `frontend/app/(app)/forecasting/page.tsx:118` | Tautology | Delete |
| FE-0055 | `frontend/app/(app)/forecasting/page.tsx:158` | Tautology | Delete |
| FE-0056 | `frontend/app/(app)/forecasting/page.tsx:190` | Tautology | Delete |
| FE-0057 | `frontend/app/(app)/forecasting/page.tsx:207` | Tautology | Delete |
| FE-0058 | `frontend/app/(app)/forecasting/page.tsx:233` | Tautology | Delete |
| FE-0059 | `frontend/app/(app)/forecasting/page.tsx:270` | Tautology | Delete |
| FE-0060 | `frontend/app/(app)/invoices/[invoiceNumber]/page.tsx:17` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0061 | `frontend/app/(app)/invoices/invoices-page.test.tsx:63` | Tautology | Delete |
| FE-0062 | `frontend/app/(app)/invoices/invoices-page.test.tsx:140` | Tautology | Delete |
| FE-0063 | `frontend/app/(app)/invoices/invoices-page.test.tsx:142` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0064 | `frontend/app/(app)/invoices/page.tsx:34` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0065 | `frontend/app/(app)/invoices/page.tsx:111` | Tautology | Delete |
| FE-0066 | `frontend/app/(app)/invoices/page.tsx:114` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0067 | `frontend/app/(app)/invoices/page.tsx:116` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0068 | `frontend/app/(app)/invoices/page.tsx:135` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0069 | `frontend/app/(app)/layout.tsx:11` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0070 | `frontend/app/(app)/logs/logs-page.test.tsx:30` | Tautology | Delete |
| FE-0071 | `frontend/app/(app)/my-work/page.tsx:18` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0072 | `frontend/app/(app)/my-work/page.tsx:21` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0073 | `frontend/app/(app)/my-work/page.tsx:39` | Tautology | Delete |
| FE-0074 | `frontend/app/(app)/products/page.tsx:49` | Tautology | Delete |
| FE-0075 | `frontend/app/(app)/products/page.tsx:56` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0076 | `frontend/app/(app)/products/page.tsx:130` | Tautology | Delete |
| FE-0077 | `frontend/app/(app)/products/page.tsx:153` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0078 | `frontend/app/(app)/products/page.tsx:299` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0079 | `frontend/app/(app)/products/page.tsx:453` | Tautology | Delete |
| FE-0080 | `frontend/app/(app)/products/page.tsx:479` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0081 | `frontend/app/(app)/products/page.tsx:506` | Tautology | Delete |
| FE-0082 | `frontend/app/(app)/products/page.tsx:551` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0083 | `frontend/app/(app)/products/page.tsx:580` | Tautology | Delete |
| FE-0084 | `frontend/app/(app)/products/page.tsx:587` | Tautology | Delete |
| FE-0085 | `frontend/app/(app)/products/page.tsx:637` | Tautology | Delete |
| FE-0086 | `frontend/app/(app)/products/page.tsx:662` | Tautology | Delete |
| FE-0087 | `frontend/app/(app)/products/page.tsx:698` | Tautology | Delete |
| FE-0088 | `frontend/app/(app)/products/page.tsx:750` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0089 | `frontend/app/(app)/products/products-page.test.tsx:35` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0090 | `frontend/app/(app)/products/products-page.test.tsx:54` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0091 | `frontend/app/(app)/products/products-page.test.tsx:63` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0092 | `frontend/app/(app)/products/products-page.test.tsx:67` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0093 | `frontend/app/(app)/products/products-page.test.tsx:137` | Tautology | Delete |
| FE-0094 | `frontend/app/(app)/products/products-page.test.tsx:142` | Tautology | Delete |
| FE-0095 | `frontend/app/(app)/products/products-page.test.tsx:157` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0096 | `frontend/app/(app)/products/products-page.test.tsx:163` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0097 | `frontend/app/(app)/products/products-page.test.tsx:173` | Tautology | Delete |
| FE-0098 | `frontend/app/(app)/products/products-page.test.tsx:175` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0099 | `frontend/app/(app)/products/products-page.test.tsx:181` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0100 | `frontend/app/(app)/products/products-page.test.tsx:190` | Tautology | Delete |
| FE-0101 | `frontend/app/(app)/products/products-page.test.tsx:202` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0102 | `frontend/app/(app)/products/products-page.test.tsx:204` | Tautology | Delete |
| FE-0103 | `frontend/app/(app)/products/products-page.test.tsx:262` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0104 | `frontend/app/(app)/reconciliation/page.tsx:35` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0105 | `frontend/app/(app)/reconciliation/page.tsx:66` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0106 | `frontend/app/(app)/reconciliation/page.tsx:231` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0107 | `frontend/app/(app)/reservations/page.tsx:24` | Tautology | Delete |
| FE-0108 | `frontend/app/(app)/reservations/page.tsx:29` | Tautology | Delete |
| FE-0109 | `frontend/app/(app)/reviews/page.tsx:24` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0110 | `frontend/app/(app)/reviews/page.tsx:57` | Tautology | Delete |
| FE-0111 | `frontend/app/(app)/reviews/page.tsx:179` | Tautology | Delete |
| FE-0112 | `frontend/app/(app)/reviews/reviews-page.test.tsx:13` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0113 | `frontend/app/(app)/reviews/reviews-page.test.tsx:118` | Tautology | Delete |
| FE-0114 | `frontend/app/(app)/reviews/reviews-page.test.tsx:121` | Tautology | Delete |
| FE-0115 | `frontend/app/(app)/sales-detail/page.tsx:31` | Tautology | Delete |
| FE-0116 | `frontend/app/(app)/sales-detail/sales-detail-page.test.tsx:5` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0117 | `frontend/app/(app)/sales-detail/sales-detail-page.test.tsx:18` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0118 | `frontend/app/(app)/sales-detail/sales-detail-page.test.tsx:53` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0119 | `frontend/app/(app)/sales/page.tsx:44` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0120 | `frontend/app/(app)/sales/sales-page.test.tsx:9` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0121 | `frontend/app/(app)/sales/sales-page.test.tsx:38` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0122 | `frontend/app/(app)/weekly-report/report-details.tsx:41` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0123 | `frontend/app/(app)/weekly-report/report-sections.test.tsx:20` | Tautology | Delete |
| FE-0124 | `frontend/app/(app)/weekly-report/use-report-panel.ts:6` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0125 | `frontend/app/global-error.tsx:7` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0126 | `frontend/app/globals.css:5` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0127 | `frontend/app/globals.css:12` | Tautology | Delete |
| FE-0128 | `frontend/app/globals.css:18` | Tautology | Delete |
| FE-0129 | `frontend/app/globals.css:20` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0130 | `frontend/app/globals.css:28` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0131 | `frontend/app/globals.css:36` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0132 | `frontend/app/globals.css:44` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0133 | `frontend/app/globals.css:47` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0134 | `frontend/app/globals.css:54` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0135 | `frontend/app/globals.css:64` | Tautology | Delete |
| FE-0136 | `frontend/app/globals.css:90` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0137 | `frontend/app/globals.css:97` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0138 | `frontend/app/monitoring/route.test.ts:1` | Decision Record | Retain machine directive / generated-file notice / attribution |
| FE-0139 | `frontend/app/monitoring/route.ts:1` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0140 | `frontend/app/monitoring/route.ts:29` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0141 | `frontend/app/monitoring/route.ts:35` | Tautology | Delete |
| FE-0142 | `frontend/app/monitoring/route.ts:55` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0143 | `frontend/app/monitoring/route.ts:67` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0144 | `frontend/app/monitoring/route.ts:72` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0145 | `frontend/app/monitoring/route.ts:79` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0146 | `frontend/components/app-shell/app-header.tsx:26` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0147 | `frontend/components/app-shell/app-header.tsx:44` | Tautology | Delete |
| FE-0148 | `frontend/components/app-shell/app-shell.tsx:16` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0149 | `frontend/components/app-shell/app-shell.tsx:29` | Tautology | Delete |
| FE-0150 | `frontend/components/app-shell/app-shell.tsx:35` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0151 | `frontend/components/app-shell/app-sidebar.tsx:51` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0152 | `frontend/components/app-shell/app-sidebar.tsx:56` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0153 | `frontend/components/app-shell/app-sidebar.tsx:69` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0154 | `frontend/components/app-shell/app-sidebar.tsx:82` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0155 | `frontend/components/app-shell/app-sidebar.tsx:122` | Tautology | Delete |
| FE-0156 | `frontend/components/app-shell/app-sidebar.tsx:191` | Tautology | Delete |
| FE-0157 | `frontend/components/app-shell/auth-gate.test.tsx:57` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0158 | `frontend/components/app-shell/auth-gate.test.tsx:132` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0159 | `frontend/components/app-shell/auth-gate.tsx:10` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0160 | `frontend/components/app-shell/auth-gate.tsx:62` | Tautology | Delete |
| FE-0161 | `frontend/components/app-shell/command-palette.tsx:31` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0162 | `frontend/components/app-shell/current-user-provider.tsx:30` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0163 | `frontend/components/app-shell/current-user-provider.tsx:41` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0164 | `frontend/components/app-shell/current-user-provider.tsx:53` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0165 | `frontend/components/app-shell/current-user-provider.tsx:95` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0166 | `frontend/components/app-shell/freshness-chip.tsx:10` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0167 | `frontend/components/app-shell/shell-status.tsx:8` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0168 | `frontend/components/app-shell/shell-status.tsx:37` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0169 | `frontend/components/app-shell/shell-status.tsx:50` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0170 | `frontend/components/app-shell/user-menu.tsx:26` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0171 | `frontend/components/ask-goldys/answer-block.test.tsx:34` | Tautology | Delete |
| FE-0172 | `frontend/components/ask-goldys/answer-block.test.tsx:103` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0173 | `frontend/components/ask-goldys/answer-block.test.tsx:118` | Tautology | Delete |
| FE-0174 | `frontend/components/ask-goldys/answer-block.test.tsx:123` | Tautology | Delete |
| FE-0175 | `frontend/components/ask-goldys/answer-block.test.tsx:157` | Tautology | Delete |
| FE-0176 | `frontend/components/ask-goldys/answer-block.test.tsx:287` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0177 | `frontend/components/ask-goldys/answer-block.tsx:38` | Tautology | Delete |
| FE-0178 | `frontend/components/ask-goldys/answer-block.tsx:44` | Tautology | Delete |
| FE-0179 | `frontend/components/ask-goldys/answer-block.tsx:54` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0180 | `frontend/components/ask-goldys/answer-block.tsx:65` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0181 | `frontend/components/ask-goldys/answer-block.tsx:73` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0182 | `frontend/components/ask-goldys/answer-block.tsx:107` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0183 | `frontend/components/ask-goldys/answer-block.tsx:142` | Tautology | Delete |
| FE-0184 | `frontend/components/ask-goldys/answer-block.tsx:245` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0185 | `frontend/components/ask-goldys/answer-text.tsx:17` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0186 | `frontend/components/ask-goldys/answer-text.tsx:45` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0187 | `frontend/components/ask-goldys/ask-goldys-link.tsx:16` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0188 | `frontend/components/ask-goldys/stream.ts:11` | Tautology | Delete |
| FE-0189 | `frontend/components/ask-goldys/stream.ts:22` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0190 | `frontend/components/ask-goldys/stream.ts:57` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0191 | `frontend/components/ask-goldys/types.ts:12` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0192 | `frontend/components/ask-goldys/types.ts:27` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0193 | `frontend/components/ask-goldys/types.ts:31` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0194 | `frontend/components/ask-goldys/types.ts:41` | Tautology | Delete |
| FE-0195 | `frontend/components/ask-goldys/types.ts:60` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0196 | `frontend/components/ask-goldys/use-ask-goldys.test.ts:38` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0197 | `frontend/components/ask-goldys/use-ask-goldys.ts:10` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0198 | `frontend/components/ask-goldys/use-ask-goldys.ts:29` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0199 | `frontend/components/ask-goldys/use-ask-goldys.ts:57` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0200 | `frontend/components/ask-goldys/use-ask-goldys.ts:70` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0201 | `frontend/components/auth/auth-feedback.tsx:3` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0202 | `frontend/components/classification/category-colours.ts:3` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0203 | `frontend/components/classification/category-colours.ts:9` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0204 | `frontend/components/classification/classification-preview.tsx:24` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0205 | `frontend/components/classification/dendrogram-layout.test.ts:55` | Tautology | Delete |
| FE-0206 | `frontend/components/classification/dendrogram-layout.test.ts:58` | Tautology | Delete |
| FE-0207 | `frontend/components/classification/dendrogram-layout.ts:3` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0208 | `frontend/components/classification/dendrogram-layout.ts:16` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0209 | `frontend/components/classification/dendrogram-layout.ts:19` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0210 | `frontend/components/classification/dendrogram-layout.ts:21` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0211 | `frontend/components/classification/dendrogram-layout.ts:24` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0212 | `frontend/components/classification/dendrogram-layout.ts:30` | Tautology | Delete |
| FE-0213 | `frontend/components/classification/dendrogram-layout.ts:32` | Tautology | Delete |
| FE-0214 | `frontend/components/classification/dendrogram-layout.ts:41` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0215 | `frontend/components/classification/dendrogram-layout.ts:43` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0216 | `frontend/components/classification/dendrogram-layout.ts:45` | Tautology | Delete |
| FE-0217 | `frontend/components/classification/dendrogram-layout.ts:47` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0218 | `frontend/components/classification/dendrogram-layout.ts:54` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0219 | `frontend/components/classification/dendrogram-layout.ts:57` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0220 | `frontend/components/classification/dendrogram-layout.ts:61` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0221 | `frontend/components/classification/dendrogram-layout.ts:70` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0222 | `frontend/components/classification/dendrogram-layout.ts:72` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0223 | `frontend/components/classification/dendrogram-layout.ts:79` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0224 | `frontend/components/classification/dendrogram-layout.ts:84` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0225 | `frontend/components/classification/dendrogram-layout.ts:135` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0226 | `frontend/components/classification/dendrogram-layout.ts:142` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0227 | `frontend/components/classification/dendrogram-layout.ts:213` | Tautology | Delete |
| FE-0228 | `frontend/components/classification/dendrogram-view.test.tsx:38` | Tautology | Delete |
| FE-0229 | `frontend/components/classification/dendrogram-view.test.tsx:41` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0230 | `frontend/components/classification/dendrogram-view.test.tsx:51` | Tautology | Delete |
| FE-0231 | `frontend/components/classification/dendrogram-view.tsx:21` | Tautology | Delete |
| FE-0232 | `frontend/components/classification/dendrogram-view.tsx:24` | Tautology | Delete |
| FE-0233 | `frontend/components/classification/dendrogram-view.tsx:26` | Tautology | Delete |
| FE-0234 | `frontend/components/classification/dendrogram-view.tsx:28` | Tautology | Delete |
| FE-0235 | `frontend/components/classification/dendrogram-view.tsx:30` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0236 | `frontend/components/classification/dendrogram-view.tsx:32` | Tautology | Delete |
| FE-0237 | `frontend/components/classification/dendrogram-view.tsx:34` | Tautology | Delete |
| FE-0238 | `frontend/components/classification/dendrogram-view.tsx:36` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0239 | `frontend/components/classification/dendrogram-view.tsx:42` | Tautology | Delete |
| FE-0240 | `frontend/components/classification/dendrogram-view.tsx:48` | Tautology | Delete |
| FE-0241 | `frontend/components/classification/dendrogram-view.tsx:67` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0242 | `frontend/components/classification/dendrogram-view.tsx:76` | Tautology | Delete |
| FE-0243 | `frontend/components/classification/dendrogram-view.tsx:86` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0244 | `frontend/components/classification/dendrogram-view.tsx:102` | Tautology | Delete |
| FE-0245 | `frontend/components/classification/dendrogram-view.tsx:107` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0246 | `frontend/components/classification/dendrogram-view.tsx:124` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0247 | `frontend/components/classification/dendrogram-view.tsx:185` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0248 | `frontend/components/classification/dendrogram-view.tsx:212` | Tautology | Delete |
| FE-0249 | `frontend/components/classification/dendrogram-view.tsx:291` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0250 | `frontend/components/classification/dendrogram-view.tsx:305` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0251 | `frontend/components/classification/dendrogram-view.tsx:322` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0252 | `frontend/components/classification/dendrogram-view.tsx:339` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0253 | `frontend/components/classification/dendrogram-view.tsx:391` | Tautology | Delete |
| FE-0254 | `frontend/components/classification/dendrogram-view.tsx:420` | Tautology | Delete |
| FE-0255 | `frontend/components/classification/embedding-scatter.tsx:14` | Tautology | Delete |
| FE-0256 | `frontend/components/classification/embedding-scatter.tsx:26` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0257 | `frontend/components/classification/embedding-scatter.tsx:56` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0258 | `frontend/components/classification/embedding-scatter.tsx:68` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0259 | `frontend/components/classification/embedding-scatter.tsx:110` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0260 | `frontend/components/classification/embedding-scatter.tsx:177` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0261 | `frontend/components/classification/pipeline-flow.tsx:9` | Tautology | Delete |
| FE-0262 | `frontend/components/classification/pipeline-flow.tsx:12` | Tautology | Delete |
| FE-0263 | `frontend/components/classification/pipeline-flow.tsx:32` | Tautology | Delete |
| FE-0264 | `frontend/components/classification/pipeline-flow.tsx:50` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0265 | `frontend/components/classification/pipeline-flow.tsx:126` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0266 | `frontend/components/classification/pipeline-flow.tsx:141` | Tautology | Delete |
| FE-0267 | `frontend/components/classification/pipeline-flow.tsx:146` | Tautology | Delete |
| FE-0268 | `frontend/components/classification/pipeline-flow.tsx:167` | Tautology | Delete |
| FE-0269 | `frontend/components/classification/pipeline-flow.tsx:170` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0270 | `frontend/components/classification/suggestions-panel.tsx:9` | Tautology | Delete |
| FE-0271 | `frontend/components/classification/suggestions-panel.tsx:69` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0272 | `frontend/components/classification/taxonomy-tree.tsx:12` | Tautology | Delete |
| FE-0273 | `frontend/components/classification/taxonomy-tree.tsx:17` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0274 | `frontend/components/classification/taxonomy-tree.tsx:26` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0275 | `frontend/components/classification/taxonomy-tree.tsx:43` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0276 | `frontend/components/classification/taxonomy-tree.tsx:50` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0277 | `frontend/components/classification/taxonomy-tree.tsx:78` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0278 | `frontend/components/connectors/connector-status-badge.tsx:14` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0279 | `frontend/components/connectors/connector-status-badge.tsx:26` | Tautology | Delete |
| FE-0280 | `frontend/components/connectors/opentable-sync-dialog.tsx:26` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0281 | `frontend/components/connectors/opentable-sync-dialog.tsx:43` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0282 | `frontend/components/connectors/opentable-sync-dialog.tsx:58` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0283 | `frontend/components/connectors/opentable-sync-dialog.tsx:63` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0284 | `frontend/components/connectors/opentable-sync-dialog.tsx:79` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0285 | `frontend/components/connectors/opentable-sync-dialog.tsx:91` | Tautology | Delete |
| FE-0286 | `frontend/components/connectors/opentable-sync-dialog.tsx:104` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0287 | `frontend/components/connectors/opentable-sync-dialog.tsx:107` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0288 | `frontend/components/connectors/opentable-sync-dialog.tsx:113` | Tautology | Delete |
| FE-0289 | `frontend/components/connectors/opentable-sync-dialog.tsx:155` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0290 | `frontend/components/connectors/opentable-sync-dialog.tsx:161` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0291 | `frontend/components/connectors/opentable-sync-dialog.tsx:179` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0292 | `frontend/components/connectors/opentable-sync-dialog.tsx:190` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0293 | `frontend/components/connectors/opentable-sync-dialog.tsx:219` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0294 | `frontend/components/connectors/opentable-sync-dialog.tsx:291` | Decision Record | Retain machine directive / generated-file notice / attribution |
| FE-0295 | `frontend/components/conversations/conversations-screen.test.tsx:42` | Tautology | Delete |
| FE-0296 | `frontend/components/conversations/conversations-screen.test.tsx:137` | Tautology | Delete |
| FE-0297 | `frontend/components/conversations/conversations-screen.tsx:32` | Tautology | Delete |
| FE-0298 | `frontend/components/conversations/conversations-screen.tsx:39` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0299 | `frontend/components/conversations/conversations-screen.tsx:44` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0300 | `frontend/components/conversations/conversations-screen.tsx:112` | Tautology | Delete |
| FE-0301 | `frontend/components/conversations/conversations-screen.tsx:264` | Tautology | Delete |
| FE-0302 | `frontend/components/conversations/conversations-screen.tsx:318` | Tautology | Delete |
| FE-0303 | `frontend/components/dashboard/activity-chart.tsx:12` | Tautology | Delete |
| FE-0304 | `frontend/components/dashboard/attention-panel.tsx:16` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0305 | `frontend/components/dashboard/attention-panel.tsx:19` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0306 | `frontend/components/dashboard/attention-panel.tsx:24` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0307 | `frontend/components/dashboard/business-kpi-grid.tsx:12` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0308 | `frontend/components/dashboard/business-kpi-grid.tsx:14` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0309 | `frontend/components/dashboard/business-kpi-grid.tsx:19` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0310 | `frontend/components/dashboard/business-kpi-grid.tsx:21` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0311 | `frontend/components/dashboard/business-kpi-grid.tsx:23` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0312 | `frontend/components/dashboard/business-kpi-grid.tsx:25` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0313 | `frontend/components/dashboard/business-kpi-grid.tsx:32` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0314 | `frontend/components/dashboard/business-kpi-grid.tsx:36` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0315 | `frontend/components/dashboard/business-kpi-grid.tsx:56` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0316 | `frontend/components/dashboard/business-kpi-grid.tsx:99` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0317 | `frontend/components/dashboard/focus-shortcuts.tsx:23` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0318 | `frontend/components/dashboard/labour-card.tsx:14` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0319 | `frontend/components/dashboard/needs-decision-band.tsx:12` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0320 | `frontend/components/dashboard/open-conflicts.tsx:18` | Tautology | Delete |
| FE-0321 | `frontend/components/dashboard/product-ranking-explorer.tsx:20` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0322 | `frontend/components/dashboard/sales-trend.tsx:9` | Tautology | Delete |
| FE-0323 | `frontend/components/dashboard/top-sellers.tsx:11` | Tautology | Delete |
| FE-0324 | `frontend/components/dashboard/weekday-comparison.test.ts:5` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0325 | `frontend/components/dashboards/dashboard-blocks.tsx:30` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0326 | `frontend/components/dashboards/dashboard-blocks.tsx:75` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0327 | `frontend/components/dashboards/dashboard-card.tsx:15` | Tautology | Delete |
| FE-0328 | `frontend/components/dashboards/dashboard-card.tsx:24` | Tautology | Delete |
| FE-0329 | `frontend/components/dashboards/dashboard-card.tsx:26` | Tautology | Delete |
| FE-0330 | `frontend/components/dashboards/dashboard-card.tsx:30` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0331 | `frontend/components/dashboards/dashboard-editor.test.tsx:82` | Tautology | Delete |
| FE-0332 | `frontend/components/dashboards/dashboard-editor.test.tsx:189` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0333 | `frontend/components/dashboards/dashboard-editor.tsx:67` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0334 | `frontend/components/dashboards/dashboard-editor.tsx:76` | Tautology | Delete |
| FE-0335 | `frontend/components/dashboards/dashboard-editor.tsx:78` | Tautology | Delete |
| FE-0336 | `frontend/components/dashboards/dashboard-editor.tsx:114` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0337 | `frontend/components/dashboards/dashboard-writes.ts:4` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0338 | `frontend/components/dashboards/dashboard-writes.ts:7` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0339 | `frontend/components/dashboards/dashboard-writes.ts:19` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0340 | `frontend/components/dashboards/dashboards-page-view.tsx:24` | Tautology | Delete |
| FE-0341 | `frontend/components/dashboards/dashboards-page-view.tsx:34` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0342 | `frontend/components/data-display/data-qualifications.tsx:13` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0343 | `frontend/components/data-display/data-qualifications.tsx:15` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0344 | `frontend/components/data-display/data-qualifications.tsx:19` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0345 | `frontend/components/data-display/data-qualifications.tsx:37` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0346 | `frontend/components/data-display/information-hint.tsx:9` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0347 | `frontend/components/data-display/sparkline.tsx:1` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0348 | `frontend/components/data-display/sparkline.tsx:16` | Tautology | Delete |
| FE-0349 | `frontend/components/data-display/stat-card.tsx:11` | Tautology | Delete |
| FE-0350 | `frontend/components/data-display/stat-card.tsx:14` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0351 | `frontend/components/data-display/stat-card.tsx:26` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0352 | `frontend/components/data-display/stat-card.tsx:30` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0353 | `frontend/components/data-display/stat-card.tsx:32` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0354 | `frontend/components/data-explorer/generic-table.tsx:9` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0355 | `frontend/components/data-table/columns.tsx:11` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0356 | `frontend/components/data-table/columns.tsx:17` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0357 | `frontend/components/data-table/columns.tsx:29` | Tautology | Delete |
| FE-0358 | `frontend/components/data-table/columns.tsx:50` | Tautology | Delete |
| FE-0359 | `frontend/components/data-table/columns.tsx:61` | Tautology | Delete |
| FE-0360 | `frontend/components/data-table/columns.tsx:77` | Tautology | Delete |
| FE-0361 | `frontend/components/data-table/data-table-column-header.tsx:14` | Tautology | Delete |
| FE-0362 | `frontend/components/data-table/data-table.tsx:49` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0363 | `frontend/components/data-table/data-table.tsx:53` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0364 | `frontend/components/data-table/data-table.tsx:57` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0365 | `frontend/components/data-table/data-table.tsx:60` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0366 | `frontend/components/data-table/data-table.tsx:72` | Tautology | Delete |
| FE-0367 | `frontend/components/data-table/data-table.tsx:74` | Tautology | Delete |
| FE-0368 | `frontend/components/data-table/data-table.tsx:76` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0369 | `frontend/components/data-table/data-table.tsx:78` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0370 | `frontend/components/data-table/data-table.tsx:80` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0371 | `frontend/components/data-table/data-table.tsx:82` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0372 | `frontend/components/data-table/data-table.tsx:87` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0373 | `frontend/components/data-table/data-table.tsx:92` | Tautology | Delete |
| FE-0374 | `frontend/components/data-table/data-table.tsx:94` | Tautology | Delete |
| FE-0375 | `frontend/components/data-table/data-table.tsx:98` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0376 | `frontend/components/data-table/data-table.tsx:148` | Tautology | Delete |
| FE-0377 | `frontend/components/data-table/data-table.tsx:173` | Tautology | Delete |
| FE-0378 | `frontend/components/data-table/data-table.tsx:237` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0379 | `frontend/components/data-table/data-table.tsx:243` | Decision Record | Retain machine directive / generated-file notice / attribution |
| FE-0380 | `frontend/components/data-table/data-table.tsx:246` | Tautology | Delete |
| FE-0381 | `frontend/components/data-table/data-table.tsx:253` | Decision Record | Retain machine directive / generated-file notice / attribution |
| FE-0382 | `frontend/components/data-table/data-table.tsx:380` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0383 | `frontend/components/data-table/data-table.tsx:401` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0384 | `frontend/components/data-table/table-pagination.tsx:9` | Tautology | Delete |
| FE-0385 | `frontend/components/data-table/table-pagination.tsx:11` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0386 | `frontend/components/data-table/table-pagination.tsx:15` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0387 | `frontend/components/data-table/table-pagination.tsx:18` | Tautology | Delete |
| FE-0388 | `frontend/components/data-table/table-pagination.tsx:21` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0389 | `frontend/components/data-table/table-pagination.tsx:26` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0390 | `frontend/components/data-table/table-pagination.tsx:33` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0391 | `frontend/components/data-table/table-pagination.tsx:96` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0392 | `frontend/components/data-table/table-pagination.tsx:114` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0393 | `frontend/components/data-table/table-pagination.tsx:122` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0394 | `frontend/components/feedback/toast.tsx:13` | Tautology | Delete |
| FE-0395 | `frontend/components/feedback/toast.tsx:28` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0396 | `frontend/components/flow-lab/diagrams.ts:55` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0397 | `frontend/components/flow-lab/diagrams.ts:72` | Tautology | Delete |
| FE-0398 | `frontend/components/flow-lab/diagrams.ts:87` | Tautology | Delete |
| FE-0399 | `frontend/components/flow-lab/diagrams.ts:94` | Tautology | Delete |
| FE-0400 | `frontend/components/flow-lab/diagrams.ts:114` | Tautology | Delete |
| FE-0401 | `frontend/components/flow-lab/diagrams.ts:555` | Tautology | Delete |
| FE-0402 | `frontend/components/flow-lab/diagrams.ts:576` | Tautology | Delete |
| FE-0403 | `frontend/components/flow-lab/flow-lab-view.tsx:29` | Tautology | Delete |
| FE-0404 | `frontend/components/flow-lab/flow-lab-view.tsx:44` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0405 | `frontend/components/flow-lab/flow-lab-view.tsx:74` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0406 | `frontend/components/flow-lab/flow-lab-view.tsx:82` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0407 | `frontend/components/flow/column-heading.tsx:8` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0408 | `frontend/components/flow/flow-canvas.tsx:33` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0409 | `frontend/components/flow/flow-canvas.tsx:52` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0410 | `frontend/components/flow/flow-canvas.tsx:62` | Tautology | Delete |
| FE-0411 | `frontend/components/flow/flow-canvas.tsx:66` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0412 | `frontend/components/flow/flow-canvas.tsx:68` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0413 | `frontend/components/flow/flow-canvas.tsx:71` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0414 | `frontend/components/flow/flow-canvas.tsx:73` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0415 | `frontend/components/flow/flow-canvas.tsx:75` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0416 | `frontend/components/flow/flow-canvas.tsx:77` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0417 | `frontend/components/flow/flow-canvas.tsx:79` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0418 | `frontend/components/flow/flow-canvas.tsx:83` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0419 | `frontend/components/flow/flow-canvas.tsx:125` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0420 | `frontend/components/flow/flow-canvas.tsx:138` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0421 | `frontend/components/flow/layout-tree.test.ts:31` | Tautology | Delete |
| FE-0422 | `frontend/components/flow/layout-tree.test.ts:33` | Tautology | Delete |
| FE-0423 | `frontend/components/flow/layout.ts:8` | Tautology | Delete |
| FE-0424 | `frontend/components/flow/layout.ts:15` | Tautology | Delete |
| FE-0425 | `frontend/components/flow/layout.ts:19` | Tautology | Delete |
| FE-0426 | `frontend/components/flow/layout.ts:22` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0427 | `frontend/components/flow/layout.ts:32` | Tautology | Delete |
| FE-0428 | `frontend/components/flow/layout.ts:38` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0429 | `frontend/components/flow/layout.ts:57` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0430 | `frontend/components/flow/layout.ts:85` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0431 | `frontend/components/flow/layout.ts:143` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0432 | `frontend/components/flow/layout.ts:157` | Tautology | Delete |
| FE-0433 | `frontend/components/flow/layout.ts:164` | Tautology | Delete |
| FE-0434 | `frontend/components/flow/layout.ts:185` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0435 | `frontend/components/flow/layout.ts:206` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0436 | `frontend/components/flow/layout.ts:235` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0437 | `frontend/components/flow/step-node.tsx:10` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0438 | `frontend/components/flow/step-node.tsx:29` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0439 | `frontend/components/flow/types.ts:4` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0440 | `frontend/components/flow/types.ts:14` | Tautology | Delete |
| FE-0441 | `frontend/components/flow/types.ts:16` | Tautology | Delete |
| FE-0442 | `frontend/components/flow/types.ts:20` | Tautology | Delete |
| FE-0443 | `frontend/components/flow/types.ts:22` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0444 | `frontend/components/flow/types.ts:24` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0445 | `frontend/components/flow/types.ts:27` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0446 | `frontend/components/flow/types.ts:29` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0447 | `frontend/components/flow/types.ts:36` | Tautology | Delete |
| FE-0448 | `frontend/components/flow/types.ts:43` | Tautology | Delete |
| FE-0449 | `frontend/components/flow/types.ts:46` | Tautology | Delete |
| FE-0450 | `frontend/components/flow/types.ts:50` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0451 | `frontend/components/forecasting/backtest-chart.tsx:23` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0452 | `frontend/components/forecasting/feature-importance-chart.tsx:16` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0453 | `frontend/components/forecasting/feature-importance-chart.tsx:19` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0454 | `frontend/components/forecasting/feature-importance-chart.tsx:35` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0455 | `frontend/components/forecasting/food-bev-split-chart.tsx:23` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0456 | `frontend/components/forecasting/forecast-charts.test.tsx:17` | Tautology | Delete |
| FE-0457 | `frontend/components/forecasting/forecast-charts.test.tsx:42` | Tautology | Delete |
| FE-0458 | `frontend/components/forecasting/forecast-vs-baseline-chart.tsx:24` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0459 | `frontend/components/forecasting/predicted-vs-actual-chart.tsx:23` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0460 | `frontend/components/forecasting/predicted-vs-actual-chart.tsx:26` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0461 | `frontend/components/forecasting/residual-chart.tsx:24` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0462 | `frontend/components/forecasting/residual-chart.tsx:28` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0463 | `frontend/components/forecasting/use-forecast-run.ts:8` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0464 | `frontend/components/forecasting/weekday-error-chart.tsx:16` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0465 | `frontend/components/forecasting/weekday-error-chart.tsx:19` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0466 | `frontend/components/inventory/invoice-graph-view.tsx:19` | Tautology | Delete |
| FE-0467 | `frontend/components/inventory/invoice-graph-view.tsx:23` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0468 | `frontend/components/inventory/invoice-graph.test.ts:87` | Tautology | Delete |
| FE-0469 | `frontend/components/inventory/invoice-graph.test.ts:95` | Tautology | Delete |
| FE-0470 | `frontend/components/inventory/invoice-graph.test.ts:106` | Tautology | Delete |
| FE-0471 | `frontend/components/inventory/invoice-graph.test.ts:117` | Tautology | Delete |
| FE-0472 | `frontend/components/inventory/invoice-graph.ts:31` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0473 | `frontend/components/inventory/purchase-tax-details.tsx:8` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0474 | `frontend/components/invoices/invoice-detail.tsx:36` | Tautology | Delete |
| FE-0475 | `frontend/components/invoices/invoice-detail.tsx:41` | Tautology | Delete |
| FE-0476 | `frontend/components/invoices/invoice-detail.tsx:62` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0477 | `frontend/components/invoices/invoice-detail.tsx:85` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0478 | `frontend/components/invoices/invoice-detail.tsx:91` | Tautology | Delete |
| FE-0479 | `frontend/components/invoices/invoice-detail.tsx:130` | Tautology | Delete |
| FE-0480 | `frontend/components/invoices/invoice-detail.tsx:170` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0481 | `frontend/components/invoices/invoice-detail.tsx:297` | Tautology | Delete |
| FE-0482 | `frontend/components/invoices/invoice-detail.tsx:323` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0483 | `frontend/components/invoices/invoice-detail.tsx:346` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0484 | `frontend/components/invoices/invoice-detail.tsx:372` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0485 | `frontend/components/invoices/invoice-detail.tsx:417` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0486 | `frontend/components/invoices/invoice-lines.test.ts:68` | Tautology | Delete |
| FE-0487 | `frontend/components/invoices/invoice-lines.ts:3` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0488 | `frontend/components/invoices/invoice-lines.ts:13` | Tautology | Delete |
| FE-0489 | `frontend/components/invoices/invoice-lines.ts:19` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0490 | `frontend/components/invoices/invoice-lines.ts:28` | Tautology | Delete |
| FE-0491 | `frontend/components/invoices/invoice-lines.ts:35` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0492 | `frontend/components/invoices/invoice-lines.ts:40` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0493 | `frontend/components/invoices/invoice-lines.ts:55` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0494 | `frontend/components/invoices/invoice-lines.ts:59` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0495 | `frontend/components/invoices/invoice-lines.ts:62` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0496 | `frontend/components/invoices/invoice-lines.ts:87` | Tautology | Delete |
| FE-0497 | `frontend/components/invoices/invoice-lines.ts:95` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0498 | `frontend/components/invoices/invoice-sheet.tsx:19` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0499 | `frontend/components/invoices/invoice-sheet.tsx:21` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0500 | `frontend/components/invoices/invoice-sheet.tsx:28` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0501 | `frontend/components/invoices/invoice-sheet.tsx:43` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0502 | `frontend/components/layout/page-header.tsx:9` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0503 | `frontend/components/layout/page-header.tsx:11` | Tautology | Delete |
| FE-0504 | `frontend/components/layout/page-header.tsx:15` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0505 | `frontend/components/layout/section.tsx:10` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0506 | `frontend/components/layout/section.tsx:16` | Tautology | Delete |
| FE-0507 | `frontend/components/my-work/use-work-queue.ts:12` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0508 | `frontend/components/my-work/use-work-queue.ts:17` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0509 | `frontend/components/my-work/use-work-queue.ts:23` | Excuse | Delete; track work-queue paging issue |
| FE-0510 | `frontend/components/my-work/use-work-queue.ts:64` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0511 | `frontend/components/my-work/work-list.tsx:26` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0512 | `frontend/components/my-work/work-list.tsx:30` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0513 | `frontend/components/my-work/work-list.tsx:71` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0514 | `frontend/components/network/colour.ts:1` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0515 | `frontend/components/network/colour.ts:34` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0516 | `frontend/components/network/graph-ops.test.ts:19` | Tautology | Delete |
| FE-0517 | `frontend/components/network/graph-ops.ts:3` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0518 | `frontend/components/network/graph-ops.ts:31` | Tautology | Delete |
| FE-0519 | `frontend/components/network/graph-ops.ts:46` | Tautology | Delete |
| FE-0520 | `frontend/components/network/graph-ops.ts:53` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0521 | `frontend/components/network/graph-ops.ts:66` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0522 | `frontend/components/network/graph-ops.ts:75` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0523 | `frontend/components/network/graph-settings-panel.tsx:12` | Tautology | Delete |
| FE-0524 | `frontend/components/network/graph-settings-panel.tsx:77` | Tautology | Delete |
| FE-0525 | `frontend/components/network/graph-settings.ts:1` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0526 | `frontend/components/network/graph-settings.ts:8` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0527 | `frontend/components/network/graph-settings.ts:10` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0528 | `frontend/components/network/graph-settings.ts:12` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0529 | `frontend/components/network/graph-settings.ts:17` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0530 | `frontend/components/network/graph-settings.ts:19` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0531 | `frontend/components/network/graph-settings.ts:21` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0532 | `frontend/components/network/graph-settings.ts:35` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0533 | `frontend/components/network/graph-settings.ts:44` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0534 | `frontend/components/network/graph-settings.ts:53` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0535 | `frontend/components/network/graph-settings.ts:71` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0536 | `frontend/components/network/layout-cache.ts:6` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0537 | `frontend/components/network/layout-cache.ts:29` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0538 | `frontend/components/network/network-canvas.tsx:7` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0539 | `frontend/components/network/network-canvas.tsx:12` | Tautology | Delete |
| FE-0540 | `frontend/components/network/network-canvas.tsx:18` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0541 | `frontend/components/network/network-canvas.tsx:20` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0542 | `frontend/components/network/network-canvas.tsx:24` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0543 | `frontend/components/network/network-canvas.tsx:28` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0544 | `frontend/components/network/network-explorer.test.tsx:7` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0545 | `frontend/components/network/network-explorer.test.tsx:99` | Tautology | Delete |
| FE-0546 | `frontend/components/network/network-explorer.tsx:30` | Tautology | Delete |
| FE-0547 | `frontend/components/network/network-explorer.tsx:32` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0548 | `frontend/components/network/network-explorer.tsx:34` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0549 | `frontend/components/network/network-explorer.tsx:37` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0550 | `frontend/components/network/network-explorer.tsx:39` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0551 | `frontend/components/network/network-explorer.tsx:42` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0552 | `frontend/components/network/network-explorer.tsx:46` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0553 | `frontend/components/network/network-explorer.tsx:79` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0554 | `frontend/components/network/network-list.tsx:9` | Tautology | Delete |
| FE-0555 | `frontend/components/network/network-list.tsx:32` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0556 | `frontend/components/network/sigma-graph.tsx:18` | Tautology | Delete |
| FE-0557 | `frontend/components/network/sigma-graph.tsx:25` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0558 | `frontend/components/network/sigma-graph.tsx:39` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0559 | `frontend/components/network/sigma-graph.tsx:56` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0560 | `frontend/components/network/sigma-graph.tsx:73` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0561 | `frontend/components/network/sigma-graph.tsx:110` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0562 | `frontend/components/network/sigma-graph.tsx:120` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0563 | `frontend/components/network/sigma-graph.tsx:125` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0564 | `frontend/components/network/sigma-graph.tsx:126` | Decision Record | Retain machine directive / generated-file notice / attribution |
| FE-0565 | `frontend/components/network/sigma-graph.tsx:168` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0566 | `frontend/components/network/sigma-graph.tsx:175` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0567 | `frontend/components/network/sigma-graph.tsx:182` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0568 | `frontend/components/network/sigma-graph.tsx:194` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0569 | `frontend/components/network/sigma-graph.tsx:222` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0570 | `frontend/components/network/sigma-graph.tsx:241` | Tautology | Delete |
| FE-0571 | `frontend/components/network/sigma-graph.tsx:264` | Decision Record | Retain machine directive / generated-file notice / attribution |
| FE-0572 | `frontend/components/network/sigma-graph.tsx:267` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0573 | `frontend/components/network/sigma-graph.tsx:294` | Tautology | Delete |
| FE-0574 | `frontend/components/network/sigma-graph.tsx:300` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0575 | `frontend/components/network/tween.test.ts:44` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0576 | `frontend/components/network/tween.ts:1` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0577 | `frontend/components/network/tween.ts:13` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0578 | `frontend/components/network/tween.ts:28` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0579 | `frontend/components/network/tween.ts:41` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0580 | `frontend/components/network/tween.ts:56` | Tautology | Delete |
| FE-0581 | `frontend/components/network/tween.ts:62` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0582 | `frontend/components/network/tween.ts:79` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0583 | `frontend/components/network/tween.ts:84` | Tautology | Delete |
| FE-0584 | `frontend/components/network/types.ts:3` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0585 | `frontend/components/network/types.ts:27` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0586 | `frontend/components/network/types.ts:31` | Tautology | Delete |
| FE-0587 | `frontend/components/network/types.ts:33` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0588 | `frontend/components/network/types.ts:35` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0589 | `frontend/components/network/types.ts:37` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0590 | `frontend/components/network/types.ts:39` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0591 | `frontend/components/network/types.ts:46` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0592 | `frontend/components/network/types.ts:52` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0593 | `frontend/components/network/types.ts:58` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0594 | `frontend/components/network/types.ts:70` | Tautology | Delete |
| FE-0595 | `frontend/components/network/use-css-colours.ts:5` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0596 | `frontend/components/pipeline/pipeline-graph.test.ts:49` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0597 | `frontend/components/pipeline/pipeline-graph.ts:8` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0598 | `frontend/components/pipeline/pipeline-graph.ts:16` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0599 | `frontend/components/pipeline/pipeline-graph.ts:21` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0600 | `frontend/components/pipeline/pipeline-graph.ts:50` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0601 | `frontend/components/pipeline/pipeline-graph.ts:136` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0602 | `frontend/components/pipeline/pipeline-map.tsx:11` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0603 | `frontend/components/pipeline/pipeline-map.tsx:29` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0604 | `frontend/components/pipeline/pipeline-map.tsx:62` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0605 | `frontend/components/platform-map/dependencies-section.tsx:9` | Tautology | Delete |
| FE-0606 | `frontend/components/platform-map/platform-map-graph.test.ts:18` | Tautology | Delete |
| FE-0607 | `frontend/components/platform-map/platform-map-graph.ts:5` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0608 | `frontend/components/platform-map/platform-map-graph.ts:14` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0609 | `frontend/components/platform-map/platform-map-graph.ts:23` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0610 | `frontend/components/platform-map/platform-map-graph.ts:27` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0611 | `frontend/components/platform-map/platform-map-graph.ts:55` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0612 | `frontend/components/platform-map/platform-map-graph.ts:63` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0613 | `frontend/components/platform-map/platform-map-graph.ts:68` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0614 | `frontend/components/platform-map/platform-map-graph.ts:123` | Tautology | Delete |
| FE-0615 | `frontend/components/platform-map/platform-map-view.test.tsx:12` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0616 | `frontend/components/platform-map/platform-map-view.tsx:23` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0617 | `frontend/components/platform-map/platform-map-view.tsx:51` | Tautology | Delete |
| FE-0618 | `frontend/components/platform-map/platform-map-view.tsx:53` | Tautology | Delete |
| FE-0619 | `frontend/components/platform-map/platform-map-view.tsx:56` | Tautology | Delete |
| FE-0620 | `frontend/components/platform-map/platform-map-view.tsx:60` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0621 | `frontend/components/query-builder/query-builder.tsx:41` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0622 | `frontend/components/query-builder/query-controls.tsx:48` | Tautology | Delete |
| FE-0623 | `frontend/components/query-builder/query-controls.tsx:179` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0624 | `frontend/components/recipes/recipe-graphs.ts:12` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0625 | `frontend/components/recipes/recipe-presentation.ts:9` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0626 | `frontend/components/reconciliation/disagreement-explanation.tsx:6` | Tautology | Delete |
| FE-0627 | `frontend/components/reconciliation/disagreement-explanation.tsx:10` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0628 | `frontend/components/reconciliation/drill-in.test.tsx:33` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0629 | `frontend/components/reconciliation/drill-in.tsx:32` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0630 | `frontend/components/reconciliation/drill-in.tsx:146` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0631 | `frontend/components/reconciliation/drill-in.tsx:166` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0632 | `frontend/components/reconciliation/exceptions-list.tsx:24` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0633 | `frontend/components/reconciliation/exceptions-list.tsx:29` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0634 | `frontend/components/reconciliation/exceptions-list.tsx:45` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0635 | `frontend/components/reconciliation/exceptions-list.tsx:69` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0636 | `frontend/components/reconciliation/exceptions-list.tsx:83` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0637 | `frontend/components/reconciliation/exceptions-list.tsx:90` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0638 | `frontend/components/reconciliation/exceptions-list.tsx:95` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0639 | `frontend/components/reconciliation/exceptions-list.tsx:100` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0640 | `frontend/components/reconciliation/exceptions-list.tsx:160` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0641 | `frontend/components/reconciliation/reconciliation-audit.tsx:24` | Tautology | Delete |
| FE-0642 | `frontend/components/reconciliation/source-values.ts:3` | Tautology | Delete |
| FE-0643 | `frontend/components/reconciliation/source-values.ts:12` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0644 | `frontend/components/reports/actual-observation-report.tsx:15` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0645 | `frontend/components/reviews/aspect-breakdown.tsx:7` | Tautology | Delete |
| FE-0646 | `frontend/components/reviews/aspect-breakdown.tsx:14` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0647 | `frontend/components/reviews/overview-strip.tsx:7` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0648 | `frontend/components/reviews/rating-distribution.tsx:17` | Tautology | Delete |
| FE-0649 | `frontend/components/reviews/rating-trend.tsx:17` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0650 | `frontend/components/reviews/rating-trend.tsx:26` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0651 | `frontend/components/reviews/review-explorer.tsx:18` | Tautology | Delete |
| FE-0652 | `frontend/components/reviews/review-explorer.tsx:31` | Tautology | Delete |
| FE-0653 | `frontend/components/reviews/review-explorer.tsx:41` | Tautology | Delete |
| FE-0654 | `frontend/components/reviews/review-explorer.tsx:105` | Tautology | Delete |
| FE-0655 | `frontend/components/reviews/sentiment-trend.test.tsx:23` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0656 | `frontend/components/reviews/sentiment-trend.test.tsx:30` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0657 | `frontend/components/reviews/sentiment-trend.tsx:17` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0658 | `frontend/components/reviews/sentiment-trend.tsx:28` | Tautology | Delete |
| FE-0659 | `frontend/components/reviews/sentiment-trend.tsx:31` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0660 | `frontend/components/reviews/sentiment-trend.tsx:38` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0661 | `frontend/components/reviews/sentiment-trend.tsx:74` | Tautology | Delete |
| FE-0662 | `frontend/components/reviews/source-comparison.tsx:11` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0663 | `frontend/components/reviews/source-comparison.tsx:66` | Tautology | Delete |
| FE-0664 | `frontend/components/rules/recompute-banner.test.tsx:14` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0665 | `frontend/components/rules/recompute-banner.tsx:9` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0666 | `frontend/components/rules/resolution-rules-content.tsx:33` | Tautology | Delete |
| FE-0667 | `frontend/components/rules/resolution-rules-content.tsx:57` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0668 | `frontend/components/rules/resolution-rules-content.tsx:80` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0669 | `frontend/components/rules/rule-audit.tsx:5` | Tautology | Delete |
| FE-0670 | `frontend/components/rules/rule-editor.test.tsx:101` | Tautology | Delete |
| FE-0671 | `frontend/components/rules/rule-editor.tsx:37` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0672 | `frontend/components/rules/rule-editor.tsx:40` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0673 | `frontend/components/rules/rule-editor.tsx:46` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0674 | `frontend/components/rules/rule-list.tsx:19` | Tautology | Delete |
| FE-0675 | `frontend/components/sales-detail/deleted-orders-tab.test.tsx:73` | Tautology | Delete |
| FE-0676 | `frontend/components/sales-detail/deleted-orders-tab.test.tsx:76` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0677 | `frontend/components/sales-detail/deleted-orders-tab.test.tsx:81` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0678 | `frontend/components/sales-detail/deleted-orders-tab.test.tsx:84` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0679 | `frontend/components/sales-detail/deleted-orders-tab.test.tsx:89` | Tautology | Delete |
| FE-0680 | `frontend/components/sales-detail/deleted-orders-tab.test.tsx:95` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0681 | `frontend/components/sales-detail/deleted-orders-tab.tsx:29` | Tautology | Delete |
| FE-0682 | `frontend/components/sales-detail/deleted-orders-tab.tsx:31` | Tautology | Delete |
| FE-0683 | `frontend/components/sales-detail/deleted-orders-tab.tsx:35` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0684 | `frontend/components/sales-detail/deleted-orders-tab.tsx:45` | Tautology | Delete |
| FE-0685 | `frontend/components/sales-detail/deleted-orders-tab.tsx:77` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0686 | `frontend/components/sales-detail/deleted-orders-tab.tsx:85` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0687 | `frontend/components/sales-detail/deleted-orders-tab.tsx:91` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0688 | `frontend/components/sales-detail/deleted-orders-tab.tsx:114` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0689 | `frontend/components/sales-detail/deleted-orders-tab.tsx:120` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0690 | `frontend/components/sales-detail/deleted-orders-tab.tsx:180` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0691 | `frontend/components/sales-detail/deleted-sales-trend.test.ts:30` | Tautology | Delete |
| FE-0692 | `frontend/components/sales-detail/deleted-sales-trend.ts:5` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0693 | `frontend/components/sales-detail/lineage-graph-view.tsx:16` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0694 | `frontend/components/sales-detail/lineage-graph-view.tsx:25` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0695 | `frontend/components/sales-detail/lineage-graph-view.tsx:45` | Tautology | Delete |
| FE-0696 | `frontend/components/sales-detail/lineage-graph-view.tsx:47` | Tautology | Delete |
| FE-0697 | `frontend/components/sales-detail/lineage-graph-view.tsx:51` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0698 | `frontend/components/sales-detail/lineage-graph.ts:6` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0699 | `frontend/components/sales-detail/lineage-graph.ts:14` | Tautology | Delete |
| FE-0700 | `frontend/components/sales-detail/lineage-graph.ts:16` | Tautology | Delete |
| FE-0701 | `frontend/components/sales-detail/lineage-graph.ts:19` | Tautology | Delete |
| FE-0702 | `frontend/components/sales-detail/lineage-graph.ts:22` | Tautology | Delete |
| FE-0703 | `frontend/components/sales-detail/lineage-graph.ts:24` | Tautology | Delete |
| FE-0704 | `frontend/components/sales-detail/lineage-graph.ts:64` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0705 | `frontend/components/sales-detail/lineage-graph.ts:74` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0706 | `frontend/components/sales-detail/payment-mix-chart.test.ts:27` | Tautology | Delete |
| FE-0707 | `frontend/components/sales-detail/payment-mix-chart.ts:5` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0708 | `frontend/components/sales-detail/payments-tab.test.tsx:93` | Tautology | Delete |
| FE-0709 | `frontend/components/sales-detail/payments-tab.test.tsx:99` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0710 | `frontend/components/sales-detail/payments-tab.test.tsx:159` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0711 | `frontend/components/sales-detail/payments-tab.tsx:28` | Tautology | Delete |
| FE-0712 | `frontend/components/sales-detail/payments-tab.tsx:30` | Tautology | Delete |
| FE-0713 | `frontend/components/sales-detail/payments-tab.tsx:34` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0714 | `frontend/components/sales-detail/payments-tab.tsx:44` | Tautology | Delete |
| FE-0715 | `frontend/components/sales-detail/payments-tab.tsx:84` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0716 | `frontend/components/sales-detail/payments-tab.tsx:107` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0717 | `frontend/components/sales-detail/payments-tab.tsx:118` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0718 | `frontend/components/sales-detail/payments-tab.tsx:182` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0719 | `frontend/components/sales-detail/sale-costing-panel.tsx:34` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0720 | `frontend/components/sales-detail/sale-item-mix-chart.test.ts:27` | Tautology | Delete |
| FE-0721 | `frontend/components/sales-detail/sale-item-mix-chart.ts:5` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0722 | `frontend/components/sales-detail/sale-items-tab.test.tsx:31` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0723 | `frontend/components/sales-detail/sale-items-tab.test.tsx:82` | Tautology | Delete |
| FE-0724 | `frontend/components/sales-detail/sale-items-tab.test.tsx:90` | Tautology | Delete |
| FE-0725 | `frontend/components/sales-detail/sale-items-tab.test.tsx:94` | Tautology | Delete |
| FE-0726 | `frontend/components/sales-detail/sale-items-tab.test.tsx:97` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0727 | `frontend/components/sales-detail/sale-items-tab.tsx:28` | Tautology | Delete |
| FE-0728 | `frontend/components/sales-detail/sale-items-tab.tsx:30` | Tautology | Delete |
| FE-0729 | `frontend/components/sales-detail/sale-items-tab.tsx:34` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0730 | `frontend/components/sales-detail/sale-items-tab.tsx:44` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0731 | `frontend/components/sales-detail/sale-items-tab.tsx:109` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0732 | `frontend/components/sales-detail/sale-items-tab.tsx:132` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0733 | `frontend/components/sales-detail/sale-items-tab.tsx:143` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0734 | `frontend/components/sales-detail/sale-items-tab.tsx:207` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0735 | `frontend/components/sales-detail/sale-summary-view.tsx:20` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0736 | `frontend/components/sales-detail/sale-summary-view.tsx:23` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0737 | `frontend/components/sales-detail/sale-summary-view.tsx:38` | Tautology | Delete |
| FE-0738 | `frontend/components/sales-detail/sale-summary-view.tsx:74` | Tautology | Delete |
| FE-0739 | `frontend/components/sales-detail/sale-summary-view.tsx:78` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0740 | `frontend/components/sales-detail/sale-summary-view.tsx:138` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0741 | `frontend/components/sales-detail/sale-summary.ts:4` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0742 | `frontend/components/sales-detail/sale-summary.ts:11` | Tautology | Delete |
| FE-0743 | `frontend/components/sales-detail/sale-summary.ts:13` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0744 | `frontend/components/sales-detail/sale-summary.ts:15` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0745 | `frontend/components/sales-detail/sale-summary.ts:17` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0746 | `frontend/components/sales-detail/sale-summary.ts:19` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0747 | `frontend/components/sales-detail/sale-summary.ts:21` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0748 | `frontend/components/sales-detail/sale-summary.ts:23` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0749 | `frontend/components/sales-detail/sale-summary.ts:28` | Tautology | Delete |
| FE-0750 | `frontend/components/sales-detail/sale-summary.ts:55` | Tautology | Delete |
| FE-0751 | `frontend/components/sales-detail/sale-summary.ts:57` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0752 | `frontend/components/sales-detail/sale-summary.ts:63` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0753 | `frontend/components/sales-detail/sale-summary.ts:65` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0754 | `frontend/components/sales-detail/sale-summary.ts:73` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0755 | `frontend/components/sales-detail/sale-summary.ts:84` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0756 | `frontend/components/sales-detail/sale-summary.ts:100` | Tautology | Delete |
| FE-0757 | `frontend/components/sales-detail/sale-summary.ts:113` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0758 | `frontend/components/sales-detail/sale-summary.ts:136` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0759 | `frontend/components/sales-detail/sale-summary.ts:142` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0760 | `frontend/components/sales-detail/settlement-flow-view.tsx:14` | Tautology | Delete |
| FE-0761 | `frontend/components/sales-detail/settlement-flow-view.tsx:24` | Tautology | Delete |
| FE-0762 | `frontend/components/sales-detail/settlement-graph.ts:6` | Tautology | Delete |
| FE-0763 | `frontend/components/sales-detail/settlement-graph.ts:14` | Tautology | Delete |
| FE-0764 | `frontend/components/sales-detail/settlement-graph.ts:16` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0765 | `frontend/components/sales-detail/settlement-graph.ts:18` | Tautology | Delete |
| FE-0766 | `frontend/components/sales-detail/settlement-graph.ts:24` | Tautology | Delete |
| FE-0767 | `frontend/components/sales-detail/settlement-graph.ts:31` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0768 | `frontend/components/sales-detail/settlement-graph.ts:44` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0769 | `frontend/components/sales-detail/settlement-graph.ts:52` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0770 | `frontend/components/sales-detail/settlement-graph.ts:66` | Tautology | Delete |
| FE-0771 | `frontend/components/sales-detail/settlement-graph.ts:104` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0772 | `frontend/components/sales-detail/settlement-graph.ts:178` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0773 | `frontend/components/sources/source-tile.tsx:4` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0774 | `frontend/components/sources/source-tile.tsx:32` | Tautology | Delete |
| FE-0775 | `frontend/components/staff/labour-analysis.ts:7` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0776 | `frontend/components/staff/labour-analysis.ts:23` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0777 | `frontend/components/staff/labour-analysis.ts:38` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0778 | `frontend/components/staff/labour-select.tsx:6` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0779 | `frontend/components/staff/staff-page-view.tsx:17` | Tautology | Delete |
| FE-0780 | `frontend/components/staff/staff-page-view.tsx:19` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0781 | `frontend/components/staff/staff-page-view.tsx:28` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0782 | `frontend/components/staff/staff-page-view.tsx:42` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0783 | `frontend/components/states/awaiting-data.test.tsx:18` | Tautology | Delete |
| FE-0784 | `frontend/components/states/awaiting-data.tsx:14` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0785 | `frontend/components/states/error-boundary.tsx:15` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0786 | `frontend/components/states/error-state.tsx:14` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0787 | `frontend/components/states/inline-error.tsx:4` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0788 | `frontend/components/states/owner-only.tsx:5` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0789 | `frontend/components/states/permission-denied.tsx:7` | Tautology | Delete |
| FE-0790 | `frontend/components/states/query-region.tsx:9` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0791 | `frontend/components/trust/provenance-graph.ts:7` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0792 | `frontend/components/trust/provenance-graph.ts:29` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0793 | `frontend/components/trust/provenance-graph.ts:36` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0794 | `frontend/components/trust/provenance-graph.ts:45` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0795 | `frontend/components/trust/provenance-panel.tsx:7` | Tautology | Delete |
| FE-0796 | `frontend/components/trust/provenance-panel.tsx:9` | Tautology | Delete |
| FE-0797 | `frontend/components/trust/provenance-panel.tsx:11` | Tautology | Delete |
| FE-0798 | `frontend/components/trust/provenance-panel.tsx:15` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0799 | `frontend/components/trust/provenance-sheet.tsx:21` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0800 | `frontend/components/trust/provenance-view.tsx:17` | Tautology | Delete |
| FE-0801 | `frontend/components/trust/provenance-view.tsx:19` | Tautology | Delete |
| FE-0802 | `frontend/components/trust/provenance-view.tsx:23` | Tautology | Delete |
| FE-0803 | `frontend/components/trust/trust-indicator.tsx:5` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0804 | `frontend/components/trust/trust-indicator.tsx:16` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0805 | `frontend/components/trust/trust-indicator.tsx:26` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0806 | `frontend/components/trust/trust-indicator.tsx:53` | Tautology | Delete |
| FE-0807 | `frontend/components/trust/trust-indicator.tsx:55` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0808 | `frontend/components/trust/trust-indicator.tsx:57` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0809 | `frontend/components/trust/trust-indicator.tsx:61` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0810 | `frontend/components/trust/trust-indicator.tsx:77` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0811 | `frontend/components/trust/use-report-url.ts:7` | Tautology | Delete |
| FE-0812 | `frontend/components/trust/use-report-url.ts:16` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0813 | `frontend/components/ui/badge.tsx:18` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0814 | `frontend/components/ui/bubble.tsx:1` | Decision Record | Retain machine directive / generated-file notice / attribution |
| FE-0815 | `frontend/components/ui/button.tsx:13` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0816 | `frontend/components/ui/calendar.tsx:10` | Tautology | Delete |
| FE-0817 | `frontend/components/ui/card.tsx:12` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0818 | `frontend/components/ui/date-picker.tsx:12` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0819 | `frontend/components/ui/date-picker.tsx:21` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0820 | `frontend/components/ui/date-picker.tsx:28` | Tautology | Delete |
| FE-0821 | `frontend/components/ui/date-picker.tsx:34` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0822 | `frontend/components/ui/date-picker.tsx:37` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0823 | `frontend/components/ui/date-picker.tsx:42` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0824 | `frontend/components/ui/date-picker.tsx:96` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0825 | `frontend/components/ui/icon-tile.tsx:6` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0826 | `frontend/components/ui/kbd.tsx:5` | Tautology | Delete |
| FE-0827 | `frontend/components/ui/message.tsx:1` | Decision Record | Retain machine directive / generated-file notice / attribution |
| FE-0828 | `frontend/components/ui/radio-group.tsx:44` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0829 | `frontend/components/ui/sheet.tsx:55` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0830 | `frontend/components/ui/sidebar.tsx:30` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0831 | `frontend/components/ui/sidebar.tsx:80` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0832 | `frontend/components/ui/sidebar.tsx:93` | Tautology | Delete |
| FE-0833 | `frontend/components/ui/sidebar.tsx:99` | Tautology | Delete |
| FE-0834 | `frontend/components/ui/sidebar.tsx:106` | Tautology | Delete |
| FE-0835 | `frontend/components/ui/sidebar.tsx:122` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0836 | `frontend/components/ui/sidebar.tsx:235` | Tautology | Delete |
| FE-0837 | `frontend/components/ui/sidebar.tsx:252` | Tautology | Delete |
| FE-0838 | `frontend/components/ui/sidebar.tsx:475` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0839 | `frontend/components/ui/sidebar.tsx:621` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0840 | `frontend/components/ui/sidebar.tsx:664` | Tautology | Delete |
| FE-0841 | `frontend/components/ui/sonner.tsx:8` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0842 | `frontend/components/ui/status-dot.tsx:10` | Tautology | Delete |
| FE-0843 | `frontend/components/ui/switch.tsx:11` | Tautology | Delete |
| FE-0844 | `frontend/components/ui/time-range-selector.test.tsx:11` | Tautology | Delete |
| FE-0845 | `frontend/components/ui/time-range-selector.tsx:11` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0846 | `frontend/components/ui/time-range-selector.tsx:26` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0847 | `frontend/components/ui/time-range-selector.tsx:33` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0848 | `frontend/components/ui/time-range-selector.tsx:38` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0849 | `frontend/components/ui/time-range-selector.tsx:62` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0850 | `frontend/components/ui/toggle-group.tsx:21` | Tautology | Delete |
| FE-0851 | `frontend/components/users/users-page-view.tsx:47` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0852 | `frontend/components/widgets/analysis-chart.tsx:17` | Tautology | Delete |
| FE-0853 | `frontend/components/widgets/bar-chart-widget.tsx:28` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0854 | `frontend/components/widgets/chart-style.ts:4` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0855 | `frontend/components/widgets/chart-style.ts:15` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0856 | `frontend/components/widgets/chart-style.ts:37` | Tautology | Delete |
| FE-0857 | `frontend/components/widgets/chart-style.ts:47` | Tautology | Delete |
| FE-0858 | `frontend/components/widgets/chart-style.ts:50` | Tautology | Delete |
| FE-0859 | `frontend/components/widgets/flatten.ts:8` | Tautology | Delete |
| FE-0860 | `frontend/components/widgets/format.ts:4` | Tautology | Delete |
| FE-0861 | `frontend/components/widgets/parse.ts:46` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0862 | `frontend/components/widgets/parse.ts:52` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0863 | `frontend/components/widgets/time-series-widget.tsx:52` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0864 | `frontend/components/widgets/types.ts:1` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0865 | `frontend/components/widgets/widget-renderer.tsx:13` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0866 | `frontend/components/widgets/widget-renderer.tsx:40` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0867 | `frontend/components/widgets/widget-renderer.tsx:44` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0868 | `frontend/components/widgets/widget-renderer.tsx:72` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0869 | `frontend/components/widgets/widget-shell.tsx:4` | Tautology | Delete |
| FE-0870 | `frontend/components/workspace/use-workspace-commands.ts:11` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0871 | `frontend/components/workspace/use-workspace.ts:10` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0872 | `frontend/components/workspace/use-workspace.ts:31` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0873 | `frontend/components/workspace/workspace-messages.tsx:18` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0874 | `frontend/components/workspace/workspace-messages.tsx:80` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0875 | `frontend/components/workspace/workspace-panel.tsx:23` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0876 | `frontend/eslint.config.mjs:1` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0877 | `frontend/instrumentation-client.ts:1` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0878 | `frontend/instrumentation-client.ts:18` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0879 | `frontend/instrumentation-client.ts:23` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0880 | `frontend/instrumentation-client.ts:28` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0881 | `frontend/instrumentation-client.ts:32` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0882 | `frontend/instrumentation-client.ts:39` | Tautology | Delete |
| FE-0883 | `frontend/instrumentation.ts:12` | Tautology | Delete |
| FE-0884 | `frontend/lib/actual-observation-report.ts:15` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0885 | `frontend/lib/actual-observation-report.ts:34` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0886 | `frontend/lib/api/auth-schema.ts:3` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0887 | `frontend/lib/api/auth-schema.ts:8` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0888 | `frontend/lib/api/client.ts:6` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0889 | `frontend/lib/api/client.ts:13` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0890 | `frontend/lib/api/demo-platform-map.ts:3` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0891 | `frontend/lib/api/demo-platform-map.ts:24` | Tautology | Delete |
| FE-0892 | `frontend/lib/api/demo.test.ts:242` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0893 | `frontend/lib/api/demo.test.ts:289` | Tautology | Delete |
| FE-0894 | `frontend/lib/api/demo.test.ts:345` | Tautology | Delete |
| FE-0895 | `frontend/lib/api/demo.test.ts:444` | Tautology | Delete |
| FE-0896 | `frontend/lib/api/demo.ts:126` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0897 | `frontend/lib/api/demo.ts:215` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0898 | `frontend/lib/api/demo.ts:235` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0899 | `frontend/lib/api/demo.ts:242` | Tautology | Delete |
| FE-0900 | `frontend/lib/api/demo.ts:250` | Stale | Delete |
| FE-0901 | `frontend/lib/api/demo.ts:301` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0902 | `frontend/lib/api/demo.ts:326` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0903 | `frontend/lib/api/demo.ts:387` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0904 | `frontend/lib/api/demo.ts:477` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0905 | `frontend/lib/api/demo.ts:705` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0906 | `frontend/lib/api/demo.ts:717` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0907 | `frontend/lib/api/demo.ts:757` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0908 | `frontend/lib/api/demo.ts:828` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0909 | `frontend/lib/api/demo.ts:855` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0910 | `frontend/lib/api/demo.ts:903` | Tautology | Delete |
| FE-0911 | `frontend/lib/api/demo.ts:910` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0912 | `frontend/lib/api/demo.ts:926` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0913 | `frontend/lib/api/demo.ts:965` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0914 | `frontend/lib/api/demo.ts:980` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0915 | `frontend/lib/api/demo.ts:994` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0916 | `frontend/lib/api/demo.ts:1031` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0917 | `frontend/lib/api/demo.ts:1037` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0918 | `frontend/lib/api/demo.ts:1061` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0919 | `frontend/lib/api/demo.ts:1072` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0920 | `frontend/lib/api/demo.ts:1183` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0921 | `frontend/lib/api/demo.ts:1192` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0922 | `frontend/lib/api/demo.ts:1229` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0923 | `frontend/lib/api/demo.ts:1397` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0924 | `frontend/lib/api/demo.ts:1414` | Tautology | Delete |
| FE-0925 | `frontend/lib/api/demo.ts:1996` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0926 | `frontend/lib/api/demo.ts:2429` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0927 | `frontend/lib/api/demo.ts:2449` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0928 | `frontend/lib/api/demo.ts:2526` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0929 | `frontend/lib/api/demo.ts:2773` | Tautology | Delete |
| FE-0930 | `frontend/lib/api/demo.ts:2840` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0931 | `frontend/lib/api/demo.ts:2913` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0932 | `frontend/lib/api/demo.ts:2931` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0933 | `frontend/lib/api/demo.ts:2978` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0934 | `frontend/lib/api/errors.ts:1` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0935 | `frontend/lib/api/errors.ts:28` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0936 | `frontend/lib/api/errors.ts:41` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0937 | `frontend/lib/api/errors.ts:62` | Tautology | Delete |
| FE-0938 | `frontend/lib/api/errors.ts:67` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0939 | `frontend/lib/api/index.ts:5` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0940 | `frontend/lib/api/index.ts:10` | Tautology | Delete |
| FE-0941 | `frontend/lib/api/index.ts:38` | Tautology | Delete |
| FE-0942 | `frontend/lib/api/invoice-graph.ts:4` | Tautology | Delete |
| FE-0943 | `frontend/lib/api/invoice-graph.ts:14` | Tautology | Delete |
| FE-0944 | `frontend/lib/api/invoice-graph.ts:25` | Tautology | Delete |
| FE-0945 | `frontend/lib/api/live-actual-observation-report.test.ts:1` | Decision Record | Retain machine directive / generated-file notice / attribution |
| FE-0946 | `frontend/lib/api/live-dashboard.test.ts:1` | Decision Record | Retain machine directive / generated-file notice / attribution |
| FE-0947 | `frontend/lib/api/live-recipe-composition.test.ts:1` | Decision Record | Retain machine directive / generated-file notice / attribution |
| FE-0948 | `frontend/lib/api/live-sale-costing.test.ts:1` | Decision Record | Retain machine directive / generated-file notice / attribution |
| FE-0949 | `frontend/lib/api/live-upload.test.ts:1` | Decision Record | Retain machine directive / generated-file notice / attribution |
| FE-0950 | `frontend/lib/api/live.ts:77` | Tautology | Delete |
| FE-0951 | `frontend/lib/api/live.ts:86` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0952 | `frontend/lib/api/live.ts:174` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0953 | `frontend/lib/api/live.ts:424` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0954 | `frontend/lib/api/live.ts:486` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0955 | `frontend/lib/api/live.ts:562` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0956 | `frontend/lib/api/provenance.ts:4` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0957 | `frontend/lib/api/response.ts:59` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0958 | `frontend/lib/api/response.ts:61` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0959 | `frontend/lib/api/response.ts:66` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0960 | `frontend/lib/api/types.ts:7` | Tautology | Delete |
| FE-0961 | `frontend/lib/api/types.ts:10` | Tautology | Delete |
| FE-0962 | `frontend/lib/api/types.ts:15` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0963 | `frontend/lib/api/types.ts:23` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0964 | `frontend/lib/api/types.ts:46` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0965 | `frontend/lib/api/types.ts:67` | Tautology | Delete |
| FE-0966 | `frontend/lib/api/types.ts:69` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0967 | `frontend/lib/api/types.ts:71` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0968 | `frontend/lib/api/types.ts:73` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0969 | `frontend/lib/api/types.ts:83` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0970 | `frontend/lib/api/types.ts:85` | Tautology | Delete |
| FE-0971 | `frontend/lib/api/types.ts:89` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0972 | `frontend/lib/api/types.ts:97` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0973 | `frontend/lib/api/types.ts:103` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0974 | `frontend/lib/api/types.ts:105` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0975 | `frontend/lib/api/types.ts:110` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0976 | `frontend/lib/api/types.ts:117` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0977 | `frontend/lib/api/types.ts:138` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0978 | `frontend/lib/api/types.ts:142` | Tautology | Delete |
| FE-0979 | `frontend/lib/api/types.ts:151` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0980 | `frontend/lib/api/types.ts:165` | Tautology | Delete |
| FE-0981 | `frontend/lib/api/types.ts:173` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0982 | `frontend/lib/api/types.ts:204` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0983 | `frontend/lib/api/types.ts:213` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0984 | `frontend/lib/api/types.ts:218` | Tautology | Delete |
| FE-0985 | `frontend/lib/api/types.ts:226` | Tautology | Delete |
| FE-0986 | `frontend/lib/api/types.ts:239` | Tautology | Delete |
| FE-0987 | `frontend/lib/api/types.ts:247` | Tautology | Delete |
| FE-0988 | `frontend/lib/api/types.ts:250` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0989 | `frontend/lib/api/types.ts:254` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0990 | `frontend/lib/api/types.ts:261` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0991 | `frontend/lib/api/types.ts:269` | Tautology | Delete |
| FE-0992 | `frontend/lib/api/types.ts:275` | Tautology | Delete |
| FE-0993 | `frontend/lib/api/types.ts:285` | Tautology | Delete |
| FE-0994 | `frontend/lib/api/types.ts:296` | Tautology | Delete |
| FE-0995 | `frontend/lib/api/types.ts:304` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0996 | `frontend/lib/api/types.ts:311` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0997 | `frontend/lib/api/types.ts:329` | Tautology | Delete |
| FE-0998 | `frontend/lib/api/types.ts:338` | Decision Record | Move to ADR 0004; delete source comment |
| FE-0999 | `frontend/lib/api/types.ts:345` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1000 | `frontend/lib/api/types.ts:352` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1001 | `frontend/lib/api/types.ts:362` | Tautology | Delete |
| FE-1002 | `frontend/lib/api/types.ts:364` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1003 | `frontend/lib/api/types.ts:380` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1004 | `frontend/lib/api/types.ts:382` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1005 | `frontend/lib/api/types.ts:389` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1006 | `frontend/lib/api/types.ts:414` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1007 | `frontend/lib/api/types.ts:423` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1008 | `frontend/lib/api/types.ts:437` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1009 | `frontend/lib/api/types.ts:449` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1010 | `frontend/lib/api/types.ts:463` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1011 | `frontend/lib/api/types.ts:471` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1012 | `frontend/lib/api/types.ts:478` | Tautology | Delete |
| FE-1013 | `frontend/lib/api/types.ts:481` | Tautology | Delete |
| FE-1014 | `frontend/lib/api/types.ts:484` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1015 | `frontend/lib/api/types.ts:501` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1016 | `frontend/lib/api/types.ts:503` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1017 | `frontend/lib/api/types.ts:508` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1018 | `frontend/lib/api/types.ts:521` | Tautology | Delete |
| FE-1019 | `frontend/lib/api/types.ts:538` | Tautology | Delete |
| FE-1020 | `frontend/lib/api/types.ts:549` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1021 | `frontend/lib/api/types.ts:556` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1022 | `frontend/lib/api/types.ts:563` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1023 | `frontend/lib/api/types.ts:571` | Tautology | Delete |
| FE-1024 | `frontend/lib/api/types.ts:619` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1025 | `frontend/lib/api/types.ts:635` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1026 | `frontend/lib/api/types.ts:643` | Tautology | Delete |
| FE-1027 | `frontend/lib/api/types.ts:645` | Tautology | Delete |
| FE-1028 | `frontend/lib/api/types.ts:646` | Tautology | Delete |
| FE-1029 | `frontend/lib/api/types.ts:647` | Tautology | Delete |
| FE-1030 | `frontend/lib/api/types.ts:648` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1031 | `frontend/lib/api/types.ts:649` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1032 | `frontend/lib/api/types.ts:651` | Tautology | Delete |
| FE-1033 | `frontend/lib/api/types.ts:663` | Tautology | Delete |
| FE-1034 | `frontend/lib/api/types.ts:672` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1035 | `frontend/lib/api/types.ts:675` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1036 | `frontend/lib/api/types.ts:682` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1037 | `frontend/lib/api/types.ts:688` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1038 | `frontend/lib/api/types.ts:696` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1039 | `frontend/lib/api/types.ts:710` | Tautology | Delete |
| FE-1040 | `frontend/lib/api/types.ts:718` | Tautology | Delete |
| FE-1041 | `frontend/lib/api/types.ts:726` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1042 | `frontend/lib/api/types.ts:732` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1043 | `frontend/lib/api/types.ts:734` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1044 | `frontend/lib/api/types.ts:740` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1045 | `frontend/lib/api/types.ts:744` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1046 | `frontend/lib/api/types.ts:753` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1047 | `frontend/lib/api/types.ts:793` | Tautology | Delete |
| FE-1048 | `frontend/lib/api/types.ts:799` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1049 | `frontend/lib/api/types.ts:803` | Tautology | Delete |
| FE-1050 | `frontend/lib/api/types.ts:811` | Tautology | Delete |
| FE-1051 | `frontend/lib/api/types.ts:818` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1052 | `frontend/lib/api/types.ts:824` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1053 | `frontend/lib/api/types.ts:830` | Tautology | Delete |
| FE-1054 | `frontend/lib/api/types.ts:837` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1055 | `frontend/lib/api/types.ts:841` | Tautology | Delete |
| FE-1056 | `frontend/lib/api/types.ts:853` | Tautology | Delete |
| FE-1057 | `frontend/lib/api/types.ts:860` | Tautology | Delete |
| FE-1058 | `frontend/lib/api/types.ts:884` | Tautology | Delete |
| FE-1059 | `frontend/lib/api/types.ts:903` | Tautology | Delete |
| FE-1060 | `frontend/lib/api/types.ts:941` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1061 | `frontend/lib/api/types.ts:948` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1062 | `frontend/lib/api/types.ts:966` | Tautology | Delete |
| FE-1063 | `frontend/lib/api/types.ts:976` | Tautology | Delete |
| FE-1064 | `frontend/lib/api/types.ts:985` | Tautology | Delete |
| FE-1065 | `frontend/lib/api/types.ts:994` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1066 | `frontend/lib/api/types.ts:1002` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1067 | `frontend/lib/api/types.ts:1009` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1068 | `frontend/lib/api/types.ts:1017` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1069 | `frontend/lib/api/types.ts:1024` | Tautology | Delete |
| FE-1070 | `frontend/lib/api/types.ts:1027` | Tautology | Delete |
| FE-1071 | `frontend/lib/api/types.ts:1036` | Tautology | Delete |
| FE-1072 | `frontend/lib/api/types.ts:1038` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1073 | `frontend/lib/api/types.ts:1040` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1074 | `frontend/lib/api/types.ts:1046` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1075 | `frontend/lib/api/types.ts:1053` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1076 | `frontend/lib/api/types.ts:1055` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1077 | `frontend/lib/api/types.ts:1057` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1078 | `frontend/lib/api/types.ts:1059` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1079 | `frontend/lib/api/types.ts:1061` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1080 | `frontend/lib/api/types.ts:1074` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1081 | `frontend/lib/api/types.ts:1086` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1082 | `frontend/lib/api/types.ts:1092` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1083 | `frontend/lib/api/types.ts:1097` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1084 | `frontend/lib/api/types.ts:1099` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1085 | `frontend/lib/api/types.ts:1112` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1086 | `frontend/lib/api/types.ts:1122` | Tautology | Delete |
| FE-1087 | `frontend/lib/api/types.ts:1131` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1088 | `frontend/lib/api/types.ts:1157` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1089 | `frontend/lib/api/types.ts:1166` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1090 | `frontend/lib/api/types.ts:1168` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1091 | `frontend/lib/api/types.ts:1171` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1092 | `frontend/lib/api/types.ts:1180` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1093 | `frontend/lib/api/types.ts:1184` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1094 | `frontend/lib/api/types.ts:1189` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1095 | `frontend/lib/api/types.ts:1191` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1096 | `frontend/lib/api/types.ts:1197` | Tautology | Delete |
| FE-1097 | `frontend/lib/api/types.ts:1205` | Tautology | Delete |
| FE-1098 | `frontend/lib/api/types.ts:1215` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1099 | `frontend/lib/api/types.ts:1223` | Tautology | Delete |
| FE-1100 | `frontend/lib/api/types.ts:1230` | Tautology | Delete |
| FE-1101 | `frontend/lib/api/types.ts:1239` | Tautology | Delete |
| FE-1102 | `frontend/lib/api/types.ts:1246` | Tautology | Delete |
| FE-1103 | `frontend/lib/api/types.ts:1255` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1104 | `frontend/lib/api/types.ts:1265` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1105 | `frontend/lib/api/types.ts:1288` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1106 | `frontend/lib/api/types.ts:1302` | Tautology | Delete |
| FE-1107 | `frontend/lib/api/types.ts:1383` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1108 | `frontend/lib/api/types.ts:1385` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1109 | `frontend/lib/api/types.ts:1388` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1110 | `frontend/lib/api/types.ts:1390` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1111 | `frontend/lib/api/types.ts:1392` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1112 | `frontend/lib/api/types.ts:1425` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1113 | `frontend/lib/api/types.ts:1433` | Tautology | Delete |
| FE-1114 | `frontend/lib/api/types.ts:1484` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1115 | `frontend/lib/api/types.ts:1487` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1116 | `frontend/lib/api/types.ts:1489` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1117 | `frontend/lib/api/types.ts:1493` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1118 | `frontend/lib/api/types.ts:1495` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1119 | `frontend/lib/api/types.ts:1506` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1120 | `frontend/lib/api/types.ts:1508` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1121 | `frontend/lib/api/types.ts:1510` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1122 | `frontend/lib/api/types.ts:1512` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1123 | `frontend/lib/api/types.ts:1521` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1124 | `frontend/lib/api/types.ts:1524` | Tautology | Delete |
| FE-1125 | `frontend/lib/api/types.ts:1527` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1126 | `frontend/lib/api/types.ts:1533` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1127 | `frontend/lib/api/types.ts:1583` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1128 | `frontend/lib/api/types.ts:1604` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1129 | `frontend/lib/api/types.ts:1614` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1130 | `frontend/lib/api/types.ts:1617` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1131 | `frontend/lib/api/types.ts:1626` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1132 | `frontend/lib/api/types.ts:1639` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1133 | `frontend/lib/api/types.ts:1650` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1134 | `frontend/lib/api/types.ts:1659` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1135 | `frontend/lib/api/types.ts:1670` | Tautology | Delete |
| FE-1136 | `frontend/lib/api/types.ts:1679` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1137 | `frontend/lib/api/types.ts:1692` | Tautology | Delete |
| FE-1138 | `frontend/lib/api/types.ts:1700` | Tautology | Delete |
| FE-1139 | `frontend/lib/api/types.ts:1707` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1140 | `frontend/lib/api/types.ts:1713` | Tautology | Delete |
| FE-1141 | `frontend/lib/api/types.ts:1721` | Tautology | Delete |
| FE-1142 | `frontend/lib/api/types.ts:1723` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1143 | `frontend/lib/api/types.ts:1733` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1144 | `frontend/lib/api/types.ts:1736` | Tautology | Delete |
| FE-1145 | `frontend/lib/api/types.ts:1739` | Tautology | Delete |
| FE-1146 | `frontend/lib/api/types.ts:1750` | Tautology | Delete |
| FE-1147 | `frontend/lib/api/types.ts:1761` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1148 | `frontend/lib/api/types.ts:1768` | Tautology | Delete |
| FE-1149 | `frontend/lib/api/types.ts:1779` | Tautology | Delete |
| FE-1150 | `frontend/lib/api/types.ts:1782` | Tautology | Delete |
| FE-1151 | `frontend/lib/api/types.ts:1794` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1152 | `frontend/lib/api/types.ts:1797` | Tautology | Delete |
| FE-1153 | `frontend/lib/api/types.ts:1800` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1154 | `frontend/lib/api/types.ts:1803` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1155 | `frontend/lib/api/types.ts:1810` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1156 | `frontend/lib/api/types.ts:1816` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1157 | `frontend/lib/api/types.ts:1822` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1158 | `frontend/lib/api/types.ts:1829` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1159 | `frontend/lib/api/types.ts:1836` | Tautology | Delete |
| FE-1160 | `frontend/lib/api/types.ts:1849` | Tautology | Delete |
| FE-1161 | `frontend/lib/api/types.ts:1856` | Tautology | Delete |
| FE-1162 | `frontend/lib/api/types.ts:1871` | Tautology | Delete |
| FE-1163 | `frontend/lib/api/types.ts:1873` | Tautology | Delete |
| FE-1164 | `frontend/lib/api/types.ts:1882` | Tautology | Delete |
| FE-1165 | `frontend/lib/api/types.ts:1887` | Tautology | Delete |
| FE-1166 | `frontend/lib/api/types.ts:1894` | Tautology | Delete |
| FE-1167 | `frontend/lib/api/types.ts:1900` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1168 | `frontend/lib/api/types.ts:1913` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1169 | `frontend/lib/api/types.ts:2049` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1170 | `frontend/lib/api/venue-settings.ts:4` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1171 | `frontend/lib/api/weekly-report-demo.ts:152` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1172 | `frontend/lib/api/workspace-demo.ts:10` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1173 | `frontend/lib/auth-redirect.ts:1` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1174 | `frontend/lib/auth-redirect.ts:7` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1175 | `frontend/lib/data-layers.ts:1` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1176 | `frontend/lib/demo-mode.tsx:33` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1177 | `frontend/lib/demo-mode.tsx:56` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1178 | `frontend/lib/format.ts:1` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1179 | `frontend/lib/format.ts:14` | Tautology | Delete |
| FE-1180 | `frontend/lib/format.ts:21` | Tautology | Delete |
| FE-1181 | `frontend/lib/format.ts:35` | Tautology | Delete |
| FE-1182 | `frontend/lib/format.ts:41` | Tautology | Delete |
| FE-1183 | `frontend/lib/format.ts:47` | Tautology | Delete |
| FE-1184 | `frontend/lib/format.ts:55` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1185 | `frontend/lib/format.ts:66` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1186 | `frontend/lib/format.ts:77` | Tautology | Delete |
| FE-1187 | `frontend/lib/format.ts:88` | Tautology | Delete |
| FE-1188 | `frontend/lib/format.ts:96` | Tautology | Delete |
| FE-1189 | `frontend/lib/format.ts:102` | Tautology | Delete |
| FE-1190 | `frontend/lib/invoice-reference.ts:1` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1191 | `frontend/lib/list-url.ts:3` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1192 | `frontend/lib/nav.test.ts:27` | Tautology | Delete |
| FE-1193 | `frontend/lib/nav.ts:25` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1194 | `frontend/lib/nav.ts:34` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1195 | `frontend/lib/nav.ts:41` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1196 | `frontend/lib/nav.ts:43` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1197 | `frontend/lib/nav.ts:106` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1198 | `frontend/lib/nav.ts:137` | Tautology | Delete |
| FE-1199 | `frontend/lib/product-ranking-export.ts:3` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1200 | `frontend/lib/query/invalidation.ts:3` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1201 | `frontend/lib/query/provider.tsx:13` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1202 | `frontend/lib/reconciliation-logic.test.ts:122` | Tautology | Delete |
| FE-1203 | `frontend/lib/reconciliation-logic.ts:7` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1204 | `frontend/lib/reconciliation-logic.ts:10` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1205 | `frontend/lib/reconciliation-logic.ts:18` | Tautology | Delete |
| FE-1206 | `frontend/lib/record-sort.ts:18` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1207 | `frontend/lib/roles.ts:1` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1208 | `frontend/lib/rule-logic.test.ts:87` | Tautology | Delete |
| FE-1209 | `frontend/lib/rule-logic.ts:9` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1210 | `frontend/lib/rule-logic.ts:15` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1211 | `frontend/lib/rule-logic.ts:38` | Tautology | Delete |
| FE-1212 | `frontend/lib/rule-logic.ts:50` | Tautology | Delete |
| FE-1213 | `frontend/lib/rule-logic.ts:54` | Tautology | Delete |
| FE-1214 | `frontend/lib/rule-logic.ts:57` | Tautology | Delete |
| FE-1215 | `frontend/lib/rule-logic.ts:65` | Tautology | Delete |
| FE-1216 | `frontend/lib/rule-logic.ts:73` | Tautology | Delete |
| FE-1217 | `frontend/lib/rule-logic.ts:81` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1218 | `frontend/lib/rule-logic.ts:101` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1219 | `frontend/lib/rule-logic.ts:104` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1220 | `frontend/lib/sentry-options.ts:1` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1221 | `frontend/lib/sentry-options.ts:18` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1222 | `frontend/lib/sentry-options.ts:21` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1223 | `frontend/lib/sentry-options.ts:28` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1224 | `frontend/lib/sentry-options.ts:44` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1225 | `frontend/lib/sentry-options.ts:55` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1226 | `frontend/lib/sentry-options.ts:80` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1227 | `frontend/lib/sentry-options.ts:103` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1228 | `frontend/lib/sources.test.ts:66` | Tautology | Delete |
| FE-1229 | `frontend/lib/sources.ts:3` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1230 | `frontend/lib/sources.ts:12` | Tautology | Delete |
| FE-1231 | `frontend/lib/sources.ts:36` | Tautology | Delete |
| FE-1232 | `frontend/lib/sources.ts:49` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1233 | `frontend/lib/sources.ts:70` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1234 | `frontend/lib/sources.ts:82` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1235 | `frontend/lib/sources.ts:87` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1236 | `frontend/lib/sources.ts:101` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1237 | `frontend/lib/sources.ts:104` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1238 | `frontend/lib/sources.ts:123` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1239 | `frontend/lib/sources.ts:135` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1240 | `frontend/lib/sources.ts:163` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1241 | `frontend/lib/use-investigation-url.ts:18` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1242 | `frontend/lib/use-investigation-url.ts:27` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1243 | `frontend/lib/utils.ts:4` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1244 | `frontend/lib/weekly-report-assessment.ts:8` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1245 | `frontend/lib/weekly-report-assessment.ts:27` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1246 | `frontend/lib/weekly-report-export.test.ts:72` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1247 | `frontend/lib/weekly-report-export.test.ts:176` | Tautology | Delete |
| FE-1248 | `frontend/lib/weekly-report-export.test.ts:177` | Tautology | Delete |
| FE-1249 | `frontend/lib/weekly-report-export.test.ts:180` | Tautology | Delete |
| FE-1250 | `frontend/lib/weekly-report-export.test.ts:182` | Tautology | Delete |
| FE-1251 | `frontend/lib/weekly-report-export.test.ts:238` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1252 | `frontend/lib/weekly-report-export.ts:112` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1253 | `frontend/lib/weekly-report-export.ts:149` | Tautology | Delete |
| FE-1254 | `frontend/lib/weekly-report-export.ts:171` | Stale | Delete |
| FE-1255 | `frontend/lib/weekly-report-export.ts:207` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1256 | `frontend/lib/work-queue.test.ts:43` | Tautology | Delete |
| FE-1257 | `frontend/lib/work-queue.ts:11` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1258 | `frontend/lib/work-queue.ts:25` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1259 | `frontend/lib/work-queue.ts:48` | Tautology | Delete |
| FE-1260 | `frontend/lib/work-queue.ts:56` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1261 | `frontend/lib/work-queue.ts:58` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1262 | `frontend/lib/work-queue.ts:62` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1263 | `frontend/lib/work-queue.ts:71` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1264 | `frontend/lib/work-queue.ts:94` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1265 | `frontend/lib/work-queue.ts:112` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1266 | `frontend/lib/work-queue.ts:125` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1267 | `frontend/lib/work-queue.ts:198` | Tautology | Delete |
| FE-1268 | `frontend/lib/work-queue.ts:236` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1269 | `frontend/lib/work-queue.ts:244` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1270 | `frontend/lib/work-queue.ts:254` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1271 | `frontend/next-env.d.ts:1` | Decision Record | Retain machine directive / generated-file notice / attribution |
| FE-1272 | `frontend/next-env.d.ts:5` | Decision Record | Retain machine directive / generated-file notice / attribution |
| FE-1273 | `frontend/next.config.ts:8` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1274 | `frontend/next.config.ts:12` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1275 | `frontend/next.config.ts:15` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1276 | `frontend/next.config.ts:17` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1277 | `frontend/next.config.ts:27` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1278 | `frontend/next.config.ts:44` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1279 | `frontend/postcss.config.mjs:1` | Decision Record | Retain machine directive / generated-file notice / attribution |
| FE-1280 | `frontend/sentry.edge.config.ts:1` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1281 | `frontend/sentry.server.config.ts:1` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1282 | `frontend/sentry.server.config.ts:24` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1283 | `frontend/tailwind.config.ts:5` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1284 | `frontend/tailwind.config.ts:24` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1285 | `frontend/tailwind.config.ts:121` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1286 | `frontend/tailwind.config.ts:123` | Tautology | Delete |
| FE-1287 | `frontend/tailwind.config.ts:124` | Tautology | Delete |
| FE-1288 | `frontend/tailwind.config.ts:125` | Tautology | Delete |
| FE-1289 | `frontend/tailwind.config.ts:129` | Tautology | Delete |
| FE-1290 | `frontend/tests/api-server.ts:6` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1291 | `frontend/tests/browser/ask-goldys.spec.ts:91` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1292 | `frontend/tests/browser/ask-goldys.spec.ts:95` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1293 | `frontend/tests/browser/audit-regressions.spec.ts:21` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1294 | `frontend/tests/browser/dashboard-editor.spec.ts:59` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1295 | `frontend/tests/browser/recipes.spec.ts:131` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1296 | `frontend/tests/browser/recipes.spec.ts:160` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1297 | `frontend/tests/browser/sales-payments.spec.ts:15` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1298 | `frontend/tests/browser/ux-trust.spec.ts:9` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1299 | `frontend/tests/browser/weekly-report.spec.ts:5` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1300 | `frontend/tests/browser/weekly-report.spec.ts:40` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1301 | `frontend/tests/navigation.tsx:5` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1302 | `frontend/tests/setup.ts:4` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1303 | `frontend/tests/setup.ts:17` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1304 | `frontend/tests/setup.ts:25` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1305 | `frontend/tests/setup.ts:41` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1306 | `frontend/app/(app)/products/page.tsx:677` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1307 | `frontend/components/connectors/lightspeed-receipt-import.tsx:35` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1308 | `frontend/components/my-work/use-work-queue.ts:78` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1309 | `frontend/components/my-work/use-work-queue.ts:87` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1310 | `frontend/components/network/graph-settings.ts:90` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1311 | `frontend/components/network/layout-cache.ts:25` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1312 | `frontend/components/states/error-state.tsx:34` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1313 | `frontend/lib/api/demo.ts:2820` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1314 | `frontend/lib/incomplete-notices.tsx:21` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1315 | `frontend/lib/incomplete-notices.tsx:30` | Decision Record | Move to ADR 0004; delete source comment |
| FE-1316 | `frontend/tailwind.config.ts:126` | Tautology | Delete |

## Filed follow-ups

- [Page all reconciliation decisions in the My work queue](https://github.com/stirlingwdonaldson/goldys/issues/311)
