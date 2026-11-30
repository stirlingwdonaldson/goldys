#!/usr/bin/env python3
"""Format one edited Java file in this checkout; expose formatter failures."""
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]


def format_edit(event, root=ROOT, run=subprocess.run):
    name = (event.get('tool_input') or {}).get('file_path') or (event.get('tool_response') or {}).get('filePath')
    if not name:
        return 0
    path = Path(name)
    path = (root / path).resolve()
    source = (root / 'backend/src').resolve()
    if not path.is_relative_to(source) or path.suffix != '.java' or not path.is_file():
        return 0
    result = run(
        [str(root / 'backend/gradlew'), '-q', 'spotlessApply', f'-PspotlessIdeHook={path}'],
        cwd=root / 'backend',
        check=False,
    )
    return result.returncode


if __name__ == '__main__':
    sys.exit(format_edit(json.load(sys.stdin)))
