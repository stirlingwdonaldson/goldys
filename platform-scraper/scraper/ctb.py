from __future__ import annotations

import io
import json
import re
from datetime import date, datetime, timedelta
from decimal import Decimal

import openpyxl
from scrapling.fetchers import FetcherSession

from .model import Capture, ExtractionError, Figure, SourceError
from .values import close, day, label, number

BASE = "https://web.cookingthebooks.com.au"
SOURCE = "CTB_PORTAL"
XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
_XHR = {
    "X-Requested-With": "XMLHttpRequest",
    "Referer": f"{BASE}/Default/Home2",
    "Accept": "application/json, text/javascript, */*",
}
_DENIED = "don't have authority"

ROWS = {
    "food cost": ("food-cost-ratio", "RATIO", "NOT_APPLICABLE"),
    "purchase": ("purchases", "AUD", "UNKNOWN"),
    "kitchen revenue": ("kitchen-revenue", "AUD", "UNKNOWN"),
    "kitchen revenue ex promo s": ("kitchen-revenue-ex-promos", "AUD", "UNKNOWN"),
    "promo s": ("promos", "AUD", "UNKNOWN"),
    "food cost % ex promo s": ("food-cost-ratio-ex-promos", "RATIO", "NOT_APPLICABLE"),
    "wastage": ("wastage", "AUD", "UNKNOWN"),
    "wastage effect on f c": ("food-cost-ratio-after-wastage", "RATIO", "NOT_APPLICABLE"),
    "difference": ("wastage-food-cost-effect", "RATIO", "NOT_APPLICABLE"),
    "no of items sold": ("items-sold", "COUNT", "NOT_APPLICABLE"),
}
REQUIRED_ROWS = {"purchase", "kitchen revenue", "food cost", "wastage"}
WEEK_VALUES = {
    "value_OpeningStock": "opening-stock",
    "value_Purchases": "purchases",
    "value_ReqIn": "requisitions-in",
    "value_ReqOut": "requisitions-out",
    "value_ClosingStock": "closing-stock",
}
FOOD_PL_WEEKS = 5
VENUE_OUTLET = "Goldy's Tavern - DTP"


