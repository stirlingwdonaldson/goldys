import json
from pathlib import Path
import tempfile
import unittest
from unittest import mock

import portals


class PortalsTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        patch = mock.patch.object(portals, 'STORE', Path(directory.name) / 'portals')
        patch.start()
        self.addCleanup(patch.stop)

    def test_login_is_private_and_replacing_it_clears_old_state(self):
        portals.save('ctb', 'a@example.test', 'first')
        login, session, failed = portals.paths('ctb')
        self.assertEqual(login.stat().st_mode & 0o777, 0o600)
        self.assertEqual(portals.STORE.stat().st_mode & 0o777, 0o700)
        session.write_text('{}')
        failed.write_text('{}')
        portals.save('ctb', 'a@example.test', 'second')
        self.assertEqual(json.loads(login.read_text())['password'], 'second')
        self.assertFalse(session.exists() or failed.exists())

    def test_blank_values_and_open_directory_are_refused(self):
        with self.assertRaises(portals.PortalError):
            portals.save('ctb', 'a@example.test', '')
        portals.STORE.mkdir(mode=0o755)
        portals.STORE.chmod(0o755)
        with self.assertRaises(portals.PortalError):
            portals.save('ctb', 'a@example.test', 'value')

    def test_password_is_only_for_the_portal_host(self):
        portal = portals.PORTALS['ctb']
        portals.check_host(portal, portal.login)
        for url in ('https://example.test/Default/Login', 'http://web.cookingthebooks.com.au/Default/Login'):
            with self.assertRaises(portals.PortalError):
                portals.check_host(portal, url)

    def test_failed_sign_in_is_not_retried(self):
        portals.save('ctb', 'a@example.test', 'value')
        portals.paths('ctb')[2].write_text('{}')
        page = mock.Mock()
        with self.assertRaisesRegex(portals.PortalError, 'STOPPED'):
            portals.sign_in(page, 'ctb', False)
        page.goto.assert_not_called()


if __name__ == '__main__':
    unittest.main()
