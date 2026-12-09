import argparse
import copy
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

IMAGE = re.compile(r'sha256:[0-9a-f]{64}\Z')


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(path):
    return json.loads(Path(path).read_text())


def digest(path):
    h = hashlib.sha256()
    with Path(path).open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def write(path, value):
    Path(path).write_text(json.dumps(value, indent=2, sort_keys=True) + '\n')


def run(args, **kwargs):

    result = subprocess.run(args, stdout=subprocess.PIPE, stderr=subprocess.PIPE, **kwargs)
    require(result.returncode == 0, 'Command failed (output suppressed): ' + args[0])
    return result.stdout


def compose(project, directory, files):
    args = ['docker', 'compose', '--env-file', '/dev/null', '--project-name', project,
            '--project-directory', str(directory)]
    for path in files:
        args += ['-f', str(path)]
    return json.loads(run(args + ['config', '--no-interpolate', '--no-env-resolution',
                                  '--format', 'json'], env={'PATH': os.environ['PATH']}))


def validate_secret_references(model):
    for service in model['services'].values():
        environment = service.get('environment', {})
        if isinstance(environment, list):
            environment = dict(entry.split('=', 1) if '=' in entry else (entry, None) for entry in environment)
        for key, value in environment.items():
            if re.search(r'(PASSWORD|TOKEN|SECRET|API_KEY|PRIVATE_KEY|DSN)$', key) or key == 'SFTP_USERS':
                require(value is not None, 'Sensitive environment must use an explicit external expression')
                if value == '':
                    continue
                if key == 'SFTP_USERS':
                    match = re.fullmatch(r'(?:\$\{[^{}]+\}|[^:]+):(\$\{([^{}]+)\}):[^:]+:[^:]+:[^:]*', str(value))
                    require(match is not None, 'SFTP password must be an external expression')
                    expression = match.group(2)
                else:
                    match = re.fullmatch(r'\$\{([^{}]+)\}', str(value))
                    require(match is not None, 'Inline credential value refused')
                    expression = match.group(1)
                require(re.fullmatch(r'[a-zA-Z_][a-zA-Z_0-9]*(?::?-|:?\?[^{}]*)?', expression),
                        'Credential default or conditional value refused')



def references(model):
    paths = set()
    for service in model['services'].values():
        for mount in service.get('volumes', []):
            if mount['type'] == 'bind':
                paths.add(mount['source'])
        for entry in service.get('env_file', []):
            paths.add(entry['path'] if isinstance(entry, dict) else entry)
        if service.get('label_file'):
            raise ValueError('label_file must be inlined as non-sensitive labels before bundling')
        require('develop' not in service and 'extends' not in service, 'Unresolved development dependency')
    for kind in ('configs', 'secrets'):
        for resource in model.get(kind, {}).values():
            require('content' not in resource, 'Inline config/secret content is not supported')
            if 'file' in resource:
                paths.add(resource['file'])
    return sorted(paths)


