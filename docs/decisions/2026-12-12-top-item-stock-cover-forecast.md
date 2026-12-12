# Top-item stock cover forecast

Owners and managers can see a usage forecast for the venue's top 15 stock items. It is
compared with the stock expected on hand and with recent orders, and a day is flagged
when forecast usage exceeds the stock expected on hand. Endpoint:
`GET /api/stock-cover/top-items?horizonDays=N`. It requires `inventory.stock` and
`sale-items.metrics` read access.

## Two-week limit

**Item forecasts are limited to 14 days (2 weeks) ahead.** The limit is enforced in three
places:

- the API, where any value above 14 is rejected;
- the TimesFM `/forecast/series` endpoint, where `horizon` is capped at 14;
- the screen, which shows the limit next to the forecast.

Stock cover is an ordering question, and supplier ordering cycles are a week or shorter.
Beyond two weeks, menu changes, events and recipe edits make a daily per-item forecast
unreliable, and the owner asked for this limit.

## How the forecast is built

- **Sizes are combined through recipes, not names.** Each sold item matches its CTB
  recipe using the existing sale-to-recipe matcher. Each recipe stock line then converts a
  serve into the stock item it draws on. For example, a Carlton pint is 570 ml, a pot
  285 ml and a jug 1,140 ml, all from the same 50 l keg. The pint, pot and jug are
  therefore one item by construction.
  - Units are converted only within volume, mass or count.
  - CTB's usable percentage is applied, as CTB does when it costs a serve.
  - Recipe quantities cover the whole recipe, so they are divided by its portion count.
- **Quantities are stock packs.** CTB stocktake and invoice quantities are counted in
  packs (kegs, bottles, bags), whatever their unit label says. Production shows this:
  quantity × unit cost equals line value, and the unit cost matches the recipe's cost per
  pack. Examples:
  - A vodka count is labelled "ml" but its quantity is 19.15 bottles.
  - A keg count is labelled "litres" but its quantity is 6.632 kegs.

  A stocktake or invoice line is used only when its unit cost is between half and twice
  the recipe's cost per pack. Lines outside that range are left out and counted in a
  notice.
- **Ranking is by stock volume used.** Items are ranked by litres or kilograms used over
  the last 56 days, as the owner chose. Only stock invoiced in the last 90 days is
  ranked, which excludes water and postmix. Stock counted as "each" is not ranked,
  because it has no volume.
- **The forecast model is TimesFM, one series per item.** Each item's series is its daily
  pack usage for the last 182 days.
  - A trading day with no sale of the item counts as zero.
  - A day with no sales evidence at all stays missing.
  - Series with fewer than 28 known days get no forecast.
  - Negative quantiles are clipped to zero.
  - Trailing missing days are forecast through, so forecast dates never shift.
- **Expected on hand** is the latest complete stocktake, plus invoice quantities dated on
  or after the count, minus recipe usage from the count date to yesterday.
  - The count is treated as opening stock on its date.
  - Stocktake completeness uses the same rule as the Stocktakes screen (see
    [stock and wastage previews](2026-12-12-stock-wastage-previews.md)).
  - From today, each day adds that day's invoiced deliveries and subtracts the median
    forecast.
  - A day is a **shortfall** when its median forecast is more than the expected stock
    plus that day's deliveries.
- **Stock orders are header-only.** CTB exposes no stock-order lines, so an open order
  can only be matched to an item by its supplier. An order counts as open when its status
  is `NONE` or `WAIT_FOR_PDF_INV` and it was placed in the last 21 days; credit notes and
  templates are excluded. A shortfall with an open order from the item's supplier is
  shown as `SHORTFALL_OPEN_ORDER`. The order's quantity is unknown, so it is never added
  to expected stock.

## Known limits

- **Recipe links.** Usage counts only items with a recipe link that can be converted. The
  screen shows the share of items sold that convert; it was 91% of serves over 8 weeks
  in December 2026.
- **Sub-recipes.** Sub-recipe ingredients, such as sauces and batches, are not expanded.
- **Batch recipes.** A recipe whose single portion is over 3 l or 3 kg is treated as a
  batch and left unconverted. Production had a side of aioli linked to a 22 l aioli
  batch, which would have charged a whole batch to each serve.
- **Forecasts are not stored.** They are calculated when the screen is opened and cached
  in memory per input. They are therefore not issued forecasts, and cannot later be
  compared with actuals.
- **Count timing.** Whether a count was taken before or after trade, and whether
  same-day deliveries came before it, is not recorded. The calculation assumes the count
  was taken before trade and before same-day deliveries.
- **Order quantities.** Unreceived order quantities are unavailable until a CTB
  stock-order line source is proven.
