import json
from pathlib import Path
import tempfile
import unittest

import build


class DossierTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        for name in build.FILES:
            target = self.root / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes((build.ROOT / name).read_bytes())
        self.lock = json.loads((build.HERE / 'input-lock.json').read_text())

    def result(self):
        return build.build(self.root, self.lock)

    def test_reproduces_committed_output_and_preserves_unknowns(self):
        result = self.result()
        self.assertEqual(result, json.loads((build.HERE / 'dossier.json').read_text()))
        for entry in result['files']:
            self.assertIsNone(entry['first_use'])
            self.assertIsNone(entry['end_of_use'])
            self.assertIsNone(entry['external_expected_population'])
            self.assertEqual(entry['independent_window_controls'], [])
        self.assertFalse(result['production_apply_eligible'])
        self.assertTrue(result['historical_inventory_validation']['reproduces_exactly'])

    def test_absence_lists_and_populated_incomplete_months_come_from_inventory(self):
        result = self.result()
        inventory = json.loads((self.root / (build.PLAN + 'coverage-baseline.json')).read_text())
        self.assertEqual(result['lifetime']['headline_absences'], inventory['headline_absences'])
        months = [entry for entry in result['files'] if entry['window'][0] != entry['window'][1]]
        self.assertTrue(all(entry['canonical_month_observation']['rows'] > 0 for entry in months))
        self.assertTrue(all(entry['population_state'] == 'known_incomplete_2025_snapshot' for entry in months))
        self.assertEqual({day for entry in months for day in entry['source_absent_dates']},
                         {'2025-01-28', '2025-12-25'})
        self.assertTrue(result['current_feed']['historical_hold_is_separate'])
        self.assertIn('pending', result['current_feed']['state'])

    def test_a_held_month_never_certifies_neighbours_or_an_absent_day(self):
        result = self.result()
        jan = next(entry for entry in result['files'] if entry['window'][0] == '2025-01-01')
        feb = next(entry for entry in result['files'] if entry['window'][0] == '2025-02-01')
        self.assertNotEqual(jan['source_observation']['observed_days'], 31)
        self.assertEqual(feb['source_observation']['observed_days'], 28)
        self.assertEqual(jan['state'], feb['state'])
        self.assertIn('held', feb['state'])
        jan['missing_evidence'].clear()
        self.assertTrue(feb['missing_evidence'])
        self.assertIsNone(next(entry for entry in result['files']
                               if entry['window'][0] == '2023-12-31')['selected_day_canonical_population'])

    def test_byte_change_invalidates_even_if_json_values_unchanged(self):
        target = self.root / build.MANIFEST
        target.write_bytes(target.read_bytes() + b'\n')
        with self.assertRaisesRegex(ValueError, 'Input bytes changed'):
            self.result()

    def test_reviewed_repinned_mismatched_rehearsal_and_stale_baseline_fail(self):
        target = self.root / build.BASELINE
        data = json.loads(target.read_text())
        data['files'][0]['rows'] += 1
        target.write_text(json.dumps(data))
        self.lock = build.input_hashes(self.root)
        with self.assertRaisesRegex(ValueError, 'aggregate controls differ'):
            self.result()
        coverage = self.root / (build.PLAN + 'coverage-baseline.json')
        data = json.loads(coverage.read_text())
        data['headline_absences']['retained_dates'].pop()
        coverage.write_text(json.dumps(data))
        self.lock = build.input_hashes(self.root)
        with self.assertRaisesRegex(ValueError, 'baseline differs'):
            self.result()

    def test_receipts_are_not_later_opentable_parity_or_recipe_population(self):
        result = self.result()
        self.assertIsNone(result['retained_opentable']['later_run_to_canonical_parity'])
        self.assertIsNone(result['retained_opentable']['source_population'])
        self.assertFalse(result['retained_recipe']['replay_justified'])
        self.assertIsNone(result['retained_recipe']['external_population'])
        self.assertEqual(len(result['files']), len(json.loads((self.root / build.MANIFEST).read_text())['files']))


if __name__ == '__main__':
    unittest.main()
