# Labour % from one query, and sales only from finished trading days

**Status:** Proposed 2026-12-20. The owner asked for Labour % to come from a database
query, and Saturday 19 December showed net sales of $1,746 against Food $1,358 and Bev
$1,260.

## Labour %

`GET /api/labour/percent?from&to` answers Labour %, FOH % and BOH % from one SQL query
over `resolved_labour_day` and `resolved_daily_sales`, with each day's wages, FOH and BOH
wages and net sales ex GST, as
[the basis decision](2026-12-16-labour-percent-not-split-by-food-and-bev.md) defines.

- The ratios use only days that have both wages and net sales, so both sides cover the
  same days. The days left out are returned and shown as "Without …", as Food and Bev
  share does. The earlier derived metric withheld the ratio whenever a day was missing.
- FOH % and BOH % move to net sales ex GST here, so FOH + BOH + Admin's share equals
  Labour %. The catalog metrics `labour.foh_percent` and `labour.boh_percent` and the
  classic app still divide by gross sales.
- A chart week has a Labour % only when all seven days have both inputs.

## Finished trading days

A CTB revenue pull ran at 1:55 pm on Saturday 19 December. CTB reports the day under
way, so the pull stored a lunchtime total as Saturday's sales. Lightspeed had not sent
Saturday yet, so the resolver took CTB's figure. Food and Bev came from a CTB product
pull 16 minutes later, so they added up to more than net sales.

The daily and product sales projectors now ignore a source total recorded before the
venue's midnight at the end of its trading day. The day stays missing until a capture
from after that midnight arrives. The canonical rows are kept as they are.

When this was deployed, six earlier days (6, 8, 12 and 23 October and 2 and 3 November
2026) had only CTB product snapshots taken that evening. Their Food and Bev split
becomes missing at the next full product projection.
