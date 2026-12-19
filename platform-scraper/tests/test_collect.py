from datetime import date

import pytest

from scraper import __main__ as cli
from scraper.model import Capture, SourceError

VENUE = date(2026, 12, 19)


def ok(report):
    return lambda: Capture("LIGHTSPEED_PORTAL", report, VENUE, {}, "text/html", b"<html/>")


def fail(kind):
    def fetch():
        raise SourceError(kind, "boom")

    return fetch


def test_a_failed_report_does_not_stop_the_rest():
    reports = [("a", ok("a")), ("taxes", fail("HTTP_ERROR")), ("c", ok("c"))]
    captures = list(cli._each("LIGHTSPEED_PORTAL", VENUE, reports))
    assert [c.report for c in captures] == ["a", "taxes", "c"]
    assert captures[1].error == "HTTP_ERROR: boom" and captures[1].document == b""
    assert captures[0].error is None and captures[2].error is None


def test_a_lost_session_stops_the_source():
    reports = [("a", ok("a")), ("b", fail("SESSION_REJECTED")), ("c", ok("c"))]
    run = cli._each("LIGHTSPEED_PORTAL", VENUE, reports)
    assert next(run).report == "a"
    with pytest.raises(SourceError):
        next(run)
