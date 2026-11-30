"""Regression checks use temporary files and a fake formatter; never invoke Gradle."""
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import json
import unittest

import check
from format_java import format_edit


class GuidanceChecksTest(unittest.TestCase):
    def test_links_handle_route_groups_titles_and_code_blocks(self):
        text = '[screen](../../../frontend/app/(app)/reviews/page.tsx)\n[doc](a.md "Title")\n[space](<a b.md>)\n```md\n[template](missing.md)\n```'
        self.assertEqual(list(check.link_targets(text)), [
            '../../../frontend/app/(app)/reviews/page.tsx', 'a.md', 'a b.md',
        ])

    def test_missing_link_is_reported(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            for name in ('AGENTS.md', 'CLAUDE.md', 'DESIGN.md', 'GLOSSARY.md'):
                (root / name).write_text('')
            (root / 'AGENTS.md').write_text('[lost](missing.md)\n[web](https://example.com)')
            errors, count = check.check_links(root)
            self.assertEqual(count, 1)
            self.assertIn('missing.md', errors[0])

    def test_requirement_loss_and_source_mutation_are_detected(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            base = root / 'docs/requirements'
            (base / '2026-10-15/deliverables').mkdir(parents=True)
            source = base / '2026-10-15/deliverables/SRS.md'
            source.write_text('### GOV-001 — A\n### GOV-002 — B\n')
            (base / 'source-manifest.json').write_text(json.dumps({'files': [{
                'path': str(source.relative_to(base)), 'sha256': check.sha256(source.read_bytes()).hexdigest(),
            }]}))
            dispositions = '**2 uniquely identified records** Retain: 2; Revise: 0; Exclude: 0; Future: 0; Undecided: 0\n'
            dispositions += '| [GOV-001](a) | A | Retain | Reason |\n| [GOV-002](a) | B | Retain | Reason |\n'
            dispositions += ''.join(f'| [App {i}](a) |\n' for i in range(1, 13))
            (base / 'dispositions.md').write_text(dispositions)
            self.assertEqual(check.check_requirements(root)[0], [])
            (base / 'dispositions.md').write_text(dispositions.replace('Future: 0', 'Future: 4'))
            self.assertIn('Disposition count differs for Future', check.check_requirements(root)[0])
            (base / 'dispositions.md').write_text(dispositions.replace('[GOV-002]', '[GOV-001]'))
            self.assertTrue(check.check_requirements(root)[0])
            source.write_text(source.read_text() + '\nAltered evidence')
            self.assertTrue(any('source changed' in e for e in check.check_requirements(root)[0]))

    def test_skill_hash_and_invocation_drift_are_detected(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            base = root / '.claude/skills'
            names = check.RECIPES | {'example'}
            for name in names:
                (base / name).mkdir(parents=True)
                (base / name / 'SKILL.md').write_text(f'---\nname: {name}\ndescription: Example\n---\n')
            (root / '.agents').mkdir()
            (root / '.agents/skills').symlink_to('../.claude/skills')
            doc = base / 'example/SKILL.md'
            lock = {'skills': {'example': {'installed_files': {'SKILL.md': check.sha256(doc.read_bytes()).hexdigest()}}}}
            (root / 'docs/agents').mkdir(parents=True)
            (root / 'docs/agents/matt-skills.lock.json').write_text(json.dumps(lock))
            self.assertEqual(check.check_skills(root)[0], [])
            doc.write_text(doc.read_text().replace('description:', 'disable-model-invocation: true\ndescription:'))
            errors = check.check_skills(root)[0]
            self.assertTrue(any('policies disagree' in e for e in errors))
            self.assertTrue(any('hash differs' in e for e in errors))


class FormatHookTest(unittest.TestCase):
    def test_only_edited_file_is_formatted_and_failure_surfaces(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            java = root / 'backend/src/main/java/Example.java'
            java.parent.mkdir(parents=True)
            java.touch()
            calls = []
            def run(args, **kwargs):
                calls.append((args, kwargs))
                return SimpleNamespace(returncode=7)
            self.assertEqual(format_edit({'tool_input': {'file_path': str(java)}}, root, run), 7)
            self.assertEqual(calls[0][0][-1], f'-PspotlessIdeHook={java}')
            self.assertEqual(calls[0][1]['cwd'], root / 'backend')
            for path in ['AGENTS.md', '/another/checkout/backend/src/Other.java']:
                self.assertEqual(format_edit({'tool_input': {'file_path': path}}, root, run), 0)
            self.assertEqual(len(calls), 1)

    def test_symlink_outside_checkout_is_not_formatted(self):
        with TemporaryDirectory() as folder:
            root = Path(folder) / 'worktree'
            source = root / 'backend/src'
            source.mkdir(parents=True)
            outside = Path(folder) / 'Outside.java'
            outside.touch()
            link = source / 'Link.java'
            link.symlink_to(outside)
            def forbidden(*args, **kwargs):
                self.fail('Formatter must not execute outside checkout')
            self.assertEqual(format_edit({'tool_input': {'file_path': str(link)}}, root, forbidden), 0)


if __name__ == '__main__':
    unittest.main()
