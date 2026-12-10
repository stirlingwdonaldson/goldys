# Frontend decisions recovered from code comments

These existing frontend decisions are recorded during the comment audit. This is a record of current implementation intent, not new product scope; the PRD, SRS, architecture and design documents retain their authority. Original source locations refer to the audited revision before comment removal. Contract details that the type system cannot express (units, null meaning, ordering and security constraints) are included with the rationale they protect.

The browser uses the typed live/demo boundary, preserves unavailable evidence, scopes caches to identity, and keeps operational decisions explainable. UI control, graph, export, monitoring and test choices below preserve the reasons for their current shape.

The small workbook writer emits literal text and numeric cells; OOXML itself also supports formulas and charts. The removed comment incorrectly attributed the writer’s limited scope to the file format.

## `frontend/Dockerfile`

- **FE-0002 (original line 2):** # Bun compiles the app; a minimal Node image runs the standalone server. Bun is a # build-only dependency — Next.js `output: "standalone"` ships a `server.js` that # runs under Node, so the runtime image carries no Bun.
- **FE-0005 (original line 16):** # The /api rewrite targets the backend service. This is baked at # build time because Next.js resolves rewrites when the config is loaded.
- **FE-0006 (original line 21):** # Demo mode defaults OFF in the production image (NEXT_PUBLIC_* is inlined at # build time). Build with --build-arg NEXT_PUBLIC_DEMO_MODE=true for a demo image.
- **FE-0008 (original line 32):** # Sentry. All optional: with no DSN the SDK stays off, and with no auth token the build skips # source map upload. The DSN/environment/release are inlined into the browser bundle.
- **FE-0009 (original line 36):** # "true" shows Sentry's "Report a problem" button to signed-in users.
- **FE-0012 (original line 62):** # Standalone server + static assets. `public/` is empty today (see .gitkeep) but # the copy is kept so real public assets work without a Dockerfile change.

## `frontend/app/(app)/dashboard/dashboard-page.test.tsx`

- **FE-0014 (original line 45):** The KPI grid renders the single resolved value; if the page reverted to summing `listDailySales` rows, this resolved figure would not appear.

## `frontend/app/(app)/dashboard/page.tsx`

- **FE-0016 (original line 28):** Wage permissions/failures must not prevent the sales dashboard from rendering.

## `frontend/app/(app)/data-health/page.tsx`

- **FE-0017 (original line 62):** A pull runs asynchronously on the server: "Run now" returns while the run is still RUNNING. Poll quietly while any source reports "running" so the card stays disabled until the run actually finishes (whoever started it: this tab, another tab, or the schedule), then announce the outcome of runs started from this page.
- **FE-0018 (original line 145):** Every branch renders `<>{body}{syncDialog}</>` so the dialog keeps the same position in the tree: finishing a sync reloads the connector list (briefly showing the loading state), and the open dialog, with its result, must stay mounted through that.
- **FE-0020 (original line 317):** One source system. A failure states what happened and puts the fix next to it (heuristic 9); "No new data" stays neutral because it is an expected state, not a fault (docs/design/design-system.md).

## `frontend/app/(app)/error.tsx`

- **FE-0024 (original line 7):** Next.js segment error boundary for the `(app)` group. Catches errors thrown during server rendering of a page (which the client-side ScreenErrorBoundary cannot reach) and renders the same calm, retryable inline state.

## `frontend/app/(app)/flow-lab/page.tsx`

- **FE-0025 (original line 19):** The chosen diagram lives in the URL (`?d=`), so each one can be linked to and shared.

## `frontend/app/(app)/forecasting/forecast-chart.test.ts`

- **FE-0026 (original line 19):** The invariant the band depends on: stacking range on p10 reaches exactly p90.
- **FE-0028 (original line 40):** No NaN and no null-key range: a missing decile is a missing band, never a number.

## `frontend/app/(app)/forecasting/forecast-chart.ts`

- **FE-0030 (original line 6):** `null` gaps the median line (Recharts skips null y-values).
- **FE-0031 (original line 8):** `null` gaps the band baseline.
- **FE-0032 (original line 10):** `p90 − p10`, stacked on top of `p10` so the band spans exactly p10→p90; null when either decile is missing.
- **FE-0033 (original line 14):** Recharts stacks same-`stackId` areas cumulatively, so drawing a `p90` area on top of a `p10` baseline would cover p10→p10+p90 (twice the true band). We instead stack the band's *width* (`p90 − p10`) on the transparent `p10` baseline: p10 + (p90 − p10) = p90 exactly.

## `frontend/app/(app)/forecasting/forecasting-page.test.tsx`

- **FE-0036 (original line 121):** The screen renders the fixed revenue target once the metric list has loaded; await it before driving the run flow. The tab bar renders immediately.
- **FE-0046 (original line 212):** Radix Tabs activate on mouse-down, not click.

## `frontend/app/(app)/forecasting/page.tsx`

