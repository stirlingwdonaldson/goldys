from __future__ import annotations

import json
import math
import re
from collections.abc import Iterable
from datetime import date, datetime, timedelta
from decimal import Decimal
from urllib.parse import parse_qs, urlsplit

from scrapling.fetchers import FetcherSession
from scrapling.parser import Selector

from .cookies import keep_host_cookies_when_a_parent_domain_cookie_is_deleted
from .model import Capture, ExtractionError, Figure, SourceError
from .values import close, day, label, money, number

BASE = "https://my.kounta.com"
SOURCE = "LIGHTSPEED_PORTAL"
_DATE_FORMATS = ("%d %b %Y", "%d %B %Y", "%a %d %b %Y")
_CSRF = re.compile(r"""csrfTokenValue\s*=\s*['"]([^'"]+)['"]""")
_CSRF_REJECTED = re.compile(r"CSRF token could not be verified", re.I)


def sign_in_rejection(status: int, body: str) -> SourceError | None:
    if (status == 400 and "invalid_reCAPTCHA" in body) or (status in (400, 401) and "anti-bot check" in body):
        return SourceError("CAPTCHA_REQUIRED", f"Lightspeed asked for a captcha (HTTP {status})")
    if status == 400 and _CSRF_REJECTED.search(body):
        return SourceError("CSRF_REJECTED", "Lightspeed did not accept the sign-in page's CSRF token")
    if status in (400, 401):
        return SourceError("CREDENTIALS_REJECTED", f"Lightspeed rejected the email or password (HTTP {status})")
    if status == 403 and "password_expired" in body:
        return SourceError("PASSWORD_EXPIRED", "Lightspeed says the password has expired")
    if status == 440:
        return SourceError("PASSWORD_RESET_REQUIRED", "Lightspeed requires a password reset")
    if status >= 400:
        return SourceError("AUTH_FAILED", f"Lightspeed login returned HTTP {status}")
    query = parse_qs(urlsplit(body.strip()).query)
    if query.get("mfaReason") == ["mfa_setup_required"]:
        return SourceError("MFA_SETUP_REQUIRED", "Lightspeed requires two-step sign-in to be set up")
    if query.get("isOtpRequired") == ["1"]:
        otp_type = re.sub(r"[^a-z]", "", (query.get("otpType") or ["unknown"])[0])[:10] or "unknown"
        return SourceError("OTP_REQUIRED", f"Lightspeed asked for a {otp_type} sign-in code")
    return None


