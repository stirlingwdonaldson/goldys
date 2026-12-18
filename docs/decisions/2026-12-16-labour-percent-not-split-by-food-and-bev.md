# Labour % is not split by Food and Bev

**Status:** Accepted 2026-12-16 by the owner, while planning Home in the owner-view
[information architecture](../design/information-architecture.md).

The information architecture said every headline can be viewed as Food, Bev or Both. Labour %
is the exception: it exists only for Both. Under Food or Bev its tile keeps its size and
place and says "Labour isn't split by Food and Bev".

## Why

Labour does not divide along Food and Bev. Floor and bussing staff serve both, and Admin
belongs to neither back nor front of house.

## Alternative considered

- **Back of house as Food, front of house as Bev** (BOH wages ÷ food sales, FOH wages ÷ bev
  sales). Pubs use kitchen and bar labour figures, but this charges all floor wages to drinks,
  leaves Admin out of both, and needs two more metrics. Rejected.

## Consequences

- The Labour % metric is one figure for the venue: all wages, Admin included, ÷ net sales
  ex GST.
- Labour targets are set for Both only.
- FOH and BOH percentages stay as Labour's department breakdown, not as Food and Bev. They
  move to net sales ex GST too, so FOH % + BOH % + Admin's share equals Labour %.
