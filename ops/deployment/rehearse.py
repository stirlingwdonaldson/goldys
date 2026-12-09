import argparse
import io
import json
import os
from pathlib import Path
import shutil
import tarfile
import tempfile
import uuid

import bundle as b


def main():
    parser = argparse.ArgumentParser(description='Durable deployment bundle tooling')
    parser.add_argument('--source-host', required=True)
    parser.add_argument('--verifier-host', required=True)
    parser.add_argument('--backup-mount', required=True)
    args = parser.parse_args()
    for host in (args.source_host, args.verifier_host):
        b.require(host.startswith('unix:///') and host not in
                  ('unix:///var/run/docker.sock', 'unix:///run/docker.sock'), 'Disposable sockets required')
        b.require(not b.run(['docker', '--host', host, 'ps', '-aq']).strip(), 'Daemons must have no containers')
    b.require(args.source_host != args.verifier_host, 'Separate daemons required')
    b.mounted(args.backup_mount)
    os.environ['DOCKER_HOST'] = args.source_host
    project = 'goldys-326-synthetic-' + uuid.uuid4().hex[:10]
    image = None
    with tempfile.TemporaryDirectory(prefix=project) as tmp:
        root = Path(tmp)
        history = root / 'historical'
        history.mkdir()
        external = root / 'external'
        external.mkdir()
        (external / 'synthetic.env').write_text('SYNTHETIC_PASSWORD=synthetic-only\n')
        (external / 'asset.txt').write_text('synthetic asset')
        with tarfile.open(root / 'rootfs.tar', 'w') as tar:
            tar.add('/bin/busybox', arcname='bin/busybox')
            data = b'synthetic\n'
            entry = tarfile.TarInfo('etc/synthetic'); entry.size = len(data)
            tar.addfile(entry, io.BytesIO(data))
        image = b.run(['docker', 'import', str(root / 'rootfs.tar'), project + ':fixture']).decode().strip()
        try:
            config = {'services': {'app': {'image': image, 'user': '65532:65532', 'read_only': True,
                'cap_drop': ['ALL'], 'security_opt': ['no-new-privileges:true'],
                'entrypoint': ['/bin/busybox'], 'command': ['sleep', '300'],
                'environment': {'SYNTHETIC_PASSWORD': '${SYNTHETIC_PASSWORD:?required}'},
                'healthcheck': {'test': ['CMD', '/bin/busybox', 'true'], 'interval': '1s', 'timeout': '1s', 'retries': 3},
                'volumes': ['data:/data', '../external/asset.txt:/asset:ro'], 'networks': ['private']}},
                'volumes': {'data': {}}, 'networks': {'private': {'internal': True}}}
            b.write(history / 'base.json', config)
            bundles = []
            for revision in range(4):
                b.write(history / 'release.json', {'services': {'app': {'environment': {'REVISION': str(revision)}}}})
                recipe = {'project': project, 'compatibility': 'Synthetic only, no schema changes.',
                    'services': {'app': {'directory': str(history), 'files': ['base.json', 'release.json'], 'image': image}},
                    'external_paths': [str(external / 'asset.txt')], 'database_backups': []}
                b.write(root / 'recipe.json', recipe)
                path = root / ('r' + str(revision))
                b.create(root / 'recipe.json', path)
                bundles.append(path)
            shutil.rmtree(history)
            for revision in [3, 2, 1, 0, 3]:
                b.update(bundles[revision], str(external / 'synthetic.env'), ['app'])
                cid = b.run(['docker', 'ps', '-q', '--filter', 'label=com.docker.compose.project=' + project]).decode().strip()
                actual = b.run(['docker', 'exec', cid, '/bin/busybox', 'sh', '-c', 'printf "%s" "$REVISION"']).decode().strip()
                b.require(actual == str(revision), 'Wrong rollback revision')
                b.require(b.run(['docker', 'exec', cid, '/bin/busybox', 'cat', '/asset']) == b'synthetic asset', 'Bind path changed')
                b.run(['docker', 'exec', cid, '/bin/busybox', 'true'])
            records = []
            for revision, path in enumerate(bundles):
                name = project + '-r' + str(revision)
                b.archive(path, args.backup_mount, name, args.verifier_host)
                b.run(['docker', '--host', args.verifier_host, 'image', 'rm', image])
                records.append({'release': name, 'status': 'successful', 'verification': 'Synthetic launch and asset check passed'})
            b.write(root / 'ledger.json', records)
            plan = b.retention(root / 'ledger.json', records[-1]['release'], args.backup_mount)
            b.require(len(plan['keep']) == 4, 'Wrong retention count')
            print(json.dumps({'launches': [3, 2, 1, 0, 3], 'historical_inputs_removed': True,
                              'archive_load_checked': True, 'project': project}))
        finally:
            for path in root.glob('r[0-3]'):
                if path.is_dir():
                    b.run(['docker', 'compose', '--env-file', str(external / 'synthetic.env'),
                        '-p', project, '-f', str(path / 'compose.json'), 'down', '--volumes'])
                    break
            if image:
                b.run(['docker', 'image', 'rm', project + ':fixture'])


if __name__ == '__main__':
    main()