class CtbPortal:
    def __init__(self, email: str, password: str):
        self._email = email
        self._password = password
        self._session: FetcherSession | None = None
        self._client = None

    def __enter__(self) -> "CtbPortal":
        self._session = FetcherSession(impersonate="chrome", timeout=120, retries=3, retry_delay=5)
        self._client = self._session.__enter__()
        self._client.get(f"{BASE}/Default/Login")
        result = self._client.post(
            f"{BASE}/Account/Login", data={"userEmail": self._email, "userPassword": self._password}
        )
        if result.status != 200 or not _json(result.body).get("IsSuccess"):
            raise SourceError("AUTH_FAILED", f"CTB login returned HTTP {result.status} without success")
        return self

    def __exit__(self, *exc) -> None:
        if self._session:
            self._session.__exit__(*exc)

    def _post(self, action: str, data: dict) -> dict:
        response = self._client.post(f"{BASE}/{action}", data=data, headers=_XHR)
        if response.status != 200:
            raise SourceError("HTTP_ERROR", f"{action} returned HTTP {response.status}")
        payload = _json(response.body)
        message = payload.get("message") or {}
        if _DENIED in str(message.get("Info", "")):
            raise SourceError("PERMISSION_DENIED", f"{action}: CTB denied this account")
        if message and not message.get("IsSuccess"):
            raise SourceError("SOURCE_ERROR", f"{action} reported failure")
        return payload

    def live_food_cost(self, venue_date: date, week_index: int = 0) -> Capture:
        request = {"action": "Report/ShowLiveFoodCostReport", "params": {"weekIndex": week_index, "periodDate": ""}}
        generated = self._post("Report/ShowLiveFoodCostReport", request["params"])
        data = generated.get("data") or {}
        folder, name = data.get("folderPath"), data.get("filePath")
        if not folder or not name:
            raise SourceError("SOURCE_ERROR", "Live Food Cost report returned no file")
        download = self._client.get(f"{BASE}/DownloadReport/{folder}/{name}", headers={"Referer": f"{BASE}/Default/Home2"})
        if download.status != 200 or not download.body.startswith(b"PK"):
            raise SourceError("HTTP_ERROR", f"Live Food Cost download returned HTTP {download.status}, not a workbook")
        capture = Capture(SOURCE, "live-food-cost", venue_date, request, XLSX, download.body)
        try:
            capture.figures, capture.checks = parse_live_food_cost(download.body, venue_date)
        except ExtractionError as e:
            capture.error = str(e)
        return capture

    def food_pl(self, venue_date: date) -> Capture:
        last_sunday = venue_date - timedelta(days=venue_date.isoweekday())
        start = last_sunday - timedelta(days=7 * FOOD_PL_WEEKS - 1)
        params = {"startDate": start.isoformat(), "endDate": (venue_date - timedelta(days=1)).isoformat(), "PLFoodReportId": -1}
        stocktake_params = {"start": 0, "limit": 60}
        request = {
            "actions": ["FoodPLReport/GetReportDataByDateRange", "Stocktake/SearchStocktakes"],
            "params": [params, stocktake_params],
        }
        bundle = {
            "foodPl": self._post("FoodPLReport/GetReportDataByDateRange", params),
            "stocktakes": self._post("Stocktake/SearchStocktakes", stocktake_params),
        }
        document = json.dumps(bundle, sort_keys=True).encode()
        capture = Capture(SOURCE, "food-pl", venue_date, request, "application/json", document)
        try:
            capture.figures, capture.checks = parse_food_pl(bundle, venue_date, start)
        except ExtractionError as e:
            capture.error = str(e)
        return capture


    def missing_revenue(self, start: date, end: date, venue_date: date) -> Capture:
        params = {"startDate": start.isoformat(), "endDate": end.isoformat()}
        request = {"actions": ["Report/MissingRevenueReport", "aspx/DisplayReportXLS.aspx"], "params": params}
        response = self._client.post(f"{BASE}/Report/MissingRevenueReport", data=params, headers=_XHR)
        if response.status != 200:
            raise SourceError("HTTP_ERROR", f"Report/MissingRevenueReport returned HTTP {response.status}")
        payload = _json(response.body)
        token = str(payload.get("Info") or "")
        if not payload.get("IsSuccess") or not re.fullmatch(r"[0-9A-Fa-f]{16,64}", token):
            raise SourceError("SOURCE_ERROR", "Missing revenue report returned no report token")
        download = self._client.get(f"{BASE}/aspx/DisplayReportXLS.aspx", params={"r_id": token},
                                    headers={"Referer": f"{BASE}/Default/Home2"})
        if download.status != 200 or not download.body.startswith(b"PK"):
            raise SourceError("HTTP_ERROR", f"Missing revenue download returned HTTP {download.status}, not a workbook")
        capture = Capture(SOURCE, "missing-revenue", venue_date, request, XLSX, download.body)
        try:
            capture.figures, capture.checks = parse_missing_revenue(download.body, start, end)
        except ExtractionError as e:
            capture.error = str(e)
        return capture


def _json(body: bytes) -> dict:
    try:
        value = json.loads(body)
    except ValueError as e:
        raise SourceError("NOT_JSON", "CTB returned a non-JSON response") from e
    return value if isinstance(value, dict) else {"data": value}


def _cell_text(value) -> str:
    if isinstance(value, datetime):
        return value.strftime("%d/%m/%Y")
    return "" if value is None else str(value).strip()


def _dmy(text: str) -> date:
    for fmt in ("%d/%m/%Y", "%d/%m/%y"):
        try:
            return datetime.strptime(text.strip(), fmt).date()
        except ValueError:
            continue
    raise ExtractionError(f"Unrecognised CTB date {text[:30]!r}")


def _classify_columns(ws, date_row: int, header_row: int, venue_date: date) -> dict[int, tuple]:
    columns: dict[int, tuple] = {}
    week_to_date_col = None
    for col in range(2, ws.max_column + 1):
        header = label(_cell_text(ws.cell(header_row, col).value))
        if header == "week to date":
            week_to_date_col = col
        text = _cell_text(ws.cell(date_row, col).value)
        if not text:
            continue
        if re.fullmatch(r"\d{1,2}/\d{1,2}/\d{2,4}", text):
            d = _dmy(text)
            columns[col] = ("DAY", d, d, d >= venue_date)
        elif m := re.fullmatch(r"(\S+)\s+to\s+(\S+)", text):
            start, end_exclusive = _dmy(m.group(1)), _dmy(m.group(2))
            end = end_exclusive - timedelta(days=1)
            partial = end >= venue_date
            columns[col] = ("TO_DATE" if partial else "PERIOD", start, min(end, venue_date) if partial else end, partial)
        elif m := re.fullmatch(r"(\S+)\s+till\s+today", text, flags=re.I):
            columns[col] = ("TO_DATE", _dmy(m.group(1)), venue_date, True)
        else:
            raise ExtractionError(f"Unrecognised Live Food Cost column header {text[:40]!r}")
    days = sorted(v[1] for v in columns.values() if v[0] == "DAY")
    if len(days) != 7 or any((b - a).days != 1 for a, b in zip(days, days[1:])):
        raise ExtractionError(f"Expected seven consecutive days, found {[d.isoformat() for d in days]}")
    if week_to_date_col is None or week_to_date_col in columns:
        raise ExtractionError("Week to Date column not found")
    columns[week_to_date_col] = ("TO_DATE", days[0], min(days[-1], venue_date), days[-1] >= venue_date)
    return columns