class LightspeedPortal:
    def __init__(self, email: str, password: str, site_id: str, company_id: str | None = None):
        self._email = email
        self._password = password
        self._site_id = site_id
        self._company_id = company_id
        self._session: FetcherSession | None = None
        self._client = None

    def __enter__(self) -> "LightspeedPortal":
        keep_host_cookies_when_a_parent_domain_cookie_is_deleted()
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
        rejection = sign_in_rejection(result.status, result.body.decode(errors="replace"))
        if rejection:
            raise rejection
        if self._company_id:
            switched = self._client.post(f"{BASE}/profile/changecompany", params={"id": self._company_id})
            if switched.status >= 400:
                raise SourceError("COMPANY_SWITCH_FAILED", f"Company switch returned HTTP {switched.status}")

    def _get(self, path: str, params: dict, xhr: bool = False) -> tuple[Selector, bytes]:
        headers = {"X-Requested-With": "XMLHttpRequest", "Referer": f"{BASE}{path}"} if xhr else None
        page = self._client.get(f"{BASE}{path}", params=params, headers=headers)
        if page.status != 200:
            raise SourceError("HTTP_ERROR", f"{path} returned HTTP {page.status}")
        if "/login" in str(page.url) or page.css("input[type=password]"):
            raise SourceError("SESSION_REJECTED", f"{path} redirected to sign-in")
        return page, page.body

    def _report(self, path: str, start: date, end: date, tab: str = "custom", **extra) -> tuple[dict, Selector, bytes]:
        params = {
            "DateFrom": start.isoformat(),
            "DateTo": end.isoformat(),
            "TabId": tab,
            **extra,
            "SiteID": self._site_id,
            "TerminalID": "0",
            "hideDeleted": "1",
        }
        page, body = self._get(f"/report/{path}", params)
        return {"path": f"/report/{path}", "params": params}, page, body

    def _grid(self, path: str, params: dict) -> list[dict]:
        page, body = self._get(path, params, xhr=True)
        pages = [{"path": path, "params": params, "html": body.decode("utf-8", "replace")}]
        try:
            count = grid_page_count(page)
        except ExtractionError:
            return pages
        for number in range(2, count + 1):
            query = {**params, "page": str(number)}
            _, more = self._get(path, query, xhr=True)
            pages.append({"path": path, "params": query, "html": more.decode("utf-8", "replace")})
        return pages

    def _bundle(self, report: str, venue_date: date, request: dict, pages: list[dict], parse) -> Capture:
        document = json.dumps({"pages": pages}, sort_keys=True).encode()
        capture = Capture(SOURCE, report, venue_date, request, "application/json", document)
        _guard(capture, lambda: parse({"pages": pages}))
        return capture

    def sales_summary(self, start: date, end: date, venue_date: date) -> Capture:
        request, page, body = self._report("salesummary", start, end)
        capture = Capture(SOURCE, "sales-summary", venue_date, request, "text/html", body)
        _guard(capture, lambda: parse_sales_summary(page, start, end, f"site:{self._site_id}"))
        return capture

    def taxes(self, start: date, end: date, venue_date: date) -> Capture:
        request, page, body = self._report("taxes", start, end, tab="week")
        capture = Capture(SOURCE, "taxes", venue_date, request, "text/html", body)
        _guard(capture, lambda: parse_taxes(page, start, end, f"site:{self._site_id}"))
        return capture

    def hourly_sales(self, start: date, end: date, venue_date: date) -> Capture:
        request, page, body = self._report("salesummarybyhour", start, end, tab="week")
        capture = Capture(SOURCE, "hourly-sales", venue_date, request, "text/html", body)
        _guard(capture, lambda: parse_hourly_sales(page, start, end))
        return capture

    def reconciliation(self, start: date, end: date, venue_date: date) -> Capture:
        params = {
            "type": "list",
            "reportType": "reports",
            "siteId": self._site_id,
            "registerId": "0",
            "staffId": "0",
            "fromDate": f"{start.isoformat()} 00:00:00",
            "toDate": f"{end.isoformat()} 23:59:59",
        }
        pages = self._grid("/report/searchzreport", params)
        request = {"path": "/report/searchzreport", "params": params}
        return self._bundle("reconciliation", venue_date, request, pages,
                            lambda doc: parse_reconciliation(_pages(doc), start, end))

    def _daily(self, start: date, end: date, fetch) -> list[dict]:
        pages = []
        for offset in range((end - start).days + 1):
            pages += fetch(start + timedelta(days=offset))
        return pages

    def sales_by_category(self, start: date, end: date, venue_date: date) -> Capture:
        def fetch(d: date) -> list[dict]:
            request, _, body = self._report("salesummarybycategory", d, d, tab="week", TypeId="category")
            return [{**request, "day": d.isoformat(), "html": body.decode("utf-8", "replace")}]

        pages = self._daily(start, end, fetch)
        request = {"path": "/report/salesummarybycategory", "days": [start.isoformat(), end.isoformat()]}
        return self._bundle("sales-by-category", venue_date, request, pages,
                            lambda doc: parse_sales_by_category(_days(doc), start, end))

    def _daily_grid(self, path: str, grid: str, start: date, end: date, extra: dict) -> list[dict]:
        def fetch(d: date) -> list[dict]:
            params = {"ajax": grid, **extra, "cboSite": self._site_id, "cboUser": "0",
                      "dateFrom": d.isoformat(), "dateTo": d.isoformat(), "hideDeleted": "1"}
            return [{**p, "day": d.isoformat()} for p in self._grid(path, params)]

        return self._daily(start, end, fetch)

    def refunds(self, start: date, end: date, venue_date: date) -> Capture:
        pages = self._daily_grid("/report/refunds", "refunds-grid", start, end, {"cboReason": ""})
        request = {"path": "/report/refunds", "days": [start.isoformat(), end.isoformat()]}
        return self._bundle("refunds", venue_date, request, pages,
                            lambda doc: parse_refunds(_days(doc, many=True), start, end, f"site:{self._site_id}"))

    def wastage(self, start: date, end: date, venue_date: date) -> Capture:
        pages = self._daily_grid("/report/wastage", "wastage-grid", start, end, {"cboReason": "0", "tags": ""})
        request = {"path": "/report/wastage", "days": [start.isoformat(), end.isoformat()]}
        return self._bundle("wastage", venue_date, request, pages,
                            lambda doc: parse_wastage(_days(doc, many=True), start, end, f"site:{self._site_id}"))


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


