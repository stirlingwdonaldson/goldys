from __future__ import annotations

import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

from .model import ExtractionError

_MONEY = re.compile(r"^(?P<neg>-|\()?\s*\$?\s*(?P<neg2>-)?\s*(?P<num>[0-9][0-9,]*(?:\.[0-9]+)?)\s*\)?$")


def label(text: str | None) -> str:
    return re.sub(r"[^a-z0-9%]+", " ", (text or "").lower()).strip()


def money(text: str) -> Decimal:
    raw = (text or "").replace("−", "-").strip()
    match = _MONEY.match(raw)
    if not match:
        raise ExtractionError(f"Not a money or number value: {raw[:40]!r}")
    value = Decimal(match.group("num").replace(",", ""))
    return -value if match.group("neg") or match.group("neg2") else value


def number(value: object) -> Decimal:
    if isinstance(value, bool) or value is None:
        raise ExtractionError(f"Expected a number, found {value!r}")
    if isinstance(value, (int, float)):
        try:
            return Decimal(repr(value)) if isinstance(value, float) else Decimal(value)
        except InvalidOperation as e:
            raise ExtractionError(f"Expected a number, found {value!r}") from e
    return money(str(value))


def day(text: str, formats: tuple[str, ...]) -> date:
    raw = re.sub(r"\s+", " ", (text or "").strip())
    for fmt in formats:
        try:
            return datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    raise ExtractionError(f"Unrecognised date {raw[:40]!r}")


def close(a: Decimal, b: Decimal, tolerance: Decimal = Decimal("0.02")) -> bool:
    return abs(a - b) <= tolerance
