"""Offline guard checks: never contacts a database or source."""
import copy
import importlib.util
import json
import unittest
from decimal import Decimal
from pathlib import Path

HERE = Path(__file__).resolve().parent
SPEC = importlib.util.spec_from_file_location('manifest_builder', HERE / 'build_manifest.py')
BUILDER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BUILDER)


class ManifestTest(unittest.TestCase):
    def setUp(self):
        self.evidence = json.loads(BUILDER.INPUTS[0].read_text())
        self.raw = json.loads(BUILDER.INPUTS[1].read_text())

    def test_real_boundaries_and_unadjusted_residuals_stay_held(self):
        result = BUILDER.build(self.evidence, self.raw)
        self.assertEqual(result['candidate_interval']['calendar_date_distance'], 20)
        self.assertEqual(Decimal(result['boundary_controls'][0]['detail_minus_header_source_residual']), Decimal('125.50'))
        self.assertLess(Decimal(result['boundary_controls'][1]['detail_minus_header_source_residual']), 0)
        self.assertFalse(result['financially_eligible'])
        for key in ('actual_cogs', 'food_cost_percentage', 'stock_variance', 'interpolated_balance'):
            self.assertIsNone(result[key])
        self.assertTrue(all(b['source_cutoff_instant'] is None for b in result['boundary_controls']))

    def test_changed_selected_date_requires_review(self):
        BUILDER.sections(self.evidence)['boundaries'][0]['stocktake_date'] = '2026-11-05'
        with self.assertRaisesRegex(ValueError, 'pair changed'):
            BUILDER.build(self.evidence, self.raw)

    def test_write_capable_or_nonrepeatable_session_rejected(self):
        for key, value in [('read_only', 'off'), ('default_read_only', 'off'), ('isolation', 'read committed')]:
            evidence = copy.deepcopy(self.evidence)
            BUILDER.sections(evidence)['session'][0][key] = value
            with self.assertRaisesRegex(ValueError, 'Read-only'):
                BUILDER.build(evidence, self.raw)

    def test_unobserved_bucket_is_never_filled_with_zero(self):
        data = BUILDER.sections(self.evidence)['waste']
        data[:] = [r for r in data if r['date_bucket'] != 'closing_date']
        result = BUILDER.build(self.evidence, self.raw)
        self.assertNotIn('closing_date', [r['date_bucket'] for r in result['known_controls']['waste']])
        self.assertFalse(result['financially_eligible'])

    def test_saved_manifest_matches_current_captured_inputs(self):
        saved = json.loads((HERE / 'manifest.json').read_text())
        saved.pop('input_provenance')
        self.assertEqual(saved, BUILDER.build(self.evidence, self.raw))


if __name__ == '__main__':
    unittest.main()