_SUMMARY = re.compile(r"(\d[\d,]*)\s*-\s*(\d[\d,]*)\s+of\s+(\d[\d,]*)\s+items?", re.I)
_HOURS = [f"{12 if h % 12 == 0 else h % 12} {'am' if h < 12 else 'pm'}" for h in range(24)]
MAX_GRID_PAGES = 40


def _pages(doc: dict) -> list[Selector]:
    return [Selector(p["html"]) for p in doc["pages"]]


def _days(doc: dict, many: bool = False) -> dict[date, list[Selector] | Selector]:
    out: dict[date, list[Selector]] = {}
    for p in doc["pages"]:
        out.setdefault(date.fromisoformat(p["day"]), []).append(Selector(p["html"]))
    if many:
        return out
    if any(len(v) != 1 for v in out.values()):
        raise ExtractionError("A day was fetched more than once")
    return {d: v[0] for d, v in out.items()}


def _summary(page: Selector) -> tuple[int, int, int] | None:
    nodes = page.css(".summary")
    text = _text(nodes[0]) if nodes else ""
    if not text:
        return None
    match = _SUMMARY.search(text)
    if not match:
        raise ExtractionError(f"Unrecognised grid summary {text[:40]!r}")
    first, last, total = (int(g.replace(",", "")) for g in match.groups())
    return first, last, total


def grid_page_count(page: Selector) -> int:
    summary = _summary(page)
    if summary is None:
        return 1
    first, last, total = summary
    count = math.ceil(total / max(last - first + 1, 1))
    if count > MAX_GRID_PAGES:
        raise ExtractionError(f"Grid has {count} pages, more than {MAX_GRID_PAGES}")
    return count


def read_grid(pages: list[Selector], required: list[str]) -> tuple[list[str], list[list[str]], list[str]]:
    headers: list[str] | None = None
    rows: list[list[str]] = []
    footer: list[str] | None = None
    for page in pages:
        table, labels = find_table(page, required)
        if headers is not None and labels != headers:
            raise ExtractionError("Grid pages have different headers")
        headers = labels
        for tr in table.css(":scope > tbody > tr"):
            cells = tr.css(":scope > td")
            if len(cells) == 1 and (cells[0].attrib.get("colspan") or "empty" in (cells[0].attrib.get("class") or "")):
                continue
            if len(cells) < len(required):
                raise ExtractionError(f"Grid row has {len(cells)} cells")
            rows.append([_text(c) for c in cells])
        foot = [_text(c) for c in table.css(":scope > tfoot > tr > td")]
        if footer is not None and foot != footer:
            raise ExtractionError("Grid pages have different totals")
        footer = foot
    summary = _summary(pages[0]) if pages else None
    expected = summary[2] if summary else None
    if expected is None and len(pages) > 1:
        raise ExtractionError("Grid has several pages but no item count")
    if expected is not None and expected != len(rows):
        raise ExtractionError(f"Grid lists {expected} items, read {len(rows)}")
    return headers or [], rows, footer or []


def _column(headers: list[str], name: str) -> int:
    key = label(name)
    if key not in headers:
        raise ExtractionError(f"Grid has no {name!r} column")
    return headers.index(key)


