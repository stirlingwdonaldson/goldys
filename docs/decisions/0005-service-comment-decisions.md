# ADR 0005: Service and operational decisions extracted from code comments

Status: Accepted (recording existing implementation decisions, 2026-12-03).

## Context

Service runtimes, synthetic verification helpers and deployment configuration carried rationale in comments. The comment cleanup moves those decisions here without changing executable statements. Original locations below identify the source before cleanup; historical dates and quoted limits describe the existing implementation, not new operational acceptance.

## Decision

Keep Spring as the durable authority for worker jobs and native Pi sessions. Fence admission and serialize snapshots; reserve conservative request charges even on failure. Bind provider credentials, research topics and broker destinations to trusted configuration rather than model input. Treat worker loss as a supervised failure rather than replay permission.

Keep script execution on the analysis VM, bounded and offline. End every sandbox process before inspecting validated output, preserve single-slot admission through serialization, and avoid source bytes or diagnostics in logs. Deployment and recovery helpers retain their existing read-only or explicitly operator-invoked boundaries. This ADR grants no production-operation authority.

Keep inference warmup asynchronous and model dependencies lazy, with persistent model caches. Forecasts remain anchored to labelled revenue dates, exclude future target leakage and separate observed reservations from estimates. Missing optional drivers stay missing; XGBoost diagnostics cannot suppress a TimesFM forecast. Preserve net/gross share consistency, recursive lag behavior, chronological evaluation and the existing calendar provenance and fallback qualifications.

Keep OpenTable DevTools private and use the headed owner-assisted browser with a local relay and joint lifecycle. Keep production and disposable development projects separate, preserve stable SFTP host keys, keep credential inputs out of browser builds and immutable image layers, and retain explicit activation gates. Known implementation gaps are tracked as issues instead of accepted here.

## Consequences

Rationale now has one documentation destination. Tests continue to express executable expectations. Changes to these boundaries require reviewing the relevant source and its current tests; the retained source text below is historical rationale and does not override architecture invariants, source-access acceptance, or production safeguards.

## Worker lifecycle and trust boundaries

In `agent-worker/src/`, Spring stores durable session bytes and Pi interprets its native conversation tree. One claim maps to one native session. Snapshot writes run serially; cumulative event objects are detached before asynchronous persistence. Pi 1.5.2 emits `message_end` before appending the completed message, so persistence waits one microtask. Admission is fenced in Spring before aborting queued work. If Spring cannot be reached, lease expiry remains the fallback; exception bodies do not become public output.

Provider keys come only from explicitly injected credentials. Private Spring and broker origins are fixed. Research accepts closed public topics and does not transmit supplied URLs, free text or private model context. Request reservations include failure and retries, and unknown prices never imply a free request. The recorded 16 November 2026 price review used peak USD prices and a conservative 2 AUD/USD bound; that is historical review evidence, not a guarantee of present provider pricing.

## Offline sandbox lifecycle

`analysis-sandbox/` belongs on the analysis VM, never the application VM. Trusted workers submit bounded bytes rather than Docker options or host paths. Docker privileges remain with the broker; generated scripts have no network. Output collection happens after all sandbox processes stop and accepts only regular single-link files. Serialization and response writing retain the admission slot. Broker loss never adopts or replays an orphan. Diagnostics exclude scripts, private bytes and Docker exception content.

The systemd broker requires mounts visible to Docker: `PrivateTmp` and `ProtectSystem` would introduce incompatible mount namespaces. Egress allows loopback only for reviewed TLS tunnels; unrelated HTTPS destinations resolve publicly rather than into arbitrary LAN hosts. Fixed extraction and validation happen in fresh offline sandboxes with bounded valid output.

## Inference and forecasts

`forecast-service/` and `product-classify-service/` import expensive inference dependencies lazily. Background warmup keeps health responsive and avoids a first-request model download; persistent volumes preserve weights across restarts. Forecast installation selects CPU PyTorch before other dependencies to avoid CUDA downloads. Classification's singleton projection handles PCA's minimum-sample constraint, while parent IDs and subtree sizes preserve deterministic dendrogram shape.

TimesFM uses covariates known across both history and horizon. Target lags belong only to the diagnostic twin. The cutoff is the last labelled net-revenue date: future reservation-only dates are not historical target context. Horizon dates and covariates stay aligned to that cutoff. Diagnostic model failure returns the headline forecast with qualification instead of failing the entire response.

