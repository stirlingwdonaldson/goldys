from __future__ import annotations

import re
from collections.abc import Iterable
from datetime import date
from decimal import Decimal

from scrapling.fetchers import FetcherSession
from scrapling.parser import Selector

from .model import Capture, ExtractionError, Figure, SourceError
from .values import close, day, label, money

BASE = "https://my.kounta.com"
SOURCE = "LIGHTSPEED_PORTAL"
_DATE_FORMATS = ("%d %b %Y", "%d %B %Y", "%a %d %b %Y")
_CSRF = re.compile(r"""csrfTokenValue\s*=\s*['"]([^'"]+)['"]""")


class LightspeedPortal:
    def __init__(self, email: str, password: str, site_id: str, company_id: str | None = None):
        self._email = email
        self._password = password
        self._site_id = site_id
        self._company_id = company_id
        self._session: FetcherSession | None = None
        self._client = None

    def __enter__(self) -> "LightspeedPortal":
        self._session = FetcherSession(impersonate="chrome", timeout=60, retries=3, retry_delay=5)
        self._client = self._session.__enter__()
        self._login()
        return self

    def __exit__(self, *exc) -> None:
        if self._session:
            self._session.__exit__(*exc)

    def _login(self) -> None:
        page = self._client.get(f"{BASE}/login")
        token = _CSRF.search(page.body.decode(errors="replace"))
        if page.status != 200 or not token:
            raise SourceError("LOGIN_PAGE_CHANGED", f"Login page returned {page.status} without a CSRF token")
        result = self._client.post(
            f"{BASE}/website/login",
            data={"email": self._email, "password": self._password, "YII_CSRF_TOKEN": token.group(1)},
            headers={"X-Requested-With": "XMLHttpRequest", "Referer": f"{BASE}/login"},
        )
        if result.status >= 400:
            raise SourceError("AUTH_FAILED", f"Lightspeed login returned HTTP {result.status}")
        if self._company_id:
            switched = self._client.post(f"{BASE}/profile/changecompany", params={"id": self._company_id})
            if switched.status >= 400:
                raise SourceError("COMPANY_SWITCH_FAILED", f"Company switch returned HTTP {switched.status}")

    def _report(self, path: str, start: date, end: date) -> tuple[dict, Selector, bytes]:
        params = {
            "DateFrom": start.isoformat(),
            "DateTo": end.isoformat(),
            "TabId": "custom",
            "SiteID": self._site_id,
            "TerminalID": "0",
            "hideDeleted": "1",
        }
        page = self._client.get(f"{BASE}/report/{path}", params=params)
        if page.status != 200:
            raise SourceError("HTTP_ERROR", f"/report/{path} returned HTTP {page.status}")
        if "/login" in str(page.url) or page.css("input[type=password]"):
            raise SourceError("SESSION_REJECTED", f"/report/{path} redirected to sign-in")
        return {"path": f"/report/{path}", "params": params}, page, page.body

    def sales_summary(self, start: date, end: date, venue_date: date) -> Capture:
        request, page, body = self._report("salesummary", start, end)
        capture = Capture(SOURCE, "sales-summary", venue_date, request, "text/html", body)
        _guard(capture, lambda: parse_sales_summary(page, start, end, f"site:{self._site_id}"))
        return capture

    def taxes(self, start: date, end: date, venue_date: date) -> Capture:
        request, page, body = self._report("taxes", start, end)
        capture = Capture(SOURCE, "taxes", venue_date, request, "text/html", body)
        _guard(capture, lambda: parse_taxes(page, start, end, f"site:{self._site_id}"))
        return capture


def _guard(capture: Capture, parse) -> None:
    try:
        capture.figures, capture.checks = parse()
    except ExtractionError as e:
        capture.error = str(e)


def find_table(page: Selector, required: Iterable[str]) -> tuple[Selector, list[str]]:
    wanted = [label(r) for r in required]
    for table in page.css("table"):
        headers = [label(th.get_all_text()) for th in table.css("tr:first-child > th")] or [
            label(th.get_all_text()) for th in table.css("th")
        ]
        if all(w in headers for w in wanted):
            return table, headers
    raise ExtractionError(f"No table with headers {list(required)}")


def _column_values(table: Selector, column: int) -> list[str]:
    body_rows = [r for r in table.css(":scope > tbody > tr, :scope > tr, :scope > tfoot > tr") if r.css(":scope > td")]
    nested = []
    for row in body_rows:
        cells = row.css(":scope > td")
        if column < len(cells) and cells[column].css("tr"):
            nested.extend(_text(r) for r in cells[column].css("tr"))
    if nested:
        return nested
    values = []
    for row in body_rows:
        cells = row.css(":scope > td")
        if column < len(cells):
            values.append(_text(cells[column]))
    return values


def _text(node: Selector) -> str:
    return re.sub(r"\s+", " ", node.get_all_text(strip=True) or "").strip()


