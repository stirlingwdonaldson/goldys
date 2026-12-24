# Owner view Data section: what is built and the known gaps

**Status:** Recorded 2026-12-17. Records the state of Data in `web/` after its first build,
under [the information architecture](../design/information-architecture.md) and
[the old-app route map](2026-12-16-old-app-route-map.md). The owner chose to leave these
gaps for now.

## Built

- **To review** (`/data/review`, and `/data` opens it): every open problem in one list,
  worst first. Source and conflict rows open their record sheet on the same page; invoices
  and recipes open on Stock & COGS.
- **Sources** (`/data/sources`): what is making figures partial first, then one quiet line
  per source. A source's sheet has a fetch-now action where the source allows one, with
  error text and run IDs folded under Technical details.
- **Conflicts and rules** (`/data/conflicts`): daily and item conflicts between Lightspeed
  and Cooking the Books, each resolved in a sheet by choosing the figure Goldy's uses, with
  an optional reason. Rules are listed in words.
- **Forecast accuracy** (`/data/forecast`, built 2026-12-18 as Forecast diagnostics): the shown
  forecast against the trial model, one run against actual sales, and the 30 newest runs. The
  Model and Backtest tabs went on 2026-12-24 with
  [the model they scored](2026-12-24-daily-forecast-and-trial-model.md).
  It opens the latest finished forecast; any past run opens from Runs and stays in the URL.
  Old `/forecasting` links go to Plan › Forecast.
- **Audit** (`/data/audit`): who chose which figure, when and why, and rule changes.

## Known gaps

- **Pages not built:** Products and categories, Issued reports, Explorer and Saved views.
  They are left out of the navigation so there are no dead links, and
  remain reachable in the classic app (`/classic`).
- **Fixed four-week window:** Sources and To review always look at the last four weeks,
  whatever period is selected in the header.
- **No count on the collapsed Data menu:** showing how many items are to review needs a
  change to the shared sidebar.
- **Rules are mostly read-only:** a conflict can set
  [a global rule](2026-12-22-lightspeed-differences-not-flagged.md); other editing is still done
  in the classic app, although the backend endpoints exist.
- **Not ported:** CSV uploads, OpenTable sync and the Lightspeed CSV import.
- **Overrides in live mode:** after a figure is chosen by hand, the real backend may keep
  listing that conflict; in demo the row disappears. Unchecked.
- **Live mode untested:** response shapes were matched to the backend's types by reading
  the code, not by running against it.

## Build order and what blocks retiring `frontend/`

Decided 2026-12-18 with the owner
([#407](https://github.com/stirlingwdonaldson/goldys/issues/407) item 10). Only the pages that
change figures or fix data block retiring `frontend/`. Food/Bev mappings come first, because
every Food/Bev split (`resolved_reporting_sales_between`) reads `product_reporting_mapping`,
and classic `/products` is its only writer.

| Order | Page | Blocks retiring `frontend/` |
|---|---|---|
| 1 | Products and categories: the category list, Food/Bev reporting mappings and their review queue | Yes |
| 2 | Rule editing in Conflicts and rules | Yes |
| 3 | CSV uploads, the Lightspeed CSV import and OpenTable sync, on Sources | Yes |
| 4 | Ask Goldy's conversation rename and delete | No |
| 5 | Explorer, including where a figure comes from | No |
| 6 | Saved views: deferred until the owner uses custom dashboards | No |