- **FE-0050 (original line 47):** Fixed forecasting configuration: predict net revenue from the demand signals a pub knows ahead of time. The target and the model's covariate set are intentionally not user-editable — the runtime trains on a fixed internal set (`net`, `booked_covers`, `bookings`, `food`, `bev`), so every run uses the same, sensible model.
- **FE-0052 (original line 69):** The external-driver chips for one forecast day: the booked covers on the book, public-holiday flags (with the holiday's name), school/university terms, and the forecast weather. Only drivers actually present are shown; a day with no drivers renders no chips.

## `frontend/app/(app)/invoices/[invoiceNumber]/page.tsx`

- **FE-0060 (original line 17):** One invoice on its own page: summary, flags and lines on the left, the PDF alongside on wide screens so lines can be checked against the supplier's document. Reached from the list's slide-over ("Expand") or a copied link.

## `frontend/app/(app)/invoices/invoices-page.test.tsx`

- **FE-0063 (original line 142):** "BEEF MINCE" repeats the product name, so only CB-1 is shown as a code.

## `frontend/app/(app)/invoices/page.tsx`

- **FE-0064 (original line 34):** One line per row: long supplier names truncate (full name on hover) instead of wrapping.
- **FE-0066 (original line 114):** The open invoice lives in the URL (?invoice=…) so Back closes it and the link is shareable.
- **FE-0067 (original line 116):** Whether *we* pushed the open-invoice history entry; if so, closing pops it so Back stays meaningful.
- **FE-0068 (original line 135):** Already open: switch in place rather than stacking history entries.

## `frontend/app/(app)/layout.tsx`

- **FE-0069 (original line 11):** shadcn's sidebar persists its collapsed state in this cookie; reading it here renders the right width on first paint instead of flashing open.

## `frontend/app/(app)/my-work/page.tsx`

- **FE-0071 (original line 18):** The work list opens on 25 items, unlike the 10 most tables default to.
- **FE-0072 (original line 21):** One queue for everything that needs a person: figures sources disagree on, failing data feeds, invoice mismatches and rule changes that didn't apply. Each row links to the page where it's resolved, so this page never duplicates those workflows.

## `frontend/app/(app)/products/page.tsx`

- **FE-0075 (original line 56):** The select-then-action move control. An empty selection means "no category": that drops the product back to the classifier's suggestion rather than inventing a category for it.
- **FE-0077 (original line 153):** Keyed so drilling into another category resets the name draft.
- **FE-0078 (original line 299):** Group first (flat/unassigned last), then category, then product, so the two-level group → category structure is visible in the queue.
- **FE-0080 (original line 479):** The latest run's status and any failure reason, shown in the Pipeline tab so a run that fails in the background is not invisible (its message is recorded in `classification_run.error_message`).
- **FE-0082 (original line 551):** All four datasets are read once, because the pipeline flow summarises all of them and every curation write re-reads them together.
- **FE-0088 (original line 750):** The latest run is resolved once so both the always-visible status line and the trigger's running state agree. `activeRun` (the just-submitted run) wins over the list's newest entry.

## `frontend/app/(app)/products/products-page.test.tsx`

- **FE-0089 (original line 35):** The read side routes by invoking the fetcher, not by matching its source text. Each method returns its own dataset's sentinel, read at call time from `store` (which is the object the tests mutate — `Object.assign` returns it), so a renamed method throws, and a wrong-but-existing method returns the wrong dataset's sentinel: both fail loudly below.
- **FE-0090 (original line 54):** No `String(fetcher)` substring here: the fetcher itself does the routing, so a misrouted fetch cannot silently resolve to `null` → `[]`.
- **FE-0091 (original line 63):** The taxonomy tree renders React Flow, which reads the router on mount.
- **FE-0092 (original line 67):** Distinct sentinel fixtures, one per Api method. Each carries a marker (a category name or product key) that exists only in its own dataset, so the tests assert that the right dataset reached the right view rather than degrading to an empty state.
- **FE-0095 (original line 157):** Sentinels unique to the taxonomy dataset must reach the tree: a fetch misrouted to any other dataset would leave these names absent and this assertion would throw.
- **FE-0096 (original line 163):** A null-group category is a root: it shares the group nodes' column, and its grouped siblings sit one level to the right.
- **FE-0098 (original line 175):** The pill lives in the assignment table; the stat card labels the same queue.
- **FE-0099 (original line 181):** Only the taxonomy is empty here; the other datasets keep their sentinels, so the empty state comes from the taxonomy itself rather than a wholesale absence of data.
- **FE-0101 (original line 202):** Radix Tabs activate on mouse-down, not click.
- **FE-0103 (original line 262):** The status line is always visible, not gated behind the Pipeline tab, so a run that is submitted from any tab still reports its outcome.

## `frontend/app/(app)/reconciliation/page.tsx`

- **FE-0104 (original line 35):** All view state lives in the URL (tab, filter, search, open record), so Back closes the sheet instead of leaving the page, and any view can be bookmarked or shared (heuristics 3 and 7).
- **FE-0105 (original line 66):** Whether *we* pushed the open-record entry; if so, closing pops it so Back stays meaningful.
- **FE-0106 (original line 231):** History is one click away rather than always rendered under the queue (heuristic 8).

## `frontend/app/(app)/reviews/page.tsx`

- **FE-0109 (original line 24):** Reviews analytics: one shared filter bar drives six views. The date range feeds every aggregate endpoint; source/sentiment/aspect/search additionally scope the review explorer's list (the only endpoint that accepts those filters).

## `frontend/app/(app)/reviews/reviews-page.test.tsx`

- **FE-0112 (original line 13):** The reviews page fetches six datasets through `useApiData`, which reads the Api from `useApi`. Mock the Api at the source (like the forecasting page test) so the real hook runs and each view settles against the fixtures below.

## `frontend/app/(app)/sales-detail/sales-detail-page.test.tsx`

- **FE-0116 (original line 5):** The real tabs fetch through the Api context; this page test only covers the shell.
- **FE-0117 (original line 18):** The lineage and sale-summary views fetch through the Api context; this page test only covers the shell, so they stand in as inert leaves.
- **FE-0118 (original line 53):** Radix Tabs activate on mouse-down, not click.

## `frontend/app/(app)/sales/page.tsx`

- **FE-0119 (original line 44):** The trend must render the reconciled/resolved daily totals, never a client-side sum of competing per-source rows (audit finding F01). The per-source table below stays for source comparison and pages on the server.

## `frontend/app/(app)/sales/sales-page.test.tsx`

- **FE-0120 (original line 9):** Two sources share a date; summing them would double-count to $20,000. The resolved trend must instead show the reconciled $12,000 (audit F01).
- **FE-0121 (original line 38):** Surface the resolved points as text so the test can assert the reconciled value flows through and the per-source sum does not.

## `frontend/app/(app)/weekly-report/report-details.tsx`

- **FE-0122 (original line 41):** An open source-note popover owns Escape; keep the report panel behind it.

## `frontend/app/(app)/weekly-report/use-report-panel.ts`

- **FE-0124 (original line 6):** Keep the selected week and report scope when a detail panel is shared or replayed.

## `frontend/app/global-error.tsx`

- **FE-0125 (original line 7):** Last-resort boundary for errors in the root layout itself, which the `(app)` segment boundary cannot catch. It replaces the whole document, so it renders its own <html>/<body>.

## `frontend/app/globals.css`

- **FE-0126 (original line 5):** Goldy's visual direction (docs/design/ui-direction.md). Variable names and the HSL-triplet format stay shadcn's, so every shadcn component restyles from these values without per-component edits. Light mode only during Phase 1.
- **FE-0129 (original line 20):** Goldy's gold: the one main action per screen
- **FE-0130 (original line 28):** genuine system failures only, never conflicts
- **FE-0131 (original line 36):** Charts follow the status convention: green is good/healthy, red is bad/failed. Never ink-black series. Further series fall back to source hues.
- **FE-0132 (original line 44):** Semantic status. Tinted "soft" backgrounds pair with the solid hue as text.
- **FE-0133 (original line 47):** expected, resolvable disagreement; orange so it never reads as the gold brand
- **FE-0134 (original line 54):** Source identity. Used for source tiles and chart series only, never to encode state.
- **FE-0136 (original line 90):** Dendrogram nodes are SVG <g> elements with tabindex; give keyboard focus a visible ring (Tailwind's ring utilities don't render on SVG groups, so this is hand-written).
- **FE-0137 (original line 97):** Tables keep values on one line; their containers provide horizontal scrolling.

## `frontend/app/monitoring/route.ts`

- **FE-0139 (original line 1):** Same-origin relay for browser Sentry events (the SDK's `tunnel: "/monitoring"`). Why: the self-hosted Sentry is served over plain HTTP, and an HTTPS page cannot POST to an http:// URL (mixed content). The browser posts here instead and this server forwards it. Next's built-in `tunnelRoute` only supports sentry.io, so this is the documented manual tunnel. Not an open proxy: only envelopes addressed to this deployment's own DSN (same host, project and public key) are forwarded, with a size cap.
- **FE-0140 (original line 29):** Monitoring off for this deployment: accept and drop, so the browser never retries or errors.
- **FE-0142 (original line 55):** Default to the DSN's own host; SENTRY_TUNNEL_TARGET can point at the LAN address instead (e.g. http://192.168.4.41:9000) to skip the round trip through Cloudflare.
- **FE-0143 (original line 67):** Authenticate explicitly with the DSN's public key. Relying on Relay to read the DSN out of the envelope header alone was rejected (403) by the self-hosted instance.
- **FE-0144 (original line 72):** Pass Sentry's own (non-sensitive) reason through, and mark the response as upstream so a 403 from Sentry can be told apart from this route's own DSN-mismatch 403.
- **FE-0145 (original line 79):** Sentry unreachable: losing a monitoring event must never surface as an app error.

## `frontend/components/app-shell/app-header.tsx`

- **FE-0146 (original line 26):** Where am I: section › page, using the same names as the sidebar (heuristics 1 and 6).

## `frontend/components/app-shell/app-shell.tsx`

- **FE-0148 (original line 16):** Sidebar expanded/collapsed state from the `sidebar_state` cookie, read on the server.
- **FE-0150 (original line 35):** Keying the boundary on the path remounts it per route, so a render error on one screen clears when the user navigates to another.

## `frontend/components/app-shell/app-sidebar.tsx`

- **FE-0151 (original line 51):** setOpen changes identity whenever `open` changes; read it through a ref so the listener below only fires on real breakpoint crossings, not on manual toggles.
- **FE-0152 (original line 56):** Between tablet and laptop widths the full sidebar squeezes the page, so it collapses to icons when the window narrows past 1024px, and re-expands on widening only if it was this code (not the person) that collapsed it. It can always be toggled by hand (header button, rail, or ⌘B).
- **FE-0153 (original line 69):** setOpen persists to the sidebar_state cookie; keep the person's saved preference ("expanded") so a later wide-window load isn't collapsed.
- **FE-0154 (original line 82):** Live status next to the nav items it concerns, visible from any page (heuristic 1).

## `frontend/components/app-shell/auth-gate.test.tsx`

- **FE-0157 (original line 57):** even a demo build gates on a real 401
- **FE-0158 (original line 132):** DOM visibility can precede the provider's passive effect. Dispatch exactly once after subscription, rather than losing the event or retrying it until it works. React Query also subscribes to visibility; only the session checker uses the same callback for both events, so an unrelated listener cannot satisfy this barrier.

## `frontend/components/app-shell/auth-gate.tsx`

- **FE-0159 (original line 10):** Renders the app only for a signed-in user. Nothing behind the shell (sidebar, data, Ask Goldy's) mounts until `/api/me` confirms a session, so a signed-out visitor never sees the app. - signed out (401): sent to the login page, which returns them here afterwards; - forced password change: sent to /change-password until the backend clears the flag; - backend unreachable or erroring: a full-screen error with a retry, not the app. The one exception is a demo build (`NEXT_PUBLIC_DEMO_MODE` not "false"), where running on fixtures with no backend at all is the point; a 401 from a real backend still gates even there.

## `frontend/components/app-shell/command-palette.tsx`

- **FE-0161 (original line 31):** ⌘K / Ctrl+K jumps to any page or action without the mouse (heuristic 7). Pages come from the shared nav model, so the palette never drifts from the sidebar.

## `frontend/components/app-shell/current-user-provider.tsx`

- **FE-0162 (original line 30):** Standalone demo/fixture providers may mount without the authenticated app shell.
- **FE-0163 (original line 41):** Keep an open app in sync with session loss without polling away the idle timeout.
- **FE-0164 (original line 53):** Check returning tabs without hiding the app or extending idle sessions by polling.
- **FE-0165 (original line 95):** A prior identity must not grant presentation privileges during verification.

## `frontend/components/app-shell/freshness-chip.tsx`

- **FE-0166 (original line 10):** Collection activity is separate from the age and completeness of business evidence.

## `frontend/components/app-shell/shell-status.tsx`

- **FE-0167 (original line 8):** App-wide status shown in the chrome on every page (heuristic 1): how many figures need a decision, and whether every source is delivering. Fetched once by the shell and refreshed when the window regains focus.
- **FE-0168 (original line 37):** Permission errors or outages leave these null; the chrome then shows nothing rather than a misleading zero.
- **FE-0169 (original line 50):** A source counts as failing when its latest run failed outright.

## `frontend/components/app-shell/user-menu.tsx`

- **FE-0170 (original line 26):** Collapsed (icon) mode shows only the avatar and an icon-only sign-out, so the two stay aligned with the icon buttons above them and no text hangs outside the rail.

## `frontend/components/ask-goldys/answer-block.test.tsx`

- **FE-0172 (original line 103):** PermissionDenied renders both a heading and the message; assert the unique message text.
- **FE-0176 (original line 287):** The worst trust (CONFLICTED + stale) wins, not the verified metric.

## `frontend/components/ask-goldys/answer-block.tsx`

- **FE-0179 (original line 54):** Trust states ordered strongest to weakest; a higher rank is worse (mirrors backend enum ordinal).
- **FE-0180 (original line 65):** Worst-first freshness ranking: SOURCE_FAILURE > STALE > UNKNOWN > FRESH (mirrors backend).
- **FE-0181 (original line 73):** Collapses a trace entry's per-metric trust into a single worst-case summary. A tool result must not report "verified" while any of its metrics is stale or conflicted, so the state is the least-trusted {@link TrustState} and the freshness the worst {@link FreshnessState}; the provenance fields come from the first entry attaining the worst state (mirrors the backend `aggregateTrust`). A single metric keeps its trust unchanged.
- **FE-0182 (original line 107):** Full qualifications remain available without interrupting the answer.
- **FE-0184 (original line 245):** A non-null representative value tells TrustIndicator to show freshness ("stale", "source failed", "updated X ago") rather than a missing reason.

## `frontend/components/ask-goldys/answer-text.tsx`

- **FE-0185 (original line 17):** Preserve the workspace citation policy: no remote media or arbitrary navigation.
- **FE-0186 (original line 45):** The full original response is retained; the preview never reparses a cut Markdown fragment.

## `frontend/components/ask-goldys/ask-goldys-link.tsx`

- **FE-0187 (original line 16):** Preserve links saved before Ask Goldy's moved out of the drawer.

## `frontend/components/ask-goldys/stream.ts`

- **FE-0189 (original line 22):** The CSRF token Spring stores in a cookie, read back into the X-XSRF-TOKEN header.
- **FE-0190 (original line 57):** POST a single user turn to the chat endpoint and stream the SSE response. The backend owns the thread and conversation history (server-authoritative), so the client only sends `threadId` and the new `message` — never the assistant messages or a full history array. Native `fetch` + `ReadableStream` (not `EventSource`, which cannot POST).

## `frontend/components/ask-goldys/types.ts`

- **FE-0191 (original line 12):** Where a metric result came from. Mirrors the backend's `MetricProvenance` record: the metric id, its catalogue definition version, the exact range/grain it was evaluated at, the source domain, the freshness of the source data, the periods that had no resolved data, and the calculation version.
- **FE-0192 (original line 27):** Trust + freshness summary for the metric; null when the backend did not attach one.
- **FE-0193 (original line 31):** A validated-but-not-persisted dashboard proposal attached to an answer. It carries only the fields a user confirms before saving: title, description, filters and widgets. The id, visibility, created-by and revision metadata are assigned by `saveDashboard` on confirm.
- **FE-0195 (original line 60):** One locally rendered exchange; the server still owns the conversation history.

## `frontend/components/ask-goldys/use-ask-goldys.test.ts`

- **FE-0196 (original line 38):** Server-authoritative: streamChat receives (threadId, message, handlers) — never the assistant text or a history array.

## `frontend/components/ask-goldys/use-ask-goldys.ts`

- **FE-0197 (original line 10):** Retains every exchange, including its widgets and qualifications, across follow-up questions.
- **FE-0198 (original line 29):** Only the thread ID and new question go to the server, never client history.
- **FE-0199 (original line 57):** External thread deletion can abort this stream without resetting this hook.
- **FE-0200 (original line 70):** Retain the text-only view for callers that need it; presentation uses complete turns.

## `frontend/components/auth/auth-feedback.tsx`

- **FE-0201 (original line 3):** Shared auth feedback keeps unrecognized exceptions out of user-facing copy.

## `frontend/components/classification/category-colours.ts`

- **FE-0202 (original line 3):** A product with no category yet reads as "nothing here" rather than as a category of its own, so it stays out of the series palette.
- **FE-0203 (original line 9):** A stable colour per category id: the same id always lands on the same series hue, so a category keeps its colour across the scatter, the tree and a reload. Category ids are opaque strings, so the hash is derived from their characters only — no locale, no random seed, no call ordering. The series palette is deliberately small (four hues; see `widgets/chart-style.ts`), so a taxonomy wider than four categories reuses hues. Names, not colour, carry identity: the tooltip, legend and table all spell the category out.

## `frontend/components/classification/classification-preview.tsx`

- **FE-0204 (original line 24):** Load potentially large evidence only when the reviewer asks to see it.

## `frontend/components/classification/dendrogram-layout.ts`

- **FE-0207 (original line 3):** How a node reads at a glance. This is the dendrogram's own vocabulary, kept separate from the shared `FlowTone` because the meanings differ: "settled" = every leaf already sits in one shared category, "mixed" = the leaves disagree (or some are unassigned) so a decision is needed, "missing" = nothing has been assigned yet.
- **FE-0208 (original line 16):** Authoritative leaf count from the run (shown in the action bar).
- **FE-0209 (original line 19):** Centre of the node along the leaf axis, px.
- **FE-0210 (original line 21):** Centre of the node along the distance axis, px (smaller = higher up = later merge).
- **FE-0211 (original line 24):** The single category every leaf shares; null when the node is mixed or missing.
- **FE-0214 (original line 41):** The distance axis spans this many px (between `topPad` and `leafY`).
- **FE-0215 (original line 43):** y of the leaf row: the bottom baseline where every leaf sits.
- **FE-0217 (original line 47):** Horizontal slot per leaf, px.
- **FE-0218 (original line 54):** Room below the leaf row for the -45° product labels.
- **FE-0219 (original line 57):** Cap the per-leaf slot so a handful of products doesn't stretch into an airy, wide tree.
- **FE-0220 (original line 61):** A product with no category yet reads as "nothing here", so it stays out of the status palette.
- **FE-0221 (original line 70):** Leaves whose status is ASSIGNED (so the cluster is genuinely settled).
- **FE-0222 (original line 72):** Leaves with no category yet.
- **FE-0223 (original line 79):** A leaf counts as settled only when it is ASSIGNED, not merely when a category id is present.
- **FE-0224 (original line 84):** Pure geometry for the clustering dendrogram: leaves sit in a row along the bottom in input order, each internal node is centred over its children and raised above the leaf row by its merge height on a linear distance axis (the root sits highest). Tone is derived from the assignment queue. Deterministic; no physics, no measurement, no React.
- **FE-0225 (original line 135):** Post-order over the parent→child structure: a node's x and tone follow from its leaves, so children must be resolved before parents. A visited guard keeps a malformed cycle from looping.
- **FE-0226 (original line 142):** A parent link pointing at a node absent from the input: treat as an empty, quiet leaf.

## `frontend/components/classification/dendrogram-view.test.tsx`

- **FE-0229 (original line 41):** The internal merge node is a keyboard-reachable button named by its leaf count.

## `frontend/components/classification/dendrogram-view.tsx`

- **FE-0235 (original line 30):** The one category covering those leaves; null when they are uncategorised or disagree.
- **FE-0238 (original line 36):** Mean confidence across the leaves that have one; null when none does.
- **FE-0241 (original line 67):** Mean confidence across the leaves that have one; null when none does.
- **FE-0243 (original line 86):** One category across every leaf names the cluster; disagreement or none leaves it null.
- **FE-0245 (original line 107):** Tone → colour. Problems draw the eye; a settled node reads as quiet ink, never a loud green.
- **FE-0246 (original line 124):** The select-then-action bar: what the selected cluster covers, and the curation it offers. Rename replaces the shared category's name; Merge puts every product below the node into one category; Split drops those products' manual overrides.
- **FE-0247 (original line 185):** Only a cluster that already maps to one category has a name to change.
- **FE-0249 (original line 291):** Generous invisible hit target so a small dot is easy to click.
- **FE-0250 (original line 305):** Measures the container so a small tree stretches to fill it while a wide one scrolls.
- **FE-0251 (original line 322):** The agglomerative dendrogram for the latest clustering run: leaves in a row along the bottom, merges raised by their merge height on the distance axis. Selecting a node says which cluster it covers and offers curation of that cluster. A proper dendrogram, not a node graph: the vertical axis is the merge distance, edges are undirected elbows, and only problems get colour.
- **FE-0252 (original line 339):** One legend entry per assigned category, so the colours carry a name.

## `frontend/components/classification/embedding-scatter.tsx`

- **FE-0256 (original line 26):** One series per category, so each keeps its own colour and legend entry. Products with no category yet form a series of their own at the end, in the "no data" grey.
- **FE-0257 (original line 56):** A scatter point. The `<title>` answers "what is this dot?" for every user agent; Recharts' tooltip renders the same answer on top, with the category name.
- **FE-0258 (original line 68):** Unassigned products are the ones a curator has to look at, so they read quieter.
- **FE-0259 (original line 110):** The 2-D projection of the product embeddings, coloured by category: the picture behind the latest clustering run. Selecting a point reports that product, so the page can offer to move it.
- **FE-0260 (original line 177):** The colours carry no meaning on their own, so every series is named and counted.

## `frontend/components/classification/pipeline-flow.tsx`

- **FE-0264 (original line 50):** products → embed → cluster → curate → assign → report, each stage carrying the count and tone it can report. A stage with nothing to show yet is `missing` (dashed, "no data"), and the assignment stage escalates to `warn` while products wait for review: the tone vocabulary is the design system's, not a bespoke one.
- **FE-0265 (original line 126):** An edge takes the tone of the stage it points at, so the stage with nothing to show yet is the one with a dashed arrow leading into it.
- **FE-0269 (original line 170):** Six stages at the standard gap overflow a wide canvas; tighter columns stay legible.

## `frontend/components/classification/suggestions-panel.tsx`

- **FE-0271 (original line 69):** Empty string clears the group; null (omitted) leaves it unchanged.

## `frontend/components/classification/taxonomy-tree.tsx`

- **FE-0273 (original line 17):** A category leaf. `grouped` distinguishes a curated category from a flat (null-group) one.
- **FE-0274 (original line 26):** A category inside a group has been curated; a flat one is still unattached. An empty category holds no products yet, which is "no data", not "bad".
- **FE-0275 (original line 43):** A group is a level above its categories: the bold border reads as a header.
- **FE-0276 (original line 50):** The taxonomy as a tree: categories with a null `groupName` are roots at the top level, grouped categories sit under a group node. A group takes its place in root order from its first category, so the picture follows the API's ordering rather than reshuffling.
- **FE-0277 (original line 78):** The curated taxonomy, drawn left-to-right: flat categories beside the groups, categories following their group. Clicking a category drills into it (the page shows that category's products).

## `frontend/components/connectors/connector-status-badge.tsx`

- **FE-0278 (original line 14):** "No new data" stays neutral and "Failed" stays red: an expected quiet period must never look like a system fault (docs/design/design-system.md).

## `frontend/components/connectors/opentable-sync-dialog.tsx`

- **FE-0280 (original line 26):** Keys sent as key events; everything printable goes as text. Mirrors the server allow-list.
- **FE-0281 (original line 43):** Maps a pointer position on the displayed frame to the remote page's CSS pixels.
- **FE-0282 (original line 58):** CDP modifier bitmask: Alt=1, Ctrl=2, Meta=4, Shift=8.
- **FE-0283 (original line 63):** What a keydown should become: a key event, typed text, or nothing (shortcuts stay local).
- **FE-0284 (original line 79):** Sync OpenTable: shows the VM's browser at the GuestCenter login, relays the owner's clicks and typing to it, and closes the loop once the backend detects the sign-in and starts the sync run. Nothing typed here is logged or stored; it goes straight to the remote browser.
- **FE-0286 (original line 104):** The previous state seen on the stream: onSynced fires only on an observed SYNCING → DONE/FAILED transition, not when reopening the dialog replays an earlier sync's final state.
- **FE-0287 (original line 107):** Held in a ref so a new callback identity from the parent never reopens the stream.
- **FE-0289 (original line 155):** Fire-and-forget: a dropped keystroke is better than blocking typing on a round trip.
- **FE-0290 (original line 161):** Wheel needs a non-passive listener to stop the dialog scrolling instead.
- **FE-0291 (original line 179):** Focus the view so typing goes to the remote page straight away.
- **FE-0292 (original line 190):** Leaving mid-sign-in ends the view; once syncing, the run carries on without us.
- **FE-0293 (original line 219):** Let paste/copy shortcuts work locally (paste is relayed below).

## `frontend/components/conversations/conversations-screen.tsx`

- **FE-0298 (original line 39):** Newest first (the backend already returns this order; sorted defensively).
- **FE-0299 (original line 44):** The Ask Goldy's conversation history: a list of threads (title, last-updated, preview) with open/rename/delete, and a transcript view once a thread is opened. Takes an explicit `api` so tests can inject a stub; the page passes the demo/live singleton.

## `frontend/components/dashboard/attention-panel.tsx`

- **FE-0304 (original line 16):** Queue items already filtered to the person's focus; null while loading or unavailable.
- **FE-0305 (original line 19):** Fallback when the queue can't be read: the dashboard summary's open-conflict count.
- **FE-0306 (original line 24):** Home's first block: the few things that most need this person, with a way into the full queue. When the queue can't be read it falls back to the original decision band, so Home never loses its one live signal.

## `frontend/components/dashboard/business-kpi-grid.tsx`

- **FE-0307 (original line 12):** Current user's seniority; gates the Owner-only labour tile.
- **FE-0308 (original line 14):** The latest resolved daily-sales total, or null when there is no data yet. When present but with a null `total`, the latest date is still unresolved and needs a decision.
- **FE-0309 (original line 19):** Recent resolved daily totals, for the Sales tile's sparkline and week-on-week delta.
- **FE-0310 (original line 21):** Today's resolved reservation figures (nulls when OpenTable has no data yet).
- **FE-0311 (original line 23):** Food-cost over the trailing window (nulls when inventory has no data yet).
- **FE-0312 (original line 25):** The recent top sellers, used for the top-seller tile.
- **FE-0313 (original line 32):** Definition from docs/metrics/catalog.md (`sales.net`).
- **FE-0314 (original line 36):** Compares the latest day against the same weekday a week earlier, when both are resolved. Pubs trade very differently across the week, so day-on-day would mislead.
- **FE-0315 (original line 56):** The dashboard's five business KPI tiles. The Sales tile shows the latest resolved daily total once data lands; the rest show resolved figures once their reporting data lands, or a placeholder until then. Wages use the separately authorised Tanda summary.
- **FE-0316 (original line 99):** Missing receipts and unresolved amounts both remain unavailable, never zero.

## `frontend/components/dashboard/focus-shortcuts.tsx`

- **FE-0317 (original line 23):** The pages each perspective reaches for first. Owners and GMs look at trends and decisions; the venue manager at this week's trading; the kitchen at cost; front of house at bookings and the till. Access is still enforced on each page.

## `frontend/components/dashboard/labour-card.tsx`

- **FE-0318 (original line 14):** Reuses the authorised wage metric; never invents a labour percentage from unmatched totals.

## `frontend/components/dashboard/needs-decision-band.tsx`

- **FE-0319 (original line 12):** The dashboard's one live signal: how many numbers still need a decision. When there is work, it carries the screen's single gold action.

## `frontend/components/dashboard/product-ranking-explorer.tsx`

- **FE-0321 (original line 20):** Owner/manager history review: source population and basis stay visible beside every result.

## `frontend/components/dashboard/weekday-comparison.test.ts`

- **FE-0324 (original line 5):** Distinct adjacent-day revenue catches the Melbourne midnight-to-UTC regression.

## `frontend/components/dashboards/dashboard-blocks.tsx`

- **FE-0325 (original line 30):** Shared block canvas for editing and viewing; text is always rendered as plain text.
- **FE-0326 (original line 75):** Keyboard-searchable block library backed by the server's existing template catalogue.

## `frontend/components/dashboards/dashboard-card.tsx`

- **FE-0330 (original line 30):** One library entry: title, description, creator, last-updated, pinned state and a visibility badge, with a pin toggle. Fields absent from the live list summary degrade gracefully.

## `frontend/components/dashboards/dashboard-editor.test.tsx`

- **FE-0332 (original line 189):** The dialog must actually appear (the regression was that it was never mounted here).

## `frontend/components/dashboards/dashboard-editor.tsx`

- **FE-0333 (original line 67):** A fresh, locally unique widget id (duplicated widgets must not share ids).
- **FE-0336 (original line 114):** The dashboard editor: a form over the persisted {@link DashboardDocument} (title/description/ filters/visibility), a widget list with add/remove/duplicate/reorder/resize, a live render preview with per-widget permission placeholders, and a revisions panel with restore. Saving routes through `updateDashboard`; the preview re-runs `renderDashboard`.

## `frontend/components/dashboards/dashboard-writes.ts`

- **FE-0337 (original line 4):** A successful dashboard write updates every cached view, regardless of its initiating screen.
- **FE-0338 (original line 7):** Invalidation alone reuses a pending initial request when no data is cached yet. Cancel all affected reads so a pre-write response cannot become the refreshed result.
- **FE-0339 (original line 19):** Revision history is loaded on demand, so mark even disabled queries stale.

## `frontend/components/dashboards/dashboards-page-view.tsx`

- **FE-0341 (original line 34):** The dashboards library: pinned-first cards with a pin toggle, a "New from template" flow, and the editor once a dashboard is opened. Takes an explicit `api` so tests can inject a stub; the page passes the demo/live singleton.

## `frontend/components/data-display/data-qualifications.tsx`

- **FE-0342 (original line 13):** Recognise the producer's coverage notices individually; unknown interpretation warnings stay visible.
- **FE-0343 (original line 15):** PeriodMetricReader prefixes evidence with its catalogue metric ID.
- **FE-0344 (original line 19):** Preserve the consequence inline; supporting detail belongs in the local information control.
- **FE-0345 (original line 37):** Only the affected value/result belongs here; unaffected information stays outside.

## `frontend/components/data-display/information-hint.tsx`

- **FE-0346 (original line 9):** Local explanation, reachable by pointer, keyboard and touch. Material status stays outside.

## `frontend/components/data-display/sparkline.tsx`

- **FE-0347 (original line 1):** A tiny trend line for KPI tiles. Nulls (unresolved days) break the line rather than being drawn as zero, so a gap reads as "unknown", never as "nothing sold".

## `frontend/components/data-display/stat-card.tsx`

- **FE-0350 (original line 14):** Whether the change is good for the venue. Colour follows meaning, not arrow direction: labour % going down is green (heuristic 2).
- **FE-0351 (original line 26):** Metric definition, shown in a hover card behind a "?" (heuristic 10).
- **FE-0352 (original line 30):** Source and trust information, pinned to the bottom of the tile.
- **FE-0353 (original line 32):** Keep qualification controls inside the tile while withholding incomplete observations.

## `frontend/components/data-explorer/generic-table.tsx`

- **FE-0354 (original line 9):** Renders generic {@link GenericRow}s as a shadcn data table. Columns are the union of keys across all rows so a column that happens to be null in the first row is not hidden when later rows carry it. The server orders the entire authorised dataset before paging.

## `frontend/components/data-table/columns.tsx`

- **FE-0355 (original line 11):** Column factories for the recurring column types, so every table formats dates, money and sources the same way (heuristic 4). Each factory sorts on the raw value and only formats for display.
- **FE-0356 (original line 17):** An ISO date column: sorts on YYYY-MM-DD, shows "Sun 5 Oct".

## `frontend/components/data-table/data-table.tsx`

- **FE-0362 (original line 49):** Keep list position across client navigation without persisting user data to disk.
- **FE-0363 (original line 53):** Retain this list's sort, filters, visible columns and page across client navigation.
- **FE-0364 (original line 57):** Column id the toolbar's text filter applies to. Omit to hide the filter input.
- **FE-0365 (original line 60):** Initial client-side page size (people can change it from the rows-per-page menu). `false` renders every row, for callers that page on the server with their own `TablePagination`.
- **FE-0368 (original line 76):** Stable row id; defaults to TanStack's index-based id.
- **FE-0369 (original line 78):** When set, body rows become clickable and call this with the row's data.
- **FE-0370 (original line 80):** Highlight (aria-selected) rows for which this returns true.
- **FE-0371 (original line 82):** Called with the visible rows in display order (after sorting and filtering) whenever that order changes, e.g. so a detail view can step to the previous/next row.
- **FE-0372 (original line 87):** When provided, renders a trailing "…" action menu per row (the shadcn data-table's row actions). Return the menu items for a given row.
- **FE-0375 (original line 98):** The shadcn "data table" pattern: a TanStack Table instance rendered with the shadcn `Table` primitives, plus a toolbar (text filter + column visibility) and pagination. Columns opt into sorting by using {@link DataTableColumnHeader} as their header.
- **FE-0378 (original line 237):** Report the order only when the sequence of row ids changes, not on every render.
- **FE-0382 (original line 380):** Per-column display hints carried on `columnDef.meta`. `title` names the column in the visibility menu; `align: "right"` right-aligns numeric columns in header and body.
- **FE-0383 (original line 401):** TanStack reverses descending comparisons, so compensate for fixed null/identity order.

## `frontend/components/data-table/table-pagination.tsx`

- **FE-0385 (original line 11):** Tables open on a short page; people widen it with the rows-per-page menu.
- **FE-0386 (original line 15):** Zero-based page index.
- **FE-0388 (original line 21):** Called with the new size; callers return to the first page.
- **FE-0389 (original line 26):** The one pagination bar every table uses, whether it pages on the client or the server: rows per page, "1–10 of 240", and first/previous/next/last. Hidden while everything fits on one page at the smallest size, since there is nothing to page or shrink then.
- **FE-0390 (original line 33):** A caller-chosen size outside the standard list still needs to show in the menu.
- **FE-0391 (original line 96):** Page/size state for a server-paged table. `resetKey` is anything that starts a new result set (a filter, a date range): when it changes the table returns to the first page, otherwise the old page index could point past the new total.
- **FE-0392 (original line 114):** Client-side paging over an in-memory list, for plain tables outside {@link DataTable}.
- **FE-0393 (original line 122):** Clamp rather than trust the stored index: the list can shrink under it.

## `frontend/components/feedback/toast.tsx`

- **FE-0395 (original line 28):** Thin wrapper over Sonner that keeps the app's `useToast()` call sites stable. Sonner owns its own store, so the hook needs no context.

## `frontend/components/flow-lab/diagrams.ts`

- **FE-0396 (original line 55):** The Flow lab: concept diagrams for where node graphs earn their place in Goldy's (dependencies, conditional processes, lineage). Every figure here is illustrative design data, not venue data; the live graphs (Data health pipeline, provenance, invoice graph) are linked from the diagrams they prototype.

## `frontend/components/flow-lab/flow-lab-view.tsx`

- **FE-0404 (original line 44):** Picker and prev/next on top; the canvas gets the full width so wide graphs stay legible.
- **FE-0405 (original line 74):** Keyed so the canvas and inspector reset cleanly when the diagram changes.
- **FE-0406 (original line 82):** Orientation is chosen per diagram for the typical desktop canvas size.

## `frontend/components/flow/column-heading.tsx`

- **FE-0407 (original line 8):** A quiet, centred label drawn above a column of nodes. Non-interactive: the canvas marks these nodes undraggable/unselectable, so this is purely presentational.

## `frontend/components/flow/flow-canvas.tsx`

- **FE-0408 (original line 33):** Decides what a node click does: a node with a `drill` id and an `onDrill` handler drills in; otherwise a node with an `href` navigates. Extracted so the precedence is unit-testable without rendering ReactFlow.
- **FE-0409 (original line 52):** Nodes and edges already positioned by one of the `layout.ts` tree layouts (`layoutColumns`, `layoutTree`). Their absolute coordinates are used as-is, so `fitView` frames the picture.
- **FE-0411 (original line 66):** Logical column graph, laid out with `layoutColumns`. Omit when `laidOut` is given.
- **FE-0412 (original line 68):** Accessible name for the canvas region; the graph itself is decorative to screen readers.
- **FE-0413 (original line 71):** Large folder trees need a wider zoom range than small workflow diagrams.
- **FE-0414 (original line 73):** When set, clicking a node with `data.drill` calls this instead of navigating.
- **FE-0415 (original line 75):** Pre-positioned nodes/edges; takes precedence over `graph`.
- **FE-0416 (original line 77):** Horizontal space between stages; tighter for wide graphs so they stay readable when fitted.
- **FE-0417 (original line 79):** Left-to-right (default) or top-to-bottom.
- **FE-0418 (original line 83):** A read-only, n8n-style node canvas: dotted grid, left-to-right stages, draggable nodes, zoom via the corner controls. Scroll-wheel zoom is off so the page still scrolls normally when the pointer passes over the canvas. Clicking a node with an `href` navigates there.
- **FE-0419 (original line 125):** Re-seed when the data behind the graph changes (e.g. after a reload); drag positions reset.
- **FE-0420 (original line 138):** React Flow selects on Enter; linked nodes and folder toggles should activate.

## `frontend/components/flow/layout.ts`

- **FE-0426 (original line 22):** Edge stroke per tone. `neutral`/`ok` stay quiet grey so only problems draw the eye.
- **FE-0428 (original line 38):** Which direction shows a graph largest in a viewport of the given size: wide graphs with many stages read better top-to-bottom, tall single stages better left-to-right.
- **FE-0429 (original line 57):** Lays a {@link ColumnGraph} out in stages, n8n style: each column is a stage, nodes in a column stack along the cross axis and are centred against the tallest column so fan-in/fan-out edges stay symmetric. Left-to-right by default, top-to-bottom when `direction` is `"vertical"`. Deterministic (no physics), so the same data always draws the same picture. When `columnTitles` is present, a quiet heading node is placed above each titled column and the column's nodes shift down to make room. Edges that carry a `value` get a stroke width proportional to that value (relative to the other valued edges); the rest keep the fixed tone-based width.
- **FE-0430 (original line 85):** Within a stage, nodes stack along the cross axis: down the page when horizontal, across it when vertical. Each stage is centred against the widest one.
- **FE-0431 (original line 143):** Dashed = nothing is flowing yet (a placeholder, a never-run source, an empty layer).
- **FE-0434 (original line 185):** Lays a hierarchy of {@link TreeNode}s out as a tree: children fan out along the cross axis in array order, each parent centred over its children, levels stacked along the main axis. Top-down by default; `direction: "horizontal"` reads left-to-right. Deterministic (no physics). A leaf occupies one slot; the tree's width is its number of leaves, so a flat (childless) root sits at the origin with no parent edge. Positions use the {@link layoutColumns} convention (top-left, `NODE_WIDTH`/`NODE_HEIGHT` boxes).
- **FE-0435 (original line 206):** Returns the centre of `n`'s subtree along the cross axis, placing nodes as it goes.
- **FE-0436 (original line 235):** Default to one empty slot between roots; compact callers can omit that space.

## `frontend/components/flow/step-node.tsx`

- **FE-0437 (original line 10):** Icon-tile tint per tone. The tile carries the colour; the card body stays neutral.
- **FE-0438 (original line 29):** The small corner badge n8n uses to show a node's last outcome. Only problems + success get one.

## `frontend/components/flow/types.ts`

- **FE-0439 (original line 4):** How a node reads at a glance. Mirrors the design system's status vocabulary: `ok` → status-success, `warn` → status-conflict (expected, resolvable), `fail` → destructive (a genuine system fault), `missing` → status-missing ("no data"), `info` → status-info (resolved by a rule or a person), `neutral` → no status.
- **FE-0443 (original line 22):** An opaque id the consumer handles via `FlowCanvas` `onDrill`. Takes precedence over `href`.
- **FE-0444 (original line 24):** Hide the incoming/outgoing handle for nodes at the start/end of a graph.
- **FE-0445 (original line 27):** Set by a top-to-bottom layout: handles sit on the top and bottom edges.
- **FE-0446 (original line 29):** Emphasise this node (e.g. the resolved value a provenance graph explains).
- **FE-0450 (original line 50):** Optional heading shown above each column; entries align by index, `undefined` = no heading.

## `frontend/components/forecasting/backtest-chart.tsx`

- **FE-0451 (original line 23):** Backtest: held-out XGBoost vs actual, with the seasonal-naive baseline behind both. A `null` value gaps that line (Recharts leaves `connectNulls` off), so a missing baseline reads as a gap rather than a fabricated zero.

## `frontend/components/forecasting/feature-importance-chart.tsx`

- **FE-0452 (original line 16):** A gain-based importance row with both members present (null rows are dropped).
- **FE-0453 (original line 19):** Horizontal feature-importance bars, ordered as the model reports them. Rows whose feature or importance is `null` are dropped rather than drawn as a zero-width bar.
- **FE-0454 (original line 35):** Grow with the feature count so long models don't squash the bars.

## `frontend/components/forecasting/food-bev-split-chart.tsx`

- **FE-0455 (original line 23):** The food/beverage split of the forecast, stacked so each day's bar height is the total net revenue. A `null` food or bev segment simply doesn't draw for that day (never shown as zero).

## `frontend/components/forecasting/forecast-vs-baseline-chart.tsx`

- **FE-0458 (original line 24):** Forecast forward: the model's median net revenue as bars with the seasonal-naive baseline behind it as a dashed line. A `null` median skips the bar; a `null` baseline gaps the line.

## `frontend/components/forecasting/predicted-vs-actual-chart.tsx`

- **FE-0459 (original line 23):** A backtest point with both coordinates present (null coordinates are dropped).
- **FE-0460 (original line 26):** Predicted vs actual scatter with the y = x line: points above the line are over-predictions. Rows with a `null` actual or predicted coordinate are dropped (they cannot be placed).

## `frontend/components/forecasting/residual-chart.tsx`

- **FE-0461 (original line 24):** Positive residual (model over-predicts) vs negative (under-predicts).
- **FE-0462 (original line 28):** Residuals over time — the honest view of where the model drifts. Each bar's colour is its sign (blue for over-prediction, red for under-prediction); a `null` error skips the bar.

## `frontend/components/forecasting/use-forecast-run.ts`

- **FE-0463 (original line 8):** Owns the selected run and rejects replies from superseded status checks.

## `frontend/components/forecasting/weekday-error-chart.tsx`

- **FE-0464 (original line 16):** A weekday error row with both members present (null rows are dropped).
- **FE-0465 (original line 19):** Error by weekday — where the model is systematically weak. Rows whose day or MAPE is `null` are dropped rather than drawn as a zero bar.

## `frontend/components/inventory/invoice-graph-view.tsx`

- **FE-0467 (original line 23):** The invoice node graph: suppliers → invoices → line items, one column revealed per drill. The `onDrill` handler decodes the `supplier:`/`invoice:` ids the builder stamps on nodes.

## `frontend/components/inventory/invoice-graph.ts`

- **FE-0472 (original line 31):** Top-N, but never a rollup of one: a single leftover is promoted to a normal node.

## `frontend/components/inventory/purchase-tax-details.tsx`

- **FE-0473 (original line 8):** Recorded amounts remain evidence; unknown applicability never implies a missing tax charge.

## `frontend/components/invoices/invoice-detail.tsx`

- **FE-0476 (original line 62):** Loads one invoice plus the context the detail view annotates it with: this invoice's ingestion flags, and the same supplier's previous invoice (for unit-cost movement). The previous invoice is the newest one dated strictly before this one; same-day invoices have no defined order, so they're never compared against each other.
- **FE-0477 (original line 85):** Flags and the price comparison are annotations: if they fail, the invoice still shows.
- **FE-0480 (original line 170):** The line items: product (with its stock code only when it says something the name doesn't), quantity with unit, unit cost with movement versus the previous invoice, and line total. The footer adds the lines up and flags a gap against the header total.
- **FE-0482 (original line 323):** Download and open-in-new-tab buttons; nothing when there's no PDF or in demo mode.
- **FE-0483 (original line 346):** The body shared by the slide-over and the full page. `layout="sheet"` puts lines and PDF on tabs (the sheet is too narrow for both); `layout="page"` sets them side by side on wide screens.
- **FE-0484 (original line 372):** Without a PDF there's nothing to set alongside, so keep one readable column.
- **FE-0485 (original line 417):** Explicit selection keeps filename, bytes and invoice relationship on the same source link.

## `frontend/components/invoices/invoice-lines.ts`

- **FE-0487 (original line 3):** Pure helpers behind the invoice detail view: display names, the lines-vs-header total check, and the unit-cost comparison against the supplier's previous invoice. Kept free of React so the rules are unit-testable.
- **FE-0489 (original line 19):** The stock code worth showing under the product name, or null when it only repeats the name. Cooking the Books often uses the upper-cased product name as the stock code.
- **FE-0491 (original line 35):** headerExTax − linesTotal; positive means the lines come up short.
- **FE-0492 (original line 40):** Compares the sum of ex-tax line totals to the invoice's ex-tax header total. Null when there's nothing to compare (no lines, or no ex-tax header total). Each line total is rounded to the cent on the source document, so allow a cent per line of drift, with a 5c floor.
- **FE-0493 (original line 55):** (current − previous) / previous, e.g. 0.12 for a 12% rise.
- **FE-0494 (original line 59):** Changes smaller than this are rounding noise, not a price movement.
- **FE-0495 (original line 62):** Unit-cost movement per current line versus the previous invoice's matching line, keyed by {@link lineMatchKey}. Lines with no match, no change, or a zero previous cost are omitted. When an item appears more than once on the previous invoice, the first occurrence wins.
- **FE-0497 (original line 95):** "in 5 days", "today", "3 days ago" for an ISO due date relative to `today` (local calendar).

## `frontend/components/invoices/invoice-sheet.tsx`

- **FE-0498 (original line 19):** The open invoice; null closes the sheet.
- **FE-0499 (original line 21):** Invoice numbers in the order the list shows them, for previous/next.
- **FE-0500 (original line 28):** A right-hand slide-over for one invoice. It floats over the list, so it stays in view however far the list is scrolled. ↑/↓ (or k/j) step through the list without closing; Esc closes.
- **FE-0501 (original line 43):** Remount per invoice so the tab and scroll position reset on previous/next.

## `frontend/components/layout/page-header.tsx`

- **FE-0502 (original line 9):** Right-aligned page actions. At most one should use the `brand` button variant.
- **FE-0504 (original line 15):** Every page opens the same way: title, one-line purpose, actions on the right (heuristic 4).

## `frontend/components/layout/section.tsx`

- **FE-0505 (original line 10):** Wrap the section in a bordered card (charts, graphs) rather than leaving it open (tables).

## `frontend/components/my-work/use-work-queue.ts`

- **FE-0507 (original line 12):** Signals that couldn't be read (not permitted, or the request failed), in plain words.
- **FE-0508 (original line 17):** Reads every signal the queue is built from. Each one fails independently: a manager who can't read invoice flags still gets their reconciliation decisions, and the page says which part is missing instead of failing outright.
- **FE-0510 (original line 64):** The person's chosen perspective, remembered per browser. Starts from their profile (see `defaultFocus`) until they pick one. Storage can be unavailable (private mode, blocked site data), so every access is guarded and the default still works.

## `frontend/components/my-work/work-list.tsx`

- **FE-0511 (original line 26):** Business dates read as a day; instants read as "3 hours ago".
- **FE-0512 (original line 30):** One actionable row: what it is, how urgent, and a link to where it gets resolved.
- **FE-0513 (original line 71):** Pick the perspective Home and My work are read from. Changes emphasis, never access.

## `frontend/components/network/colour.ts`

- **FE-0514 (original line 1):** Sigma's WebGL programs parse hex and rgb()/rgba() colours but not hsl(), and the design tokens are HSL triplets. Converts `hsl(h s% l%)` (optionally `/ a`) to `rgba(...)`, applying `alpha` on top; anything else passes through untouched.
- **FE-0515 (original line 34):** `colour` blended toward `background` by `amount` (0 = colour, 1 = background), returned opaque. Faint lines and faded nodes use this instead of transparency: WebGL anti-aliasing all but erases thin, low-alpha strokes, while an opaque pale colour renders the same everywhere.

## `frontend/components/network/graph-ops.ts`

- **FE-0517 (original line 3):** The local graph around one node, as Obsidian draws it: every node within `depth` hops (edges are undirected), and only the edges between kept nodes. An unknown id gives an empty graph rather than throwing, because the focused node can disappear when filters or data change.
- **FE-0520 (original line 53):** Park–Miller LCG for d3-force's `randomSource`. d3 only uses randomness to separate nodes that start on top of each other, but seeding it keeps a layout reproducible for the same data.
- **FE-0521 (original line 66):** The key a settled layout is cached under: the graph's purpose plus a hash of its sorted node ids, so cached positions are reused only for the same node set.
- **FE-0522 (original line 75):** FNV-1a: short and stable; collisions only cost a fresh layout.

## `frontend/components/network/graph-settings.ts`

- **FE-0525 (original line 1):** Viewer-adjustable graph settings, modelled on Obsidian's graph view: display (text fade, node size, link thickness) and forces (center, repel, link). Pure helpers live here so the renderer stays thin.
- **FE-0526 (original line 8):** -1..1. Lower shows labels on smaller nodes / at lower zoom; Obsidian's "text fade threshold".
- **FE-0527 (original line 10):** 0.5..3, multiplies every node size.
- **FE-0528 (original line 12):** 0.25..3, multiplies every link width.
- **FE-0529 (original line 17):** 0..1, pull towards the middle (ForceAtlas2 gravity).
- **FE-0530 (original line 19):** 0..20, how hard nodes push each other apart (ForceAtlas2 scaling ratio).
- **FE-0531 (original line 21):** 0..1, how much heavier links pull harder (ForceAtlas2 edge weight influence).
- **FE-0532 (original line 35):** Node size in screen pixels at the default zoom (Sigma's `size`). Like Obsidian, connections drive size so hubs read as hubs; the node's own `size` adds a little so a source outweighs a metric with the same degree.
- **FE-0533 (original line 44):** Sigma draws a node's label only once the node renders at least this many pixels, and nodes grow as you zoom, so labels fade in with zoom. The slider moves the threshold between 2px (almost every label) and 14px (only big nodes, or when zoomed right in).
- **FE-0534 (original line 53):** Maps the force sliders onto ForceAtlas2 settings. Strong-gravity mode with size-aware repulsion settles into a round, Obsidian-like cloud without overlapping nodes; the default linear gravity stretches tree-like graphs (the platform map) into a long thin column.
- **FE-0535 (original line 71):** Reads saved settings, filling anything missing or malformed from the defaults.

## `frontend/components/network/layout-cache.ts`

- **FE-0536 (original line 6):** Reads a cached layout. Storage is a per-viewer convenience: it can be missing, full or throw (private windows, blocked site data), and the graph must render the same without it.
- **FE-0537 (original line 29):** Where each node starts before the simulation runs: its cached position if there is one, else a seeded spot on a disc. The force library doesn't expose d3's `randomSource`, and d3 only needs randomness for nodes that start on top of each other, so distinct, seeded starting points make the same data settle into the same picture.

## `frontend/components/network/network-canvas.tsx`

- **FE-0538 (original line 7):** WebGL + window access: never render on the server.
- **FE-0540 (original line 18):** Fill colour from the active colour group, or undefined for the default grey.
- **FE-0541 (original line 20):** Nodes to emphasise when nothing is hovered or focused, e.g. search matches.
- **FE-0542 (original line 24):** Bumped by the "Animate" button: scatter the nodes and let them settle again.
- **FE-0543 (original line 28):** An Obsidian-style graph rendered by Sigma.js (see `sigma-graph.tsx`): flat dots sized by their connections, hairline links, labels that appear as you zoom, and hover that paints a node and its links in the accent while everything else fades. Wheel zoom is off until the canvas is clicked so the page still scrolls past it; the corner buttons zoom at any time. The canvas itself carries no text for assistive tech; `NetworkExplorer` always renders the same nodes as a list.

## `frontend/components/network/network-explorer.test.tsx`

- **FE-0544 (original line 7):** The canvas needs a real 2D context; the list beside it carries the same data.

## `frontend/components/network/network-explorer.tsx`

- **FE-0547 (original line 32):** Kinds hidden until the viewer turns them on.
- **FE-0548 (original line 34):** Ways to colour the graph; the first is the default. Unmatched nodes stay grey.
- **FE-0549 (original line 37):** Start in local-graph mode (e.g. the provenance sheet's "Related" tab).
- **FE-0550 (original line 39):** Extra content for the focus card, e.g. an impact summary or "pairs best with".
- **FE-0551 (original line 42):** Start with the settings card open (on a full page) or collapsed (in a sheet).
- **FE-0552 (original line 46):** An Obsidian-style graph view: the canvas is the whole surface, settings float in a collapsible card (filters, colour groups, display, forces) and the focused node's details float bottom-left. The canvas is hidden from screen readers, so the same nodes are always in the DOM as a list, which is also the only view on a phone.
- **FE-0553 (original line 79):** Saved settings load after mount so the server render and first client render agree.

## `frontend/components/network/network-list.tsx`

- **FE-0555 (original line 32):** The same graph as a list, grouped by kind. It is the accessible view on every screen and the only view on a phone, where a force layout is unusable.

## `frontend/components/network/sigma-graph.tsx`

- **FE-0557 (original line 25):** Size before the viewer's node-size setting; the reducer scales it.
- **FE-0558 (original line 39):** Design tokens, resolved once (WebGL can't read `var(...)`, or parse hsl()).
- **FE-0559 (original line 56):** Draws a node's label centred below it, Obsidian style. Used for hover too, so hovering adds no box or outline: the hovered node's label is simply forced on.
- **FE-0560 (original line 73):** Iterations to settle a fresh layout. ForceAtlas2 is deterministic from fixed starting points.
- **FE-0561 (original line 110):** The Sigma.js (WebGL) renderer behind {@link NetworkCanvas}. Sigma does the drawing that made the hand-rolled canvas look rough: anti-aliased nodes and edges, a label grid that drops colliding labels instead of overprinting them, hover labels in a box, smooth camera moves. ForceAtlas2 lays the graph out.
- **FE-0562 (original line 120):** Forces are read when a graph is first laid out; later changes re-run the layout in place.
- **FE-0563 (original line 125):** Rebuild only for a new graph, not on every prop change.
- **FE-0565 (original line 168):** One tween per graph: node and edge ids from an old graph mean nothing in a new one.
- **FE-0566 (original line 175):** Full strength for the active node and anything directly linked to it; everything further away fades. With nothing active, search matches (if any) stay full strength.
- **FE-0567 (original line 182):** Colour, size and highlight are reducers over the graph, so display changes never rebuild it. Faint and faded colours are opaque mixes toward the card background (see mixColour).
- **FE-0568 (original line 194):** Each reducer works out the element's target look, then the tween eases colour and size toward it, so highlights fade in and out instead of snapping (HIGHLIGHT_FADE_MS).
- **FE-0569 (original line 222):** setSettings refreshes with the new targets (Sigma may defer that to its next frame), so refresh every frame for at least one fade, and for as long as anything is still moving.
- **FE-0572 (original line 267):** Re-run the layout in place, a few iterations a frame, so the graph visibly settles.
- **FE-0574 (original line 300):** golden angle

## `frontend/components/network/tween.test.ts`

- **FE-0575 (original line 44):** Reversed mid-fade: the first frame of the new motion is where the old one had got to.

## `frontend/components/network/tween.ts`

- **FE-0576 (original line 1):** Eases Sigma node/edge colours and sizes between highlight states. Sigma draws with WebGL, so there is no CSS transition to lean on: instead the reducers hand each element's *target* look to {@link VisualTween.resolve}, which returns the look for this frame and remembers the element's motion. While anything is still moving, the caller keeps calling `sigma.refresh()` each animation frame (see {@link VisualTween.activeUntil}). A new target starts from wherever the element currently is, not from its old target, so sweeping the pointer across nodes never makes a half-faded node jump.
- **FE-0577 (original line 13):** Any colour {@link parseColour} understands: `rgb()`, `rgba()` or `#rrggbb`.
- **FE-0578 (original line 28):** Parses `rgb()`, `rgba()` and `#rrggbb`; anything else yields null (and is not animated).
- **FE-0579 (original line 41):** Ease-out cubic: quick to react to the pointer, gentle as it lands.
- **FE-0581 (original line 62):** First sighting: draw it as-is. Animating in from nothing would flash the whole graph.
- **FE-0582 (original line 79):** The time after which nothing is moving; refresh every frame until then.

## `frontend/components/network/types.ts`

- **FE-0584 (original line 3):** What a node in a force-directed network stands for. The platform map uses the first six; the menu affinity map uses `product`.
- **FE-0585 (original line 27):** Stable and namespaced by kind, e.g. `metric:sales.gross`.
- **FE-0587 (original line 33):** Shares the flow graphs' status vocabulary so both families use the same colours.
- **FE-0588 (original line 35):** Relative size, 1..10; the canvas maps it to a radius.
- **FE-0589 (original line 37):** Colour group: a product category, or the kind for the platform map.
- **FE-0590 (original line 39):** Where the focus panel's "Open" link goes.
- **FE-0591 (original line 46):** 0..1; drives stroke width and link strength.
- **FE-0592 (original line 52):** An undirected graph: edge direction carries no meaning.
- **FE-0593 (original line 58):** A colour group, as in Obsidian: nodes matching it take its colour; the first matching group wins and unmatched nodes stay grey. `colourVar` is a design-token CSS variable, e.g. `--destructive`.

## `frontend/components/network/use-css-colours.ts`

- **FE-0595 (original line 5):** Resolves design-token CSS variables (HSL triplets like `240 6% 10%`) to colours a canvas can paint with, since `fillStyle` doesn't understand `var(...)`. Empty until mounted.

## `frontend/components/pipeline/pipeline-graph.test.ts`

- **FE-0596 (original line 49):** Nothing has flowed from a never-run source: dashed "missing" edge, not a failure.

## `frontend/components/pipeline/pipeline-graph.ts`

- **FE-0597 (original line 8):** A layer descriptor with its row count; `count` is null when the count couldn't be read.
- **FE-0598 (original line 16):** Raw-record count per connector `source` (live sources are raw `sourceSystem` codes).
- **FE-0599 (original line 21):** Standing resolution rules; null when the role can't read them.
- **FE-0600 (original line 50):** The three-layer data model (system-context.md) as a left-to-right graph: sources → raw ledger → canonical entities → resolution → resolved domains. Canonical entities and resolved domains are joined through a single resolution node rather than per-entity edges: the API doesn't expose which canonical entity feeds which resolved domain, and drawing guessed edges would misstate lineage.
- **FE-0601 (original line 136):** A source that has never delivered anything draws a dashed "nothing flowing" edge.

## `frontend/components/pipeline/pipeline-map.tsx`

- **FE-0602 (original line 11):** Resolve to the value, or null if the call fails — one unreadable count must not blank the map.
- **FE-0603 (original line 29):** Gathers everything the pipeline map shows. Counts come from the explorer's paged endpoints with `size=1` — only `total` is read, so each count is one cheap request.
- **FE-0604 (original line 62):** The data pipeline as an n8n-style node graph. Takes the already-loaded connector list from the Data health screen so the two views never disagree about a source's status.

## `frontend/components/platform-map/platform-map-graph.ts`

- **FE-0607 (original line 5):** Where each kind sits in the data flow. Tone and impact only travel to a higher rank.
- **FE-0608 (original line 14):** Worst first. A node shows the worst tone among everything upstream of it.
- **FE-0609 (original line 23):** Every node downstream of each node (permissions excluded), for "what does this affect?".
- **FE-0610 (original line 27):** Turns the platform map response into a network graph and computes the blast radius: the backend only knows the tone of each source, so each domain, metric, derived metric and dashboard takes the worst tone of the sources upstream of it. Permission nodes are not data and never inherit a tone. Edges are undirected on the wire, so direction comes from kind rank. Two derived metrics linked to each other (a derived metric built from another) are ordered by the edge itself: the catalogue sends `derived → input`.
- **FE-0611 (original line 55):** upstream id → downstream ids, only between ranked (data-flow) kinds.
- **FE-0612 (original line 63):** Equal ranks fall to the else branch: `derived → input` means the input is upstream.
- **FE-0613 (original line 68):** Inherited tone: start from the sources and push down until nothing changes. Bounded by the node count, so a cycle in bad data can't loop forever.

## `frontend/components/platform-map/platform-map-view.test.tsx`

- **FE-0615 (original line 12):** A stable object: useApiData re-fetches when the Api identity changes.

## `frontend/components/platform-map/platform-map-view.tsx`

- **FE-0616 (original line 23):** Colour groups. "Health" is the default: only problems get colour and everything healthy stays grey, so a failing source and its blast radius stand out. "Kind" tells node types apart.
- **FE-0620 (original line 60):** The platform dependency map: sources → domains → metrics → derived metrics → dashboards, with each node coloured by the health of the sources upstream of it. Focusing a failing node says what it affects.

## `frontend/components/query-builder/query-builder.tsx`

- **FE-0621 (original line 41):** Defaults use authorised field metadata, so newly registered datasets need no UI configuration.

## `frontend/components/query-builder/query-controls.tsx`

- **FE-0623 (original line 179):** Preserve saved OR/NOT trees rather than silently flattening their meaning.

## `frontend/components/recipes/recipe-graphs.ts`

- **FE-0624 (original line 12):** Missing or cyclic ancestry stays at the top level rather than inventing a parent.

## `frontend/components/recipes/recipe-presentation.ts`

- **FE-0625 (original line 9):** Pair each selection with its own source row, even when names repeat.

## `frontend/components/reconciliation/disagreement-explanation.tsx`

- **FE-0627 (original line 10):** The "why" behind one reconciliation disagreement, in venue language: which sources differ, why the current result was chosen (or that none has been chosen yet), and which standing rule applies. Rendered read-only — it never offers a write action.

## `frontend/components/reconciliation/drill-in.test.tsx`

- **FE-0628 (original line 33):** A stable Api instance: useApiData re-fetches whenever the Api identity changes.

## `frontend/components/reconciliation/drill-in.tsx`

- **FE-0629 (original line 32):** The body of the reconciliation side sheet. Exception-first: fields that need a decision are shown in full; fields where every source agrees are collapsed out of the way but one click from view (docs/design/design-system.md §6).
- **FE-0630 (original line 146):** A reason is required: overrides change reported figures and must be explainable later (heuristic 5).
- **FE-0631 (original line 166):** The explanation above already names any standing rule (heuristic 6); offer the shortcut to make this decision automatic next time.

## `frontend/components/reconciliation/exceptions-list.tsx`

- **FE-0632 (original line 24):** J/K/Enter only act while no sheet or dialog is open.
- **FE-0633 (original line 29):** Counts (quantity sold, covers) are not money, so only other numeric fields get "$".
- **FE-0634 (original line 45):** Kept short so it never wraps in the row; the source with no data is named in the values column and in the tooltip.
- **FE-0635 (original line 69):** The reconciliation queue. Each row shows every source's value and the size of the gap, so most decisions can be sized up before opening the record.
- **FE-0636 (original line 83):** Changing the filter starts a new result set, so it returns to the first page.
- **FE-0637 (original line 90):** Clamp: deciding an item can shrink the list under the current page.
- **FE-0638 (original line 95):** A new page of rows starts the J/K cursor at the top.
- **FE-0639 (original line 100):** J/K to move, Enter to open: a long queue shouldn't need the mouse (heuristic 7).
- **FE-0640 (original line 160):** Wide: one line of [record | values | status]. Narrow: values drop to their own row under the record instead of wrapping mid-cell.

## `frontend/components/reconciliation/source-values.ts`

- **FE-0643 (original line 12):** The gap between two numeric source values, so the size of a disagreement is visible without mental arithmetic (heuristic 6). Null for non-numeric values, a missing source, or more than two sources.

## `frontend/components/reports/actual-observation-report.tsx`

- **FE-0644 (original line 15):** A small independent report; weekly targets and Excel keep their existing weekly scope.

## `frontend/components/reviews/aspect-breakdown.tsx`

- **FE-0646 (original line 14):** Aspect frequency × sentiment: one row per theme, a stacked bar showing how the mentions split by sentiment, and the exact counts alongside so the numbers are readable without hovering.

## `frontend/components/reviews/overview-strip.tsx`

- **FE-0647 (original line 7):** The headline KPI strip above the charts: volume, average rating, the sentiment split, and the share of reviewers who would recommend. A missing value is never shown as a zero — `formatNumber` renders an em dash for nulls.

## `frontend/components/reviews/rating-trend.tsx`

- **FE-0649 (original line 17):** Avg rating in the primary (good) hue, recommend share in a secondary hue (red kept for "bad").
- **FE-0650 (original line 26):** Weekly average rating (0–5, left axis) and the share of reviewers who would recommend (0–100%, right axis), so the two reputation signals read against the same weeks.

## `frontend/components/reviews/sentiment-trend.test.tsx`

- **FE-0655 (original line 23):** 1/3 negative → 1/6 negative: the share falls, so the trend is "down" (improving).
- **FE-0656 (original line 30):** 1/6 negative → 1/3 negative: the share rises, so the trend is "up" (declining).

## `frontend/components/reviews/sentiment-trend.tsx`

- **FE-0657 (original line 17):** Sentiment colours: green for positive (chart-1), teal for neutral (chart-4), red for negative (chart-2) — the same "good first, red kept for bad" convention as `widgets/chart-style.ts`.
- **FE-0659 (original line 31):** Negative share (0..1) of a bucket, or null when the bucket has no reviews to divide by.
- **FE-0660 (original line 38):** Compares the most recent bucket's negative share against the previous bucket's (spec §7.2). A falling negative share is "down" (improving); a rising share is "up" (declining). Fewer than two buckets — or a bucket with no reviews — yields "insufficient" so we never claim a trend from nothing.

## `frontend/components/reviews/source-comparison.tsx`

- **FE-0662 (original line 11):** Human label for a review source code. The source registry (`lib/sources.ts`) falls back to the raw code for sources it does not know (Google, TripAdvisor), so review sources get their own friendly names here.

## `frontend/components/rules/recompute-banner.test.tsx`

- **FE-0664 (original line 14):** The rendered timestamp is locale-formatted, so assert on the year only.

## `frontend/components/rules/recompute-banner.tsx`

- **FE-0665 (original line 9):** The recompute-state banner: a manager must not read a partially-recomputed view.

## `frontend/components/rules/resolution-rules-content.tsx`

- **FE-0667 (original line 57):** The resolution-rules screen: the rule list, editor, recompute banner, and audit. Backed by the demo fixtures in demo mode and the live rule-engine endpoints in live mode.
- **FE-0668 (original line 80):** Deleting a rule can't be undone, so it is confirmed first (heuristic 5).

## `frontend/components/rules/rule-editor.tsx`

- **FE-0671 (original line 37):** null => creating
- **FE-0672 (original line 40):** True when running on demo fixtures, so the product list can be flagged as sample data.
- **FE-0673 (original line 46):** The rule editor. It edits a local copy (never the live rule in place), and calls onSave with a SaveResolutionRuleInput on submit.

## `frontend/components/sales-detail/deleted-orders-tab.test.tsx`

- **FE-0676 (original line 76):** The "Deleted register" column shows where the order was deleted, paired with "Deleted by" — never the opening register (SALE-999 opened at "Main Bar").
- **FE-0677 (original line 81):** The same staff member is both the sale's staff and the deleter, so both columns show it.
- **FE-0678 (original line 84):** Period stat cards come from the resolved totals: count 2, value 120 + 65.5.
- **FE-0680 (original line 95):** Nullable text and cost fall back to an em dash (SALE-998 has no note, table or cost).

## `frontend/components/sales-detail/deleted-orders-tab.tsx`

- **FE-0683 (original line 35):** A nullable text column: sorts on the raw value, shows an em dash when absent.
- **FE-0685 (original line 77):** The deleted-sale fact carries both the opening and the deleting register. This tab audits deletions, so the "Deleted register" column pairs with "Deleted by" and shows where the order was deleted, not where it was opened.
- **FE-0686 (original line 85):** `currencyColumn` renders an em dash for a null cost, so no separate cell is needed.
- **FE-0687 (original line 91):** The Deleted orders tab: the resolved deleted-order trend over time, then the canonical deleted orders behind it. The chart reads `getDeletedSaleTotals`; the table pages `listDeletedSales` server-side, always scoped by the shared date range.
- **FE-0688 (original line 114):** Period figures come from the resolved totals, never from the canonical rows.
- **FE-0689 (original line 120):** A denied request hides the whole tab behind one clear state.
- **FE-0690 (original line 180):** `dateColumn` derives its id from the accessor key, so sort on "tradingDate".

## `frontend/components/sales-detail/deleted-sales-trend.ts`

- **FE-0692 (original line 5):** Turns the resolved deleted-sale totals into two charts: how many orders were deleted each day, and what they were worth inc tax. They are separate charts on purpose: a count and a dollar value can't share one axis or one format (on a shared currency axis a count of 3 read as "$3.00" and was dwarfed by the dollar series). Points keep the API's date order, so the charts are stable across re-renders. Chart values are read only from the resolved `getDeletedSaleTotals`, never recomputed from the (canonical) deleted-sales list.

## `frontend/components/sales-detail/lineage-graph-view.tsx`

- **FE-0693 (original line 16):** Resolve to the value, or null if the call fails — one unreadable count must not blank the graph.
- **FE-0694 (original line 25):** Reads the three layer counts with `size=1` paged calls (only `total` is read, so each count is one cheap request), tolerating any failure as `null`.
- **FE-0697 (original line 51):** The data lineage for one sales-detail domain: the Lightspeed webhook through the raw ledger, canonical entity, resolved day, to the metric. Clicking the metric node drills back to the tab that shows it.

## `frontend/components/sales-detail/lineage-graph.ts`

- **FE-0698 (original line 6):** Row counts per layer; `null` means the count couldn't be read (one unreadable count must not blank the graph).
- **FE-0704 (original line 64):** The domain behind a sales-detail tab id. Unknown ids fall back to `payment`.
- **FE-0705 (original line 74):** The per-domain data lineage as a left-to-right graph: the Lightspeed webhook → the raw ledger → the canonical entity → the resolved day → the metric. The metric node carries a `drill` id (the tab) so the canvas can navigate back to the table that shows it.

## `frontend/components/sales-detail/payment-mix-chart.ts`

- **FE-0707 (original line 5):** Turns the resolved payment mix into a stacked bar chart: one series per distinct payment type, x = trading date, y = amount. Points keep the API's order and series keep first-seen order, so the chart is stable across re-renders. The type names are the venue's own tender labels; nothing here renames them. Chart values are read only from the resolved `getPaymentMix`, never recomputed from the (canonical) payments list.

## `frontend/components/sales-detail/payments-tab.test.tsx`

- **FE-0709 (original line 99):** Nullable text falls back to an em dash (SALE-1002 has no register or staff).
- **FE-0710 (original line 159):** A new range must return to the first page rather than keep the stale page index.

## `frontend/components/sales-detail/payments-tab.tsx`

- **FE-0713 (original line 34):** A nullable text column: sorts on the raw value, shows an em dash when absent.
- **FE-0715 (original line 84):** The Payments tab: the resolved payment mix over time, then the canonical payment tenders behind it. The chart reads `getPaymentMix`; the table pages `listPayments` server-side, always scoped by the shared date range.
- **FE-0716 (original line 107):** The dropdown offers exactly the tender types present in the resolved mix.
- **FE-0717 (original line 118):** A denied request hides the whole tab behind one clear state.
- **FE-0718 (original line 182):** `dateColumn` derives its id from the accessor key, so sort on "tradingDate" (the ruling's "date" refers to no column and silently sorts nothing).

## `frontend/components/sales-detail/sale-costing-panel.tsx`

- **FE-0719 (original line 34):** Cost permission/failure is independent of the ordinary sale receipt.

## `frontend/components/sales-detail/sale-item-mix-chart.ts`

- **FE-0721 (original line 5):** Turns the resolved sale-item mix into a stacked bar chart: one series per distinct category, x = trading date, y = amount. Points keep the API's order and series keep first-seen order, so the chart is stable across re-renders. The category names are the venue's own labels; nothing here renames them. Chart values are read only from the resolved `getSaleItemMix`, never recomputed from the (canonical) sale-items list.

## `frontend/components/sales-detail/sale-items-tab.test.tsx`

- **FE-0722 (original line 31):** A receipt line with no matched sale: the row still lists, but offers no navigation.
- **FE-0726 (original line 97):** Nullable text and cost fall back to an em dash (LINE-3 has no product, SKU or cost).

## `frontend/components/sales-detail/sale-items-tab.tsx`

- **FE-0729 (original line 34):** A nullable text column: sorts on the raw value, shows an em dash when absent.
- **FE-0730 (original line 44):** The row action that opens a sale. A receipt line may not have matched a sale (its `saleNumber` is null), in which case there is nothing to open and no button renders.
- **FE-0731 (original line 109):** The Sale items tab: the resolved sale-item mix over time, then the canonical line items behind it. The chart reads `getSaleItemMix`; the table pages `listSaleItems` server-side, always scoped by the shared date range.
- **FE-0732 (original line 132):** The dropdown offers exactly the categories present in the resolved mix.
- **FE-0733 (original line 143):** A denied request hides the whole tab behind one clear state.
- **FE-0734 (original line 207):** `dateColumn` derives its id from the accessor key, so sort on "tradingDate".

## `frontend/components/sales-detail/sale-summary-view.tsx`

- **FE-0735 (original line 20):** The start of the Lightspeed data; the wide range is cheap thanks to the `sale_number` index.
- **FE-0736 (original line 23):** The list endpoints' page-size cap; fetched whole so a large sale isn't silently truncated.
- **FE-0739 (original line 78):** One sale read as a receipt with a verdict: a headline sentence, the key totals, a checklist of what stands out (balance, voids, tips, discounts, missing data), then the line items and tenders side by side. Replaces the hub-and-spokes graph, which showed the same rows but left the reader to do the arithmetic.
- **FE-0740 (original line 138):** A voided-only sale has nothing to total or itemise; its check row says it all.

## `frontend/components/sales-detail/sale-summary.ts`

- **FE-0741 (original line 4):** A single sale read as a receipt with a verdict: what was rung up, how it was paid, and whether the two agree. Built from the same three lists the old relationship graph used (tenders, line items, the deleted order); this is a pure function so the judgements can be unit-tested without rendering.
- **FE-0743 (original line 13):** A deleted order exists for this sale number: it was voided at the POS.
- **FE-0744 (original line 15):** Tenders and line items both present and within a cent of each other.
- **FE-0745 (original line 17):** Tenders and line items both present but they differ by more than a cent.
- **FE-0746 (original line 19):** Line items but no tenders on record.
- **FE-0747 (original line 21):** Tenders but no line items on record.
- **FE-0748 (original line 23):** More tenders or lines than one page fetch; totals would understate the sale.
- **FE-0751 (original line 57):** Who/where/when, deduplicated across the three sources; only the values present.
- **FE-0752 (original line 63):** Items total minus line costs; null unless every line carries a cost.
- **FE-0753 (original line 65):** Gross profit as a share of the items total.
- **FE-0754 (original line 73):** Lightspeed reports money to the cent but per-line tax rounding can leave a cent of drift between the line totals and the tendered amount. This is display arithmetic for the verdict only, not a reconciliation rule (those live in the backend rule tables).
- **FE-0755 (original line 84):** Use the reported line total; the source sold-price measure is not consistently per unit.
- **FE-0757 (original line 113):** Biggest lines first: the receipt reads as "where the money went".
- **FE-0758 (original line 136):** A truncated list means the sums would understate the sale, so they are withheld.
- **FE-0759 (original line 142):** POS cost is source evidence, not a recipe-backed profit calculation.

## `frontend/components/sales-detail/settlement-graph.ts`

- **FE-0764 (original line 16):** Deleted orders are separate observations, never a deduction from completed sales.
- **FE-0767 (original line 31):** Keep the source's four decimal places while summing; round only the displayed totals.
- **FE-0768 (original line 44):** AUD comparisons use cents, with half cents rounded away from zero on either sign.
- **FE-0769 (original line 52):** Groups per-day mix rows without treating an absent amount as zero.
- **FE-0771 (original line 104):** Compare observed merchandise and POS tenders; this is not bank settlement evidence.
- **FE-0772 (original line 178):** Deleted orders are an annotation, not flowing money: a dashed edge, no value to scale.

## `frontend/components/sources/source-tile.tsx`

- **FE-0773 (original line 4):** Each source system keeps one colour and monogram everywhere it appears, so people recognise it at a glance instead of reading a label (heuristic 6). Identity comes from the registry in lib/sources.ts.

## `frontend/components/staff/labour-analysis.ts`

- **FE-0775 (original line 7):** Recorded subtotals preserve absent values; coverage is shown separately.
- **FE-0776 (original line 23):** Include empty dates so a missing day never becomes a line connecting observations.
- **FE-0777 (original line 38):** Compare only the same team-days; unmatched observations must not create a variance.

## `frontend/components/staff/labour-select.tsx`

- **FE-0778 (original line 6):** Labelled analysis control; Radix owns keyboard navigation and focus.

## `frontend/components/staff/staff-page-view.tsx`

- **FE-0780 (original line 19):** The selected-period labour summary request. Omitted → the "awaiting data" placeholders.
- **FE-0781 (original line 28):** True when nothing resolved for the period — every figure is null, which is not the same as zero.
- **FE-0782 (original line 42):** The Staff & labour page. Roster and hours are visible to every signed-in role; the wage/labour-cost surface is Owner-only per the permission model. Fails closed: an absent seniority locks the labour-cost surface even if the backend returned cost figures.

## `frontend/components/states/awaiting-data.tsx`

- **FE-0784 (original line 14):** A forward-looking placeholder for a surface that is not wired to data yet. Deliberately renders no values — see docs/design/design-system.md ("never present mock data as operational"). Distinct from `EmptyState`, which means "the data exists but is empty right now".

## `frontend/components/states/error-boundary.tsx`

- **FE-0785 (original line 15):** Catches render errors within a screen so a component bug surfaces as an inline, retryable card instead of a blank page.

## `frontend/components/states/error-state.tsx`

- **FE-0786 (original line 14):** Says what went wrong and offers the way out (heuristic 9). The correlation ID stays available for support but sits behind a copy button instead of being the most prominent thing on screen.

## `frontend/components/states/inline-error.tsx`

- **FE-0787 (original line 4):** A compact error for one part of a page that failed while the rest loaded. Say what failed and what to do ("Refresh the page to try again"), per heuristic 9. Use `ErrorState` instead when the whole screen failed.

## `frontend/components/states/owner-only.tsx`

- **FE-0788 (original line 5):** Stands in for an Owner-only surface (wage and labour cost) for every other role. An explicit locked state, never a blank or partial tile (docs/design/design-system.md).

## `frontend/components/states/query-region.tsx`

- **FE-0790 (original line 9):** Keep independently fetched sections honest, including stale data after a failed refresh.

## `frontend/components/trust/provenance-graph.ts`

- **FE-0791 (original line 7):** How each backend resolution kind (`TrustService.resolutionDetail`) reads to an operator. A conflict is `warn`, not `fail`: per the design system it's an expected, resolvable state.
- **FE-0792 (original line 29):** A rule-kind resolution's `reason` is the rule's strategy id; say what it means instead.
- **FE-0793 (original line 36):** Formats a metric value for display; sales metrics are money, everything else a plain number.
- **FE-0794 (original line 45):** One resolved value's lineage as a graph: each source's reported value → how it was resolved → the value the screens show. The source the resolution chose is drawn in the resolution's colour; a source with no value is dashed. Raw records are not drawn as nodes because the API doesn't say which source each raw record came from — they're listed separately as evidence.

## `frontend/components/trust/provenance-panel.tsx` (removed 2026-12-10)

The component was removed as unused on 2026-12-10; this entry is historical.

- **FE-0798 (original line 15):** Progressive-disclosure provenance detail: a collapsed link that, when expanded, fetches and draws the per-source → resolution → resolved-value graph for one metric on one date. Nothing is fetched until the operator asks to see it.

## `frontend/components/trust/provenance-sheet.tsx`

- **FE-0799 (original line 21):** A side sheet that traces one figure back to its sources. Screens provide a `target` from local or URL state and set it from a table row's "Trace" action; `null` closes the sheet.

## `frontend/components/trust/trust-indicator.tsx`

- **FE-0803 (original line 5):** Venue-friendly labels for each trust state (mirrors the trust vocabulary in the design spec).
- **FE-0804 (original line 16):** Venue-friendly labels for each reason a value is absent. `ZERO` is a genuine zero.
- **FE-0805 (original line 26):** A conflict is an expected, resolvable state, so it uses the conflict tone rather than destructive (which is reserved for genuine system failures).
- **FE-0807 (original line 55):** The resolved value, or null when there is no value for this period.
- **FE-0808 (original line 57):** Why the value is absent; only meaningful when `value` is null.
- **FE-0809 (original line 61):** A compact trust badge: the venue-friendly trust label plus either the freshness ("updated 7 min ago" / "stale" / "source failed" / "no data") or, for a null value, the missing-data reason ("No data" / "Unresolved" / …). A null value is never shown as "0".
- **FE-0810 (original line 77):** Re-exported for existing callers; the implementation lives with the other formatters.

## `frontend/components/trust/use-report-url.ts`

- **FE-0812 (original line 16):** Preserve parent scope while evidence is opened, shared, reloaded or replayed.

## `frontend/components/ui/badge.tsx`

- **FE-0813 (original line 18):** Soft status pills (docs/design/ui-direction.md): tinted background, coloured text. State reads at a glance without a wall of solid colour.

## `frontend/components/ui/button.tsx`

- **FE-0815 (original line 13):** Goldy's gold. Reserve for the single most important action on a screen.

## `frontend/components/ui/card.tsx`

- **FE-0817 (original line 12):** Goldy's: flat cards with the larger radius; the inset panel carries the elevation.

## `frontend/components/ui/date-picker.tsx`

- **FE-0818 (original line 12):** "2026-10-09" as a local-midnight Date. Parsing the string with `new Date(iso)` would read it as UTC midnight, which is the previous day anywhere west of Greenwich.
- **FE-0819 (original line 21):** A local Date back to "yyyy-mm-dd", without a UTC round-trip shifting the day.
- **FE-0821 (original line 34):** Earliest / latest selectable day ("yyyy-mm-dd"), e.g. to keep a range's ends in order.
- **FE-0822 (original line 37):** Offer a "Clear" action, for optional dates (onChange receives "").
- **FE-0823 (original line 42):** The shadcn date picker (a Calendar in a Popover), in place of the browser's native date input. Values stay "yyyy-mm-dd" strings, the shape the API and the old `<input type="date">` used, so callers swap it in without changing their state.
- **FE-0824 (original line 96):** re-clicking the selected day keeps it rather than clearing

## `frontend/components/ui/icon-tile.tsx`

- **FE-0825 (original line 6):** A tinted square behind an icon. Carries a little colour into otherwise neutral cards (docs/design/ui-direction.md). Tones reuse the status tokens.

## `frontend/components/ui/radio-group.tsx`

- **FE-0828 (original line 44):** Goldy's: a selectable card wrapping a radio, for choices that need more than a one-line label (e.g. choosing which source's value is authoritative).

## `frontend/components/ui/sheet.tsx`

- **FE-0829 (original line 55):** Omit the corner close button, for sheets that render their own close control.

## `frontend/components/ui/sidebar.tsx`

- **FE-0830 (original line 30):** Goldy's: narrower than shadcn's 16rem default; the nav labels are short.
- **FE-0831 (original line 80):** This is the internal state of the sidebar. We use openProp and setOpenProp for control from outside the component.
- **FE-0835 (original line 122):** We add a state so that we can do data-state="expanded" or "collapsed". This makes it easier to style the sidebar with Tailwind classes.
- **FE-0838 (original line 475):** Increases the hit area of the button on mobile.
- **FE-0839 (original line 621):** Increases the hit area of the button on mobile.

## `frontend/components/ui/sonner.tsx`

- **FE-0841 (original line 8):** Phase 1 is light-only, so the theme is fixed rather than read from next-themes.

## `frontend/components/ui/time-range-selector.tsx`

- **FE-0845 (original line 11):** An inclusive trading-date range as "yyyy-mm-dd" strings.
- **FE-0846 (original line 26):** An inclusive range ending today for the given preset, in local time (no UTC shift).
- **FE-0847 (original line 33):** Trailing 30-day window ("Past month"), so a screen renders without touching a control.
- **FE-0848 (original line 38):** The preset whose range equals the value today, or "custom".
- **FE-0849 (original line 62):** The shared time-range control: quick presets (Today / Past week / month / year) plus a custom calendar range. Values stay "yyyy-mm-dd" strings, the shape the API and the old `<input type="date">` used, so callers swap it in without changing their state.

## `frontend/components/users/users-page-view.tsx`

- **FE-0851 (original line 47):** The one owner role. Kept as copy because the backend stores the role as ALL × OWNER.

## `frontend/components/widgets/bar-chart-widget.tsx`

- **FE-0853 (original line 28):** Whole-number data (counts) gets whole-number ticks: a "0.75 orders" gridline is noise.

## `frontend/components/widgets/chart-style.ts`

- **FE-0854 (original line 4):** Bar series where the second series is the "bad" counterpart of the first (clean vs failed runs): green, then red, then source hues.
- **FE-0855 (original line 15):** Line/area series: green (good) first, then source hues; red is kept for "bad" series.

## `frontend/components/widgets/parse.ts`

- **FE-0861 (original line 46):** Single-widget callers can render an explicit invalid-widget state.
- **FE-0862 (original line 52):** Reject the complete response rather than silently omitting business data.

## `frontend/components/widgets/time-series-widget.tsx`

- **FE-0863 (original line 52):** Straight segments: daily figures are discrete, and a smoothed curve implies values between days (and can overshoot) that never happened.

## `frontend/components/widgets/types.ts`

- **FE-0864 (original line 1):** WidgetSpec v2 is data, never executable component names, handlers or markup.

## `frontend/components/widgets/widget-renderer.tsx`

- **FE-0865 (original line 13):** A non-null representative value for the widget, used only to tell {@link TrustIndicator} whether the widget has data (so it shows freshness) or is empty (so it shows the missing reason). The value itself is never displayed.
- **FE-0866 (original line 40):** Optional trust + freshness summary from the metric result, surfaced as a subtle badge.
- **FE-0867 (original line 44):** Renders a validated widget spec through exhaustive dispatch. Unknown types degrade to a notice — never a crash, never arbitrary code execution. When a metric's {@link TrustSummary} is provided, a subtle trust badge is shown above the widget.
- **FE-0868 (original line 72):** Exhaustive for validated data, with a visible fallback for untyped callers.

## `frontend/components/workspace/use-workspace-commands.ts`

- **FE-0870 (original line 11):** Mutations never replay themselves. An uncertain delivery retains its original command ID.

## `frontend/components/workspace/use-workspace.ts`

- **FE-0871 (original line 10):** Query cache is scoped by the existing identity/demo provider. Errors must hide cached history.
- **FE-0872 (original line 31):** Completed history also needs periodic current-permission checks while visible.

## `frontend/components/workspace/workspace-messages.tsx`

- **FE-0873 (original line 18):** A queued follow-up starts another exchange; never fold its answer into the previous one.
- **FE-0874 (original line 80):** Full qualifications are retained inside the exchange’s separate Data notes disclosure.

## `frontend/components/workspace/workspace-panel.tsx`

- **FE-0875 (original line 23):** Mounted only while visible; unmount cancels reads, never server work.

## `frontend/eslint.config.mjs`

- **FE-0876 (original line 1):** ESLint flat config. This repo previously used `next lint`, which Next.js deprecated in 15.5 and removed in 16. It also had no config committed at all, so `bun run lint` dropped into an interactive "How would you like to configure ESLint?" prompt and could never run unattended. eslint-config-next 15 still ships eslintrc configs rather than a flat one, hence FlatCompat.

## `frontend/instrumentation-client.ts`

- **FE-0877 (original line 1):** Browser-side Sentry. Inert unless NEXT_PUBLIC_SENTRY_DSN was set at build time.
- **FE-0878 (original line 18):** Events go to our own origin and are relayed server-side (app/monitoring/route.ts). The self-hosted Sentry is plain HTTP, which an HTTPS page may not call directly (mixed content), and a same-origin path also dodges ad blockers. Next's built-in tunnelRoute option does not support self-hosted Sentry, hence the hand-written relay.
- **FE-0879 (original line 23):** No bodies, cookies, user details or local variables: this app shows staff and wage data.
- **FE-0880 (original line 28):** Low traffic: trace every page load and navigation. Relative /api calls get trace headers by default, so a slow dashboard links straight through to the Spring Boot transaction behind it.
- **FE-0881 (original line 32):** Optional "Report a problem" button; off until NEXT_PUBLIC_SENTRY_FEEDBACK=true so it is a deliberate UI change, not a side effect of turning monitoring on.

## `frontend/lib/actual-observation-report.ts`

- **FE-0884 (original line 15):** One CSV record per daily/total point, preserving the exact fetched snapshot and provenance.
- **FE-0885 (original line 34):** Sparse dated fixture: zero, unresolved, absent and conflicting evidence remain distinct.

## `frontend/lib/api/auth-schema.ts`

- **FE-0886 (original line 3):** Matches Spring StaffProfileSummary; future role strings are not client permissions.
- **FE-0887 (original line 8):** Older fixtures and payloads predate the forced-change flow.

## `frontend/lib/api/client.ts`

- **FE-0888 (original line 6):** The CSRF token Spring sets in a cookie, read back into the X-XSRF-TOKEN header.
- **FE-0889 (original line 13):** Fetch a backend endpoint and parse either its JSON body (2xx) or the stable error envelope (any non-2xx). Endpoint owners declare optional/void bodies and schemas. Failures are ApiError; native cancellations remain AbortError.

## `frontend/lib/api/demo-platform-map.ts`

- **FE-0890 (original line 3):** Demo platform map. Mirrors the real catalogue's shape, with the hard states on show: CTB's last run failed, OpenTable is stale and Tanda has never run, so the blast radius is visible.

## `frontend/lib/api/demo.test.ts`

- **FE-0892 (original line 242):** The run-flow poll loop must see SUCCEEDED straight away, not a queued run.

## `frontend/lib/api/demo.ts`

- **FE-0896 (original line 126):** In-memory, mutable fixtures so the override flow genuinely resolves an exception and it drops from the list — the demo behaves like the real data would.
- **FE-0897 (original line 215):** Mutable per-product records for the drill-in; the override flips overridden here too.
- **FE-0898 (original line 235):** A plausible trailing-14-day run series, ending today (UTC), for the demo chart.
- **FE-0901 (original line 301):** Combined rule + override history surfaced on the reconciliation screen. Demo fixtures mirror the live `/api/reconciliation/audit` shape (rule created/updated/deleted, override set/removed).
- **FE-0902 (original line 326):** In-memory Ask Goldy's conversation history. Mutable so rename/delete behave like the live endpoints: a renamed thread keeps its spot, a deleted one drops from the list.
- **FE-0903 (original line 387):** Data-explorer demo fixtures: a couple of raw records, the descriptor lists, and a few generic rows so the /data screen renders without a backend.
- **FE-0904 (original line 477):** Sales-detail demo fixtures: a few payments across two dates and three types, two deleted orders, and a few sale line items across two categories, so the /sales-detail screen renders without a backend. The list methods filter these the way the live endpoints do.
- **FE-0905 (original line 705):** Forecasting demo fixtures: the forecastable metric picker plus a queued and a succeeded run so the forecasting screen renders (list, run history, and a comparison) without a backend.
- **FE-0906 (original line 717):** A deterministic enriched median/p10/p90 series: p10 < median < p90 on every day, split into a 45/55 food/bev pair, a slightly-lower seasonal-naive baseline, booked covers, and a couple of external-driver flags (one public holiday with its eve and day-after) so the day-by-day breakdown renders without a backend.
- **FE-0907 (original line 757):** The diagnostic payload for the succeeded demo run, mirroring the forecast runtime's snapshot shape: accuracy vs baseline (holdout + CV), feature importance, and a walk-forward backtest with weekday error summary and worst misses. Demo data only.
- **FE-0908 (original line 828):** The deterministic SUCCEEDED run the create-forecast flow returns. The demo has no background worker to advance a queued run, so `createForecastRun` returns a finished run (with a full series) and `getForecastRun` serves it straight back — the run-flow poll loop sees SUCCEEDED immediately. No `Date.now()`/`Math.random()` so the shape is stable across reloads.
- **FE-0909 (original line 855):** The run materialized by the most recent `createForecastRun` call, so `getForecastRun` can return the same SUCCEEDED run the create-forecast flow just handed back to the caller.
- **FE-0911 (original line 910):** Recipe ingredient fixtures: one recipe with a full main + sub-recipe breakdown (the demo's "Cheeseburger", recipe 3) and every other recipe empty — mirroring the ~52 recipes with no lines. Includes a null quantity/cost line (broken link) and null suppliers. Demo data only.
- **FE-0912 (original line 926):** Product-categorisation demo fixtures: a curated taxonomy (flat + grouped categories), a small dendrogram, a few embedding-space points, and an assignment queue with a NEEDS_REVIEW row — so the categorisation screen renders without a backend. Demo data only.
- **FE-0913 (original line 965):** One historical SUCCEEDED run so the page's run-status display is populated on first load. A `runClassification` call prepends a RUNNING run that the next `listClassificationRuns` flips to SUCCEEDED, because the demo has no background worker (mirroring the forecast-run fixtures).
- **FE-0914 (original line 980):** A pending taxonomy draft: two suggested categories (one grouped, one flat with a merge hint) that staff can rename/delete, plus an "Apply taxonomy" action that promotes them into the taxonomy.
- **FE-0915 (original line 994):** Invoice browse fixtures: realistic current headers covering the hard states — a linked PDF, one with no PDF, a null due date and a null total. Lines exist for two invoices; the rest return an empty line set, mirroring a header with no enriched lines. Demo data only.
- **FE-0916 (original line 1031):** Same items as INV-1042 a week earlier, so the detail view shows a unit-cost movement.
- **FE-0917 (original line 1037):** Demo OpenTable assisted sign-in. There is no remote browser: the live view shows a placeholder frame, pressing Enter in it "signs in", and a short simulated sync follows. A 1x1 grey JPEG keeps the real image path exercised.
- **FE-0918 (original line 1061):** Update the card first: announcing DONE makes Data health reload the connector list.
- **FE-0919 (original line 1072):** Review-analytics demo fixtures: a handful of reviews with mixed sentiment/aspects, including a Google row with no star rating (and one with a null guest name), so the reviews screen renders without a backend. Demo data only.
- **FE-0920 (original line 1183):** Fixed demo evidence includes zero, unavailable amounts and absent dates.
- **FE-0921 (original line 1192):** Fixed last completed fixture date; explicit requests preserve their full scope.
- **FE-0922 (original line 1229):** Product fixture subtotals belong to this single date; do not invent a daily allocation.
- **FE-0923 (original line 1397):** Retrying does not prove that a held invoice or missing source field was corrected.
- **FE-0925 (original line 1996):** Demo renders each saved widget as the fixed daily-sales time-series spec (the demo has no real metric query runtime), so the shape mirrors the live RenderedWidget contract.
- **FE-0926 (original line 2429):** No background worker: the run is RUNNING now and completes on the next list poll.
- **FE-0927 (original line 2449):** Advance any RUNNING run to SUCCEEDED so the poll loop observes completion, and refresh the counts so a successful run reflects the (still-populated) demo taxonomy/assignments.
- **FE-0928 (original line 2526):** Hoist the nullable filter fields so the closures below narrow them to strings/numbers.
- **FE-0930 (original line 2840):** Illustrative values follow the selected block shape and period, never a live source.
- **FE-0931 (original line 2913):** A deterministic covers series for the demo: weekends busier, one conflicted day.
- **FE-0932 (original line 2931):** Demo provenance: two sources that disagree on odd days (resolved by the source-priority rule) and agree on even days, so the provenance graph shows both shapes.
- **FE-0933 (original line 2978):** Sparse dated observations deliberately demonstrate that observed dates are not complete coverage.

## `frontend/lib/api/errors.ts`

- **FE-0934 (original line 1):** Known backend error codes plus client-side synthesized ones. The backend may return additional codes in future slices, so `ApiError.code` stays a plain `string`; this union is documentation, not a closed set.
- **FE-0935 (original line 28):** Diagnostics deliberately contain no response values or body snippets.
- **FE-0936 (original line 41):** Code-first failure with available HTTP metadata; network failures have no status.
- **FE-0938 (original line 67):** Name-based recognition also works for cancellation from another browser realm.

## `frontend/lib/api/index.ts`

- **FE-0939 (original line 5):** Fetch the session profile; authentication, permission and integrity failures stay distinct.

## `frontend/lib/api/live.ts`

- **FE-0951 (original line 86):** Real backend calls. The demo fixtures stay behind the `demo` flag; these hit the live endpoints.
- **FE-0952 (original line 174):** 409: sign-in finished while keystrokes were in flight. Expected, not an error.
- **FE-0953 (original line 424):** Omit the query param entirely for "all": the backend rejects `?status=` (400).
- **FE-0954 (original line 486):** The list lives at the collection root; `query` maps to the endpoint's `q` param.
- **FE-0955 (original line 562):** Live-view stream over Server-Sent Events (same origin, so the session cookie rides along). EventSource would silently reconnect after the server ends the stream (another viewer took over, or the session ended), re-attaching a viewer nobody is watching; so any error closes it for good and reports `onClosed`. The panel reopens it explicitly when needed.

## `frontend/lib/api/provenance.ts`

- **FE-0956 (original line 4):** Full provenance drill-down for a metric's resolved value on one date (`GET /api/provenance/{metricId}/{date}`). Throws `ApiError` on failure, including `NOT_PERMITTED` for a role without the metric's domain read.

## `frontend/lib/api/response.ts`

- **FE-0957 (original line 59):** A single body-read path; schema validation is enabled only by the endpoint owner.
- **FE-0958 (original line 61):** Profile checks classify their own failures; a rejected login is not session expiry.
- **FE-0959 (original line 66):** An expired session can fail CSRF before authentication. Verify before treating a 403 as sign-out.

## `frontend/lib/api/types.ts`

- **FE-0962 (original line 15):** The one envelope every API error uses (mirrors the backend's `ApiErrorResponse`).
- **FE-0963 (original line 23):** A source's value for a field. `value: null` means the source has no data.
- **FE-0964 (original line 46):** Why an override was chosen: the reason/actor/timestamp recorded when it was saved.
- **FE-0966 (original line 69):** UTC day in ISO-8601 (YYYY-MM-DD).
- **FE-0967 (original line 71):** Runs that completed SUCCESS or NO_NEW_DATA.
- **FE-0968 (original line 73):** Runs that completed FAILED or PARTIAL.
- **FE-0969 (original line 83):** Latest run's failure; null when the latest run had no failure. `message` is nullable.
- **FE-0971 (original line 89):** Assisted OpenTable sign-in state (`OpenTableSessionApplicationService.SessionState`).
- **FE-0972 (original line 97):** INCREMENTAL: recent + upcoming reservations, last 120 days of reviews. FULL: all history.
- **FE-0973 (original line 103):** The sync run's terminal status (SUCCESS, PARTIAL, …) once known.
- **FE-0974 (original line 105):** A short operator message; never page content.
- **FE-0975 (original line 110):** One live-view frame. `width`/`height` are the remote page's CSS viewport.
- **FE-0976 (original line 117):** One input event for the remote browser, in the remote page's CSS pixels. Printable characters and pastes go as `text`; `key` is limited server-side to editing keys. These carry what the owner types (their OpenTable password): never log them.
- **FE-0977 (original line 138):** The stream ended (another viewer took over, the session ended, or the connection dropped).
- **FE-0979 (original line 151):** One date's resolved reservation summary. Ratios are null when their denominator is zero.
- **FE-0981 (original line 173):** Period totals for the Staff & Labor screen (mirrors `LabourReportingService.LabourSummary`). Every figure is null when nothing resolved for the period — never a fabricated zero. The department percentages are fractions (0.28 = 28%) of gross sales.
- **FE-0982 (original line 204):** Period totals for the Kitchen screen (mirrors `InventoryReportingService.InventorySummary`). `foodCostPercent` is purchases ÷ gross sales as a fraction; null when either side is missing.
- **FE-0983 (original line 213):** Withdrawn until consumed cost/valuation evidence is available.
- **FE-0988 (original line 250):** `source`, `domain`, `metric`, `derived-metric`, `dashboard`, `permission` or `product`.
- **FE-0989 (original line 254):** `ok`, `warn`, `fail`, `missing`, `info` or `neutral`.
- **FE-0990 (original line 261):** One undirected edge of a network graph (mirrors `semantic.NetworkEdgeDto`).
- **FE-0995 (original line 304):** PDF-parsed tax treatment; absent/null when the PDF didn't print it.
- **FE-0996 (original line 311):** One current invoice header for the browse list (mirrors the backend `InvoiceReportingService.InvoiceSummary`). `invoiceDate` is an ISO date string; the other nullable fields stay `| null` and are never defaulted.
- **FE-0998 (original line 338):** The invoice's ex-tax goods total, against which line totals are reconciled.
- **FE-0999 (original line 345):** Browse-list filters; an absent field means "any".
- **FE-1000 (original line 352):** The latest trading date's resolved total, or nulls when there is no data yet or the latest date is still unresolved. `total: null` with a non-null `date` means "needs a decision".
- **FE-1002 (original line 364):** Explicit CTB folder identity; unavailable for legacy-only observations.
- **FE-1003 (original line 380):** "ON_MENU" | "OFF_MENU" | "UNKNOWN" — the recipe's current menu status.
- **FE-1004 (original line 382):** "CURRENT" | "HISTORICAL" | "NONE" — where the effective menu price came from.
- **FE-1005 (original line 389):** One recipe's resolved ingredient line (mirrors backend `RecipeIngredient`). `lineRecipeName` is the recipe the line belongs to (the parent for main lines, a sub-recipe for sub-recipe lines). Quantity and cost are null when CTB sent nothing parseable — never a fabricated zero.
- **FE-1006 (original line 414):** One curated category in the taxonomy (mirrors backend `CategoryNode`). `groupName` is null for flat (top-level) categories.
- **FE-1007 (original line 423):** One node of the agglomerative dendrogram for a classification run (mirrors backend `DendrogramNode`). Leaves are products (`productNameKey` set); internal nodes are merges (`productNameKey` null) with a `mergeHeight` and a `size` of leaves beneath them.
- **FE-1008 (original line 437):** One product's position in the 2-D embedding projection of the latest run (mirrors backend `ProductPoint`). `categoryId` and `confidence` are null while the product is unassigned.
- **FE-1009 (original line 449):** A product→category assignment as surfaced to the UI (mirrors backend `AssignmentView`). `categoryId`/`categoryName`/`groupName`/`confidence`/`source` are null when unassigned.
- **FE-1010 (original line 463):** Body for `POST /api/products/categories/categories` (mirrors the controller's `CreateCategoryRequest`).
- **FE-1011 (original line 471):** Body for `PATCH /api/products/categories/categories/{id}`. A field left null is left unchanged.
- **FE-1014 (original line 484):** The public shape of a classification run (mirrors `semantic.ClassificationRunView`). `kind` and `status` are the enum names; `productCount`/`finishedAt` are null while a run is in flight and `errorMessage` is null unless it failed or partially completed.
- **FE-1015 (original line 501):** ISO-8601 instant.
- **FE-1016 (original line 503):** ISO-8601 instant; null while running.
- **FE-1017 (original line 508):** One taxonomy suggestion awaiting review (mirrors `semantic.CategorySuggestionView`). `runId` is null for staff-added suggestions; `groupName`/`hint` are null when absent.
- **FE-1020 (original line 549):** Today's resolved reservation figures. Each is null when there is no data yet.
- **FE-1021 (original line 556):** Food-cost over the trailing window. `foodCostPercent` is a ratio (e.g. 0.3125).
- **FE-1022 (original line 563):** A top-selling product over a recent window. `quantitySold`/`amount` are null when unresolved.
- **FE-1024 (original line 619):** present when editing an existing rule
- **FE-1025 (original line 635):** null => the rule was deleted
- **FE-1030 (original line 648):** override (authoritative source chosen)
- **FE-1031 (original line 649):** override (superseded / no longer authoritative)
- **FE-1034 (original line 672):** A generic metric-query result (mirrors the backend sealed `MetricResult`).
- **FE-1035 (original line 675):** One bucket's value in a metric series; `status` explains a null value.
- **FE-1036 (original line 682):** One series of points; `dimensionValue` is null for an ungrouped series.
- **FE-1037 (original line 688):** One row in a ranked-list result (used by `product.top_sellers`).
- **FE-1038 (original line 696):** Provenance for a metric result (mirrors the backend `MetricProvenance` record).
- **FE-1041 (original line 726):** A widget's grid span: width in 12-column units, height in row units.
- **FE-1042 (original line 732):** One persisted widget: a bounded set of semantic queries plus a render type and a grid span.
- **FE-1043 (original line 734):** Plain text for heading and explanatory text blocks; never HTML.
- **FE-1044 (original line 740):** Set (with renderType "query") for an embedded saved relational query; null for metric widgets.
- **FE-1045 (original line 744):** Dashboard-level reusable filters merged into each widget's query at render.
- **FE-1046 (original line 753):** A dashboard's list entry. `description`/`createdBy`/`pinned`/`visibility` are optional because the live `GET /api/dashboards` summary predates the richer card contract and may not return them yet; the library card renders gracefully when they are absent.
- **FE-1048 (original line 799):** Trust + freshness summary for the widget's metric; null when denied or unresolved.
- **FE-1051 (original line 818):** A department × seniority role grant for a SHARED dashboard.
- **FE-1052 (original line 824):** Visibility plus the role list that can open a SHARED dashboard.
- **FE-1054 (original line 837):** The tail of the last message, truncated by the backend. Empty string when there is none.
- **FE-1060 (original line 941):** Source-local sale-close bucket, with ten-minute precision.
- **FE-1061 (original line 948):** The Lightspeed receipt-line id (the backend's `source_record_ref`).
- **FE-1065 (original line 994):** Optional filter for the Payments list (from/to are inclusive ISO dates).
- **FE-1066 (original line 1002):** Optional filter for the Deleted-sales list (from/to are inclusive ISO dates).
- **FE-1067 (original line 1009):** Optional filter for the Sale-items list (from/to are inclusive ISO dates).
- **FE-1068 (original line 1017):** Optional filter for the Daily-sales list (from/to are inclusive ISO dates).
- **FE-1072 (original line 1038):** Forecast date, YYYY-MM-DD.
- **FE-1073 (original line 1040):** A decile is `null` when the model had no estimate for it (NaN serialised as JSON null).
- **FE-1074 (original line 1046):** One enriched forecast day: the quantiles plus the food/bev split, the seasonal-naive baseline, the booked covers on the book, and the external driver flags known at forecast time. Every field beyond `date` is nullable — a missing decile or a driver whose source was unavailable degrades to `null`, never a failed point (mirrors the enriched `ForecastSeriesPointDto`).
- **FE-1075 (original line 1053):** Net revenue attributable to food.
- **FE-1076 (original line 1055):** Net revenue attributable to beverage.
- **FE-1077 (original line 1057):** The seasonal-naive baseline (mean of the last four same-weekdays).
- **FE-1078 (original line 1059):** Estimated final covers after maturity adjustment or weekday fallback.
- **FE-1079 (original line 1061):** Unadjusted reservation snapshot; null for historical runs without this field.
- **FE-1080 (original line 1074):** Holdout/CV accuracy for one model: mean-absolute-error, RMSE, MAPE, and the sample size. Every member is nullable: the backend `ForecastDiagnosticsDto` wraps each in `BigDecimal`/`Integer` and a metric block is `null` when that model could not be trained.
- **FE-1081 (original line 1086):** One feature's gain-based importance in the net model. Both members are nullable on the wire.
- **FE-1082 (original line 1092):** One backtest day: actual vs predicted net, the error, and the food/bev split. Every member is nullable — a missing split or a missing baseline degrades to `null`, never a fabricated zero.
- **FE-1083 (original line 1097):** YYYY-MM-DD.
- **FE-1084 (original line 1099):** Weekday name, e.g. "Monday".
- **FE-1085 (original line 1112):** One weekday's aggregated backtest error. Every member is nullable on the wire.
- **FE-1087 (original line 1131):** The parsed diagnostic payload of a succeeded forecast run (mirrors `ForecastDiagnosticsDto`). The backend DTO is explicit that every field beyond `modelVersion` is nullable (nullable wrappers throughout), so `live.ts`'s unvalidated JSON pass-through may hand `null` for any of them — consumers must null-check. `modelVersion` is the only non-null field.
- **FE-1088 (original line 1157):** The public shape of a forecast run (mirrors `application.ForecastRunDto`). `series` and `diagnostics` are populated only once the run has `SUCCEEDED`; until then they are `null`.
- **FE-1089 (original line 1166):** YYYY-MM-DD.
- **FE-1090 (original line 1168):** YYYY-MM-DD.
- **FE-1091 (original line 1171):** ISO-8601 instant.
- **FE-1092 (original line 1180):** Body for `POST /api/forecasting/runs` (mirrors `application.CreateForecastRequest`).
- **FE-1093 (original line 1184):** YYYY-MM-DD.
- **FE-1094 (original line 1189):** One forecast date compared against its resolved actual (mirrors `ForecastComparisonPointDto`).
- **FE-1095 (original line 1191):** YYYY-MM-DD.
- **FE-1098 (original line 1215):** One weekly sentiment bucket; `periodStart` is the inclusive start of the week (ISO date).
- **FE-1103 (original line 1255):** Per-aspect sentiment in a review read view (mirrors `semantic.AspectSentimentView`). `label` is the sentiment label ("POSITIVE" | "NEUTRAL" | "NEGATIVE").
- **FE-1104 (original line 1265):** One resolved review as read by the analytics page (mirrors `semantic.ReviewView`). Nullable fields: `overallRating`, the sub-ratings (`foodRating`, `serviceRating`, `ambienceRating`, `valueRating`), `sentiment`, `predictedRating`, `comment`, `guestName`. `reviewedAt` is an ISO-8601 instant; `sentiment` is "POSITIVE" | "NEUTRAL" | "NEGATIVE" | null.
- **FE-1105 (original line 1288):** Optional filter for the review list (mirrors `semantic.ReviewFilter`); a null/absent field means "no filter". `query` maps to the endpoint's `q` param (free text over comment + guest name).
- **FE-1107 (original line 1383):** Uploads a CSV drop for one connector (the OpenTable GuestCenter datasets).
- **FE-1108 (original line 1385):** Fails with NOT_CONFIGURED when the assisted sync isn't enabled on this deployment.
- **FE-1109 (original line 1388):** Relays one input event; events arriving after sign-in completes are dropped silently.
- **FE-1110 (original line 1390):** Stops the live view; `signOut` also clears the OpenTable login from the VM browser.
- **FE-1111 (original line 1392):** Subscribes to state and frames; returns an unsubscribe function.
- **FE-1112 (original line 1425):** Sources → domains → metrics → dashboards; requires `connectors` READ.
- **FE-1114 (original line 1484):** Omit `status` (or pass null/undefined) for all assignments; never pass an empty string.
- **FE-1115 (original line 1487):** Renames and/or regroups a category; a null field is left unchanged.
- **FE-1116 (original line 1489):** Deletes a category; its products return to UNASSIGNED.
- **FE-1117 (original line 1493):** Submits an asynchronous categorisation run; accepted (202) immediately.
- **FE-1118 (original line 1495):** Recent classification runs, newest first.
- **FE-1119 (original line 1506):** The datasets the relational query backend exposes (authorized; unauthorized ones are hidden).
- **FE-1120 (original line 1508):** A dataset's fields (denied explicitly when the role cannot read the dataset).
- **FE-1121 (original line 1510):** The relationships the role may join.
- **FE-1122 (original line 1512):** Runs a validated, parameterised query plan and returns typed rows + schema metadata.
- **FE-1123 (original line 1521):** Re-validates and re-authorizes a saved query, then runs it read-only.
- **FE-1125 (original line 1527):** Renames and/or regroups a suggestion; a null field is left unchanged.
- **FE-1126 (original line 1533):** Applies the draft: promotes its suggestions to confirmed categories and clears it.
- **FE-1127 (original line 1583):** An owner account as the user-management screen sees it. `self` is the caller's own row.
- **FE-1128 (original line 1604):** How a resolved value earned the operator's trust, strongest to weakest (backend `TrustState`).
- **FE-1129 (original line 1614):** Freshness of the source data relative to its ingestion cadence (backend `FreshnessState`).
- **FE-1130 (original line 1617):** Why a period carries no value, in venue-friendly language (backend `MissingDataStatus`).
- **FE-1131 (original line 1626):** Trust and freshness summary for a metric over a range (mirrors the backend `TrustSummary` record). `threshold` is the backend `Duration`, serialized as an ISO 8601 duration (for example, `PT48H`).
- **FE-1132 (original line 1639):** A value contributed by one source system (mirrors the backend `semantic.SourceValue`). Named `ProvenanceSourceValue` because the reconciliation `SourceValue` above already occupies the unqualified name with a different shape.
- **FE-1133 (original line 1650):** Why and how a resolved value was chosen (mirrors the backend `ResolutionDetail`).
- **FE-1134 (original line 1659):** Full provenance for one resolved metric value on one date (mirrors the backend `Provenance`).
- **FE-1136 (original line 1679):** Metadata for one raw ingestion record, without the payload bytes.
- **FE-1139 (original line 1707):** One entity/domain row rendered as an ordered column map.
- **FE-1142 (original line 1723):** Native types exposed on dataset fields (mirrors `semantic.query.FieldType`).
- **FE-1143 (original line 1733):** Whether a field is a grouping dimension or an aggregatable measure.
- **FE-1147 (original line 1761):** Relationship cardinality.
- **FE-1151 (original line 1794):** Time grain a DATE field may be grouped by.
- **FE-1153 (original line 1800):** A scalar value or a list of values for a predicate.
- **FE-1154 (original line 1803):** One selected expression (mirrors `semantic.query.SelectItem`).
- **FE-1155 (original line 1810):** A group-by item with optional time grain (mirrors `semantic.query.GroupByItem`).
- **FE-1156 (original line 1816):** An order-by item (mirrors `semantic.query.OrderByItem`).
- **FE-1157 (original line 1822):** A leaf filter (mirrors `semantic.query.Predicate`).
- **FE-1158 (original line 1829):** A filter tree node: an AND/OR/NOT of children, or a leaf predicate.
- **FE-1167 (original line 1900):** Dated source observation, not a current balance or comparable valuation.
- **FE-1168 (original line 1913):** Complete CTB recipe observations. Missing source values remain null.
- **FE-1169 (original line 2049):** Source populations stay separate, including overlapping dates.

## `frontend/lib/api/venue-settings.ts`

- **FE-1170 (original line 4):** Demo mutations enforce the same public schedule contract as the server.

## `frontend/lib/api/weekly-report-demo.ts`

- **FE-1171 (original line 152):** Only these fixed demo sales scenarios respond to target edits. Source support is fixture data; production evidence rules and the general assessor are not duplicated.

## `frontend/lib/api/workspace-demo.ts`

- **FE-1172 (original line 10):** Isolated browser fixtures; no worker, provider, or live API is called.

## `frontend/lib/auth-redirect.ts`

- **FE-1173 (original line 1):** Where the auth gate sends a signed-out visitor, remembering the page they asked for.
- **FE-1174 (original line 7):** The page to return to after signing in: the `?next=` the auth gate set, if it is a same-origin app path. Never `//host`, `/\host` or a full URL, which would make the login page an open redirect.

## `frontend/lib/data-layers.ts`

- **FE-1175 (original line 1):** Which existing screen each resolved domain jumps to, with the screen's display name.

## `frontend/lib/demo-mode.tsx`

- **FE-1176 (original line 33):** Server and client must agree on the initial render to avoid a hydration mismatch. Both use the build-time env (NEXT_PUBLIC_* is inlined); the localStorage override is applied only after mount, in a useEffect below.
- **FE-1177 (original line 56):** The data source for the current demo/live mode. Screens call this, never demo/live directly. IMPORTANT: this must return a referentially stable value (the module-singleton `demoApi`/`liveApi`), because query consumers use the adapter identity for demo/live isolation. Do not wrap the return in a fresh object or useMemo-less call.

## `frontend/lib/format.ts`

- **FE-1178 (original line 1):** Shared en-AU formatting so a figure reads the same on every screen. Every formatter accepts the loose shapes the API returns (numbers, numeric strings, null) and renders an em dash for anything missing or non-numeric. A missing value is never shown as "0" (docs/design/design-system.md: never hide absence).
- **FE-1184 (original line 55):** "Sun 5 Oct" for an ISO date (YYYY-MM-DD), read as a local calendar day. Non-dates pass through.
- **FE-1185 (original line 66):** "4 Oct" for an ISO date; non-dates pass through. Used for compact axes.

## `frontend/lib/invoice-reference.ts`

- **FE-1190 (original line 1):** Internal navigation references keep UUIDs distinct from vendor invoice numbers.

## `frontend/lib/list-url.ts`

- **FE-1191 (original line 3):** Invalid URL values have bounded defaults; the server still validates every request.

## `frontend/lib/nav.ts`

- **FE-1193 (original line 25):** One navigation model shared by the sidebar, the header breadcrumb and the ⌘K palette, so a page is called the same thing everywhere (heuristic 4). Labels use the venue's words and Australian spelling (heuristic 2).
- **FE-1194 (original line 34):** Extra words the command palette should match on.
- **FE-1195 (original line 41):** Placeholder surfaces with no data yet; rendered collapsed (heuristic 8).
- **FE-1196 (original line 43):** Rendered as an expandable group, closed unless it holds the current page.
- **FE-1197 (original line 106):** Technical surfaces: most managers only need these when something is wrong, so the group starts collapsed unless it holds the current page or a failing source.

## `frontend/lib/product-ranking-export.ts`

- **FE-1199 (original line 3):** Export the exact all-page API snapshot with its source, basis and qualifications.

## `frontend/lib/query/invalidation.ts`

- **FE-1200 (original line 3):** A changed source or resolution can change every business read, but not definitions/templates.

## `frontend/lib/query/provider.tsx`

- **FE-1201 (original line 13):** Mounted within AuthGate and keyed by mode: no cache survives identity verification or mode changes.

## `frontend/lib/reconciliation-logic.ts`

- **FE-1203 (original line 7):** A field needs a decision when its sources disagree or a source has no data.
- **FE-1204 (original line 10):** A single source has nothing to compare against — never a conflict.

## `frontend/lib/record-sort.ts`

- **FE-1206 (original line 18):** Demo ordering mirrors numeric/date/text semantics; nulls always last and stable identity breaks ties.

## `frontend/lib/roles.ts`

- **FE-1207 (original line 1):** True when the given seniority is the Owner level. The canonical role code is the backend's uppercase `OWNER`; the comparison normalizes to uppercase so the same value means the same thing on both sides. Fails closed when the value is absent.

## `frontend/lib/rule-logic.ts`

- **FE-1209 (original line 9):** Canonical source-system codes, in the default priority order (first = wins when sources disagree). The rule engine matches these codes against each source's `sourceSystem`.
- **FE-1210 (original line 15):** Display label for a source-system code (falls back to the code for unknown sources).
- **FE-1217 (original line 81):** The current standing rule for an entity/field, preferring an exact field-key match and falling back to the entity-wide "*" rule. Returns null when no rule applies.
- **FE-1218 (original line 101):** null => unresolved (no rule)
- **FE-1219 (original line 104):** One row per known field, in entity/field order. A field present in `knownFields` but absent from `rules` yields a `rule: null` (unresolved) row — absence is surfaced, never omitted.

## `frontend/lib/sentry-options.ts`

- **FE-1220 (original line 1):** What the Sentry SDK may collect, shared by the browser, server and edge configs. SDK v11 collects a lot by default (request/response bodies, cookies, headers, stack-frame local variables, DB query data). This app shows staff names, wages and sales, and the backend's own Sentry config already refuses bodies and PII, so the frontend matches it: keep what helps debug (sanitised URLs, stack traces, timings) and drop everything that could carry personal or financial data.
- **FE-1221 (original line 18):** Header *names* aren't the risk; cookie, auth and CSRF values are.
- **FE-1222 (original line 21):** Free-text filters may contain personal information.
- **FE-1223 (original line 28):** Keep bounded navigation metadata; free-text filters and unknown query fields are private.
- **FE-1224 (original line 44):** Scrub the {@code token} query parameter from an event's request URL and query string.
- **FE-1225 (original line 55):** Keep local causes intact while LinkedErrors reports no response snippets or field values.
- **FE-1226 (original line 80):** Scrub the {@code token} query parameter from transaction events and their spans. The URL (with query string) is recorded on the transaction's request context and on HTTP span attributes ({@code url.full} / {@code url}), both of which would otherwise carry the webhook secret. @deprecated only in the sense that {@code beforeSendTransaction} is removed in SDK v12; when this app upgrades, move this scrubbing into {@code beforeSend} (which will then receive transactions).
- **FE-1227 (original line 103):** Scrub the {@code token} query parameter from breadcrumb data (HTTP crumbs store {@code url}).

## `frontend/lib/sources.ts`

- **FE-1229 (original line 3):** The one registry of source systems: display name, monogram, and identity colour classes. Both `sourceLabel` (rule-logic) and the source tiles read from here, so a source is named and coloured the same way everywhere. Colours encode identity only, never state.
- **FE-1232 (original line 49):** Display name for a connector tile. Most sources have one connector and read the registry label; OpenTable has several exports (the four datasets share the OPENTABLE source), so each gets a distinct name.
- **FE-1233 (original line 70):** The connector name when the tile is an upload target, else null (run-only or deprecated).
- **FE-1234 (original line 82):** True for the deprecated thin 8-column OpenTable CSV drop (raw-only, no upload action).
- **FE-1235 (original line 87):** Short label for an OpenTable dataset, for the single-card upload picker.
- **FE-1236 (original line 101):** How bad a run status is, for aggregating several connectors under one source.
- **FE-1237 (original line 104):** Only known, solitary coverage qualifications are informational; unknown/mixed failures stay visible.
- **FE-1238 (original line 123):** Connectors grouped under one source system, with an aggregate status.
- **FE-1239 (original line 135):** A qualification is not proof that processing failed or that financial rows are absent.
- **FE-1240 (original line 163):** Groups connectors by source system so each source is one card (OpenTable's several exports and Lightspeed's two feeds collapse into one), dropping the deprecated thin OpenTable CSV drop. The card's status is the worst of its members.

## `frontend/lib/use-investigation-url.ts`

- **FE-1241 (original line 18):** Scope updates preserve all unrelated panel/filter keys. Panel entries unwind with Back.
- **FE-1242 (original line 27):** Native history integrates with Next search params without unmounting filter controls.

## `frontend/lib/utils.ts`

- **FE-1243 (original line 4):** tailwind-merge only knows Tailwind's built-in font sizes, so it read our custom `text-ui` (and friends, tailwind.config.ts `fontSize`) as a text *colour* and dropped the real colour next to it: a small filled Button lost `text-primary-foreground` and rendered dark-on-dark.

## `frontend/lib/weekly-report-assessment.ts`

- **FE-1244 (original line 8):** Wording only: eligibility and verdicts belong to the authorised report snapshot.
- **FE-1245 (original line 27):** Older snapshots cannot acquire a verdict merely because a numeric total exists.

## `frontend/lib/weekly-report-export.test.ts`

- **FE-1246 (original line 72):** The backend comparison test independently verifies these committed response fields. Assessment colours have their own server-verdict tests; this checks financial parity.
- **FE-1251 (original line 238):** Keep the same positive figures for every verdict: neither renderer may infer success.

## `frontend/lib/weekly-report-export.ts`

- **FE-1252 (original line 112):** shortcut: Excel caps row height at 409 points; longer notes remain available in the cell.
- **FE-1255 (original line 207):** Exports exactly the loaded snapshot, including nulls and qualifications, without another data read.

## `frontend/lib/work-queue.ts`

- **FE-1257 (original line 11):** The management perspectives a person can read Goldy's from. A perspective only changes what is surfaced first; it never widens access (the backend still decides what each signal returns for the signed-in role).
- **FE-1258 (original line 25):** A sensible starting perspective from the profile. Owners default to the whole business; a BOH or FOH department defaults to its own area; anyone else (department ALL, or no profile, e.g. demo mode) gets the venue view.
- **FE-1260 (original line 56):** When the underlying signal happened, if known (ISO timestamp or date).
- **FE-1261 (original line 58):** Perspectives this item is relevant to. "business" always sees everything.
- **FE-1262 (original line 62):** Each signal is null when it couldn't be read (not permitted, or the request failed).
- **FE-1263 (original line 71):** Which areas a source mainly feeds. A failing source matters most to the people whose numbers it carries; owners and GMs see every failure regardless.
- **FE-1264 (original line 94):** Daily-sales records are keyed by business date; other records carry their own name.
- **FE-1265 (original line 112):** A disagreement between sources is reported as disputed until someone decides, so it outranks a figure that's simply missing from one source.
- **FE-1266 (original line 125):** Product exception ids are "<date>:<product>"; see the reconciliation page.
- **FE-1268 (original line 236):** Newest first; unknown times sort last. ISO dates and timestamps compare lexically.
- **FE-1269 (original line 244):** Turns the signals Goldy's already exposes into one prioritised queue: most severe first, then most recent. Pure, so the ordering rules are unit-testable.
- **FE-1270 (original line 254):** Items relevant to a perspective. The whole-business view sees everything.

## `frontend/next.config.ts`

- **FE-1273 (original line 8):** The diagnostics moved from /connectors to /data-health; keep old links working.
- **FE-1274 (original line 12):** Standalone output produces a self-contained `server.js` the Docker runtime image runs under Node — no dev server, no Bun needed at runtime.
- **FE-1275 (original line 15):** This package is self-contained. Parent/worktree lockfiles must not widen server traces.
- **FE-1276 (original line 17):** Proxy API calls to the Spring Boot backend so the browser's same-origin session cookies reach it. Defaults to local dev; set BACKEND_ORIGIN when frontend and backend aren't co-located behind one origin.
- **FE-1277 (original line 27):** Build-time Sentry: source map upload + release creation against the self-hosted instance. Everything keys off SENTRY_AUTH_TOKEN (a BuildKit secret in the Docker build): without it the build behaves exactly as before. The browser tunnel lives in app/monitoring/route.ts, because the `tunnelRoute` option here does not support self-hosted Sentry.
- **FE-1278 (original line 44):** Keep build-plugin telemetry off: the point of self-hosting is that nothing goes to sentry.io.

## `frontend/sentry.edge.config.ts`

- **FE-1280 (original line 1):** Edge-runtime Sentry. Nothing runs on the edge runtime today; kept so a future middleware is covered without remembering to add this. Loaded from instrumentation.ts.

## `frontend/sentry.server.config.ts`

- **FE-1281 (original line 1):** Node.js-runtime Sentry (server components, route handlers). Loaded from instrumentation.ts. Reads runtime env, so the same image can point at different Sentry projects per deployment.
- **FE-1282 (original line 24):** The browser-event relay would otherwise produce one transaction per relayed event.

## `frontend/tailwind.config.ts`

- **FE-1283 (original line 5):** shadcn/ui's standard tailwind config shape (CSS-variable-driven theme). `bunx shadcn add` may rewrite this file; the `brand`, `status`, `source` and `sidebar` color groups and the font families below are Goldy's own additions (docs/design/ui-direction.md) and must survive any such rewrite.
- **FE-1284 (original line 24):** Set by geist/font in app/layout.tsx.
- **FE-1285 (original line 121):** Goldy's type steps beyond Tailwind's scale (docs/design/ui-direction.md).

## `frontend/tests/api-server.ts`

- **FE-1290 (original line 6):** Opt-in HTTP tests, with browser-relative URL resolution for Node's fetch.

## `frontend/tests/browser/ask-goldys.spec.ts`

- **FE-1291 (original line 91):** Earlier answers remain mounted, preserving their widgets and disclosure state.
- **FE-1292 (original line 95):** A short desktop viewport ensures the wider page actually needs scrolling.

## `frontend/tests/browser/audit-regressions.spec.ts`

- **FE-1293 (original line 21):** Every API call is fulfilled locally: browser checks can never reach the production backend.

## `frontend/tests/browser/dashboard-editor.spec.ts`

- **FE-1294 (original line 59):** Undo must preserve edits made after deletion.

## `frontend/tests/browser/recipes.spec.ts`

- **FE-1295 (original line 131):** No browser request reaches a real backend.
- **FE-1296 (original line 160):** Text node rectangles detect actual soft wrapping, not just a CSS class.

## `frontend/tests/browser/sales-payments.spec.ts`

- **FE-1297 (original line 15):** All API traffic is local fixture data; these tests never contact the production backend.

## `frontend/tests/browser/ux-trust.spec.ts`

- **FE-1298 (original line 9):** Even a legacy non-null percentage cannot turn invoiced purchases into consumed cost.

## `frontend/tests/browser/weekly-report.spec.ts`

- **FE-1299 (original line 5):** The page also requests a separate report. Give it a valid fixture so these weekly-flow tests do not crash on an unrelated, invalid [] response.
- **FE-1300 (original line 40):** Weekly details remain in the drawer; the separate actual-observation report has its own collapsed daily disclosure on this page.

## `frontend/tests/navigation.tsx`

- **FE-1301 (original line 5):** Supply Next's native-history integration to jsdom; browser tests exercise Next itself.

## `frontend/tests/setup.ts`

- **FE-1302 (original line 4):** Recharts' ResponsiveContainer uses ResizeObserver, which jsdom does not provide. A no-op stub keeps chart components renderable in tests without asserting dimensions.
- **FE-1303 (original line 17):** Radix Select/DropdownMenu scroll the highlighted item into view on open; jsdom has no layout, so `scrollIntoView` is absent. A no-op keeps those controls renderable in tests. Node-environment tests (route/upload) have no `Element` global, so guard that too.
- **FE-1304 (original line 25):** Exercise native Query observers in component tests, with a fresh non-retrying cache per render.
- **FE-1305 (original line 41):** Each component test starts with a fresh investigation URL.

## `frontend/app/(app)/products/page.tsx`

- **FE-1306 (original line 677):** The list stays at its last known state; a later refresh recovers it.

## `frontend/components/connectors/lightspeed-receipt-import.tsx`

- **FE-1307 (original line 35):** The mutation error is rendered below.

## `frontend/components/my-work/use-work-queue.ts`

- **FE-1308 (original line 78):** Storage blocked: fall back to the profile default.

## `frontend/components/my-work/use-work-queue.ts`

- **FE-1309 (original line 87):** Not persisted; the choice still applies for this visit.

## `frontend/components/network/graph-settings.ts`

- **FE-1310 (original line 90):** Storage unavailable: settings last for this visit only.

## `frontend/components/network/layout-cache.ts`

- **FE-1311 (original line 25):** Storage unavailable or full: the next visit just lays the graph out again.

## `frontend/components/states/error-state.tsx`

- **FE-1312 (original line 34):** Clipboard can be unavailable (insecure context); the ID is still visible below.

## `frontend/lib/api/demo.ts`

- **FE-1313 (original line 2820):** Demo storage is optional; live dashboards always use the server.

## `frontend/lib/incomplete-notices.tsx`

- **FE-1314 (original line 21):** Storage may be unavailable; keep the default for this session.

## `frontend/lib/incomplete-notices.tsx`

- **FE-1315 (original line 30):** The preference still works for this session when storage is unavailable.

## Intentional empty catch blocks

Existing best-effort clipboard, local-storage, refresh and mutation flows retain their error behavior. ESLint permits empty `catch` blocks explicitly so these handlers no longer need explanatory source comments merely to satisfy `no-empty`; empty non-catch blocks remain errors. The rationale for each handler is recorded under its source path above.
