#!/usr/bin/env python3
"""Offline agent-guidance checks. No application, host, network or production access."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
import json
import re
import sys
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[2]
RECIPES = {
    'new-connector', 'add-domain', 'add-metric', 'add-reporting-tool',
    'add-migration', 'frontend-api-method',
}


def link_targets(text):
    """Inline Markdown destinations, including balanced parentheses in app paths.

    shortcut: inline file targets only; add a Markdown parser if reference-style
    links become part of maintained guidance. Anchors and remote URLs need review.
    """
    text = re.sub(r'^\s*(`{3,}|~{3,}).*?^\s*\1\s*$', '', text, flags=re.M | re.S)
    for match in re.finditer(r'\]\(', text):
        start = match.end()
        if text[start:start + 1] == '<':
            end = text.find('>', start)
            if end >= 0:
                yield text[start + 1:end]
            continue
        depth, end = 1, start
        while end < len(text) and depth:
            char = text[end]
            if char == '\\':
                end += 2
                continue
            if char == '(':
                depth += 1
            elif char == ')':
                depth -= 1
            if depth:
                end += 1
        if depth == 0:
            yield text[start:end].split(' "', 1)[0].strip()


def check_links(root):
    files = [root / name for name in ('AGENTS.md', 'CLAUDE.md', 'DESIGN.md', 'GLOSSARY.md')]
    for folder in ('docs', '.claude/skills', '.opencode'):
        files.extend((root / folder).rglob('*.md'))
    errors, count = [], 0
    for path in sorted(set(files)):
        if 'docs/requirements/2026-10-15/' in path.relative_to(root).as_posix():
            continue  # Preserved historical sources are hash checked instead.
        for target in link_targets(path.read_text()):
            parsed = urlsplit(target)
            if parsed.scheme or parsed.netloc or not parsed.path:
                continue
            count += 1
            dest = path.parent / unquote(parsed.path)
            if not dest.exists():
                errors.append(f'{path.relative_to(root)}: missing link target {target}')
    return errors, count


def check_requirements(root):
    base = root / 'docs/requirements'
    manifest = json.loads((base / 'source-manifest.json').read_text())
    errors = []
    for item in manifest['files']:
        path = base / item['path']
        if not path.is_file() or sha256(path.read_bytes()).hexdigest() != item['sha256']:
            errors.append(f'Requirement source changed or missing: {item["path"]}')
    source = (base / '2026-10-15/deliverables/SRS.md').read_text()
    source_ids = re.findall(r'^### ([A-Z]+-\d{3})\b', source, re.M)
    source_ids = [item for item in source_ids if not item.startswith('OD-')]
    dispositions = (base / 'dispositions.md').read_text()
    rows = re.findall(r'^\| \[([A-Z]+-\d{3})\].*?\|[^|]*\| (Retain|Revise|Exclude|Future|Undecided) \|', dispositions, re.M)
    ids = [item[0] for item in rows]
    if len(ids) != len(set(ids)) or set(ids) != set(source_ids):
        errors.append('Disposition IDs must cover every independent SRS requirement exactly once')
    summary = re.search(r'\*\*(\d+) uniquely identified records\*\*', dispositions)
    if not summary or int(summary[1]) != len(ids):
        errors.append('Disposition total does not match its rows')
    counts = Counter(item[1] for item in rows)
    for category in ('Retain', 'Revise', 'Exclude', 'Future', 'Undecided'):
        count = counts[category]
        declared = re.search(rf'\b{category}: (\d+)', dispositions)
        if not declared or int(declared[1]) != count:
            errors.append(f'Disposition count differs for {category}')
    app_ids = re.findall(r'^\| \[App (\d+)\]', dispositions, re.M)
    if Counter(app_ids) != Counter(map(str, range(1, 13))):
        errors.append('Original app requirements 1–12 must each have one disposition')
    return errors, len(manifest['files']), len(ids)


def check_skills(root):
    base = root / '.claude/skills'
    lock = json.loads((root / 'docs/agents/matt-skills.lock.json').read_text())
    errors = []
    alias = root / '.agents/skills'
    if not alias.is_symlink() or alias.resolve() != base.resolve():
        errors.append('.agents/skills must link to .claude/skills')
    discovered = {p.parent.name for p in base.glob('*/SKILL.md')}
    if discovered != set(lock['skills']) | RECIPES:
        errors.append(f'Skill inventory differs: {sorted(discovered ^ (set(lock["skills"]) | RECIPES))}')
    for name in sorted(discovered):
        text = (base / name / 'SKILL.md').read_text()
        parts = text.split('---', 2)
        if len(parts) != 3 or parts[0].strip():
            errors.append(f'{name}: missing YAML frontmatter')
            continue
        front = parts[1]
        if not re.search(rf'^name: {re.escape(name)}\s*$', front, re.M) or not re.search(r'^description: \S', front, re.M):
            errors.append(f'{name}: name/description missing or mismatched')
        explicit = bool(re.search(r'^disable-model-invocation: true\s*$', front, re.M))
        opencode_explicit = 'opencode/autoinvoke: "false"' in front
        policy_file = base / name / 'agents/openai.yaml'
        policy = policy_file.read_text() if policy_file.exists() else ''
        codex_explicit = bool(re.search(r'allow_implicit_invocation:\s*false', policy))
        if explicit != opencode_explicit or explicit != codex_explicit:
            errors.append(f'{name}: invocation policies disagree across hosts')
    count = 0
    for name, entry in lock['skills'].items():
        for relative, expected in entry['installed_files'].items():
            path = base / name / relative
            count += 1
            if not path.is_file() or sha256(path.read_bytes()).hexdigest() != expected:
                errors.append(f'Installed skill hash differs: {name}/{relative}')
    return errors, len(discovered), count


def main(root=ROOT):
    errors, links = check_links(root)
    requirement_errors, sources, records = check_requirements(root)
    skill_errors, skills, hashes = check_skills(root)
    errors.extend(requirement_errors + skill_errors)
    for error in errors:
        print(f'FAIL: {error}', file=sys.stderr)
    print(f'Checked {links} local link targets; {sources} source hashes; '
          f'{records} requirement dispositions; {skills} skills; {hashes} installed hashes.')
    print('Static checks only: host registration, link anchors and workflow behaviour require separate verification.')
    return bool(errors)


if __name__ == '__main__':
    sys.exit(main())
