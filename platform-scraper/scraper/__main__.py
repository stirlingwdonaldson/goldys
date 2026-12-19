from __future__ import annotations

import argparse
import json
import logging
import os
import sys
import time
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from .ctb import CtbPortal
from .delivery import BackendDelivery, DirectoryDelivery
from .lightspeed import LightspeedPortal
from .model import Capture, SourceError

log = logging.getLogger("platform-scraper")
ZONE = ZoneInfo(os.environ.get("VENUE_TIMEZONE", "Australia/Melbourne"))


def _env(name: str) -> str:
    value = os.environ.get(name, "")
    if not value:
        raise SourceError("NOT_CONFIGURED", f"{name} is not set")
    return value


def _source_failure(source: str, error: SourceError, venue_date: date) -> Capture:
    log.error("%s failed: %s %s", source, error.kind, error)
    return Capture(source, "session", venue_date, {}, "text/plain", b"", error=f"{error.kind}: {error}")


def _each(source: str, venue_date: date, reports):
    for report, fetch in reports:
        try:
            yield fetch()
        except SourceError as e:
            if e.kind == "SESSION_REJECTED":
                raise
            log.error("%s %s failed: %s %s", source, report, e.kind, e)
            yield Capture(source, report, venue_date, {}, "text/plain", b"", error=f"{e.kind}: {e}")


def collect(source: str, days: int, venue_date: date):
    end = venue_date - timedelta(days=1)
    start = end - timedelta(days=days - 1)
    if source in ("ctb", "all"):
        try:
            with CtbPortal(_env("CTB_EMAIL"), _env("CTB_PASSWORD")) as ctb:
                yield from _each("CTB_PORTAL", venue_date, [
                    ("live-food-cost", lambda: ctb.live_food_cost(venue_date)),
                    ("food-pl", lambda: ctb.food_pl(venue_date)),
                    ("missing-revenue", lambda: ctb.missing_revenue(start, end, venue_date)),
                ])
        except SourceError as e:
            yield _source_failure("CTB_PORTAL", e, venue_date)
    if source in ("lightspeed", "all"):
        try:
            with LightspeedPortal(
                _env("LIGHTSPEED_EMAIL"),
                _env("LIGHTSPEED_PASSWORD"),
                os.environ.get("LIGHTSPEED_SITE_ID", "96181"),
                os.environ.get("LIGHTSPEED_COMPANY_ID") or None,
            ) as ls:
                yield from _each("LIGHTSPEED_PORTAL", venue_date, [
                    ("sales-summary", lambda: ls.sales_summary(start, end, venue_date)),
                    ("taxes", lambda: ls.taxes(start, end, venue_date)),
                    ("reconciliation", lambda: ls.reconciliation(start, end, venue_date)),
                    ("sales-by-category", lambda: ls.sales_by_category(start, end, venue_date)),
                    ("hourly-sales", lambda: ls.hourly_sales(start, end, venue_date)),
                    ("refunds", lambda: ls.refunds(start, end, venue_date)),
                    ("wastage", lambda: ls.wastage(start, end, venue_date)),
                ])
        except SourceError as e:
            yield _source_failure("LIGHTSPEED_PORTAL", e, venue_date)


def run(source: str, days: int, out: str | None) -> int:
    delivery = DirectoryDelivery(out) if out else BackendDelivery(
        os.environ.get("BACKEND_URL", "http://backend:8080"), os.environ.get("PLATFORM_SCRAPER_TOKEN", "")
    )
    venue_date = datetime.now(ZONE).date()
    failures = 0
    for item in collect(source, days, venue_date):
        accepted = delivery.send(item)
        print(json.dumps({**item.summary(), "accepted": accepted}), flush=True)
        if item.error or not accepted:
            failures += 1
            log.error("%s %s not accepted: %s", item.source, item.report, item.error or "rejected")
    return 1 if failures else 0


def serve(days: int) -> None:
    hour, minute = (int(p) for p in os.environ.get("SCRAPER_RUN_AT", "05:30").split(":"))
    while True:
        now = datetime.now(ZONE)
        due = now.replace(hour=hour, minute=minute, second=0, microsecond=0)
        if due <= now:
            due += timedelta(days=1)
        log.info("next run at %s", due.isoformat())
        time.sleep((due - now).total_seconds())
        try:
            run("all", days, None)
        except Exception:
            log.exception("scrape run crashed")


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    parser = argparse.ArgumentParser(prog="scraper")
    sub = parser.add_subparsers(dest="command", required=True)
    run_cmd = sub.add_parser("run")
    run_cmd.add_argument("--source", choices=["ctb", "lightspeed", "all"], default="all")
    run_cmd.add_argument("--days", type=int, default=14)
    run_cmd.add_argument("--out", help="write capture bundles here instead of sending them")
    serve_cmd = sub.add_parser("serve")
    serve_cmd.add_argument("--days", type=int, default=14)
    args = parser.parse_args(argv)
    if args.command == "serve":
        serve(args.days)
        return 0
    return run(args.source, args.days, args.out)


if __name__ == "__main__":
    sys.exit(main())