Food share uses gross food divided by gross food plus beverage, then splits predicted net revenue; mixing gross food with a net denominator would distort the split. Recursive forecasts write predictions back before the next day's lag calculation. Rolling features shift first so they cannot see the target day. Labour features remain excluded. Chronological holdout and expanding-window validation train on past data; share models exclude net-revenue lags. Sparse booked covers are gated, and constant/all-missing features are omitted instead of implying evidence.

Observed reservation snapshots remain distinct from maturity-adjusted estimates. An absent observed book stays absent even when a weekday estimate exists. Maturity/backtest simulations are qualified estimates. The missing historical booking/weather inputs are tracked separately as a limitation, not accepted as equivalent historical observations.

## Calendar and external-driver provenance

`forecast-service/external.py` retains the source schema with missing values when optional fetchers degrade. DataVic wins when a manual holiday entry overlaps it. Melbourne Cup has a computed first-Tuesday-of-November safety net. Fixture-dependent holidays are entered when confirmed; one-off events remain empty rather than guessed. School holidays are inferred only inside published term-boundary coverage, keeping uncovered dates missing.

University YAML dates are inclusive and carry verification flags. Local campus weights are a rough demand assumption. The maintained calendar sources are RMIT important dates and UniMelb dates; yearly updates copy teaching, break and assessment boundaries and mark verified only after checking official pages. The fallback calendar is a qualified approximate feature, not verified evidence.

Weather aggregates cover venue trading hours: Friday through Sunday use the earlier opening. Observation fetches are cached by month through yesterday so narrower requests reuse stable keys, then results are trimmed. Observations win forecast overlap. Precipitation probability is forecast-only; an absent probability column degrades to missing rather than breaking aggregation.

## Browser and configuration boundaries

`opentable-browser/` runs headed Chromium for owner-assisted sign-in with no stealth or fingerprint changes. Chromium's loopback DevTools endpoint is relayed internally, and the backend uses its container IP because DevTools rejects hostname Host headers. DevTools provides full session control, so its network remains private. Joint process exit restarts the relay and browser together; stale profile locks are removed on restart. Browser sandbox disabling is a tracked gap, not a rationale accepted by this ADR.

`docker-compose*.yml` separates production project names and volumes from disposable development instances. The development database uses host port 5433 to avoid a native 5432 server. Model services remain internal in production. SFTP identity/ownership and SSH host keys persist across restarts. The OpenTable profile contains a live login and stays out of backups. Browser build variables and source-map upload secrets keep their existing build/runtime distinction. Loopback binding is the default when a private edge tunnel terminates traffic; public binding requires the existing firewall boundary.

The `.env.example` assignment examples remain functional configuration documentation. Optional features and one-off replays keep their existing explicit gates and ordering. Sale-recipe costs retain the recorded owner assumption that CTB portion costs exclude GST; if that assumption fails, margin output must be withheld. Pi analysis/files remain gated by separate file-policy acceptance. `.gitignore` preserves the distinction between local scratch data and committed forecast fixtures.

## Operational evidence and recovery

`ops/audits/`, `ops/recovery/` and `ops/releases/` distinguish aggregate evidence, rehearsal and apply authority. Read-only helpers keep forced read-only sessions and bounded timeouts; database error text may contain source values and is not printed. Retained dates are preserved, with cutoffs applied as views. Candidate metadata is not an approved inventory cutoff or a completeness certificate.

Recovery browser requests validate complete previews, not a caller's digest alone. Operator modes cannot cross within one invocation. Intent is persisted before a write; receipt IDs are retained before trusting success. Lost responses remain unknown even if the server committed. Reconciliation annotates original intent and response rather than overwriting them. A new retry requires fresh previews and evidence. Any conflict blocks the first write. Verification does not itself apply recovery.

Worker installation, packaging, certificate staging and updating keep separate activation steps. Shared egress helpers are not replaced beneath live workers; conflicting enabled workers are prevented from racing on reboot. Updates preserve credentials and compatible preflight tooling for rollback, inspect actual containers before declaring termination, and leave the installed worker stopped. Monitoring probes check the served certificate and use the fixed private monitoring destination. Proxy snapshot limits account for Java-character UTF-8 expansion, and DNS resolution accommodates backend redeploys.

## Sandcastle isolation

`.sandcastle/main.mts` uses a dedicated subscription login and refuses ambient dotenv credentials. Host-side issue fetching transfers issue text, not GitHub authentication, into the sandbox. Native provider PATH includes the resolved Codex binary directory, which is mounted read-only when native sandboxing hides its default installation. The temporary approval-flag compatibility adapter is tracked separately for removal after upstream support.

## Traceability

The [service comment audit](../comment-audit-services.md) records each original path, line, category, action and source text. That audit provides archival traceability; the grouped decisions above are the maintained rationale.