def _footer_total(headers: list[str], footer: list[str], rows: list[list[str]], name: str, parse=money) -> Decimal:
    index = _column(headers, name)
    if index >= len(footer) or "total" not in [label(c) for c in footer]:
        raise ExtractionError(f"Grid has no Total row for {name!r}")
    total = parse(footer[index])
    summed = sum((parse(r[index]) for r in rows), Decimal(0))
    if not close(summed, total):
        raise ExtractionError(f"{name} rows sum to {summed}, Total row {total}")
    return total


def _expect_days(days: Iterable[date], start: date, end: date, report: str) -> list[date]:
    found = sorted(days)
    wanted = [start + timedelta(days=i) for i in range((end - start).days + 1)]
    if found != wanted:
        raise ExtractionError(f"{report} covers {[d.isoformat() for d in found][:3]}..., expected {start}..{end}")
    return found


def parse_reconciliation(pages: list[Selector], start: date, end: date) -> tuple[list[Figure], list[str]]:
    required = ["Date", "Site", "Register", "Counted", "Recorded", "Variance"]
    headers, rows, footer = read_grid(pages, required)
    if headers[0] != "":
        raise ExtractionError("Reconciliation first column is not the close number")
    at, counted, recorded, variance = (_column(headers, n) for n in ("Date", "Counted", "Recorded", "Variance"))
    figures: list[Figure] = []
    seen = set()
    for row in rows:
        number_text = row[0]
        if not re.fullmatch(r"\d+", number_text) or number_text in seen:
            raise ExtractionError(f"Reconciliation close number {number_text[:12]!r} is missing or repeated")
        seen.add(number_text)
        try:
            closed = datetime.strptime(row[at], "%a %d/%m/%Y %H:%M")
        except ValueError as e:
            raise ExtractionError(f"Unrecognised close time {row[at][:30]!r}") from e
        if not start <= closed.date() <= end:
            raise ExtractionError(f"Close {number_text} at {closed} is outside {start}..{end}")
        values = {name: money(row[i]) for name, i in (("counted", counted), ("recorded", recorded), ("variance", variance))}
        if not close(values["counted"] - values["recorded"], values["variance"]):
            raise ExtractionError(f"Close {number_text}: counted - recorded != variance")
        d = closed.date()
        figures += [Figure(f"takings-{name}", f"close:{number_text}", "DAY", d, d, v, "AUD", "INC_TAX")
                    for name, v in values.items()]
    for name in ("Counted", "Recorded", "Variance"):
        _footer_total(headers, footer, rows, name)
    if not figures:
        raise ExtractionError("Reconciliation lists no closes")
    return figures, [
        f"{len(rows)} closes match the grid item count",
        "counted - recorded = variance on every close",
        "counted, recorded and variance reconcile to the Total row",
    ]


def parse_sales_by_category(days: dict[date, Selector], start: date, end: date) -> tuple[list[Figure], list[str]]:
    required = ["Position", "Category", "Net Amount", "Tax Amount", "Total", "Quantity"]
    figures: list[Figure] = []
    for d in _expect_days(days, start, end, "Sales by category"):
        headers, rows, _ = read_grid([days[d]], required)
        cols = {n: _column(headers, n) for n in required}
        names = set()
        for position, row in enumerate(rows, start=1):
            name = row[cols["Category"]]
            if row[cols["Position"]] != str(position) or not name or name in names:
                raise ExtractionError(f"{d}: category rows are out of order, unnamed or repeated")
            names.add(name)
            net, tax, total = (money(row[cols[n]]) for n in ("Net Amount", "Tax Amount", "Total"))
            if not close(net + tax, total):
                raise ExtractionError(f"{d} {name}: net + tax != total")
            scope = f"category:{name}"
            figures += [
                Figure("category-net-sales", scope, "DAY", d, d, net, "AUD", "EX_TAX"),
                Figure("category-sales-tax", scope, "DAY", d, d, tax, "AUD", "TAX_ONLY"),
                Figure("category-gross-sales", scope, "DAY", d, d, total, "AUD", "INC_TAX"),
                Figure("category-quantity", scope, "DAY", d, d, number(row[cols["Quantity"]]), "COUNT", "NOT_APPLICABLE"),
            ]
    if not figures:
        raise ExtractionError("Sales by category lists no categories on any day")
    return figures, [
        "one report per day, every day of the window",
        "positions run 1..n with unique category names",
        "net + tax = total on every category row",
    ]


