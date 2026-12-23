# Portal access for agents

Agents on this VM can sign in to the source portals in a real browser. The owner supplied
the logins for this on 23 December 2026. Use it to check a figure at its source, see how a
report is laid out, or capture a real sample before designing. No further approval is
needed to look; anything that changes data in a portal is off limits.

| Portal | Agent sign-in | Otherwise |
|---|---|---|
| Cooking the Books (`ctb`) | Works, checked 23 December 2026 | |
| Lightspeed back office (`lightspeed`) | Works, checked 23 December 2026 | |
| OpenTable | No login held | Owner signs in from Data health; see [OpenTable](../connectors/opentable.md) |
| Tanda | No website login held | The API connector uses its own token; see [Tanda](../connectors/tanda.md) |

Dated audits and plans that say no portal session or login was available describe that
session only. They are not a current limit for `ctb` and `lightspeed`.

## Use

Run on the VM as `stiring`, from any checkout that has the script:

```sh
python3 ops/agents/portals.py status
python3 ops/agents/portals.py open lightspeed https://my.kounta.com/report/taxes --screenshot /path/taxes.png --text
```

For clicks, filters and downloads, use the signed-in Playwright page directly:

```python
import sys
sys.path.insert(0, 'ops/agents')
from portals import session

with session('ctb') as page:
    page.get_by_text('Financial', exact=True).click()
    page.screenshot(path='/path/financial.png')
```

The helper reuses the saved session and signs in again only when it has expired. Known
pages and endpoints are in [source access](../connectors/source-access.md) and
[platform scraper](../connectors/platform-scraper.md).

If Playwright reports a missing browser, run `python3 -m playwright install chromium`.

## Rules

- **Look only.** Never save, submit, delete, approve, send or change settings in a portal.
  The accounts can write and the helper does not block it. If a control's effect is unclear,
  leave it alone and ask.
- **Never open the login or session files**, print them, or copy them elsewhere. They are in
  `~/.config/goldys-secrets/portals/`; only `portals.py` reads them. The production login in
  `.env.prod` stays off limits.
- **One failed sign-in, then stop.** The helper refuses another try so the owner's account is
  not locked. Tell the user what it reported. Use `--again` only when they agree.
- **Captchas and sign-in codes are for the user.** Do not work around them.
- Keep screenshots and exports out of git: they hold real business data. Sanitise samples
  before they become fixtures.
- Portal figures are evidence. They do not replace the connectors or the raw ledger.

## Add or change a login

The user can run `python3 ops/agents/portals.py save ctb` in a terminal; the password prompt
is hidden. In a host with a private secret card, ask for the email and password there as
files, then pass `--email-file` and `--password-file`. Never ask for a password in chat.
Saving a login clears the old session and any failed-sign-in stop.

A new portal needs one entry in `PORTALS` in [`portals.py`](../../ops/agents/portals.py)
and a row in the table above.
