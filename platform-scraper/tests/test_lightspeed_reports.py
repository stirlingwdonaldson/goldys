from datetime import date
from decimal import Decimal

import pytest
from scrapling.parser import Selector

from scraper.lightspeed import (
    grid_page_count,
    parse_hourly_sales,
    parse_reconciliation,
    parse_refunds,
    parse_sales_by_category,
    parse_wastage,
)
from scraper.model import ExtractionError

D14, D15 = date(2026, 12, 14), date(2026, 12, 15)


def page(html: str) -> Selector:
    return Selector(f"<html><body>{html}</body></html>")


def grid(head: list[str], rows: list[list[str]], foot: list[str], summary: str = "") -> Selector:
    th = "".join(f"<th>{h}</th>" for h in head)
    body = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>" for r in rows) or (
        f'<tr><td colspan="{len(head)}" class="empty">No information to show yet</td></tr>')
    tf = "".join(f"<td>{c}</td>" for c in foot)
    div = f'<div class="summary">{summary}</div>' if summary else ""
    return page(f'{div}<table class="datatable vartable tableData"><thead><tr>{th}</tr></thead>'
                f"<tbody>{body}</tbody><tfoot><tr>{tf}</tr></tfoot></table>")


ZHEAD = ["#", "Date", "Site", "Register", "Staff", "Counted", "Recorded", "Variance", ""]
CLOSES = [
    ["001985", "Tue 15/12/2026 23:24", "Venue", "BAR 1", "S", "$16,042.43", "$16,042.73", "$-0.30", ""],
    ["001984", "Mon 14/12/2026 23:18", "Venue", "BAR 2", "S", "$15,596.79", "$15,601.29", "$-4.50", ""],
    ["001983", "Mon 14/12/2026 00:16", "Venue", "BAR 3", "S", "$25,107.15", "$25,107.15", "$0.00", ""],
]
ZFOOT = ["Total", "", "", "", "", "$56,746.37", "$56,751.17", "$-4.80", ""]


def test_reconciliation_reads_every_close_across_pages():
    pages = [grid(ZHEAD, CLOSES[:2], ZFOOT, "1-2 of 3 items"), grid(ZHEAD, CLOSES[2:], ZFOOT, "3-3 of 3 items")]
    figures, _ = parse_reconciliation(pages, D14, D15)
    counted = {f.scope: f.value for f in figures if f.metric == "takings-counted"}
    assert counted == {"close:001985": Decimal("16042.43"), "close:001984": Decimal("15596.79"),
                       "close:001983": Decimal("25107.15")}
    assert {f.period_start for f in figures if f.scope == "close:001983"} == {D14}


def test_reconciliation_refuses_a_missing_page():
    with pytest.raises(ExtractionError, match="lists 3 items"):
        parse_reconciliation([grid(ZHEAD, CLOSES[:2], ZFOOT, "1-2 of 3 items")], D14, D15)


def test_reconciliation_refuses_wrong_variance():
    rows = [r[:] for r in CLOSES]
    rows[0][7] = "$-0.40"
    with pytest.raises(ExtractionError, match="variance"):
        parse_reconciliation([grid(ZHEAD, rows, ZFOOT)], D14, D15)


def test_grid_page_count_from_summary():
    assert grid_page_count(grid(ZHEAD, CLOSES, ZFOOT, "1-10 of 57 items")) == 6
    assert grid_page_count(grid(ZHEAD, CLOSES, ZFOOT)) == 1


CATEGORY = """
<table class="tableListing tableReportSummary"><tr><th>Best Selling Category</th><th>Quantity</th><th>Value</th></tr>
<tr><td>FB FAST BAR</td><td>837</td><td>$ 11,650.29</td></tr></table>
<table class="items"><thead><tr><th>Position</th><th>Category</th><th>Net Amount</th><th>Tax Amount</th><th>Total</th>
<th>Quantity</th><th>Cost</th><th>Gross Profit (%)</th></tr></thead><tbody>
<tr><td>1</td><td>FAST BAR</td><td>$10,592.50</td><td>$1,057.79</td><td>$11,650.29</td><td>837</td><td>$1,779.33</td><td>85%</td></tr>
<tr><td>2</td><td>{second}</td><td>$6,187.40</td><td>$617.40</td><td>{total}</td><td>416</td><td>$81.72</td><td>99%</td></tr>
</tbody></table>
"""


def category(second: str = "FOOD MENU", total: str = "$6,804.80") -> Selector:
    return page(CATEGORY.format(second=second, total=total))


def test_sales_by_category_per_day():
    figures, _ = parse_sales_by_category({D14: category(), D15: category()}, D14, D15)
    gross = {(f.period_start, f.scope): f.value for f in figures if f.metric == "category-gross-sales"}
    assert gross[(D15, "category:FOOD MENU")] == Decimal("6804.80")
    assert len(gross) == 4


