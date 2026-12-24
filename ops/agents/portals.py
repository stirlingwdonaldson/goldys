import argparse
from contextlib import contextmanager
from dataclasses import dataclass
import getpass
import json
import os
from pathlib import Path
import stat
import sys
import tempfile
from urllib.parse import urlsplit

STORE = Path.home() / '.config' / 'goldys-secrets' / 'portals'


@dataclass(frozen=True)
class Portal:
    home: str
    login: str
    email: str
    password: str
    submit: str
    hosts: tuple


PORTALS = {
    'ctb': Portal(
        'https://web.cookingthebooks.com.au/Default/Home2',
        'https://web.cookingthebooks.com.au/Default/Login',
        '#login-email', '#login-password', '#btn-login',
        ('web.cookingthebooks.com.au',)),
    'lightspeed': Portal(
        'https://my.kounta.com/report/salesummary', 'https://my.kounta.com/login',
        '#email', '#password', 'button[type=submit]', ('my.kounta.com',)),
}


class PortalError(Exception):
    pass


def store_dir():
    STORE.mkdir(mode=0o700, parents=True, exist_ok=True)
    info = STORE.lstat()
    if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) != 0o700:
        raise PortalError(f'{STORE} must be a directory owned by you with mode 0700.')
    return STORE


def write_private(path, value):
    fd, temporary = tempfile.mkstemp(prefix='.portal-', dir=store_dir())
    try:
        with os.fdopen(fd, 'w') as output:
            json.dump(value, output)
        os.replace(temporary, path)
    except BaseException:
        os.unlink(temporary)
        raise


def paths(name):
    return tuple(STORE / f'{name}.{kind}.json' for kind in ('login', 'session', 'failed'))


def save(name, email, password):
    if not email or not password:
        raise PortalError('Email and password are both needed; nothing was saved.')
    login, session_file, failed = paths(name)
    write_private(login, {'email': email, 'password': password})
    session_file.unlink(missing_ok=True)
    failed.unlink(missing_ok=True)


def check_host(portal, url):
    parts = urlsplit(url)
    if parts.scheme != 'https' or parts.hostname not in portal.hosts:
        raise PortalError(f'UNEXPECTED_HOST: {parts.hostname}; the password was not entered.')


def on_login_page(page, portal):
    parts = urlsplit(page.url)
    return (parts.hostname not in portal.hosts or 'login' in parts.path.lower()
            or page.locator('input[type=password]:visible').count() > 0)


def open_page(page, url):
    page.goto(url, wait_until='domcontentloaded', timeout=60_000)
    page.wait_for_timeout(4_000)


def submit_login(page, portal, credentials):
    open_page(page, portal.login)
    check_host(portal, page.url)
    page.locator(portal.email).first.fill(credentials['email'])
    page.locator(portal.password).first.fill(credentials['password'])
    page.locator(portal.submit).first.click()
    page.wait_for_timeout(8_000)


def sign_in(page, name, again):
    portal = PORTALS[name]
    login, _, failed = paths(name)
    if not login.exists():
        raise PortalError(f'NO_LOGIN: no saved login for {name}. Ask the user for one.')
    if failed.exists() and not again:
        raise PortalError(f'STOPPED: the last {name} sign-in failed. Tell the user; do not keep trying.')
    write_private(failed, {'failed': True})
    from playwright.sync_api import Error
    try:
        submit_login(page, portal, json.loads(login.read_text()))
    except Error as error:
        raise PortalError(f'SIGN_IN_FAILED at {urlsplit(page.url).hostname}: {type(error).__name__}') from None
    open_page(page, portal.home)
    if on_login_page(page, portal):
        raise PortalError(f'SIGN_IN_FAILED: {name} still shows its login page '
                          '(wrong password, captcha or sign-in code). Tell the user.')
    failed.unlink(missing_ok=True)


@contextmanager
def session(name, again=False):
    from playwright.sync_api import sync_playwright
    portal = PORTALS[name]
    _, session_file, _ = paths(name)
    store_dir()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            context = browser.new_context(
                storage_state=str(session_file) if session_file.exists() else None,
                locale='en-AU', timezone_id='Australia/Melbourne',
                viewport={'width': 1440, 'height': 900})
            page = context.new_page()
            open_page(page, portal.home)
            if on_login_page(page, portal):
                sign_in(page, name, again)
            write_private(session_file, context.storage_state())
            yield page
            write_private(session_file, context.storage_state())
        finally:
            browser.close()


def read_value(file, prompt, hidden):
    if file:
        return Path(file).read_text().strip()
    if not sys.stdin.isatty():
        raise PortalError('Pass --email-file and --password-file, or run in a terminal.')
    return (getpass.getpass if hidden else input)(prompt).strip()


def main():
    parser = argparse.ArgumentParser(description='Sign in to the source portals. See docs/agents/portal-access.md.')
    commands = parser.add_subparsers(dest='command', required=True)
    commands.add_parser('status', help='which portals have a saved login and session')
    saving = commands.add_parser('save', help='store a login the user supplied')
    saving.add_argument('portal', choices=PORTALS)
    saving.add_argument('--email-file')
    saving.add_argument('--password-file')
    look = commands.add_parser('open', help='sign in if needed, open a page, save a screenshot')
    look.add_argument('portal', choices=PORTALS)
    look.add_argument('url', nargs='?')
    look.add_argument('--screenshot')
    look.add_argument('--text', action='store_true', help='print the visible page text')
    look.add_argument('--again', action='store_true', help='retry after a failed sign-in, once the user agrees')
    args = parser.parse_args()

    if args.command == 'status':
        for name in PORTALS:
            login, session_file, failed = paths(name)
            print(f"{name}: login {'saved' if login.exists() else 'missing'}, "
                  f"session {'saved' if session_file.exists() else 'none'}"
                  f"{', LAST SIGN-IN FAILED' if failed.exists() else ''}")
    elif args.command == 'save':
        save(args.portal, read_value(args.email_file, 'Email: ', False),
             read_value(args.password_file, 'Password (hidden): ', True))
        print(f'{args.portal}: login saved with owner-only access.')
    else:
        with session(args.portal, args.again) as page:
            if args.url:
                open_page(page, args.url)
            print(f'{page.url} | {page.title()}')
            if args.text:
                print(page.locator('body').inner_text())
            if args.screenshot:
                page.screenshot(path=args.screenshot)


if __name__ == '__main__':
    try:
        main()
    except (PortalError, OSError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