def parse_hourly_sales(page: Selector, start: date, end: date) -> tuple[list[Figure], list[str]]:
    for table in page.css("table"):
        rows = table.css(":scope > tr, :scope > tbody > tr")
        if not rows:
            continue
        head = rows[0].css(":scope > th")
        if len(head) < 2 or _text(head[0]):
            continue
        try:
            days = [day(_text(th), _DATE_FORMATS) for th in head[1:]]
        except ExtractionError:
            continue
        break
    else:
        raise ExtractionError("No hourly table with a row of dates")
    if len(set(days)) != len(days):
        raise ExtractionError("Hourly sales repeats a date")
    _expect_days(days, start, end, "Hourly sales")
    body = rows[1:]
    hours = [label(_text(r.css(":scope > td")[0])) if r.css(":scope > td") else "" for r in body]
    if hours != _HOURS:
        raise ExtractionError(f"Hourly sales rows are not the 24 hours 12 am..11 pm: {hours[:3]}")
    figures: list[Figure] = []
    for hour, row in enumerate(body):
        cells = row.css(":scope > td")
        if len(cells) != len(days) + 1:
            raise ExtractionError(f"Hourly sales row {_HOURS[hour]} has {len(cells) - 1} values for {len(days)} days")
        for d, cell in zip(days, cells[1:]):
            figures.append(Figure("hourly-gross-sales", f"hour:{hour:02d}", "DAY", d, d, money(_text(cell)), "AUD", "INC_TAX"))
    return figures, [
        "one column per day of the window, no repeats",
        "24 hour rows from 12 am to 11 pm with a value for every day",
    ]


def parse_refunds(days: dict[date, list[Selector]], start: date, end: date, scope: str) -> tuple[list[Figure], list[str]]:
    required = ["Staff Name", "Reason", "# Refunds", "Refund Amount"]
    figures: list[Figure] = []
    for d in _expect_days(days, start, end, "Refunds"):
        headers, rows, footer = read_grid(days[d], required)
        amount = _footer_total(headers, footer, rows, "Refund Amount")
        count = _footer_total(headers, footer, rows, "# Refunds", number)
        figures += [
            Figure("refund-amount", scope, "DAY", d, d, amount, "AUD", "INC_TAX"),
            Figure("refund-count", scope, "DAY", d, d, count, "COUNT", "NOT_APPLICABLE"),
        ]
    return figures, ["one grid per day, every page read", "refund count and amount rows reconcile to the Total row"]


def parse_wastage(days: dict[date, list[Selector]], start: date, end: date, scope: str) -> tuple[list[Figure], list[str]]:
    required = ["Product", "Reason", "Qty", "Net Cost", "Tax Amount", "Total Cost", "Lost Sales(Inc.)"]
    metrics = {
        "Net Cost": ("wastage-net-cost", "EX_TAX"),
        "Tax Amount": ("wastage-tax", "TAX_ONLY"),
        "Total Cost": ("wastage-total-cost", "INC_TAX"),
        "Lost Sales(Inc.)": ("wastage-lost-sales", "INC_TAX"),
    }
    figures: list[Figure] = []
    for d in _expect_days(days, start, end, "Wastage"):
        headers, rows, footer = read_grid(days[d], required)
        totals = {name: _footer_total(headers, footer, rows, name) for name in metrics}
        if not close(totals["Net Cost"] + totals["Tax Amount"], totals["Total Cost"]):
            raise ExtractionError(f"{d}: wastage net cost + tax != total cost")
        figures += [Figure(metric, scope, "DAY", d, d, totals[name], "AUD", tax) for name, (metric, tax) in metrics.items()]
    return figures, ["one grid per day, every page read", "cost columns reconcile to the Total row; net + tax = total"]
