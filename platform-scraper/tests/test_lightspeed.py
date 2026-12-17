from datetime import date
from decimal import Decimal

import pytest
from scrapling.parser import Selector

from scraper.lightspeed import parse_sales_summary, parse_taxes, sign_in_rejection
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


@pytest.mark.parametrize(
    ("status", "body", "kind"),
    [
        (400, "Sorry, the anti-bot check failed", "CAPTCHA_REQUIRED"),
        (400, "invalid_reCAPTCHA", "CAPTCHA_REQUIRED"),
        (400, "The CSRF token could not be verified.", "CSRF_REJECTED"),
        (400, "Incorrect email or password", "CREDENTIALS_REJECTED"),
        (401, "", "CREDENTIALS_REJECTED"),
        (403, '{"error":"password_expired","data":{}}', "PASSWORD_EXPIRED"),
        (440, "/login/forgotpassword", "PASSWORD_RESET_REQUIRED"),
        (500, "oops", "AUTH_FAILED"),
        (200, "https://my.kounta.com/login?isOtpRequired=1&otpType=email", "OTP_REQUIRED"),
        (200, "/profile?mfaReason=mfa_setup_required&gracePeriodCanSkip=0", "MFA_SETUP_REQUIRED"),
    ],
)
def test_sign_in_rejection_names_the_reason(status, body, kind):
    assert sign_in_rejection(status, body).kind == kind


def test_sign_in_rejection_keeps_response_text_out_of_the_message():
    error = sign_in_rejection(400, "Incorrect password for owner@example.com")
    assert "example.com" not in str(error)
    otp = sign_in_rejection(200, "/login?isOtpRequired=1&otpType=<script>&otpUserName=owner@example.com")
    assert str(otp) == "Lightspeed asked for a script sign-in code"


@pytest.mark.parametrize("body", ["https://my.kounta.com/profile", "/profile?isOtpRequired=0", ""])
def test_sign_in_success_is_not_a_rejection(body):
    assert sign_in_rejection(200, body) is None
