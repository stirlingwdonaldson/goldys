import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('bundle', Path(__file__).with_name('bundle.py'))
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)
IMAGE = 'sha256:' + 'a' * 64


class BundleTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.old = self.root / 'historical'
        self.old.mkdir()
        self.external = self.root / 'external'
        self.external.mkdir()
        self.env = self.external / 'runtime.env'
        self.env.write_text('SYNTHETIC_PASSWORD=synthetic-only\n')
        self.asset = self.external / 'public.txt'
        self.asset.write_text('synthetic asset\n')
        self.base = {'services': {'app': {'image': 'mutable:tag', 'build': '.',
            'command': ['sh', '-c', 'echo $$HOSTNAME; sleep 60'],
            'environment': {'SYNTHETIC_PASSWORD': '${SYNTHETIC_PASSWORD:?required}', 'KEEP': 'base'},
            'env_file': [str(self.env)],
            'volumes': [{'type': 'bind', 'source': '../external/public.txt', 'target': '/asset', 'read_only': True},
                        {'type': 'volume', 'source': 'data', 'target': '/data'}],
            'networks': ['private'], 'read_only': True, 'user': '65532:65532',
            'cap_drop': ['ALL'], 'healthcheck': {'test': ['CMD', 'true']}}},
            'volumes': {'data': {}}, 'networks': {'private': {'internal': True}}}
        b.write(self.old / 'base.json', self.base)
        b.write(self.old / 'override.json', {'services': {'app': {'environment': {'KEEP': 'override'},
            'volumes': [{'type': 'volume', 'source': 'data', 'target': '/data', 'read_only': True}]}}})
        self.recipe = {'project': 'synthetic-bundle', 'compatibility': 'Synthetic schema only; no database downgrade.',
            'services': {'app': {'directory': str(self.old), 'files': ['base.json', 'override.json'], 'image': IMAGE}},
            'external_paths': [str(self.env), str(self.asset)],
            'worker': {'image': IMAGE, 'environment_file': '/etc/synthetic/worker.conf'}}
        self.recipe_path = self.root / 'recipe.json'
        b.write(self.recipe_path, self.recipe)
        self.out = self.root / 'bundle'

    def create(self):
        return b.create(self.recipe_path, self.out)

    def test_cli_create_and_self_contained_verify(self):
        script = Path(__file__).with_name('bundle.py')
        result = subprocess.run([sys.executable, str(script), 'create', str(self.recipe_path), str(self.out)],
                                capture_output=True)
        self.assertEqual(result.returncode, 0, result.stderr.decode())
        shutil.rmtree(self.old)
        result = subprocess.run([sys.executable, str(self.out / 'bundle.py'), 'verify', str(self.out)],
                                capture_output=True)
        self.assertEqual(result.returncode, 0, result.stderr.decode())
        self.assertNotIn(b'synthetic-only', result.stdout + result.stderr)

    def test_merge_paths_identity_and_relocation_without_old_inputs(self):
        original = b.compose('synthetic-bundle', self.old, [self.old / 'base.json', self.old / 'override.json'])
        self.create()
        shutil.rmtree(self.old)
        actual = b.compose('synthetic-bundle', self.out, [self.out / 'compose.json'])
        expected = original['services']['app']
        expected.pop('build')
        expected['image'] = IMAGE
        self.assertEqual(actual['services']['app'], expected)
        self.assertEqual(actual['volumes'], original['volumes'])
        self.assertEqual(actual['networks'], original['networks'])
        self.assertNotIn('synthetic-only', (self.out / 'compose.json').read_text())
        self.assertIn('EnvironmentFile=\nEnvironmentFile=/etc/synthetic/worker.conf',
                      (self.out / 'worker-inputs.conf').read_text())
        b.verify(self.out)

    def test_missing_and_tampered_bundle_refused(self):
        self.create()
        (self.out / 'compose.json').write_text('{}')
        with self.assertRaises(ValueError):
            b.verify(self.out)
        (self.out / 'compose.json').unlink()
        with self.assertRaises(OSError):
            b.verify(self.out)

    def test_inline_credentials_and_secret_defaults_refused(self):
        for value in ['synthetic-inline-secret', '${SYNTHETIC_PASSWORD:-synthetic-default}',
                      '${SYNTHETIC_PASSWORD-synthetic-default}', '${SYNTHETIC_PASSWORD:+synthetic-value}',
                      '${SYNTHETIC_PASSWORD+synthetic-value}']:
            self.base['services']['app']['environment']['SYNTHETIC_PASSWORD'] = value
            b.write(self.old / 'base.json', self.base)
            with self.assertRaises(ValueError):
                self.create()
            self.assertFalse(self.out.exists())

    def test_repository_stack_templates_with_synthetic_images_and_no_real_environment(self):
        repo = Path(__file__).resolve().parents[2]
        model = b.compose('synthetic-bundle', repo, [repo / 'docker-compose.prod.yml'])
        self.recipe['services'] = {name: {'directory': str(repo), 'files': ['docker-compose.prod.yml'],
                                         'image': IMAGE} for name in model['services']}
        self.recipe['external_paths'] = b.references(model)
        b.write(self.recipe_path, self.recipe)
        self.create()
        b.verify(self.out)

    def test_backup_must_be_verified_and_on_mounted_filesystem(self):
        manifest = {'services': {'postgres': IMAGE}, 'database_backups': []}
        with self.assertRaises(ValueError):
            b.verify_backups(manifest, self.root)
        backup = self.root / 'synthetic.dump'
        backup.write_bytes(b'synthetic fixture only')
        manifest['database_backups'] = [{'path': str(backup), 'bytes': backup.stat().st_size,
            'sha256': b.digest(backup), 'restore_verification': 'Synthetic restore evidence'}]
        b.verify_backups(manifest, self.root)
        with self.assertRaises(ValueError):
            b.verify_backups(manifest, self.root / 'other-filesystem')
        backup.write_bytes(b'corrupt')
        with self.assertRaises(ValueError):
            b.verify_backups(manifest, self.root)

    def test_unreviewed_external_path_and_mutable_images_refused(self):
        self.recipe['external_paths'] = []
        b.write(self.recipe_path, self.recipe)
        with self.assertRaises(ValueError):
            self.create()
        self.assertFalse(self.out.exists())
        self.recipe['services']['app']['image'] = 'image:latest'
        b.write(self.recipe_path, self.recipe)
        with self.assertRaises(ValueError):
            self.create()

    def test_missing_mount_refuses_before_docker_or_writes(self):
        self.create()
        with patch.object(b, 'run') as command:
            with self.assertRaises(ValueError):
                b.archive(self.out, self.root, 'release', 'unix:///tmp/synthetic.sock')
            command.assert_not_called()
        self.assertFalse((self.root / 'release').exists())

    def test_archive_verifies_load_ids_and_retention_uses_success_order(self):
        self.create()
        backups = self.root / 'backups'
        backups.mkdir()
        def command(args, **kwargs):
            if args[1:3] == ['image', 'save']:
                Path(args[4]).write_bytes(b'synthetic archive bytes')
            if 'info' in args:
                return b'verifier' if '--host' in args else b'source'
            if 'inspect' in args:
                return (IMAGE + '\n').encode()
            return b''
        with patch.object(b, 'mounted', return_value=backups), patch.object(b, 'run', side_effect=command):
            records = []
            for i in range(6):
                name = 'r' + str(i)
                b.archive(self.out, backups, name, 'unix:///tmp/synthetic.sock')
                records.append({'release': name, 'status': 'failed' if i == 4 else 'successful',
                                'verification': 'Synthetic owner smoke passed'})
            ledger = self.root / 'ledger.json'
            b.write(ledger, records)
            plan = b.retention(ledger, 'r5', backups)
            self.assertEqual(plan['keep'], ['r5', 'r1', 'r2', 'r3'])
            self.assertEqual(plan['eligible_after_separate_approval'], ['r0'])
            self.assertTrue((backups / 'r0/images.tar').exists())
            shutil.rmtree(backups / 'r0')
            self.assertEqual(b.retention(ledger, 'r5', backups)['keep'], plan['keep'])
            (backups / 'r1/images.tar').write_bytes(b'corrupt')
            with self.assertRaises(ValueError):
                b.retention(ledger, 'r5', backups)

    def test_contaminated_verifier_refused_before_save_or_load(self):
        self.create()
        def command(args, **kwargs):
            if 'info' in args:
                return b'verifier' if '--host' in args else b'source'
            if 'ls' in args:
                return (IMAGE + '\n').encode()
            return b''
        with patch.object(b, 'mounted', return_value=self.root), patch.object(b, 'run', side_effect=command) as calls:
            with self.assertRaises(ValueError):
                b.archive(self.out, self.root, 'release', 'unix:///tmp/synthetic.sock')
            self.assertFalse(any('save' in c.args[0] or 'load' in c.args[0] for c in calls.call_args_list))

    def test_wrong_loaded_identity_does_not_publish_archive(self):
        self.create()
        def command(args, **kwargs):
            if args[1:3] == ['image', 'save']:
                Path(args[4]).write_bytes(b'bytes')
            if 'info' in args:
                return b'verifier' if '--host' in args else b'source'
            return b'wrong' if 'inspect' in args else b''
        with patch.object(b, 'mounted', return_value=self.root), patch.object(b, 'run', side_effect=command):
            with self.assertRaises(ValueError):
                b.archive(self.out, self.root, 'release', 'unix:///tmp/synthetic.sock')
        self.assertFalse((self.root / 'release').exists())

    def test_update_bounds_inputs_and_disables_build_pull_and_dependencies(self):
        self.create()
        with patch.object(b, 'run', return_value=(IMAGE + '\n').encode()) as command:
            b.update(self.out, str(self.env), ['app'])
            args = command.call_args.args[0]
            self.assertEqual(args[-7:], ['up', '-d', '--no-deps', '--no-build', '--pull', 'never', 'app'])
            self.assertEqual(args.count('-f'), 1)
            with self.assertRaises(ValueError):
                b.update(self.out, str(self.env), ['unknown'])


if __name__ == '__main__':
    unittest.main()
