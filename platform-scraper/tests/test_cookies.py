from curl_cffi.requests.cookies import Cookies

from scraper.cookies import keep_host_cookies_when_a_parent_domain_cookie_is_deleted

SESSION = b"SET\t#HttpOnly_my.kounta.com\tFALSE\t/\tTRUE\t0\tPHPSESSID\tlive"


def deletion(domain: bytes) -> bytes:
    return b"DELETE\t#HttpOnly_" + domain + b"\tTRUE\t/\tTRUE\t1\tPHPSESSID\tdeleted"


def test_deleting_parent_domain_cookies_keeps_the_host_session_cookie():
    keep_host_cookies_when_a_parent_domain_cookie_is_deleted()
    cookies = Cookies()
    cookies.update_cookies_from_curl_changes(
        [SESSION, deletion(b".my.kounta.com"), deletion(b".kounta.com"), deletion(b".test.kounta.com")])
    assert [(c.domain, c.value) for c in cookies.jar] == [("my.kounta.com", "live")]


def test_deleting_the_same_domain_cookie_still_clears_it():
    keep_host_cookies_when_a_parent_domain_cookie_is_deleted()
    cookies = Cookies()
    cookies.update_cookies_from_curl_changes(
        [b"SET\t.kounta.com\tTRUE\t/\tTRUE\t0\tPHPSESSID\tlive", deletion(b".kounta.com")])
    assert list(cookies.jar) == []
