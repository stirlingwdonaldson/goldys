#!/usr/bin/env python3

import importlib.util
import json
import math
import re
import os
from pathlib import Path
import socket
import ssl
import subprocess
import time
import urllib.request
from urllib.parse import urlsplit
import uuid

spec = importlib.util.spec_from_file_location('preflight', Path(__file__).with_name('check-worker.py'))
preflight = importlib.util.module_from_spec(spec)
spec.loader.exec_module(preflight)
CA = '/opt/goldys-agent/production-ca.crt'
TOKEN = '/etc/goldys-agent/production-worker-token'
PROJECTION_DOMAINS = ('payments', 'sale_items', 'deleted_sales', 'reservations', 'receipt_evidence')
PROJECTION_RECOVERY = 'docs/operations/projection-recovery.md'
PROJECTION_BYTES = 262144


def worker_running():
    unit = subprocess.run(['systemctl', 'is-active', '--quiet', 'goldys-pi-production'],
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=10)
    container = subprocess.run(['docker', 'inspect', '--format={{.State.Running}}',
                                'goldys-pi-worker-production'], capture_output=True, timeout=10)
    return unit.returncode == 0 and container.returncode == 0 and container.stdout.strip() == b'true'


def certificate_current(origin):
    url = urlsplit(origin)

    context = ssl.create_default_context(cafile=CA)
    with socket.create_connection((url.hostname, url.port or 443), timeout=10) as connection:
        with context.wrap_socket(connection, server_hostname=url.hostname) as secured:
            expiry = ssl.cert_time_to_seconds(secured.getpeercert()['notAfter'])
    return expiry - time.time() > 30 * 86400


def probes(origin):
    results = {}
    try:
        results['worker'] = worker_running()
    except Exception:
        results['worker'] = False
    try:
        state = preflight.health(origin, TOKEN)
        results['bridge'] = True
        results['investigations'] = not state['stalled']
    except Exception:
        results['bridge'] = results['investigations'] = False
    try:
        results['certificate'] = certificate_current(origin)
    except Exception:
        results['certificate'] = False
    return results


def projection_health(metrics_url):
    url = urlsplit(metrics_url)
    if (url.scheme != 'https' or not url.hostname or url.username or url.password
            or url.query or url.fragment):
        raise ValueError('Expected an explicit HTTPS projection metrics URL')
    request = urllib.request.Request(metrics_url, headers={'Accept': 'text/plain'})
    context = ssl.create_default_context(cafile=CA)
    with urllib.request.build_opener(preflight.NoRedirect(),
                                    urllib.request.HTTPSHandler(context=context)).open(request, timeout=10) as response:
        if response.status != 200:
            raise ValueError('Projection metrics unavailable')
        body = response.read(PROJECTION_BYTES + 1)
    if len(body) > PROJECTION_BYTES:
        raise ValueError('Projection metrics exceed operational response limit')
    counts = {}
    for line in body.decode('utf-8').splitlines():
        sample = re.fullmatch(r'goldys_projection_(pending|failed)\{([^}]*)\}\s+(\S+)(?:\s+\d+)?', line)
        if not sample:
            continue
        domain = re.search(r'(?:^|,)\s*domain="([a-z_]+)"(?:,|$)', sample[2])
        if domain is None or domain[1] not in PROJECTION_DOMAINS:
            continue
        key = (domain[1], sample[1])
        value = float(sample[3])
        if key in counts or not math.isfinite(value) or value < 0 or value > 9223372036854775807 or not value.is_integer():
            raise ValueError('Projection metrics contain invalid queue counts')
        counts[key] = int(value)
    if len(counts) != len(PROJECTION_DOMAINS) * 2:
        raise ValueError('Projection metrics incomplete')
    return {domain: {'pending': counts[domain, 'pending'], 'failed': counts[domain, 'failed']}
            for domain in PROJECTION_DOMAINS}


