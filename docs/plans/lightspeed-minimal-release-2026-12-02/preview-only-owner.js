// Preparation only. Review exact bytes before owner-session loading or invocation.
// Loading defines the API and performs no request, file selection or download.
// Invoke once in an existing owner session: await goldysHistoryPreviewOnly.collect()
(() => {
  'use strict';
  const originals = [
  {
    "scope": "2023-12-31",
    "file": "goldys-melbourne-sale-lines-2023-12-31.csv",
    "sha256": "a0f7754d108b726e88cb773de9979397f700dd74a3b5292ab619be7fd226ccc1",
    "bytes": 484,
    "original_rows": 4
  },
  {
    "scope": "2025-01",
    "file": "goldys-melbourne-sale-lines-2025-01.csv",
    "sha256": "3db16d4f507173bf2d0ed8efb234d3a2549b432fa5635da4cf6cfc727bb69d15",
    "bytes": 2251139,
    "original_rows": 32076
  },
  {
    "scope": "2025-02",
    "file": "goldys-melbourne-sale-lines-2025-02.csv",
    "sha256": "29dd9634bdfde0e60e3732b34bec15ff726e41bdcc8de3530e0b0f097ccedfeb",
    "bytes": 2098539,
    "original_rows": 29793
  },
  {
    "scope": "2025-03",
    "file": "goldys-melbourne-sale-lines-2025-03.csv",
    "sha256": "4d114b92645b9ecb97fd923b6b752d1165943a3a09595783fda3fe14e0fd11d6",
    "bytes": 2304499,
    "original_rows": 32772
  },
  {
    "scope": "2025-04",
    "file": "goldys-melbourne-sale-lines-2025-04.csv",
    "sha256": "9dba2c05848739468105d820da6d292758cf1bf9c6ddaf07cf1b5832ca853317",
    "bytes": 2068655,
    "original_rows": 29359
  },
  {
    "scope": "2025-05",
    "file": "goldys-melbourne-sale-lines-2025-05.csv",
    "sha256": "0acb33d686b980255173d36068ae74c35e6adfe528c639bc1366f28b2e6cb5ed",
    "bytes": 2553754,
    "original_rows": 36276
  },
  {
    "scope": "2025-06",
    "file": "goldys-melbourne-sale-lines-2025-06.csv",
    "sha256": "76f2edf7a6f73163a09a69305187626e8b77149d9f9f51e9b7467529976b7c3b",
    "bytes": 2191160,
    "original_rows": 31331
  },
  {
    "scope": "2025-07",
    "file": "goldys-melbourne-sale-lines-2025-07.csv",
    "sha256": "5d7c961b871c8bb353793daf24411746a64fdc1fa0ded50230a42ea58d05d939",
    "bytes": 2204746,
    "original_rows": 31361
  },
  {
    "scope": "2025-08",
    "file": "goldys-melbourne-sale-lines-2025-08.csv",
    "sha256": "1e519009aa3f5f970177378d8079ee39e4801e489ba64b4da886201142eac8c4",
    "bytes": 2528457,
    "original_rows": 35806
  },
  {
    "scope": "2025-09",
    "file": "goldys-melbourne-sale-lines-2025-09.csv",
    "sha256": "fc6bfebb9d8f7440211f137d55346f5fd93c2e2043ae78652fb93da3b456abec",
    "bytes": 2328187,
    "original_rows": 32965
  },
  {
    "scope": "2025-10",
    "file": "goldys-melbourne-sale-lines-2025-10.csv",
    "sha256": "23ee0c60a16acea6d03027deeb5162788e9bca40447ced3166fbe1f98ce4e2ac",
    "bytes": 2567048,
    "original_rows": 36162
  },
  {
    "scope": "2025-11",
    "file": "goldys-melbourne-sale-lines-2025-11.csv",
    "sha256": "888683cb807a74db1004247f100f39745022e704ccdde43b1d5840a69f087873",
    "bytes": 2841348,
    "original_rows": 39858
  },
  {
    "scope": "2025-12",
    "file": "goldys-melbourne-sale-lines-2025-12.csv",
    "sha256": "6dabf7b212c2891f8318e938e617afc2995fe1a3669e0b57a9ca2dbca8269d0a",
    "bytes": 3104742,
    "original_rows": 43497
  }
];
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const sha256 = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    byte => byte.toString(16).padStart(2, '0')).join('');
  const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
  const count = value => Number.isSafeInteger(value) && value >= 0;
  const runs = [];
  let used = false;

  async function textWithinLimit(response) {
    assert(response.body, 'No response body; stop');
    const reader = response.body.getReader(), chunks = [];
    let bytes = 0;
    try {
      for (;;) {
        const next = await reader.read();
        if (next.done) break;
        bytes += next.value.byteLength;
        assert(bytes <= 8 * 1024 * 1024, 'Preview exceeds 8 MiB; stop');
        chunks.push(next.value);
      }
    } finally { await reader.cancel(); }
    return new Blob(chunks).text();
  }

  function validate(value, entry) {
    const p = value?.plan;
    assert(hash(value?.sha256) && p?.policy === 'goldys-history-20261126-v2' &&
      p.mode === 'MISSING' && p.exportSha256 === entry.sha256 && hash(p.stateSha256),
    'Unexpected preview contract; stop');
    assert(p.rows === entry.original_rows && count(p.retained) && count(p.pending) &&
      p.rows === p.retained + p.pending && count(p.financialCorrections) &&
      p.financialCorrections <= p.retained && count(p.retainedNameDifferences) &&
      p.retainedNameDifferences <= p.retained, 'Unexpected preview counts; stop');
    assert(Array.isArray(p.changeIds) && p.changeIds.length === p.pending &&
      p.changeIds.every((id, i, ids) => typeof id === 'string' && /^[0-9]{1,30}$/.test(id) &&
        (i === 0 || ids[i - 1] < id)), 'Unexpected preview identities; stop');
    assert(Array.isArray(p.qualifications) && p.qualifications.length > 0 &&
      p.qualifications.every(q => typeof q === 'string'), 'Missing qualifications; stop');
  }

  function download(journal) {
    const json = JSON.stringify(journal, null, 2);
    assert(new TextEncoder().encode(json).byteLength <= 32 * 1024 * 1024,
      'Evidence exceeds 32 MiB; preserve in-memory evidence before closing page');
    const url = URL.createObjectURL(new Blob([json], {type: 'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = `goldys-preview-only-${journal.id}.json`;
    document.body.append(link);
    try { link.click(); } finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 60_000); }
  }

  async function collect(...args) {
    assert(args.length === 0, 'collect takes no mode or endpoint arguments');
    assert(location.origin === 'https://platform.swd.sh', 'Open the normal Goldys owner page');
    assert(!used, 'One collection per page; preserve evidence and review before another collection');
    assert(typeof window.showOpenFilePicker === 'function', 'This browser needs the file-picker API');
    used = true;
    const journal = {schema: 'goldys-preview-only-v1', id: crypto.randomUUID(),
      startedAt: new Date().toISOString(), endpoint: '/api/connectors/lightspeed/historical-repair/manifest-preview',
      mode: 'MISSING', requests: [], complete: false};
    runs.push(journal);
    try {
      const handles = await window.showOpenFilePicker({multiple: true,
        types: [{description: 'Thirteen unchanged reviewed originals', accept: {'text/csv': ['.csv']}}]});
      assert(handles.length === 13, 'Select exactly thirteen originals');
      const selected = new Map();
      // Validate the complete selection before the first production request.
      for (const handle of handles) {
        const file = await handle.getFile();
        const entry = originals.find(e => e.file === file.name);
        assert(entry && !selected.has(entry.file) && file.size === entry.bytes,
          'Unexpected, duplicate or resized original; stop');
        assert(await sha256(await file.arrayBuffer()) === entry.sha256, 'Original hash mismatch; stop');
        selected.set(entry.file, file);
      }
      assert(selected.size === originals.length, 'Missing original; stop');
      journal.selectionVerifiedAt = new Date().toISOString();
      const started = Date.now();
      for (const entry of originals) {
        assert(Date.now() - started < 30 * 60 * 1000, 'Collection exceeds thirty minutes; stop');
        const request = {scope: entry.scope, file: entry.file, exportSha256: entry.sha256,
          startedAt: new Date().toISOString(), state: 'REQUESTED'};
        journal.requests.push(request);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 90_000);
        try {
          // Normal in-page CSRF request handling. Never return, print or persist this value.
          const token = document.cookie.split('; ').find(value => value.startsWith('XSRF-TOKEN='));
          assert(token, 'Sign in normally and refresh Goldys; do not export credentials');
          const body = new FormData();
          body.append('file', selected.get(entry.file)); body.append('mode', 'MISSING');
          const response = await fetch('/api/connectors/lightspeed/historical-repair/manifest-preview', {
            method: 'POST', credentials: 'same-origin', redirect: 'error', signal: controller.signal,
            headers: {'X-XSRF-TOKEN': decodeURIComponent(token.slice(11))}, body,
          });
          request.httpStatus = response.status;
          const text = await textWithinLimit(response);
          request.responseText = text;
          request.responseTextSha256 = await sha256(new TextEncoder().encode(text));
          assert(response.ok, 'Preview HTTP failure; preserve private response and stop');
          const value = JSON.parse(text);
          validate(value, entry);
          request.previewSha256 = value.sha256;
          request.state = 'VALIDATED';
        } catch (error) {
          request.state = 'FAILED';
          throw error;
        } finally {
          request.finishedAt = new Date().toISOString();
          clearTimeout(timer);
        }
      }
      journal.complete = true;
    } catch (error) {
      journal.error = String(error.message || error);
    } finally {
      journal.finishedAt = new Date().toISOString();
      try { download(journal); } catch (error) { journal.downloadError = String(error.message || error); }
    }
    // Full private evidence remains in this page; this return value contains no source rows or tokens.
    return {id: journal.id, complete: journal.complete,
      validated: journal.requests.filter(r => r.state === 'VALIDATED').length,
      error: journal.error, downloadError: journal.downloadError};
  }

  assert(!Object.hasOwn(window, 'goldysHistoryPreviewOnly'), 'Preview collector already loaded');
  Object.defineProperty(window, 'goldysHistoryPreviewOnly', {value: Object.freeze({collect,
    evidence: () => structuredClone(runs),
    download: id => { const run = runs.find(r => r.id === id); assert(run, 'Unknown run'); download(run); },
  }), writable: false, configurable: false});
})();