def test_sales_by_category_refuses_bad_row_and_missing_day():
    with pytest.raises(ExtractionError, match="net \\+ tax"):
        parse_sales_by_category({D14: category(total="$6,800.00"), D15: category()}, D14, D15)
    with pytest.raises(ExtractionError, match="repeated"):
        parse_sales_by_category({D14: category(second="FAST BAR"), D15: category()}, D14, D15)
    with pytest.raises(ExtractionError, match="covers"):
        parse_sales_by_category({D14: category()}, D14, D15)


def hourly(hours: list[str] | None = None) -> Selector:
    labels = hours or [f"{12 if h % 12 == 0 else h % 12} {'am' if h < 12 else 'pm'}" for h in range(24)]
    rows = "".join(
        f"<tr><td>{h}</td><td>${i * 10}.00</td><td>${i}.50</td></tr>" for i, h in enumerate(labels))
    return page('<table class="tableReportSummary"><tr><th>Best Hour</th></tr><tr><td>7 pm $1</td></tr></table>'
                '<table class="tableData"><tr><td><table><tr><th></th><th>14 Dec 2026</th><th>15 Dec 2026</th></tr>'
                f"{rows}</table></td></tr></table>")


def test_hourly_sales_one_figure_per_day_and_hour():
    figures, _ = parse_hourly_sales(hourly(), D14, D15)
    values = {(f.period_start, f.scope): f.value for f in figures}
    assert len(values) == 48
    assert values[(D14, "hour:19")] == Decimal("190.00")
    assert values[(D15, "hour:00")] == Decimal("0.50")


def test_hourly_sales_refuses_missing_hour():
    labels = [f"{12 if h % 12 == 0 else h % 12} {'am' if h < 12 else 'pm'}" for h in range(23)]
    with pytest.raises(ExtractionError, match="24 hours"):
        parse_hourly_sales(hourly(labels), D14, D15)


RHEAD = ["Staff Name", "Reason", "# Refunds", "Refund Amount"]


def test_refunds_daily_totals_and_empty_day():
    days = {
        D14: [grid(RHEAD, [["S", "Entry Error", "1", "$20.00"], ["S", "Staff Error", "2", "$13.21"]],
                   ["", "Total", "3", "$33.21"], "1-2 of 2 items")],
        D15: [grid(RHEAD, [], ["", "Total", "0", "$0.00"])],
    }
    figures, _ = parse_refunds(days, D14, D15, "site:1")
    values = {(f.period_start, f.metric): f.value for f in figures}
    assert values[(D14, "refund-amount")] == Decimal("33.21")
    assert values[(D14, "refund-count")] == Decimal("3")
    assert values[(D15, "refund-amount")] == Decimal("0.00")


def test_refunds_refuses_rows_that_miss_the_total():
    days = {D14: [grid(RHEAD, [["S", "Entry Error", "1", "$20.00"]], ["", "Total", "1", "$25.00"])],
            D15: [grid(RHEAD, [], ["", "Total", "0", "$0.00"])]}
    with pytest.raises(ExtractionError, match="Total row"):
        parse_refunds(days, D14, D15, "site:1")


WHEAD = ["Product", "Reason", "Qty", "Net Cost", "Tax Amount", "Total Cost", "Lost Sales(Inc.)"]


def test_wastage_daily_totals():
    rows = [["Pint", "STAFF ERROR", "3", "$5.46", "$0.54", "$6.00", "$48.00"],
            ["Pot", "STAFF CONSUMPTION", "1", "$1.74", "$0.17", "$1.91", "$14.00"]]
    foot = ["", "", "Total", "$7.20", "$0.71", "$7.91", "$62.00"]
    days = {D14: [grid(WHEAD, rows, foot)], D15: [grid(WHEAD, [], ["", "", "Total", "$0.00", "$0.00", "$0.00", "$0.00"])]}
    figures, _ = parse_wastage(days, D14, D15, "site:1")
    values = {(f.period_start, f.metric): f.value for f in figures}
    assert values[(D14, "wastage-net-cost")] == Decimal("7.20")
    assert values[(D14, "wastage-lost-sales")] == Decimal("62.00")
    assert values[(D15, "wastage-total-cost")] == Decimal("0.00")


def test_wastage_refuses_moved_columns():
    days = {D14: [grid([h.replace("Net Cost", "Cost") for h in WHEAD], [], ["", "", "Total", "$0", "$0", "$0", "$0"])],
            D15: [grid(WHEAD, [], ["", "", "Total", "$0.00", "$0.00", "$0.00", "$0.00"])]}
    with pytest.raises(ExtractionError):
        parse_wastage(days, D14, D15, "site:1")
