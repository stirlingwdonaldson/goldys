import io
from datetime import date
from decimal import Decimal

import openpyxl
import pytest

from scraper.ctb import parse_live_food_cost
from scraper.model import ExtractionError

DATES = ["14/12/2026", "15/12/2026", "16/12/2026", "17/12/2026", "18/12/2026", "19/12/2026", "20/12/2026"]


def workbook(purchase_wtd=1703, extra_row=None) -> bytes:
    wb = openpyxl.Workbook()
    ws = wb.active
    ws["A1"] = "Goldy's Tavern - DTP"
    ws["I2"], ws["J2"], ws["L2"] = "Week to Date", "Month to Date", "Year to Date"
    for i, d in enumerate(DATES):
        ws.cell(4, 2 + i, d)
    ws["J4"], ws["K4"], ws["L4"] = "1/11/26 to 1/12/26", "1/12/26 to 1/1/27", "1/1/26 till Today"
    rows = {
        "Food cost": [408 / 8135.78, 0, 1295 / 4139.07, 0, 0, 0, 0, 1703 / 20771.32, 0.2067548, 0.1646868, 0.1980571],
        "Purchase": [408, 0, 1295, 0, 0, 0, 0, purchase_wtd, 85552.13, 39451.73, 642140.53],
        "Kitchen Revenue": [8135.78, 8496.47, 4139.07, 0, 0, 0, 0, 20771.32, 413785.3846, 239556.1333, 3242199.7115],
        "Wastage": [109.08, 122.40, 0, 0, 0, 0, 0, 231.48, 2558.77, 1159.89, 8051.84],
        "No of items Sold": [671, 701, 396, 0, 0, 0, 0, 1768],
    }
    if extra_row:
        rows[extra_row] = [1] * 11
    for r, (name, values) in enumerate(rows.items(), start=5):
        ws.cell(r, 1, name)
        for c, v in enumerate(values, start=2):
            ws.cell(r, c, v)
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()


def test_complete_days_and_periods_only():
    figures, checks = parse_live_food_cost(workbook(), venue_date=date(2026, 12, 16))
    purchases = {(f.period_kind, f.period_start, f.period_end): f.value for f in figures if f.metric == "purchases"}
    assert purchases[("DAY", date(2026, 12, 14), date(2026, 12, 14))] == Decimal("408")
    assert ("DAY", date(2026, 12, 16), date(2026, 12, 16)) not in purchases
    assert purchases[("PERIOD", date(2026, 11, 1), date(2026, 11, 30))] == Decimal("85552.13")
    assert purchases[("TO_DATE", date(2026, 12, 1), date(2026, 12, 16))] == Decimal("39451.73")
    assert all(f.scope == "Goldy's Tavern - DTP" for f in figures)
    assert checks


def test_week_that_does_not_reconcile_is_refused():
    with pytest.raises(ExtractionError, match="Week to Date"):
        parse_live_food_cost(workbook(purchase_wtd=9999), venue_date=date(2026, 12, 16))


def test_unknown_row_is_refused_not_skipped():
    with pytest.raises(ExtractionError, match="unrecognised row"):
        parse_live_food_cost(workbook(extra_row="Labour cost"), venue_date=date(2026, 12, 16))