def parse_live_food_cost(workbook: bytes, venue_date: date) -> tuple[list[Figure], list[str]]:
    try:
        ws = openpyxl.load_workbook(io.BytesIO(workbook), data_only=True).worksheets[0]
    except Exception as e:
        raise ExtractionError(f"Live Food Cost workbook unreadable: {type(e).__name__}") from e
    starts = [r for r in range(1, ws.max_row + 1)
              if any(label(_cell_text(ws.cell(r, c).value)) == "week to date" for c in range(1, ws.max_column + 1))]
    if not starts:
        raise ExtractionError("No outlet blocks (Week to Date header) in Live Food Cost workbook")
    figures: list[Figure] = []
    checks: list[str] = []
    bounds = starts + [ws.max_row + 2]
    for header_row, next_start in zip(starts, bounds[1:]):
        outlet = _cell_text(ws.cell(header_row - 1, 1).value)
        if not outlet:
            raise ExtractionError(f"Outlet block at row {header_row} has no outlet name")
        date_row = header_row + 2
        columns = _classify_columns(ws, date_row, header_row, venue_date)
        rows: dict[str, dict[int, Decimal]] = {}
        for r in range(date_row + 1, next_start - 1):
            name = label(_cell_text(ws.cell(r, 1).value))
            if not name:
                continue
            if name not in ROWS:
                raise ExtractionError(f"{outlet}: unrecognised row {name!r}")
            rows[name] = {c: number(ws.cell(r, c).value) for c in columns if ws.cell(r, c).value is not None}
        missing = REQUIRED_ROWS - rows.keys()
        if missing:
            raise ExtractionError(f"{outlet}: missing rows {sorted(missing)}")
        _check_outlet(outlet, rows, columns)
        checks.append(f"{outlet}: week days reconcile to Week to Date; food cost = purchases / revenue")
        for name, values in rows.items():
            metric, unit, tax = ROWS[name]
            for col, value in values.items():
                kind, start, end, partial = columns[col]
                if kind == "DAY" and partial:
                    continue
                figures.append(Figure(metric, outlet, kind, start, end, value, unit, tax))
    return figures, checks


def _check_outlet(outlet: str, rows: dict[str, dict[int, Decimal]], columns: dict[int, tuple]) -> None:
    day_cols = [c for c, v in columns.items() if v[0] == "DAY"]
    wtd = next(c for c, v in columns.items() if v[0] != "DAY" and v[1] == columns[day_cols[0]][1])
    for name in ("purchase", "kitchen revenue", "wastage"):
        values = rows[name]
        if wtd in values and not close(sum((values.get(c, Decimal(0)) for c in day_cols), Decimal(0)), values[wtd], Decimal("0.05")):
            raise ExtractionError(f"{outlet}: {name} days do not sum to Week to Date")
    for col in columns:
        revenue = rows["kitchen revenue"].get(col)
        purchases = rows["purchase"].get(col)
        ratio = rows["food cost"].get(col)
        if revenue and purchases is not None and ratio is not None and revenue != 0:
            if not close(purchases / revenue, ratio, Decimal("0.0005")):
                raise ExtractionError(f"{outlet}: food cost ratio disagrees with purchases / revenue")


