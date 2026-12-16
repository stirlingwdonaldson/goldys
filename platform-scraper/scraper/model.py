from __future__ import annotations

import base64
import hashlib
import uuid
from dataclasses import dataclass, field
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Literal

SCHEMA = "goldys.platform-capture/1"
SCRAPER_VERSION = "1"

Unit = Literal["AUD", "RATIO", "COUNT"]
TaxBasis = Literal["INC_TAX", "EX_TAX", "TAX_ONLY", "NOT_APPLICABLE", "UNKNOWN"]
PeriodKind = Literal["DAY", "PERIOD", "TO_DATE"]


class ExtractionError(Exception):
    pass


class SourceError(Exception):
    def __init__(self, kind: str, message: str):
        super().__init__(message)
        self.kind = kind


@dataclass(frozen=True)
class Figure:
    metric: str
    scope: str
    period_kind: PeriodKind
    period_start: date
    period_end: date
    value: Decimal
    unit: Unit
    tax_basis: TaxBasis

    def to_json(self) -> dict:
        return {
            "metric": self.metric,
            "scope": self.scope,
            "periodKind": self.period_kind,
            "periodStart": self.period_start.isoformat(),
            "periodEnd": self.period_end.isoformat(),
            "value": str(self.value),
            "unit": self.unit,
            "taxBasis": self.tax_basis,
        }


@dataclass
class Capture:
    source: str
    report: str
    venue_date: date
    request: dict
    content_type: str
    document: bytes
    figures: list[Figure] = field(default_factory=list)
    checks: list[str] = field(default_factory=list)
    error: str | None = None
    capture_id: str = field(default_factory=lambda: str(uuid.uuid4()))
    fetched_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))

    def to_json(self) -> dict:
        return {
            "schema": SCHEMA,
            "captureId": self.capture_id,
            "source": self.source,
            "report": self.report,
            "scraperVersion": SCRAPER_VERSION,
            "fetchedAt": self.fetched_at.isoformat(),
            "venueDate": self.venue_date.isoformat(),
            "request": self.request,
            "document": {
                "contentType": self.content_type,
                "sha256": hashlib.sha256(self.document).hexdigest(),
                "base64": base64.b64encode(self.document).decode("ascii"),
            },
            "extraction": {
                "status": "FAILED" if self.error else "OK",
                "error": self.error,
                "checks": self.checks,
            },
            "figures": [] if self.error else [f.to_json() for f in self.figures],
        }

    def summary(self) -> dict:
        return {
            "source": self.source,
            "report": self.report,
            "figures": len(self.figures),
            "checks": len(self.checks),
            "error": self.error,
            "bytes": len(self.document),
        }
