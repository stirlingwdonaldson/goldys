from datetime import date
from decimal import Decimal

import pytest
from scrapling.parser import Selector

from scraper.lightspeed import parse_sales_summary, parse_taxes
from scraper.model import ExtractionError

SUMMARY = """
<table class="tableReportSummary"><tr><th>Sales Count Total</th><th></th><th>Sales Average</th><th></th>
<th>Total (inc. tax)</th></tr><tr><td>1091</td><td>x</td><td>$29.02</td><td>=</td><td>{headline}</td></tr></table>
<table class="tableData"><thead><tr><th>Date</th><th>Number of Sales</th><th>Net Amount</th><th>Tax Amount</th>
<th>Total</th><th>Sale Average</th></tr></thead><tbody><tr>
<td><table><tr><td>15 Dec 2026</td></tr><tr><td>14 Dec 2026</td></tr><tr><td>TOTAL</td></tr></table></td>
<td><table><tr><td>571</td></tr><tr><td>520</td></tr><tr><td>1091</td></tr></table></td>
<td><table><tr><td>$14,584.46</td></tr><tr><td>$14,203.73</td></tr><tr><td>$28,788.19</td></tr></table></td>
<td><table><tr><td>$1,458.27</td></tr><tr><td>$1,417.56</td></tr><tr><td>$2,875.83</td></tr></table></td>
<td><table><tr><td>$16,042.73</td></tr><tr><td>{day_total}</td></tr><tr><td>$31,664.02</td></tr></table></td>
<td><table><tr><td>$28.10</td></tr><tr><td>$30.04</td></tr><tr><td>$29.02</td></tr></table></td>
</tr></tbody></table>
"""

TAXES = """
<table class="tableData"><tr><th>Sale Type</th><th>Net Amount</th><th>Tax Amount</th><th>Total</th></tr>
<tr><td>Sale</td><td>$28,788.19</td><td>$2,875.83</td><td>$31,664.02</td></tr>
<tr><td>Refund</td><td>-$18.18</td><td>-$1.82</td><td>-$20.00</td></tr>
<tr><td></td><td>$28,770.01</td><td>$2,874.01</td><td>$31,644.02</td></tr></table>
"""

START, END = date(2026, 12, 14), date(2026, 12, 15)


def page(html: str) -> Selector:
    return Selector(f"<html><body>{html}</body></html>")


def test_sales_summary_reads_days_by_header():
    figures, checks = parse_sales_summary(
        page(SUMMARY.format(headline="$31,664.02", day_total="$15,621.29")), START, END, "site:1")
    gross = {f.period_start: f.value for f in figures if f.metric == "gross-sales"}
    assert gross == {date(2026, 12, 15): Decimal("16042.73"), date(2026, 12, 14): Decimal("15621.29")}
    assert {f.metric for f in figures} == {"sale-count", "net-sales", "sales-tax", "gross-sales"}
    assert any("headline" in c for c in checks)


def test_sales_summary_refuses_rows_that_do_not_reconcile():
    with pytest.raises(ExtractionError):
        parse_sales_summary(page(SUMMARY.format(headline="$31,664.02", day_total="$15,000.00")), START, END, "s")


def test_sales_summary_refuses_moved_columns():
    with pytest.raises(ExtractionError):
        parse_sales_summary(page(SUMMARY.replace("Net Amount", "Net")), START, END, "s")


def test_taxes_rows_and_total():
    figures, _ = parse_taxes(page(TAXES), START, END, "site:1")
    values = {f.metric: f.value for f in figures}
    assert values["refund-net"] == Decimal("-18.18")
    assert values["taxes-total"] == Decimal("31644.02")