def create(recipe_path, output):
    recipe = read(recipe_path)
    require(re.fullmatch(r'[a-z0-9][a-z0-9_-]*', recipe['project']), 'Invalid project')
    require(recipe['compatibility'].strip(), 'Compatibility notes required')
    model = {'name': recipe['project'], 'services': {}}
    for name, source in recipe['services'].items():
        require(IMAGE.fullmatch(source['image']), 'Immutable image ID required')
        directory = Path(source['directory'])
        require(directory.is_absolute(), 'Absolute source directory required')
        files = [directory / f for f in source['files']]


        rendered = compose(recipe['project'], directory, files)
        service = copy.deepcopy(rendered['services'][name])
        service.pop('build', None)
        service.pop('pull_policy', None)
        service['image'] = source['image']
        model['services'][name] = service
        for kind in ('networks', 'volumes', 'configs', 'secrets'):
            for key, value in rendered.get(kind, {}).items():
                target = model.setdefault(kind, {})
                require(key not in target or target[key] == value, 'Conflicting resource definition: ' + key)
                target[key] = value

    for kind in ('networks', 'volumes', 'configs', 'secrets'):
        used = set()
        for service in model['services'].values():
            entries = service.get(kind, {})
            if isinstance(entries, dict):
                used.update(entries)
            else:
                used.update(e['source'] for e in entries if kind != 'volumes' or e['type'] == 'volume')
        model[kind] = {k: v for k, v in model.get(kind, {}).items() if k in used}
    validate_secret_references(model)
    actual = references(model)
    require(actual == sorted(recipe['external_paths']), 'External paths must match reviewed allowlist exactly')
    for path in actual:
        require(path.startswith('/') or path.startswith('${'), 'External path must be absolute or an explicit variable')
        require(not any(s in path for s in ('/.worktrees/', '/goldys-releases/', '/.codex/worktrees/')),
                'Historical runtime path must be relocated explicitly before bundling')
    output = Path(output)
    require(not output.exists(), 'Bundle already exists')
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        stage = Path(tmp)
        write(stage / 'compose.json', model)
        (stage / 'bundle.py').write_bytes(Path(__file__).read_bytes())
        files = ['compose.json', 'bundle.py']
        if 'worker' in recipe:
            worker = recipe['worker']
            require(IMAGE.fullmatch(worker['image']), 'Immutable worker image required')
            base = worker['environment_file']
            require(base.startswith('/etc/') and '\n' not in base and ' ' not in base,
                    'Worker base environment must be a stable /etc path')
            stable = str(output.resolve())
            require(' ' not in stable and '\n' not in stable, 'Invalid bundle path for systemd')
            (stage / 'worker-image.conf').write_text('GOLDYS_WORKER_IMAGE=' + worker['image'] + '\n')
            (stage / 'worker-inputs.conf').write_text('[Service]\nEnvironmentFile=\nEnvironmentFile=' + base +
                '\nEnvironmentFile=' + stable + '/worker-image.conf\n')
            files += ['worker-image.conf', 'worker-inputs.conf']

        compose(recipe['project'], stage, [stage / 'compose.json'])
        manifest = {'version': 1, 'project': recipe['project'], 'compatibility': recipe['compatibility'],
                    'external_paths': actual, 'services': {k: v['image'] for k, v in model['services'].items()},
                    'worker': recipe.get('worker'), 'files': {f: digest(stage / f) for f in files},
                    'database_backups': recipe.get('database_backups', []),
                    'source_recipe_sha256': digest(recipe_path)}
        write(stage / 'manifest.json', manifest)
        os.rename(stage, output)
    return manifest


def verify(bundle):
    bundle = Path(bundle)
    manifest = read(bundle / 'manifest.json')
    require(manifest['version'] == 1 and manifest['compatibility'].strip(), 'Incomplete manifest')
    require({'compose.json', 'bundle.py'} <= manifest['files'].keys(), 'Missing required bundle files')
    for name, checksum in manifest['files'].items():
        require(Path(name).name == name and not (bundle / name).is_symlink(), 'Invalid bundle member')
        require(digest(bundle / name) == checksum, 'Bundle checksum mismatch')
    model = read(bundle / 'compose.json')
    validate_secret_references(model)
    require(model['name'] == manifest['project'], 'Project mismatch')
    require({k: v['image'] for k, v in model['services'].items()} == manifest['services'], 'Image manifest mismatch')
    require(all(IMAGE.fullmatch(i) for i in manifest['services'].values()), 'Mutable image')
    require(references(model) == manifest['external_paths'], 'Dependency mismatch')
    if manifest['worker']:
        require(IMAGE.fullmatch(manifest['worker']['image']), 'Mutable worker image')
        require({'worker-image.conf', 'worker-inputs.conf'} <= manifest['files'].keys(), 'Incomplete worker bundle')
    return manifest


def mounted(root):
    root = Path(root).resolve()
    require(root.is_mount() and root != Path('/'), 'Backup filesystem is not mounted')
    require(root.stat().st_dev != root.parent.stat().st_dev, 'Backup filesystem shares parent device')
    return root


def verify_backups(manifest, root):
    backups = manifest['database_backups']
    require('postgres' not in manifest['services'] or backups, 'Database rollback metadata required')
    for backup in backups:
        path = Path(backup['path']).resolve()
        require(path.is_relative_to(root), 'Database backups must be on backup mount')
        require(backup['restore_verification'].strip(), 'Backup restore verification required')
        require(path.stat().st_size == backup['bytes'] and digest(path) == backup['sha256'],
                'Database backup checksum/size mismatch')


