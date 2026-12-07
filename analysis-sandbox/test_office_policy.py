from pathlib import Path
import tempfile
import unittest
import zipfile
from xml.parsers.expat import ExpatError

import extract
import validate_outputs


class OfficePolicyTests(unittest.TestCase):
    def archive(self, xml, check):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'report.xlsx'
            with zipfile.ZipFile(path, 'w') as archive:
                archive.writestr('xl/worksheets/sheet1.xml', xml)
            check(path)

    def test_external_relationship_serializations_are_rejected(self):
        for attribute in ('TargetMode="External"', "TargetMode='External'",
                          'TargetMode = "External"', 'TargetMode="Exter&#110;al"'):
            xml = f'<Relationships><Relationship {attribute} Target="https://example.invalid/"/></Relationships>'
            for check in (extract.office_archive, validate_outputs.office):
                with self.subTest(attribute=attribute, check=check.__name__):
                    with self.assertRaisesRegex(ValueError, 'External Office'):
                        self.archive(xml, check)

    def test_output_formulas_are_rejected_for_all_namespace_spellings(self):
        for tag in ('f', 'x:f', 'x1:f', 'x_1:f'):
            xml = f'<worksheet xmlns:x="urn:test" xmlns:x1="urn:test" xmlns:x_1="urn:test"><{tag}>1+1</{tag}></worksheet>'
            with self.subTest(tag=tag):
                with self.assertRaisesRegex(ValueError, 'formulas'):
                    self.archive(xml, validate_outputs.office)
                self.archive(xml, extract.office_archive)

    def test_benign_xml_and_internal_relationships_are_accepted(self):
        xml = '<worksheet><Relationship TargetMode="Internal" Target="sheet1.xml"/><c><v>42</v></c></worksheet>'
        for check in (extract.office_archive, validate_outputs.office):
            self.archive(xml, check)

    def test_dtd_is_rejected_even_with_utf16_encoding(self):
        xml = '<?xml version="1.0" encoding="UTF-16"?><!DOCTYPE worksheet [<!ENTITY a "value">]><worksheet>&a;</worksheet>'.encode('utf-16')
        for check in (extract.office_archive, validate_outputs.office):
            with self.assertRaisesRegex(ValueError, 'DTD/entity'):
                self.archive(xml, check)

    def test_malformed_and_deep_xml_are_rejected(self):
        for check in (extract.office_archive, validate_outputs.office):
            with self.assertRaises(ExpatError):
                self.archive('<worksheet>', check)
            with self.assertRaisesRegex(ValueError, 'structural limits'):
                self.archive('<a>' * 129 + '</a>' * 129, check)


if __name__ == '__main__':
    unittest.main()
