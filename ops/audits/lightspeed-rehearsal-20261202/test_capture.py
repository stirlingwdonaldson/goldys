"""Offline safety tests; no database or source requests."""
import csv
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('capture', Path(__file__).with_name('capture.py'))
capture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(capture)


class CaptureControlsTest(unittest.TestCase):
    def check_fixture(self, rows, *, bad_hash=False, bad_total=False):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / 'original.csv'
            columns = ['Sales Data Receipt Line ID', 'Sales Data Product Quantity', 'Sales Data Total Inc Tax', 'Sales Data Total Tax']
            with source.open('w', newline='') as handle:
                writer = csv.writer(handle)
                writer.writerow(columns)
                writer.writerows(rows)
            digest = hashlib.sha256(source.read_bytes()).hexdigest()
            manifest = root / 'manifest.json'
            manifest.write_text(json.dumps({'files': [{'file': source.name, 'sha256': '0' * 64 if bad_hash else digest, 'rows': len(rows), 'quantity': '100' if bad_total else str(len(rows)), 'amount': str(11 * len(rows)), 'tax': str(len(rows))}]}))
            with patch.object(capture, 'MANIFEST', manifest), patch.object(capture, 'ORIGINALS', root):
                return capture.source_controls()

    def test_valid_population_and_decimal_controls(self):
        _, expected, files = self.check_fixture([['1', '1', '11', '1'], ['2', '1', '11', '1']])
        self.assertEqual(set(expected), {'1', '2'})
        self.assertEqual(files[0]['amount'], '22')

    def test_fractional_correction_matches_exact_decimal_text(self):
        row = {'source_record_ref': '1', 'id': 'version', 'raw_record_id': 'raw',
               'item_name': 'Observed', 'quantity_sold': 1, 'amount': 10.1, 'total_tax': 0.92}
        source = {'1': {'Products Product Name': 'Observed', 'Sales Data Sale Closed Date': '2025-01-01',
                        'Sales Data Product Quantity': '2', 'Sales Data Total Inc Tax': '20.2', 'Sales Data Total Tax': '1.84'}}
        correction = {'source_record_ref': '1', 'expected_version_id': 'version',
                      'expected_raw_record_id': 'raw', 'closed_date': '2025-01-01',
                      'fields': {'quantity_sold': {'before': 1, 'after': 2},
                                 'amount': {'before': 10.1, 'after': 20.2},
                                 'total_tax': {'before': 0.92, 'after': 1.84}}}
        review = capture.review_financials([row], source, {'corrections': [correction]})
        self.assertEqual(review['reviewed_corrections'], 1)
        row['id'] = 'changed-version'
        review = capture.review_financials([row], source, {'corrections': [correction]})
        self.assertEqual(review['unapproved_financial_differences'], 1)

    def test_changed_bytes_fail_closed(self):
        with self.assertRaisesRegex(ValueError, 'checksum'):
            self.check_fixture([['1', '1', '11', '1']], bad_hash=True)

    def test_duplicate_identity_fails_closed(self):
        with self.assertRaisesRegex(ValueError, 'duplicate'):
            self.check_fixture([['1', '1', '11', '1'], ['1', '1', '11', '1']])

    def test_mismatched_controls_fail_closed(self):
        with self.assertRaisesRegex(ValueError, 'controls'):
            self.check_fixture([['1', '1', '11', '1']], bad_total=True)


if __name__ == '__main__':
    unittest.main()
