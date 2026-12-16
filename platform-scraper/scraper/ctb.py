from __future__ import annotations

import io
import json
import re
from datetime import date, datetime, timedelta
from decimal import Decimal

import openpyxl
from scrapling.fetchers import FetcherSession

from .model import Capture, ExtractionError, Figure, SourceError
from .values import close, label, number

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