def _stocktakes(payload: dict, since: date) -> tuple[list[Figure], list[Decimal]]:
    rows = payload.get("data")
    if not isinstance(rows, list) or not rows:
        raise ExtractionError("Stocktake search returned no stocktakes")
    figures, values, seen = [], [], set()
    for row in rows:
        try:
            ident, value = int(row["stocktakeId"]), number(row["totalStockValue"])
            taken = day(row["stocktakeDate"], ("%A, %d %B %Y",))
        except (KeyError, TypeError, ValueError) as e:
            raise ExtractionError(f"Stocktake row is missing a field: {e}") from e
        if ident in seen:
            raise ExtractionError(f"Stocktake {ident} listed twice")
        seen.add(ident)
        values.append(value)
        if taken >= since:
            figures.append(Figure("stock-value", f"stocktake:{ident}", "DAY", taken, taken, value, "AUD", "UNKNOWN"))
    return figures, values


def _department_totals(data: dict, key: str, value_key: str, total_key: str, weeks: int) -> dict[str, list[Decimal]]:
    rows = data.get(key)
    totals = (data.get(total_key) or {}).get("weekData")
    if not isinstance(rows, list) or not rows or not isinstance(totals, list) or len(totals) != weeks:
        raise ExtractionError(f"Food P&L {key} is missing or not {weeks} weeks long")
    departments: dict[str, list[Decimal]] = {}
    for row in rows:
        slug = label(row.get("businessDepartmentName")).replace(" ", "-")
        cells = sorted(row.get("weekData") or [], key=lambda w: w.get("weekIndex", 0))
        if not slug or slug in departments or [w.get("weekIndex") for w in cells] != list(range(1, weeks + 1)):
            raise ExtractionError(f"Food P&L {key} has an unnamed, repeated or incomplete department")
        departments[slug] = [number(w[value_key]) for w in cells]
    for i, total in enumerate(totals):
        summed = sum((values[i] for values in departments.values()), Decimal(0))
        if not close(summed, number(total["totalValue"]), Decimal("0.05")):
            raise ExtractionError(f"Food P&L {key} departments do not sum to the week {i + 1} total")
    departments["all"] = [number(t["totalValue"]) for t in totals]
    return departments


def parse_food_pl(bundle: dict, venue_date: date, since: date) -> tuple[list[Figure], list[str]]:
    data = (bundle.get("foodPl") or {}).get("data") or {}
    header = data.get("headerRow") or {}
    venue = (header.get("venueName") or "").strip()
    weeks = sorted(header.get("weekData") or [], key=lambda w: w.get("weekIndex", 0))
    if not venue or not weeks:
        raise ExtractionError("Food P&L has no venue or weeks")
    stock_figures, stock_values = _stocktakes(bundle.get("stocktakes") or {}, since)
    gross = _department_totals(data, "grossFoodRows", "grossRevenueValue", "totalGrossFoodSaleRow", len(weeks))
    net = _department_totals(data, "netFoodRows", "netRevenueValue", "totalNetFoodSaleRow", len(weeks))
    figures: list[Figure] = list(stock_figures)
    previous_close: Decimal | None = None
    previous_end: date | None = None
    for i, week in enumerate(weeks):
        start = day(week.get("startDateOfTheWeek", ""), ("%d/%m/%Y",))
        end = day(week.get("endDateOfTheWeek", ""), ("%d/%m/%Y",))
        if week.get("weekIndex") != i + 1 or (end - start).days != 6 or start.isoweekday() != 1:
            raise ExtractionError(f"Food P&L week {i + 1} is not a Monday-to-Sunday week")
        if previous_end and (start - previous_end).days != 1:
            raise ExtractionError(f"Food P&L week {i + 1} does not follow the previous week")
        try:
            values = {metric: number(week[key]) for key, metric in WEEK_VALUES.items()}
        except KeyError as e:
            raise ExtractionError(f"Food P&L week {i + 1} is missing {e}") from e
        opening = values["opening-stock"] if i == 0 else previous_close
        closing = values["closing-stock"]
        if i > 0 and values["opening-stock"] not in (Decimal(0), opening):
            raise ExtractionError(f"Food P&L week {i + 1} opening stock is not the previous closing stock")
        if closing and not any(close(closing, v, Decimal("0.01")) for v in stock_values):
            raise ExtractionError(f"Food P&L week {i + 1} closing stock matches no stocktake value")
        previous_close, previous_end = closing, end
        if end >= venue_date:
            continue
        values["opening-stock"] = opening

        def add(metric: str, value: Decimal, unit: str = "AUD", tax: str = "UNKNOWN") -> None:
            figures.append(Figure(metric, venue, "PERIOD", start, end, value, unit, tax))

        add("purchases", values["purchases"], tax="INC_TAX")
        for metric in ("requisitions-in", "requisitions-out"):
            add(metric, values[metric])
        for name, series in gross.items():
            add("gross-revenue" if name == "all" else f"gross-revenue-{name}", series[i], tax="INC_TAX")
        for name, series in net.items():
            add("net-revenue" if name == "all" else f"net-revenue-{name}", series[i], tax="EX_TAX")
        if not opening or not closing:
            continue
        cogs = opening + values["purchases"] + values["requisitions-in"] - values["requisitions-out"] - closing
        add("opening-stock", opening)
        add("closing-stock", closing)
        add("cogs", cogs)
        if net["all"][i] > 0:
            add("cogs-ratio", (cogs / net["all"][i]).quantize(Decimal("0.000001")), "RATIO", "NOT_APPLICABLE")
    checks = [
        "departments sum to gross and net revenue totals each week",
        "weeks are consecutive Monday-to-Sunday and each opening stock is the previous closing stock",
        "every closing stock equals a stocktake total value",
        "cogs = opening stock + purchases + requisitions in - requisitions out - closing stock",
    ]
    return figures, checks


