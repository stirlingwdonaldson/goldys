# Daily forecast, holiday fix and a trial sales model

**Status:** Implemented 2026-12-24. The owner approved the plan: fix the faults, run the new
model beside the current one for 4–6 weeks, then decide on switching.

## Decisions

- **One forecast a day.** `ForecastSchedule` starts a net-sales run at 7:00am Melbourne time,
  after Lightspeed (about 6:03am) and OpenTable (5:30am) have loaded yesterday. It checks again
  at 10am, 1pm and on startup. It does nothing if a queued, running or finished run already has
  yesterday's sales. Before this, a run was made only when somebody pressed Update, and none had
  been made since 18 December.
- **Sales history ends yesterday.** Runs used to read today's part-day sales as a full day when
  they were made during trading.
- **Bookings are topped up from the end of yesterday.** Today is not over, so a day that is
  `n` days ahead uses the share of covers normally booked `n + 1` days out.
- **Public holidays are adjusted after the model.**
  - Monday to Thursday: 80% of the recent Sunday average plus 20% of that weekday's average.
  - Friday to Sunday: last year's lift for the same holiday.
  - With no trading to learn from, the day is forecast as ordinary and the run says so.
- **The bias correction stays, but learns only from its own model version.** It uses one run
  for each history date and waits for 21 different days in a lead bucket.
- **A week's likely range is 1.5 × the root of the summed squared daily half-widths.** Adding
  the daily lows and highs treated seven days as all wrong the same way. It covered 98% of weeks
  against the 80% it claims; the new range covers about 81%.
- **XGBoost and its diagnostics are gone.** They scored a different model from the forecast
  shown. Old runs keep their stored diagnostics, which the classic app still shows.
- **Item use follows the sales forecast.** Each item's forecast is its recent use per dollar of
  net sales, by weekday, applied to the net sales forecast. Sales have a slightly less than
  proportional effect (power 0.85). This replaces one TimesFM series for each item.

## The trial model

`ridge-gbm-svr-1` is the average of a robust ridge regression, a small LightGBM model and a
support-vector model. Each predicts sales relative to a usual day of that type. The only booking
input is covers booked at each lead from 0 to 14 days: party sizes, booking counts and tickets
added nothing in testing.

- It forecasts 14 days in every run and is stored on each forecast day as `trial`.
- If it fails, the run still succeeds with a notice.
- It is not shown on Plan, Home or Stock. **Data › Forecast accuracy** scores both models on the
  same days, from `GET /api/forecasting/accuracy`.
- Review it between 21 January and 4 February 2027. Switch only if it has the smaller average
  miss in both lead bands.

## Evidence

These are backtests on past days. Each forecast used only what was known at the time.

| Check | Before | After |
|---|---|---|
| Average miss on public holidays (166 forecasts) | $5,603 | $3,211 |
| Average miss on all days, shown forecast | $2,301 | $2,218 |
| Item use over 14 days, average error | 17.8% | 13.5% |

Removing the bias correction did not change the average miss, but left forecasts 4–5% low.

## Limits

- **No model tested gets every day within $1,000 or $2,000.** Single events, such as the $41,000
  Sunday on 11 October, are not in any input.
- **The correction starts again with each model version.** The shown forecast can run a few
  percent low for the first 3–4 weeks.
- **Weather, school-holiday and university inputs stay.** They did not improve accuracy, but the
  daily view shows them as context.
- **Rolling back the backend** to a version before this change needs the newer runs removed
  first, because it cannot read the `trial` and `history` fields.
