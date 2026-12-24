# Net-sales forecast: weekday pickup curve and bias correction

**Changed 2026-12-24** by [the daily forecast decision](2026-12-24-daily-forecast-and-trial-model.md):
the pickup lead, which runs the bias correction learns from, and the end of the XGBoost
diagnostics.

The TimesFM net-sales forecast uses booked covers for future days, but those days are not
fully booked yet. Before this change it topped up each future day's book with one exponential
pickup curve. That curve was fitted to the current partial book and pooled across all
weekdays. Two changes replace it:

1. A **weekday × lead pickup curve** learned from real as-of reservation history.
2. A **half-strength bias correction** learned from recent forecast runs against actual sales.

## Evidence

The evidence is a rolling-origin backtest run on 14 December 2026. It covered 70 cutoffs
from 1 December 2025 to 11 November 2026 and forecast 28 days ahead from each. Results are
scored on cutoffs from 30 January 2026, a total of 1,606 forecast days.

- **The real book was rebuilt from reservation history**, using reservation creation and
  cancellation times. The rebuilt books matched resolved booked covers on 998 of 998 days.
- **Real fill shares** at 1, 7 and 28 days out were 84%, 44% and 15%. The production curve
  assumed 93%, 60% and 15%.
- **Weekdays differ sharply.** Seven days out, Saturday is 64% booked and Tuesday 19%.
  Production therefore over-forecast Saturday by about 7% and under-forecast Tuesday to
  Thursday by 15–20%.

| Setup | WAPE | Bias |
|---|---|---|
| Production (pooled curve) | 15.2% | −5.2% |
| Weekday curve, additive top-up | 14.0% | −7.0% |
| Weekday curve + half-strength bias correction | 13.3% | −3.5% |
| Perfect knowledge of the final book (ceiling) | 9.5% | −1.1% |

- **Full-strength bias correction did worse than half strength**, because it lags seasonal
  turns.
- **A ratio top-up did worse than the additive top-up:** observed ÷ share was 16.0%
  against 14.0%. So was a per-weekday-and-lead regression, at 14.4%.

## Design

- **As-of books are a resolved projection.** `resolved_reservation_pickup` holds, for each
  trading date and each lead from 0 to 60 days, the covers on the book at the end of that
  venue day. `ReservationProjector` rebuilds it from canonical reservations using the same
  inclusion rule as booked covers: no walk-ins, cancelled bookings removed from the day
  they were cancelled. The table is written with JDBC batches because a full rebuild writes
  61 rows per date.
- **Unplaceable reservations are left out of every lead.** These are reservations with no
  creation time and cancellations with no cancellation time. Because the curve is the
  ratio of each lead's book to the lead-0 book, leaving them out of every lead keeps the
  ratio unbiased.
- **Forecasting reads the projection through `semantic.ReservationPickupQuery`**, so the
  rule that forecasting is a leaf still holds.
- **`PickupCurve` pools the previous 365 days** into a ratio of sums per weekday and lead,
  so busy days count for more.
  - A weekday with fewer than 200 settled covers gets no row.
  - The forecast service then keeps its own pooled fit for that weekday.
  - Shares are clamped to the range 2%–100%.
- **The curve is sent as `pickup_curve`**: seven rows, Monday first. It is stored in the
  run's input snapshot.
- **The forecast service keeps the additive top-up**, observed + (1 − share) × weekday
  mean, using the weekday share in place of the pooled one.
- **`BiasCorrection` learns from recent net-sales forecast runs that succeeded.** It uses
  their forecast days in the previous 56 days, excluding yesterday because its sales may
  still be importing.
  - Each lead bucket (1–7, 8–14 and 15+ days) gets its own factor. The factor is
    1 + 0.5 × (Σ actual ÷ Σ model median − 1), clamped to 0.8–1.25.
  - A bucket with fewer than 20 forecast days is left unchanged.
  - The factor scales the p10, median and p90, and also the food and beverage split.
  - The run's notices state the factors that were applied.
- **Corrections never compound.** Each forecast day stores the uncorrected `modelMedian`,
  and the correction is learned from that, not from the shown median. Runs saved before
  this change have no `modelMedian` and were uncorrected, so their shown median is used.

## Limits

- **The book is replayed with each reservation's latest party size.** Party-size changes
  made before the visit are not replayed.
- **The live book is read during the day,** while the curve is defined at the end of each
  day. The lead-0 and lead-1 shares are therefore slightly optimistic for today and
  tomorrow.
- **The XGBoost twin's own backtest still uses simulated book maturity.** Its diagnostics
  therefore overstate accuracy. Moving it to real as-of books is separate work, as are
  widening the p10–p90 range (actual coverage is about 70% against the 80% target) and
  matching the bookings input between history and future days.