def archive(bundle, mount, name, verifier_host):
    manifest = verify(bundle)
    root = mounted(mount)
    require(re.fullmatch(r'[a-zA-Z0-9_-]+', name), 'Invalid archive name')

    require(verifier_host.startswith('unix:///') and verifier_host != 'unix:///var/run/docker.sock'
            and verifier_host != 'unix:///run/docker.sock', 'Disposable verifier socket required')
    verifier = ['docker', '--host', verifier_host]
    require(not run(verifier + ['ps', '-aq']).strip(), 'Verifier must be empty')
    require(run(['docker', 'info', '--format', '{{.ID}}']).strip() !=
            run(verifier + ['info', '--format', '{{.ID}}']).strip(), 'Verifier must be a different daemon')
    verify_backups(manifest, root)
    ids = sorted(set(manifest['services'].values()) | ({manifest['worker']['image']} if manifest['worker'] else set()))
    present = set(run(verifier + ['image', 'ls', '-q', '--no-trunc']).decode().split())
    require(not present.intersection(ids), 'Expected images already present in verifier')
    destination = root / name
    require(not destination.exists(), 'Archive exists')
    with tempfile.TemporaryDirectory(dir=root) as tmp:
        stage = Path(tmp)
        run(['docker', 'image', 'save', '-o', str(stage / 'images.tar'), *ids])
        checksum = digest(stage / 'images.tar')
        run(verifier + ['image', 'load', '-i', str(stage / 'images.tar')])
        for image in ids:
            require(run(verifier + ['image', 'inspect', '--format', '{{.Id}}', image]).decode().strip() == image,
                    'Archive load identity mismatch')
        import shutil
        shutil.copytree(bundle, stage / 'bundle')
        write(stage / 'archive.json', {'sha256': checksum, 'images': ids,
              'manifest_sha256': digest(Path(bundle) / 'manifest.json'), 'load_verified': True})
        os.rename(stage, destination)
    return destination


def retention(ledger, current, mount):
    root = mounted(mount)
    records = read(ledger)
    require(len({r['release'] for r in records}) == len(records), 'Duplicate release records')
    require(all(re.fullmatch(r'[a-zA-Z0-9_-]+', r['release']) for r in records), 'Invalid release ID')
    successful = [r for r in records if r['status'] == 'successful']
    require(all(r['verification'].strip() for r in successful), 'Successful release needs verification evidence')
    names = [r['release'] for r in successful]
    require(current in names, 'Current release must be verified successful')
    previous = names[:names.index(current)]
    require(len(previous) >= 3, 'Three previous successful rollback sets required; delete nothing')
    keep = [current, *previous[-3:]]
    for name in keep:
        directory = root / name
        info = read(directory / 'archive.json')
        manifest = verify(directory / 'bundle')
        verify_backups(manifest, root)
        expected = sorted(set(manifest['services'].values()) | ({manifest['worker']['image']} if manifest['worker'] else set()))
        require(info['load_verified'] and info['images'] == expected, 'Unverified image set')
        require(digest(directory / 'images.tar') == info['sha256'], 'Archive checksum mismatch')
        require(digest(directory / 'bundle/manifest.json') == info['manifest_sha256'], 'Archive manifest mismatch')
    return {'keep': keep, 'eligible_after_separate_approval': [r for r in previous if r not in keep],
            'action': 'plan only; no files or images deleted'}


def update(bundle, environment_file, services):

    with (Path(bundle).resolve().parent / '.update.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        return update_locked(bundle, environment_file, services)


def update_locked(bundle, environment_file, services):
    manifest = verify(bundle)
    require(Path(environment_file).is_absolute(), 'Absolute external environment path required')
    require(services and set(services) <= manifest['services'].keys(), 'Explicit known services required')
    for image in {manifest['services'][s] for s in services}:
        require(run(['docker', 'image', 'inspect', '--format', '{{.Id}}', image]).decode().strip() == image,
                'Pinned image unavailable; load verified archive first')
    args = ['docker', 'compose', '--env-file', environment_file, '--project-name', manifest['project'],
            '--project-directory', str(Path(bundle).resolve()), '-f', str(Path(bundle).resolve() / 'compose.json')]
    run(args + ['config', '--quiet'])
    run(args + ['up', '-d', '--no-deps', '--no-build', '--pull', 'never', *services])


def main():
    parser = argparse.ArgumentParser(description='Durable deployment bundle tooling')
    commands = parser.add_subparsers(dest='command', required=True)
    p = commands.add_parser('create'); p.add_argument('recipe_path'); p.add_argument('output')
    p = commands.add_parser('verify'); p.add_argument('bundle')
    p = commands.add_parser('archive'); p.add_argument('bundle'); p.add_argument('mount'); p.add_argument('name'); p.add_argument('verifier_host')
    p = commands.add_parser('retention'); p.add_argument('ledger'); p.add_argument('current'); p.add_argument('mount')
    p = commands.add_parser('update'); p.add_argument('bundle'); p.add_argument('environment_file'); p.add_argument('services', nargs='+')
    args = vars(parser.parse_args()); command = args.pop('command')
    try:
        result = globals()[command](**args)

        print(json.dumps(result if command == 'retention' else {'status': 'ok'}))
    except (ValueError, OSError, KeyError, TypeError, json.JSONDecodeError):
        print('Deployment operation failed; no diagnostic values emitted.', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
