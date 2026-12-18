from __future__ import annotations

from contextlib import suppress

from curl_cffi.requests.cookies import Cookies, CurlMorsel


def _clear_only_the_named_domain(self: Cookies, morsel: CurlMorsel) -> None:
    domain = f".{morsel.hostname.lstrip('.')}" if morsel.subdomains else morsel.hostname
    with suppress(KeyError):
        self.jar.clear(domain, morsel.path, morsel.name)


def keep_host_cookies_when_a_parent_domain_cookie_is_deleted() -> None:
    if not callable(getattr(Cookies, "_delete_curl_morsel", None)):
        raise RuntimeError("curl_cffi changed its cookie handling: recheck the Lightspeed session cookie")
    Cookies._delete_curl_morsel = _clear_only_the_named_domain
