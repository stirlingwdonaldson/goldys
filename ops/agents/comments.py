import argparse
import ast
from collections import Counter
import hashlib
import json
from pathlib import Path
import subprocess
import sys

from pygments.lexers import get_lexer_by_name
from pygments.token import Comment

ROOT = Path(__file__).resolve().parents[2]
BASELINE = 'ops/agents/comment-baseline.json'
LANGUAGES = {
    '.java': 'java', '.gradle': 'groovy', '.ts': 'typescript', '.mts': 'typescript',
    '.tsx': 'tsx', '.js': 'javascript', '.mjs': 'javascript', '.jsx': 'jsx',
    '.py': 'python', '.sql': 'postgresql', '.sh': 'bash', '.bash': 'bash',
    '.yml': 'yaml', '.yaml': 'yaml', '.jsonc': 'json', '.css': 'css',
    '.html': 'html', '.svg': 'xml', '.xml': 'xml', '.properties': 'properties',
    '.toml': 'toml', '.conf': 'ini', '.service': 'ini', '.timer': 'ini',
    '.bat': 'bat', '.example': 'bash',
}
NAMES = {'Dockerfile': 'docker', 'gradlew': 'bash', 'nginx.conf': 'nginx', '.gitignore': 'bash',
         '.dockerignore': 'bash', '.env.example': 'bash', '.gitattributes': 'bash'}


def language(path):
    if path.name.startswith('requirements') and path.suffix == '.txt':
        return 'bash'
    return NAMES.get(path.name, LANGUAGES.get(path.suffix))


def comment_spans(source, lexer):
    spans = []
    for offset, token, value in get_lexer_by_name(lexer).get_tokens_unprocessed(source + '\n'):
        value = source[offset:min(offset + len(value), len(source))]
        if token in Comment and not (token in Comment.Preproc and not value.lstrip().startswith('#')) and value.strip():
            if spans and spans[-1][1] == offset:
                spans[-1] = (spans[-1][0], offset + len(value))
            else:
                spans.append((offset, offset + len(value)))
    if lexer == 'python':
        lines = source.splitlines(keepends=True)
        offsets = [0]
        for line in lines:
            offsets.append(offsets[-1] + len(line))
        for node in ast.walk(ast.parse(source)):
            if isinstance(node, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)):
                body = node.body
                if body and isinstance(body[0], ast.Expr) and isinstance(body[0].value, ast.Constant) and isinstance(body[0].value.value, str):
                    doc = body[0]
                    start = offsets[doc.lineno - 1] + len(lines[doc.lineno - 1].encode()[:doc.col_offset].decode())
                    end = offsets[doc.end_lineno - 1] + len(lines[doc.end_lineno - 1].encode()[:doc.end_col_offset].decode())
                    spans.append((start, end))
    return sorted(spans)


def inventory(root):
    paths = subprocess.check_output(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], cwd=root).decode().split('\0')
    records, unsupported = [], []
    for name in sorted(set(paths) - {''}):
        path = root / name
        if path.is_symlink() or not path.is_file():
            continue
        lexer = language(path)
        if not lexer:
            unsupported.append(name)
            continue
        source = path.read_text()
        for start, end in comment_spans(source, lexer):
            value = source[start:end].rstrip()
            first = source.count('\n', 0, start) + 1
            last = first + value.count('\n')
            removable = 0
            for line in range(first, last + 1):
                if first == last:
                    prefix = source[source.rfind('\n', 0, start) + 1:start]
                    suffix = source[end:source.find('\n', end) if '\n' in source[end:] else len(source)]
                    removable = int(not prefix.strip() and not suffix.strip())
                    break
                if line == first:
                    removable += int(not source[source.rfind('\n', 0, start) + 1:start].strip())
                elif line == last:
                    removable += int(not source[end:source.find('\n', end) if '\n' in source[end:] else len(source)].strip())
                else:
                    removable += 1
            records.append({'path': name, 'line': first, 'text': value,
                            'id': hashlib.sha256(value.encode()).hexdigest(),
                            'comment_lines': last - first + 1, 'removable_lines': removable})
    return records, unsupported


def counts(records):
    return Counter((r['path'], r['id']) for r in records)


def validate(records, baseline, prior=None):
    actual, allowed = counts(records), counts(baseline)
    errors = []
    for (path, key), count in (actual - allowed).items():
        errors.append(f'{path}: {count} new or changed comment(s), fingerprint {key[:12]}')
    for (path, key), count in (allowed - actual).items():
        errors.append(f'{path}: remove {count} obsolete baseline entry(s), fingerprint {key[:12]}')
    if prior is not None:
        for (path, key), count in (allowed - counts(prior)).items():
            errors.append(f'{path}: baseline increased by {count}, fingerprint {key[:12]}')
    return errors


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--inventory', action='store_true')
    parser.add_argument('--ratchet-base')
    parser.add_argument('--prune', action='store_true')
    args = parser.parse_args()
    records, unsupported = inventory(ROOT)
    if args.inventory:
        print(json.dumps({'comments': records, 'unscanned': unsupported}, indent=2))
        return 0
    baseline = json.loads((ROOT / BASELINE).read_text())
    if args.prune:
        remaining = counts(records)
        pruned = []
        for entry in baseline:
            key = (entry['path'], entry['id'])
            if remaining[key]:
                pruned.append(entry)
                remaining[key] -= 1
        (ROOT / BASELINE).write_text(json.dumps(pruned, indent=2) + '\n')
        baseline = pruned
    prior = None
    if args.ratchet_base:
        result = subprocess.run(['git', 'show', f'{args.ratchet_base}:{BASELINE}'], cwd=ROOT, text=True, capture_output=True)
        if result.returncode:
            print('Cannot read ratchet baseline from comparison ref', file=sys.stderr)
            return 1
        prior = json.loads(result.stdout)
    errors = validate(records, baseline, prior)
    for error in errors:
        print(error, file=sys.stderr)
    print(f'{len(records)} grandfathered comment tokens; {len(unsupported)} non-source files outside lexical scan.')
    return bool(errors)


if __name__ == '__main__':
    sys.exit(main())