def deliver(dsn, kind, payload):
    url = urlsplit(dsn)
    prefix, _, project = url.path.rstrip('/').rpartition('/')
    if (url.scheme not in ('http', 'https') or not url.hostname or not url.username
            or url.password or not project.isdigit() or url.query or url.fragment):
        raise ValueError('Invalid monitoring configuration')
    host = url.netloc.rsplit('@', 1)[-1]
    endpoint = f'{url.scheme}://{host}{prefix}/api/{project}/envelope/'
    header = {'dsn': dsn}
    if kind == 'event':
        header['event_id'] = payload['event_id']
    body = '\n'.join(json.dumps(item) for item in (header, {'type': kind}, payload)) + '\n'
    request = urllib.request.Request(endpoint, data=body.encode(),
                                     headers={'Content-Type': 'application/x-sentry-envelope'})
    with urllib.request.build_opener(preflight.NoRedirect()).open(request, timeout=10) as response:
        if response.status not in (200, 202):
            raise ValueError('Monitoring delivery failed')


def projection_alert(dsn, domain, pending=None, failed=None):
    if domain == 'unavailable':
        message = f'Projection health unavailable; queue counts unknown. Recovery: {PROJECTION_RECOVERY}'
    elif domain in PROJECTION_DOMAINS and type(pending) is int and type(failed) is int and pending >= 0 and failed > 0:
        message = f'Projection {domain}: pending={pending}, failed={failed}. Recovery: {PROJECTION_RECOVERY}'
    else:
        raise ValueError('Invalid projection alert')
    deliver(dsn, 'event', {'event_id': uuid.uuid4().hex, 'message': message, 'level': 'error',
                           'environment': 'production', 'fingerprint': ['goldys-projection', domain]})


def checkin(dsn, probe, healthy):

    if probe not in ('worker', 'bridge', 'investigations', 'certificate'):
        raise ValueError('Invalid monitoring probe')
    payload = {'check_in_id': uuid.uuid4().hex, 'monitor_slug': f'goldys-pi-{probe}',
               'status': 'ok' if healthy else 'error', 'environment': 'production',
               'monitor_config': {'schedule': {'type': 'interval', 'value': 1, 'unit': 'minute'},
                                  'checkin_margin': 3, 'max_runtime': 2,
                                  'failure_issue_threshold': 2, 'recovery_threshold': 1}}
    deliver(dsn, 'check_in', payload)


def main():
    results = probes(os.environ.get('GOLDYS_SPRING_ORIGIN', 'https://localhost:18444'))
    delivery = True
    try:
        dsn = (Path(os.environ['CREDENTIALS_DIRECTORY']) / 'sentry-dsn').read_text().strip()
    except Exception:
        dsn = None
        delivery = False
    if dsn is not None:
        for probe, healthy in results.items():
            try:
                checkin(dsn, probe, healthy)
            except Exception:
                delivery = False
    projection_ok = True
    metrics_url = os.environ.get('GOLDYS_PROJECTION_METRICS_URL')
    if metrics_url:
        try:
            queues = projection_health(metrics_url)
        except Exception:
            projection_ok = False
            print('projection_health=unavailable')
            if dsn is not None:
                try:
                    projection_alert(dsn, 'unavailable')
                except Exception:
                    delivery = False
        else:
            for domain, queue in queues.items():
                print(f'projection_{domain}_pending={queue["pending"]} failed={queue["failed"]}')
                if queue['failed'] > 0:
                    projection_ok = False
                    if dsn is not None:
                        try:
                            projection_alert(dsn, domain, queue['pending'], queue['failed'])
                        except Exception:
                            delivery = False
    for probe, healthy in results.items():
        print(f'pi_{probe}={"ok" if healthy else "failed"}')
    print(f'pi_alert_delivery={"ok" if delivery else "failed_or_unconfigured"}')
    return 0 if all(results.values()) and delivery and projection_ok else 1


if __name__ == '__main__':
    raise SystemExit(main())
