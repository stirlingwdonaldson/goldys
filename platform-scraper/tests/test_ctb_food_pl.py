import copy
from datetime import date
from decimal import Decimal

import pytest

from scraper.ctb import parse_food_pl
from scraper.model import ExtractionError

WEEKS = [
    ("30/11/2026", "6/12/2026", 42722.07, 46699.14, 40323.61),
    ("7/12/2026", "13/12/2026", 0, 30993.18, 43268.94),
    ("14/12/2026", "20/12/2026", 0, 1873.3, 0),
]
GROSS = {"Beverage": [132452.6469, 112952.4394, 9000.0], "Food": [58766.3392, 59312.5051, 4000.0]}
NET = {"Beverage": [120470.9253, 102745.8194, 8181.82], "Food": [53422.2029, 53918.1095, 3636.36]}
STOCKTAKES = [
    (49, "Tuesday, 15 December 2026", 43268.94268960326),
    (48, "Wednesday, 9 December 2026", 0),
    (47, "Tuesday, 8 December 2026", 40323.61474483148),
    (46, "Tuesday, 1 December 2026", 42722.06592509965),
]


def rows(values, key):
    return [
        {"businessDepartmentName": name, "weekData": [{"weekIndex": i + 1, key: v} for i, v in enumerate(series)]}
        for name, series in values.items()
    ]


def totals(values):
    return {"weekData": [{"totalValue": round(sum(s[i] for s in values.values()), 4)} for i in range(len(WEEKS))]}


def bundle():
    weeks = [
        {
            "weekIndex": i + 1,
            "startDateOfTheWeek": start,
            "endDateOfTheWeek": end,
            "value_OpeningStock": opening,
            "value_Purchases": purchases,
            "value_ReqIn": 0,
            "value_ReqOut": 0,
            "value_ClosingStock": closing,
        }
        for i, (start, end, opening, purchases, closing) in enumerate(WEEKS)
    ]
    return {
        "foodPl": {
            "data": {
                "headerRow": {"venueName": "Goldy's Tavern", "weekData": weeks},
                "grossFoodRows": rows(GROSS, "grossRevenueValue"),
                "netFoodRows": rows(NET, "netRevenueValue"),
                "totalGrossFoodSaleRow": totals(GROSS),
                "totalNetFoodSaleRow": totals(NET),
            }
        },
        "stocktakes": {
            "data": [
                {"stocktakeId": i, "stocktakeDate": d, "totalStockValue": v} for i, d, v in STOCKTAKES
            ]
        },
    }


def by_week(figures, metric):
    return {f.period_start: f.value for f in figures if f.metric == metric}


def test_weekly_cogs_from_chained_stock_and_purchases():
    figures, checks = parse_food_pl(bundle(), date(2026, 12, 16), date(2026, 11, 30))
    cogs = by_week(figures, "cogs")
    assert cogs[date(2026, 11, 30)] == Decimal("42722.07") + Decimal("46699.14") - Decimal("40323.61")
    assert cogs[date(2026, 12, 7)] == Decimal("40323.61") + Decimal("30993.18") - Decimal("43268.94")
    assert by_week(figures, "opening-stock")[date(2026, 12, 7)] == Decimal("40323.61")
    assert date(2026, 12, 14) not in by_week(figures, "purchases")
    assert {f.tax_basis for f in figures if f.metric == "purchases"} == {"INC_TAX"}
    assert by_week(figures, "net-revenue-food")[date(2026, 12, 7)] == Decimal("53918.1095")
    ratio = by_week(figures, "cogs-ratio")[date(2026, 12, 7)]
    assert ratio == (cogs[date(2026, 12, 7)] / by_week(figures, "net-revenue")[date(2026, 12, 7)]).quantize(Decimal("0.000001"))
    stock = {f.scope: f.value for f in figures if f.metric == "stock-value"}
    assert stock["stocktake:49"] == Decimal("43268.94268960326") and "stocktake:46" in stock
    assert checks


def test_closing_stock_without_a_stocktake_is_refused():
    data = bundle()
    data["foodPl"]["data"]["headerRow"]["weekData"][1]["value_ClosingStock"] = 43000
    with pytest.raises(ExtractionError, match="matches no stocktake"):
        parse_food_pl(data, date(2026, 12, 16), date(2026, 11, 30))


def test_departments_must_sum_to_totals():
    data = bundle()
    data["foodPl"]["data"]["netFoodRows"][1]["weekData"][0]["netRevenueValue"] = 1
    with pytest.raises(ExtractionError, match="do not sum"):
        parse_food_pl(data, date(2026, 12, 16), date(2026, 11, 30))


def test_broken_week_chain_is_refused():
    data = copy.deepcopy(bundle())
    data["foodPl"]["data"]["headerRow"]["weekData"][1]["value_OpeningStock"] = 1234
    with pytest.raises(ExtractionError, match="previous closing"):
        parse_food_pl(data, date(2026, 12, 16), date(2026, 11, 30))
