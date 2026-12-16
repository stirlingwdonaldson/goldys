import io
from datetime import date
from decimal import Decimal

import openpyxl
import pytest

from scraper.ctb import parse_missing_revenue
from scraper.model import ExtractionError

START, END = date(2026, 6, 1), date(2026, 6, 30)


def workbook(blocks, date_range="Date range: 1/06/2026 - 30/06/2026 ") -> bytes:
    wb = openpyxl.Workbook()
    ws = wb.active
    rows = [
        [],
        [None, "MISSING REVENUE DATES", None, None, "Venue"],
        [None, "Address", "1 Street"],
        [],
        [None, None, "Wednesday, 16 December 2026"],
        [None, None, date_range],
        [None, None, "Not including manually entered sales data. "],
        [],
    ]
    for outlet, lines in blocks:
        rows += [[None, outlet], [], [None, None, "Missing Date"]] + [[None, None, x] for x in lines] + [[]]
    rows += [[], [None] * 12 + ["Page 1/1"]]
    for r in rows:
        ws.append(r)
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()


BLOCKS = [
    ("Goldy's - IR", ["Monday, 1 June 2026", "Tuesday, 2 June 2026"]),
    ("Goldy's Tavern - DTP", ["Monday, 15 June 2026"]),
    ("Goldy's - CTB", ["No missing revenue"]),
]


def test_missing_dates_per_outlet():
    figures, _ = parse_missing_revenue(workbook(BLOCKS), START, END)
    counts = {f.scope: f.value for f in figures if f.metric == "missing-revenue-days"}
    assert counts == {"Goldy's - IR": Decimal(2), "Goldy's Tavern - DTP": Decimal(1), "Goldy's - CTB": Decimal(0)}
    dtp = [f.period_start for f in figures if f.metric == "revenue-missing" and f.scope == "Goldy's Tavern - DTP"]
    assert dtp == [date(2026, 6, 15)]


def test_refuses_other_range_and_missing_venue_outlet():
    with pytest.raises(ExtractionError, match="covers"):
        parse_missing_revenue(workbook(BLOCKS, "Date range: 16/12/2026 - 16/12/2026 "), START, END)
    with pytest.raises(ExtractionError, match="lacks"):
        parse_missing_revenue(workbook(BLOCKS[:1]), START, END)


def test_refuses_date_outside_range():
    with pytest.raises(ExtractionError, match="outside"):
        parse_missing_revenue(workbook([("Goldy's Tavern - DTP", ["Wednesday, 1 July 2026"])]), START, END)
