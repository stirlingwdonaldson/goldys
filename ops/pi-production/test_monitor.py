import json
from pathlib import Path
import unittest
from unittest.mock import patch, Mock
from test_deployment import load

monitor = load('monitor', Path(__file__).with_name('monitor.py'))
preflight = monitor.preflight


class MonitorTest(unittest.TestCase):
    def test_probes_are_independent_and_fail_closed(self):
        with patch.object(monitor, 'worker_running', return_value=False), \
             patch.object(preflight, 'health', return_value={'stalled': True}), \
             patch.object(monitor, 'certificate_current', return_value=False):
            self.assertEqual(monitor.probes('https://localhost:18444'),
                             dict(worker=False, bridge=True, investigations=False, certificate=False))
        with patch.object(monitor, 'worker_running', return_value=True), \
             patch.object(preflight, 'health', side_effect=Exception('private sentinel')), \
             patch.object(monitor, 'certificate_current', return_value=True):
            self.assertEqual(monitor.probes('https://localhost:18444'),
                             dict(worker=True, bridge=False, investigations=False, certificate=True))

    def test_health_rejects_missing_or_nonboolean_fields_and_drain_requires_both_conditions(self):
        for state in ({}, {'acceptingJobs': False, 'active': 'false', 'stalled': False}):
            with patch.object(preflight, 'request', return_value=state), self.assertRaises(ValueError):
                preflight.health('https://localhost', 'unused')
        for accepting, active in ((True, False), (False, True), (True, True)):
            with patch.object(preflight, 'health', return_value=dict(acceptingJobs=accepting, active=active)), self.assertRaises(ValueError):
                preflight.drained('https://localhost', 'unused')
        with patch.object(preflight, 'health', return_value=dict(acceptingJobs=False, active=False)):
            preflight.drained('https://localhost', 'unused')

    def test_expiry_threshold_uses_verified_peer_certificate(self):
        connection = Mock()
        context = Mock()
        context.wrap_socket.return_value.__enter__ = Mock(return_value=connection)
        context.wrap_socket.return_value.__exit__ = Mock()
        connection.getpeercert.return_value = {'notAfter': 'fixture'}
        with patch.object(monitor.ssl, 'create_default_context', return_value=context) as tls, \
             patch.object(monitor.socket, 'create_connection') as connect, \
             patch.object(monitor.ssl, 'cert_time_to_seconds', return_value=100 + 30 * 86400), \
             patch.object(monitor.time, 'time', return_value=100):
            connect.return_value.__enter__.return_value = Mock()
            self.assertFalse(monitor.certificate_current('https://localhost:18444'))
            tls.assert_called_once_with(cafile=monitor.CA)
            self.assertEqual(context.wrap_socket.call_args.kwargs['server_hostname'], 'localhost')

    def test_checkin_contains_only_fixed_operational_fields_and_rejects_redirects(self):
        with patch.object(monitor.urllib.request, 'build_opener') as opener:
            opener.return_value.open.return_value.__enter__.return_value.status = 200
            monitor.checkin('http://synthetic@ops-sentry/1', 'worker', False)
            request = opener.return_value.open.call_args.args[0]
            self.assertEqual(request.full_url, 'http://ops-sentry/api/1/envelope/')
            envelope = [json.loads(line) for line in request.data.decode().splitlines()]
            self.assertEqual(envelope[1], {'type': 'check_in'})
            self.assertEqual(set(envelope[2]), {'check_in_id', 'monitor_slug', 'status', 'environment', 'monitor_config'})
            self.assertEqual(envelope[2]['status'], 'error')
            self.assertIsInstance(opener.call_args.args[0], preflight.NoRedirect)

    def test_failed_delivery_does_not_skip_other_monitors(self):
        states = dict(worker=False, bridge=True, investigations=True, certificate=True)
        with patch.object(monitor, 'probes', return_value=states), \
             patch.object(monitor.Path, 'read_text', return_value='http://synthetic@ops-sentry/1'), \
             patch.dict(monitor.os.environ, {'CREDENTIALS_DIRECTORY': '/synthetic'}), \
             patch.object(monitor, 'checkin', side_effect=[Exception('private sentinel'), None, None, None]) as send, \
             patch('builtins.print') as output:
            self.assertEqual(monitor.main(), 1)
            self.assertEqual([call.args[1] for call in send.call_args_list], list(states))
            self.assertNotIn('sentinel', str(output.call_args_list))
            output.assert_any_call('pi_alert_delivery=failed_or_unconfigured')

    def test_failures_never_print_exception_details(self):
        with patch.object(monitor, 'probes', return_value={'worker': False}), \
             patch.object(monitor.Path, 'read_text', side_effect=Exception('secret sentinel')), \
             patch.dict(monitor.os.environ, {'CREDENTIALS_DIRECTORY': '/synthetic'}), \
             patch('builtins.print') as output:
            self.assertEqual(monitor.main(), 1)
            self.assertNotIn('sentinel', str(output.call_args_list))


