# Every account can see the forecast

**Status:** Accepted 2026-12-16 by the owner, while reviewing Plan in the owner-view
[information architecture](../design/information-architecture.md).

Every signed-in account can see the forecast on Plan › Forecast: the remaining weeks of the
financial year against target, with its uncertainty band. This is the first grant that is not
owner-only.

Accounts are owners and managers only; staff access stays out of scope
([DOC-016](2026-11-04-product-scope.md)). The grant does not settle any other manager
permission ([DOC-022](2026-11-04-product-scope.md)).

Running forecasts and the model diagnostics (model, backtest, runs, under Data) stay
owner-only, under the existing `forecasting` resource.

## Consequences

- The backend needs a read-only forecast resource, granted to every department and
  seniority, separate from `forecasting`.
- The targets shown beside the forecast become visible to every account with it.