def parse_sales_summary(page: Selector, start: date, end: date, scope: str) -> tuple[list[Figure], list[str]]:
    table, headers = find_table(page, ["Date", "Number of Sales", "Net Amount", "Tax Amount", "Total"])
    columns = {name: _column_values(table, headers.index(label(name))) for name in
               ["Date", "Number of Sales", "Net Amount", "Tax Amount", "Total"]}
    lengths = {len(v) for v in columns.values()}
    if len(lengths) != 1:
        raise ExtractionError(f"Sales summary columns have different lengths {sorted(lengths)}")
    labels = columns["Date"]
    if not labels or label(labels[-1]) != "total":
        raise ExtractionError("Sales summary has no TOTAL row")
    metrics = {
        "Number of Sales": ("sale-count", "COUNT", "NOT_APPLICABLE"),
        "Net Amount": ("net-sales", "AUD", "EX_TAX"),
        "Tax Amount": ("sales-tax", "AUD", "TAX_ONLY"),
        "Total": ("gross-sales", "AUD", "INC_TAX"),
    }
    figures: list[Figure] = []
    checks: list[str] = []
    days = [day(d, _DATE_FORMATS) for d in labels[:-1]]
    if len(set(days)) != len(days):
        raise ExtractionError("Sales summary repeats a date")
    outside = [d for d in days if d < start or d > end]
    if outside:
        raise ExtractionError(f"Sales summary returned dates outside {start}..{end}: {outside[:3]}")
    for column, (metric, unit, tax) in metrics.items():
        values = [money(v) for v in columns[column]]
        total = values[-1]
        if not close(sum(values[:-1], Decimal(0)), total):
            raise ExtractionError(f"{column} days sum to {sum(values[:-1])}, report total {total}")
        checks.append(f"{metric}: {len(days)} days reconcile to TOTAL {total}")
        figures += [Figure(metric, scope, "DAY", d, d, v, unit, tax) for d, v in zip(days, values)]
    nets = dict(zip(days, (money(v) for v in columns["Net Amount"])))
    taxes = dict(zip(days, (money(v) for v in columns["Tax Amount"])))
    for d, gross in zip(days, (money(v) for v in columns["Total"])):
        if not close(nets[d] + taxes[d], gross):
            raise ExtractionError(f"{d}: net {nets[d]} + tax {taxes[d]} != total {gross}")
    checks.append("net + tax = total on every day")
    headline = _headline_total(page)
    if headline is not None:
        if not close(headline, money(columns["Total"][-1])):
            raise ExtractionError(f"Headline total {headline} disagrees with table TOTAL")
        checks.append("headline Total (inc. tax) matches table TOTAL")
    return figures, checks


def _headline_total(page: Selector) -> Decimal | None:
    try:
        table, headers = find_table(page, ["Total (inc. tax)"])
    except ExtractionError:
        return None
    values = _column_values(table, headers.index(label("Total (inc. tax)")))
    return money(values[0]) if values else None


def parse_taxes(page: Selector, start: date, end: date, scope: str) -> tuple[list[Figure], list[str]]:
    table, headers = find_table(page, ["Sale Type", "Net Amount", "Tax Amount", "Total"])
    kinds = _column_values(table, headers.index(label("Sale Type")))
    nets = [money(v) for v in _column_values(table, headers.index(label("Net Amount")))]
    taxes = [money(v) for v in _column_values(table, headers.index(label("Tax Amount")))]
    totals = [money(v) for v in _column_values(table, headers.index(label("Total")))]
    if not (len(kinds) == len(nets) == len(taxes) == len(totals)) or len(kinds) < 2:
        raise ExtractionError("Taxes table rows are incomplete")
    if kinds[-1].strip():
        raise ExtractionError("Taxes table has no unlabelled total row")
    figures: list[Figure] = []
    for i, kind in enumerate(kinds[:-1]):
        slug = re.sub(r"[^a-z0-9]+", "-", kind.lower()).strip("-")
        if not slug:
            raise ExtractionError("Taxes row without a sale type")
        figures += [
            Figure(f"{slug}-net", scope, "PERIOD", start, end, nets[i], "AUD", "EX_TAX"),
            Figure(f"{slug}-tax", scope, "PERIOD", start, end, taxes[i], "AUD", "TAX_ONLY"),
            Figure(f"{slug}-total", scope, "PERIOD", start, end, totals[i], "AUD", "INC_TAX"),
        ]
    for series, name in ((nets, "net"), (taxes, "tax"), (totals, "total")):
        if not close(sum(series[:-1], Decimal(0)), series[-1]):
            raise ExtractionError(f"Taxes {name} rows do not sum to the total row")
    figures += [
        Figure("taxes-net", scope, "PERIOD", start, end, nets[-1], "AUD", "EX_TAX"),
        Figure("taxes-tax", scope, "PERIOD", start, end, taxes[-1], "AUD", "TAX_ONLY"),
        Figure("taxes-total", scope, "PERIOD", start, end, totals[-1], "AUD", "INC_TAX"),
    ]
    return figures, ["sale-type rows reconcile to the total row"]
