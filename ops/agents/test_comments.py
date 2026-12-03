from pathlib import Path
import unittest

from comments import comment_spans, language, validate


def extracted(source, lexer):
    return [source[a:b] for a, b in comment_spans(source, lexer)]


class CommentLintTest(unittest.TestCase):
    def test_strings_regex_templates_and_jsx(self):
        source = 'const url = "https://example.com"; const re = /\\/\\//; const t = `text ${1 /* reason */}`; const x = <div>{/* JSX */}</div>; // end'
        self.assertEqual(extracted(source, 'tsx'), ['/* reason */', '/* JSX */', '// end'])

    def test_python_docstrings_are_distinct_from_data(self):
        source = '\u0022\u0022\u0022Module docs\u0022\u0022\u0022\nvalue = "# literal"\ndef f():\n    """Function docs"""\n    return """data""" # reason\n'
        self.assertEqual(extracted(source, 'python'), ['"""Module docs"""', '"""Function docs"""', '# reason'])

    def test_java_text_blocks_sql_strings_and_yaml_strings(self):
        self.assertEqual(extracted('String x = """\n// data\n"""; /* decision */', 'java'), ['/* decision */'])
        self.assertEqual(extracted("select '--data', $$/* data */$$; -- reason\n", 'postgresql'), ['-- reason\n'])
        self.assertEqual(extracted('url: "https://example.com/#fragment" # reason\n', 'yaml'), ['# reason'])

    def test_ratchet_rejects_replacement_duplicates_and_baseline_growth(self):
        old = [{'path': 'a.py', 'id': 'old'}]
        new = [{'path': 'a.py', 'id': 'new'}]
        self.assertTrue(validate(new, old))
        self.assertTrue(validate(old * 2, old))
        self.assertTrue(validate(new, new, old))
        self.assertTrue(validate([], old))
        self.assertEqual(validate([], [], old), [])
        self.assertEqual(validate(old, old, old), [])

    def test_css_important_and_html_doctype_are_executable_syntax(self):
        self.assertEqual(extracted('a { color: red !important; /* reason */ }', 'css'), ['/* reason */'])
        self.assertEqual(extracted('<!DOCTYPE html><style>a { color: red !important; }</style><!-- reason -->', 'html'), ['<!-- reason -->'])

    def test_shell_eof_and_nginx_comments(self):
        self.assertEqual(extracted('echo hi # reason', 'bash'), ['# reason'])
        self.assertEqual(language(Path('ops/nginx.conf')), 'nginx')
        self.assertEqual(extracted('proxy_pass http://backend;\n', 'nginx'), [])
        self.assertEqual(extracted('location / { # reason\n}\n', 'nginx'), ['# reason\n'])

    def test_language_mapping(self):
        for name in ['Dockerfile', 'gradlew', 'a.sql', 'a.tsx', 'a.py', 'a.java', 'a.yaml']:
            self.assertIsNotNone(language(Path(name)))
        self.assertIsNone(language(Path('README.md')))


if __name__ == '__main__':
    unittest.main()