class ProjectionMonitorTest(unittest.TestCase):
    def fixture(self, pending=0, failed=0):
        return '\n'.join(f'goldys_projection_{metric}{{domain="{domain}"}} {value}.0'
                         for domain in monitor.PROJECTION_DOMAINS
                         for metric, value in (('pending', pending), ('failed', failed))).encode()

    def read_fixture(self, body):
        with patch.object(monitor.ssl, 'create_default_context') as tls, \
             patch.object(monitor.urllib.request, 'build_opener') as opener:
            response = opener.return_value.open.return_value.__enter__.return_value
            response.status = 200
            response.read.return_value = body
            result = monitor.projection_health('https://metrics.test/actuator/prometheus')
            response.read.assert_called_once_with(monitor.PROJECTION_BYTES + 1)
            tls.assert_called_once_with(cafile=monitor.CA)
            self.assertIsInstance(opener.call_args.args[0], preflight.NoRedirect)
            request = opener.return_value.open.call_args.args[0]
            self.assertNotIn('X-workspace-token', request.headers)
            return result

    def test_fixed_queue_gauges_are_bounded_and_need_no_worker_token(self):
        result = self.read_fixture(self.fixture(pending=2, failed=1))
        self.assertEqual(set(result), set(monitor.PROJECTION_DOMAINS))
        self.assertEqual(result['receipt_evidence'], {'pending': 2, 'failed': 1})

    def test_missing_duplicate_nonfinite_negative_and_fractional_counts_are_unavailable(self):
        valid = self.fixture()
        for invalid in (valid.split(b'\n', 1)[1], valid + b'\n' + valid.split(b'\n')[0],
                        valid.replace(b'0.0', b'NaN', 1), valid.replace(b'0.0', b'+Inf', 1),
                        valid.replace(b'0.0', b'-1', 1), valid.replace(b'0.0', b'0.5', 1),
                        b'x' * (monitor.PROJECTION_BYTES + 1)):
            with self.subTest(body=invalid[:40]), self.assertRaises(ValueError):
                self.read_fixture(invalid)

    def test_explicit_https_url_rejects_credentials_queries_and_redirect_targets(self):
        for url in ('http://metrics.test', 'https://user@metrics.test',
                    'https://metrics.test/?token=private', 'https://metrics.test/#fragment'):
            with patch.object(monitor.urllib.request, 'build_opener') as opener, self.assertRaises(ValueError):
                monitor.projection_health(url)
            opener.assert_not_called()

    def test_alert_message_and_grouping_are_fixed_and_sanitized(self):
        with patch.object(monitor, 'deliver') as deliver:
            monitor.projection_alert('synthetic-dsn', 'payments', 2, 1)
            dsn, kind, event = deliver.call_args.args
            self.assertEqual((dsn, kind), ('synthetic-dsn', 'event'))
            self.assertEqual(event['fingerprint'], ['goldys-projection', 'payments'])
            self.assertEqual(event['message'],
                             'Projection payments: pending=2, failed=1. Recovery: docs/operations/projection-recovery.md')
            self.assertEqual(set(event), {'event_id', 'message', 'level', 'environment', 'fingerprint'})
        with self.assertRaises(ValueError):
            monitor.projection_alert('synthetic-dsn', 'untrusted/private-payload', 1, 1)

    def test_projection_event_envelope_binds_event_identity_and_safe_payload(self):
        with patch.object(monitor.urllib.request, 'build_opener') as opener:
            opener.return_value.open.return_value.__enter__.return_value.status = 202
            monitor.projection_alert('http://synthetic@ops-sentry/1', 'receipt_evidence', 1, 1)
            request = opener.return_value.open.call_args.args[0]
            header, item, event = [json.loads(line) for line in request.data.decode().splitlines()]
            self.assertEqual(item, {'type': 'event'})
            self.assertEqual(header['event_id'], event['event_id'])
            self.assertEqual(event['fingerprint'], ['goldys-projection', 'receipt_evidence'])
            self.assertIn('pending=1, failed=1', event['message'])

    def test_optional_probe_is_disabled_without_an_explicit_url(self):
        with patch.object(monitor, 'probes', return_value={'worker': True}), \
             patch.object(monitor.Path, 'read_text', return_value='synthetic-dsn'), \
             patch.dict(monitor.os.environ, {'CREDENTIALS_DIRECTORY': '/synthetic'}, clear=True), \
             patch.object(monitor, 'checkin'), patch.object(monitor, 'projection_health') as health, \
             patch.object(monitor, 'projection_alert') as alert, patch('builtins.print'):
            self.assertEqual(monitor.main(), 0)
            health.assert_not_called()
            alert.assert_not_called()

    def test_pending_alone_is_informational_and_failures_or_unavailability_fail_closed(self):
        queues = {domain: {'pending': 2, 'failed': 0} for domain in monitor.PROJECTION_DOMAINS}
        env = {'CREDENTIALS_DIRECTORY': '/synthetic',
               'GOLDYS_PROJECTION_METRICS_URL': 'https://metrics.test/actuator/prometheus'}
        with patch.object(monitor, 'probes', return_value={'worker': True}), \
             patch.object(monitor.Path, 'read_text', return_value='synthetic-dsn'), \
             patch.dict(monitor.os.environ, env, clear=True), patch.object(monitor, 'checkin'), \
             patch.object(monitor, 'projection_health', return_value=queues) as health, \
             patch.object(monitor, 'projection_alert') as alert, patch('builtins.print') as output:
            self.assertEqual(monitor.main(), 0)
            alert.assert_not_called()
            queues['payments']['failed'] = 1
            self.assertEqual(monitor.main(), 1)
            alert.assert_called_once_with('synthetic-dsn', 'payments', 2, 1)
            alert.reset_mock()
            health.side_effect = Exception('private metrics sentinel')
            self.assertEqual(monitor.main(), 1)
            alert.assert_called_once_with('synthetic-dsn', 'unavailable')
            output.assert_any_call('projection_health=unavailable')
            self.assertNotIn('sentinel', str(output.call_args_list))

    def test_projection_delivery_failure_cannot_report_monitor_success(self):
        queues = {domain: {'pending': 1, 'failed': 1} for domain in monitor.PROJECTION_DOMAINS}
        with patch.object(monitor, 'probes', return_value={'worker': True}), \
             patch.object(monitor.Path, 'read_text', return_value='synthetic-dsn'), \
             patch.dict(monitor.os.environ, {'CREDENTIALS_DIRECTORY': '/synthetic',
                        'GOLDYS_PROJECTION_METRICS_URL': 'https://metrics.test/actuator/prometheus'}, clear=True), \
             patch.object(monitor, 'checkin'), patch.object(monitor, 'projection_health', return_value=queues), \
             patch.object(monitor, 'projection_alert', side_effect=Exception('private delivery sentinel')) as alert, \
             patch('builtins.print') as output:
            self.assertEqual(monitor.main(), 1)
            self.assertEqual(alert.call_count, 5)
            output.assert_any_call('pi_alert_delivery=failed_or_unconfigured')
            self.assertNotIn('sentinel', str(output.call_args_list))


if __name__ == '__main__':
    unittest.main()