def parse_missing_revenue(workbook: bytes, start: date, end: date) -> tuple[list[Figure], list[str]]:
    try:
        ws = openpyxl.load_workbook(io.BytesIO(workbook), data_only=True).worksheets[0]
    except Exception as e:
        raise ExtractionError(f"Missing revenue workbook unreadable: {type(e).__name__}") from e
    lines = []
    for row in ws.iter_rows(values_only=True):
        cells = [(i, _cell_text(v)) for i, v in enumerate(row, start=1) if _cell_text(v)]
        if cells:
            lines.append(cells)
    if not lines or label(lines[0][0][1]) != "missing revenue dates":
        raise ExtractionError("Not a Missing Revenue Dates workbook")
    texts = [" ".join(t for _, t in line) for line in lines]
    ranges = [t for t in texts if t.lower().startswith("date range:")]
    if len(ranges) != 1:
        raise ExtractionError("Missing revenue workbook has no single date range line")
    m = re.fullmatch(r"date range:\s*(\S+)\s*-\s*(\S+)", ranges[0].strip(), flags=re.I)
    if not m or (_dmy(m.group(1)), _dmy(m.group(2))) != (start, end):
        raise ExtractionError(f"Missing revenue covers {ranges[0][:40]!r}, expected {start}..{end}")
    if not any(re.fullmatch(r"Page \d+/\d+", t.strip()) for t in texts):
        raise ExtractionError("Missing revenue workbook has no page footer")
    body = texts.index(next(t for t in texts if t.lower().startswith("not including")))
    outlets: dict[str, list[date] | None] = {}
    current: str | None = None
    for line, text in zip(lines[body + 1:], texts[body + 1:]):
        column = line[0][0]
        if re.fullmatch(r"Page \d+/\d+", text.strip()):
            break
        if column == 2 and len(line) == 1:
            if text in outlets:
                raise ExtractionError(f"Outlet {text!r} listed twice")
            current = text
            outlets[current] = None
        elif current is None or column != 3 or len(line) != 1:
            raise ExtractionError(f"Unrecognised missing revenue line {text[:40]!r}")
        elif label(text) == "missing date":
            if outlets[current] is not None:
                raise ExtractionError(f"{current}: repeated Missing Date header")
            outlets[current] = []
        elif outlets[current] is None:
            raise ExtractionError(f"{current}: date before the Missing Date header")
        elif label(text) == "no missing revenue":
            if outlets[current]:
                raise ExtractionError(f"{current}: dates and 'No missing revenue' together")
        else:
            d = day(text, ("%A, %d %B %Y",))
            if not start <= d <= end or d in outlets[current]:
                raise ExtractionError(f"{current}: missing date {d} repeated or outside {start}..{end}")
            outlets[current].append(d)
    if VENUE_OUTLET not in outlets or any(v is None for v in outlets.values()):
        raise ExtractionError(f"Missing revenue workbook lacks {VENUE_OUTLET!r} or an outlet's date list")
    figures: list[Figure] = []
    for outlet, days in outlets.items():
        figures.append(Figure("missing-revenue-days", outlet, "PERIOD", start, end, Decimal(len(days)), "COUNT", "NOT_APPLICABLE"))
        figures += [Figure("revenue-missing", outlet, "DAY", d, d, Decimal(1), "COUNT", "NOT_APPLICABLE") for d in days]
    return figures, [
        "workbook date range equals the requested range",
        f"{len(outlets)} outlets each list dates or 'No missing revenue', within range, no repeats",
    ]
