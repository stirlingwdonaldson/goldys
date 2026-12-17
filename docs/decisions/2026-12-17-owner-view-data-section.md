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
- **Audit** (`/data/audit`): who chose which figure, when and why, and rule changes.

## Known gaps

- **Pages not built:** Products and categories, Issued reports, Explorer, Saved views and
  Forecast diagnostics. They are left out of the navigation so there are no dead links, and
  remain reachable in the classic app (`/classic`).
- **Fixed four-week window:** Sources and To review always look at the last four weeks,
  whatever period is selected in the header.
- **No count on the collapsed Data menu:** showing how many items are to review needs a
  change to the shared sidebar.
- **Rules are read-only:** editing them is still done in the classic app, although the
  backend endpoints exist.
- **Not ported:** CSV uploads, OpenTable sync and the Lightspeed CSV import.
- **Overrides in live mode:** after a figure is chosen by hand, the real backend may keep
  listing that conflict; in demo the row disappears. Unchecked.
- **Live mode untested:** response shapes were matched to the backend's types by reading
  the code, not by running against it.
