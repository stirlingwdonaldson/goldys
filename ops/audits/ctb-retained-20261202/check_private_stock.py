#!/usr/bin/env python3
"""Verify private original stock bytes; emit only structural aggregates, never source text."""
import argparse
import hashlib
import json
from pathlib import Path


def entries(text):
    decoder = json.JSONDecoder()
    # Original envelopes have a data array; find its start without reserialising entries.
    import re
    match = re.search(r'"data"\s*:\s*\[', text)
    if match is None:
        raise ValueError("Missing data array")
    offset = match.end()
    while True:
        while text[offset].isspace() or text[offset] == ',':
            offset += 1
        if text[offset] == ']':
            return
        start = offset
        row, offset = decoder.raw_decode(text, offset)
        yield row, text[start:offset].encode('utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    args = parser.parse_args()
    manifest = json.loads((args.directory / 'manifest.json').read_text())
    results = []
    for parent, expected in [(41, 420), (45, 422)]:
        seen = {}
        occurrences = pages = duplicates = 0
        for page in manifest:
            if page['source_record_ref'] != f'stocktake:{parent}':
                continue
            raw = (args.directory / (page['id'] + '.json')).read_bytes()
            assert hashlib.sha256(raw).hexdigest() == page['payload_sha256']
            envelope = json.loads(raw)
            rows = list(entries(raw.decode('utf-8')))
            assert len(rows) == page['rows']
            assert envelope['totalCount'] == expected
            assert len(rows) == min(200, expected - pages * 200)
            for row, original in rows:
                duplicates += int(row['id'] in seen)
                previous = seen.setdefault(row['id'], original)
                assert previous == original, 'Conflicting original entry bytes'
            occurrences += len(rows)
            pages += 1
        assert pages == 3 and occurrences == expected and len(seen) == expected
        results.append(dict(stocktake=parent, pages=pages, occurrences=occurrences,
                            distinct_ids=len(seen), exact_duplicate_occurrences=duplicates,
                            conflicting_duplicates=0, hashes_verified=True,
                            validation='Python structural check; Java parser not yet executed'))
    print(json.dumps(results, indent=2))


if __name__ == '__main__':
    main()
