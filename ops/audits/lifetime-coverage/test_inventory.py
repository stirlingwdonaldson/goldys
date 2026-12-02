import json
from pathlib import Path
import tempfile
import unittest

import inventory


class InventoryTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.path = self.root / inventory.EVIDENCE
        self.path.mkdir(parents=True)
        for name in inventory.FILES:
            (self.path / name).write_bytes((inventory.ROOT / inventory.EVIDENCE / name).read_bytes())
        self.lock = json.loads(Path(inventory.__file__).with_name('evidence-lock.json').read_text())

    def build(self, cutoff='2026-12-01', as_of='2026-12-02', reassess=False):
        return inventory.build(self.root, cutoff, as_of, self.lock, reassess)

    def test_missing_first_use_and_zero_retained_are_not_known_empty_source(self):
        result = self.build()
        self.assertTrue(all(e['first_use'] is None for e in result['inventory']))
        absent = [e for e in result['inventory'] if e['source'] in ('MARKETMAN', 'DEPUTY')]
        self.assertEqual(len(absent), 2)
        for entry in absent:
            self.assertEqual(entry['retained_deliveries'], 0)
            self.assertIsNone(entry['source_population'])
            self.assertEqual(entry['completeness'], 'unverified')

    def test_populated_partial_and_all_absent_dates_are_preserved(self):
        result = self.build()
        self.assertEqual(len(result['headline_absences']['retained_dates']), 206)
        self.assertEqual(result['known_exception_evidence']['lightspeed_2025'][0]['lines'], 41743)
        self.assertEqual(result['known_exception_evidence']['ctb_detail_gaps'], [{'missing_date': '2026-07-18'}])
        for entry in result['inventory']:
            if entry.get('retained_months'):
                self.assertEqual(sum(m['rows'] for m in entry['retained_months']), entry['observed']['rows'])
            self.assertEqual(entry['completeness'], 'unverified')

    def test_inclusive_cutoff_future_dates_and_staleness(self):
        result = self.build('2026-06-16', '2026-12-03')
        self.assertIn('2026-06-16', result['headline_absences']['through_cutoff'])
        self.assertNotIn('2026-06-17', result['headline_absences']['through_cutoff'])
        self.assertEqual(result['currency'], 'stale_snapshot')
        reservation = next(e for e in result['inventory'] if e['dataset'] == 'canonical_reservation')
        self.assertTrue(reservation['extends_after_cutoff'])
        self.assertEqual(reservation['observed']['last_date'], '2027-05-09')
        with self.assertRaises(ValueError):
            self.build('2026-12-03', '2026-12-03')

    def test_changed_input_fails_closed_and_reassessment_changes_digest(self):
        before = self.build()
        path = self.path / 'focused-snapshot.json'
        path.write_text(path.read_text() + '\n')
        with self.assertRaisesRegex(ValueError, 'Evidence changed'):
            self.build()
        after = self.build(reassess=True)
        self.assertNotEqual(before['assessment_digest'], after['assessment_digest'])
        self.assertEqual(after['evidence_state'], 'changed_reassessment_unreviewed')
        self.assertEqual(after, self.build(reassess=True))

    def test_bad_read_only_flags_fail_even_with_reassessment(self):
        for field in ('read_only', 'default_read_only'):
            path = self.path / 'focused-snapshot.json'
            data = json.loads((inventory.ROOT / inventory.EVIDENCE / path.name).read_text())
            data['snapshot'][0][field] = 'off'
            path.write_text(json.dumps(data))
            with self.assertRaisesRegex(ValueError, 'read-only'):
                self.build(reassess=True)

    def test_known_worked_zero_is_separate_from_unknown_and_roster_inapplicable(self):
        labour = {r['measure']: r for r in self.build()['known_exception_evidence']['labour']}
        self.assertEqual(labour['WORKED']['zero_actual_cost'], 11)
        self.assertEqual(labour['WORKED']['unknown_actual_cost'], 33)
        self.assertEqual(labour['ROSTER']['unknown_actual_cost'], 426)

    def test_missing_evidence_section_fails_reassessment(self):
        path = self.path / 'focused-snapshot.json'
        data = json.loads(path.read_text())
        del data['ctb_costs']
        path.write_text(json.dumps(data))
        with self.assertRaisesRegex(ValueError, 'Missing bounded evidence'):
            self.build(reassess=True)

    def test_assessment_cannot_precede_capture(self):
        with self.assertRaisesRegex(ValueError, 'precedes'):
            self.build('2026-12-01', '2026-12-01')
        self.assertEqual(self.build()['currency'], 'dated_snapshot')

    def test_scoped_assessments_are_historical_and_invalidated_on_change(self):
        self.assertTrue(all(a['state'] == 'known_incomplete' for a in self.build()['scoped_assessments']))
        path = self.path / 'README.md'
        path.write_text(path.read_text() + '\n')
        self.assertEqual(self.build(reassess=True)['scoped_assessments'], [])

    def test_duplicate_month_is_rejected_even_when_sum_matches(self):
        path = self.path / 'aggregate-snapshot.json'
        data = json.loads(path.read_text())
        row = data['canonical_payment_monthly'][0]
        extra = dict(row)
        extra['rows'] = 1
        row['rows'] -= 1
        data['canonical_payment_monthly'].append(extra)
        path.write_text(json.dumps(data))
        with self.assertRaisesRegex(ValueError, 'Duplicate source/month'):
            self.build(reassess=True)

    def test_stock_hash_count_and_duplicate_manifest_fail_closed(self):
        path = self.path / 'stock-raw-comparison.json'
        original = path.read_text()
        for mutation in ('hash', 'count', 'duplicate'):
            data = json.loads(original)
            row = data[0]['data'][0]
            if mutation == 'hash':
                row['manifest'][0]['sha256'] = 'bad'
            elif mutation == 'count':
                row['pages'] = -1
            else:
                row['manifest'][1] = row['manifest'][0]
            path.write_text(json.dumps(data))
            with self.assertRaises(ValueError):
                self.build(reassess=True)

    def test_focused_counters_reject_negative_null_boolean_and_missing(self):
        path = self.path / 'focused-snapshot.json'
        original = path.read_text()
        fields = {
            'labour': ('facts', 'missing_endpoints', 'unknown_actual_cost', 'zero_actual_cost'),
            'ctb_costs': ('facts', 'missing_cost_fields', 'zero_unit_nonzero_qty'),
            'invoice_links': ('headers', 'missing_supplier'),
            'invoice_lines': ('lines', 'missing_amount', 'missing_invoice'),
            'invoice_flags': ('flags',),
        }
        for section, counters in fields.items():
            for field in counters:
                for invalid in (-5, None, True, 'missing'):
                    with self.subTest(section=section, field=field, invalid=invalid):
                        data = json.loads(original)
                        if invalid == 'missing':
                            del data[section][0][field]
                        else:
                            data[section][0][field] = invalid
                        path.write_text(json.dumps(data))
                        with self.assertRaises(ValueError):
                            self.build(reassess=True)

    def test_duplicate_parent_and_orphan_month_are_rejected(self):
        path = self.path / 'aggregate-snapshot.json'
        original = path.read_text()
        for invalid in ('duplicate_parent', 'orphan_source', 'orphan_dataset'):
            with self.subTest(invalid=invalid):
                data = json.loads(original)
                if invalid == 'duplicate_parent':
                    data['canonical_payment'].append(dict(data['canonical_payment'][0]))
                elif invalid == 'orphan_source':
                    data['canonical_payment_monthly'][0]['source'] = 'BOGUS'
                else:
                    data['canonical_bogus_monthly'] = [dict(data['canonical_payment_monthly'][0])]
                path.write_text(json.dumps(data))
                with self.assertRaises(ValueError):
                    self.build(reassess=True)

    def test_malformed_month_is_rejected(self):
        path = self.path / 'aggregate-snapshot.json'
        data = json.loads(path.read_text())
        data['canonical_payment_monthly'][0]['rows'] = -1
        path.write_text(json.dumps(data))
        with self.assertRaises(ValueError):
            self.build(reassess=True)


if __name__ == '__main__':
    unittest.main()
