// Load in an authenticated owner session only after explicit recovery approval.
// Loading this file performs no requests. Invoke goldysHistoryRecovery.run('MISSING')
// OR goldysHistoryRecovery.run('CORRECTIONS'); one invocation can never cross modes.
(() => {
  'use strict';
  const ORIGIN = 'https://platform.swd.sh';
  const POLICY = 'goldys-history-20261126-v2';
  const JOURNAL_PREFIX = 'goldys-history-recovery:';
  const LIMITS = Object.freeze({
    fileBytes: 32 * 1024 * 1024, totalBytes: 128 * 1024 * 1024,
    responseBytes: 8 * 1024 * 1024, journalBytes: 2 * 1024 * 1024,
    requests: 512, elapsedMs: 2 * 60 * 60 * 1000, requestMs: 90 * 1000,
    previewMs: 60 * 1000, changesPerRequest: 2000, batchSize: 25,
  });
  const expected = [
  {
    "file": "goldys-melbourne-sale-lines-2023-12-31.csv",
    "sha256": "a0f7754d108b726e88cb773de9979397f700dd74a3b5292ab619be7fd226ccc1",
    "rows": 4
  },
  {
    "file": "goldys-melbourne-sale-lines-2025-01.csv",
    "sha256": "3db16d4f507173bf2d0ed8efb234d3a2549b432fa5635da4cf6cfc727bb69d15",
    "rows": 32076
  },
  {
    "file": "goldys-melbourne-sale-lines-2025-02.csv",
    "sha256": "29dd9634bdfde0e60e3732b34bec15ff726e41bdcc8de3530e0b0f097ccedfeb",
    "rows": 29793
  },
  {
    "file": "goldys-melbourne-sale-lines-2025-03.csv",
    "sha256": "4d114b92645b9ecb97fd923b6b752d1165943a3a09595783fda3fe14e0fd11d6",
    "rows": 32772
  },
  {
    "file": "goldys-melbourne-sale-lines-2025-04.csv",
    "sha256": "9dba2c05848739468105d820da6d292758cf1bf9c6ddaf07cf1b5832ca853317",
    "rows": 29359
  },
  {
    "file": "goldys-melbourne-sale-lines-2025-05.csv",
    "sha256": "0acb33d686b980255173d36068ae74c35e6adfe528c639bc1366f28b2e6cb5ed",
    "rows": 36276
  },
  {
    "file": "goldys-melbourne-sale-lines-2025-06.csv",
    "sha256": "76f2edf7a6f73163a09a69305187626e8b77149d9f9f51e9b7467529976b7c3b",
    "rows": 31331
  },
  {
    "file": "goldys-melbourne-sale-lines-2025-07.csv",
    "sha256": "5d7c961b871c8bb353793daf24411746a64fdc1fa0ded50230a42ea58d05d939",
    "rows": 31361
  },
  {
    "file": "goldys-melbourne-sale-lines-2025-08.csv",
    "sha256": "1e519009aa3f5f970177378d8079ee39e4801e489ba64b4da886201142eac8c4",
    "rows": 35806
  },
  {
    "file": "goldys-melbourne-sale-lines-2025-09.csv",
    "sha256": "fc6bfebb9d8f7440211f137d55346f5fd93c2e2043ae78652fb93da3b456abec",
    "rows": 32965
  },
  {
    "file": "goldys-melbourne-sale-lines-2025-10.csv",
    "sha256": "23ee0c60a16acea6d03027deeb5162788e9bca40447ced3166fbe1f98ce4e2ac",
    "rows": 36162
  },
  {
    "file": "goldys-melbourne-sale-lines-2025-11.csv",
    "sha256": "888683cb807a74db1004247f100f39745022e704ccdde43b1d5840a69f087873",
    "rows": 39858
  },
  {
    "file": "goldys-melbourne-sale-lines-2025-12.csv",
    "sha256": "6dabf7b212c2891f8318e938e617afc2995fe1a3669e0b57a9ca2dbca8269d0a",
    "rows": 43497
  }
];
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
  const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value);
  const count = value => Number.isSafeInteger(value) && value >= 0;
  let running = false;

  function checkPreview(preview, entry, mode) {
    const p = preview?.plan;
    assert(hash(preview?.sha256) && p && hash(p.stateSha256), 'Malformed preview digest/baseline');
    assert(p.exportSha256 === entry.sha256 && p.rows === entry.rows && p.mode === mode && p.policy === POLICY,
      'Preview differs from reviewed file/mode/policy');
    for (const key of ['retained', 'pending', 'financialCorrections', 'retainedNameDifferences'])
      assert(count(p[key]) && p[key] <= p.rows, 'Invalid preview count: ' + key);
    assert(p.financialCorrections <= p.retained && p.retainedNameDifferences <= p.retained,
      'Inconsistent retained counts');
    assert(mode === 'MISSING' ? p.pending + p.retained === p.rows : p.pending === p.financialCorrections,
      'Inconsistent mode counts');
    assert(Array.isArray(p.changeIds) && p.changeIds.length === p.pending &&
      p.changeIds.every(id => typeof id === 'string' && id.length > 0 && id.length <= 255) &&
      p.changeIds.every((id, i) => i === 0 || p.changeIds[i - 1] < id), 'Invalid preview identity set');
    assert(Array.isArray(p.qualifications) && p.qualifications.length > 0 && p.qualifications.length <= 16 &&
      p.qualifications.every(q => typeof q === 'string' && q.length > 0 && q.length <= 2048),
      'Missing or invalid qualifications');
    return preview;
  }

  function checkResult(result, preview, entry, mode, receipts) {
    checkPreview(result?.preview, entry, mode);
    // Compare the complete response preview, not only a caller-supplied digest string.
    for (const key of Object.keys(preview.plan))
      assert(JSON.stringify(result.preview.plan[key]) === JSON.stringify(preview.plan[key]), 'Apply preview changed');
    assert(result.preview.sha256 === preview.sha256, 'Apply preview digest changed');
    assert(uuid(result.csvRawId) && uuid(result.planRawId) && result.csvRawId !== result.planRawId,
      'Missing operation evidence IDs');
    for (const key of ['inserted', 'corrected', 'remaining']) assert(count(result[key]), 'Invalid result count: ' + key);
    assert(mode === 'MISSING' ? result.corrected === 0 : result.inserted === 0, 'Apply crossed recovery mode');
    const committed = result.inserted + result.corrected;
    assert(committed <= Math.min(preview.plan.pending, LIMITS.changesPerRequest) &&
      result.remaining === preview.plan.pending - committed, 'Inconsistent partial progress');
    assert(result.failure === null || (typeof result.failure === 'string' && result.failure.length > 0 && result.failure.length <= 2048),
      'Malformed failure state');
    assert(typeof result.complete === 'boolean' && result.complete === (result.failure === null && result.remaining === 0),
      'Inconsistent completion state');
    assert(result.failure !== null || result.complete || committed === LIMITS.changesPerRequest,
      'Unexplained incomplete request');
    assert(Array.isArray(result.batchReceiptRawIds) && result.batchReceiptRawIds.length === Math.ceil(committed / LIMITS.batchSize) &&
      result.batchReceiptRawIds.every(id => uuid(id) && id !== result.csvRawId && id !== result.planRawId && !receipts.has(id)) &&
      new Set(result.batchReceiptRawIds).size === result.batchReceiptRawIds.length, 'Missing, duplicate or malformed batch receipts');
    for (const id of result.batchReceiptRawIds) receipts.add(id);
    return committed;
  }

  // Full changeIds remain in the server's immutable plan. Keep digests, counts,
  // qualifications and EVERY returned receipt locally without repeating 400k IDs.
  function evidenceResponse(response) {
    const copy = structuredClone(response);
    for (const p of [copy?.plan, copy?.preview?.plan]) {
      if (p && Array.isArray(p.changeIds)) { p.changeIdCount = p.changeIds.length; delete p.changeIds; }
    }
    return copy;
  }

  function checkpoint(journal) {
    const text = JSON.stringify(journal);
    assert(new Blob([text]).size <= LIMITS.journalBytes, 'Evidence journal budget reached; stop and export');
    localStorage.setItem(JOURNAL_PREFIX + journal.id, text);
  }

  function storedJournals() {
    const journals = [];
    let bytes = 0;
    assert(localStorage.length <= 256, 'Storage scan budget exceeded; preserve and review journals');
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(JOURNAL_PREFIX)) continue;
      const text = localStorage.getItem(key);
      assert(text && new Blob([text]).size <= LIMITS.journalBytes, 'Invalid retained recovery journal');
      bytes += new Blob([text]).size;
      assert(bytes <= 8 * 1024 * 1024, 'Retained journal scan budget exceeded; preserve and review evidence');
      const journal = JSON.parse(text);
      assert(journal.schema === 'goldys-history-operator-v1' && key === JOURNAL_PREFIX + journal.id &&
        Array.isArray(journal.requests), 'Invalid retained recovery journal');
      journals.push(journal);
    }
    return journals;
  }

  function requireReconciled(selected, mode) {
    const hashes = new Set(selected.map(item => item.entry.sha256));
    for (const prior of storedJournals()) {
      if (prior.mode !== mode) continue;
      for (const request of prior.requests) {
        if (request.action !== 'apply' || request.state !== 'OUTCOME_UNKNOWN' || request.reconciliation) continue;
        const file = prior.files?.find(entry => entry.file === request.file);
        assert(file && !hashes.has(file.sha256),
          'Unresolved apply outcome: reconcile run ' + prior.id + ' digest ' + request.approvedPreviewSha256);
      }
    }
  }

  // This records the operator's receipt review; it cannot prove server completion.
  // Keep the original unknown intent and response intact, with an explicit annotation.
  function acknowledgeReconciliation(runId, approvedPreviewSha256, note) {
    assert(!running, 'A recovery invocation is already running');
    assert(typeof note === 'string' && note.trim().length >= 20 && note.length <= 1000,
      'Record receipt discovery, server completion and reconciliation evidence (20–1000 characters)');
    const journal = storedJournals().find(prior => prior.id === runId);
    const matches = journal?.requests.filter(request => request.action === 'apply' &&
      request.state === 'OUTCOME_UNKNOWN' && request.approvedPreviewSha256 === approvedPreviewSha256) ?? [];
    assert(matches.length === 1 && !matches[0].reconciliation, 'Expected one unresolved intent for this run/digest');
    matches[0].reconciliation = {acknowledgedAt: Date.now(), note: note.trim()};
    checkpoint(journal);
    download(journal);
    return journal;
  }

  function download(journal) {
    const link = document.createElement('a');
    const url = URL.createObjectURL(new Blob([JSON.stringify(journal, null, 2)], {type: 'application/json'}));
    link.href = url; link.download = 'goldys-history-' + journal.mode + '-' + journal.id + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function chooseFiles() {
    const input = document.createElement('input');
    input.type = 'file'; input.multiple = true; input.accept = '.csv';
    input.style.cssText = 'position:fixed;top:20px;left:20px;z-index:2147483647;background:white;padding:20px;color:black';
    document.body.append(input);
    try {
      return await new Promise(resolve => {
        input.addEventListener('change', () => resolve([...input.files]), {once: true});
        input.addEventListener('cancel', () => resolve([]), {once: true});
      });
    } finally { input.remove(); }
  }

  async function selectOriginals(files) {
    assert(Array.isArray(files) && files.length === expected.length, 'Select all thirteen original exports exactly once');
    assert(files.every(file => count(file.size) && file.size > 0 && file.size <= LIMITS.fileBytes) &&
      files.reduce((size, file) => size + file.size, 0) <= LIMITS.totalBytes, 'Original file size budget exceeded');
    const byHash = new Map(expected.map(entry => [entry.sha256, entry]));
    const selected = [];
    for (const file of files) {
      const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))]
        .map(b => b.toString(16).padStart(2, '0')).join('');
      const entry = byHash.get(digest);
      assert(entry, 'Unapproved or duplicate original file');
      byHash.delete(digest); selected.push({file, entry});
    }
    return selected.sort((a, b) => a.entry.file.localeCompare(b.entry.file));
  }

  async function readJson(response) {
    assert(response.body, 'Response body unavailable');
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    try {
      for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        size += value.byteLength;
        assert(size <= LIMITS.responseBytes, 'Response size budget exceeded');
        chunks.push(value);
      }
    } finally { await reader.cancel(); }
    return new Response(new Blob(chunks)).text();
  }

  async function post(action, item, mode, journal, preview) {
    assert(location.origin === ORIGIN, 'Open Goldys first');
    assert(journal.requests.length < LIMITS.requests && Date.now() - journal.startedAt < LIMITS.elapsedMs,
      'Operator request/time budget reached; obtain fresh previews');
    const token = document.cookie.split('; ').find(v => v.startsWith('XSRF-TOKEN='));
    assert(token, 'Sign in and refresh Goldys; do not export credentials');
    if (preview) assert(Date.now() - item.previewAt < LIMITS.previewMs, 'Preview expired; obtain fresh previews');
    const body = new FormData(); body.append('file', item.file); body.append('mode', mode);
    if (preview) body.append('approvedPreviewSha256', preview.sha256);
    const record = {file: item.entry.file, action, mode, startedAt: Date.now(),
      approvedPreviewSha256: preview?.sha256 ?? null, state: action === 'apply' ? 'OUTCOME_UNKNOWN' : 'REQUESTED'};
    journal.requests.push(record);
    // Refuse a write unless its intent is retained. A lost response remains unknown,
    // even if the server later committed every batch.
    checkpoint(journal);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LIMITS.requestMs);
    try {
      const response = await fetch('/api/connectors/lightspeed/historical-repair/manifest-' + action, {
        method: 'POST', credentials: 'same-origin', redirect: 'error', signal: controller.signal,
        headers: {'X-XSRF-TOKEN': decodeURIComponent(token.slice(11))}, body,
      });
      record.httpStatus = response.status;
      const text = await readJson(response);
      try { record.response = evidenceResponse(JSON.parse(text)); }
      catch { record.responseText = text; throw new Error('Malformed JSON response; outcome may be unknown'); }
      // Persist receipt IDs BEFORE checking success or trusting the response contract.
      checkpoint(journal);
      assert(response.ok, action + ' HTTP ' + response.status + '; stop and obtain fresh previews');
      return {value: JSON.parse(text), record};
    } catch (error) {
      record.error = String(error.message || error);
      throw error;
    } finally { clearTimeout(timer); }
  }

  function checkProgress(previous, next, committed, mode) {
    if (committed === 0) assert(previous.sha256 === next.sha256 &&
      JSON.stringify(previous.plan) === JSON.stringify(next.plan), 'Empty apply state changed; review before retry');
    const before = previous.plan, after = next.plan;
    assert(after.pending === before.pending - committed && after.retained === before.retained + (mode === 'MISSING' ? committed : 0) &&
      after.financialCorrections === before.financialCorrections - (mode === 'CORRECTIONS' ? committed : 0) &&
      after.retainedNameDifferences === before.retainedNameDifferences &&
      JSON.stringify(after.qualifications) === JSON.stringify(before.qualifications), 'Fresh preview conflicts with committed progress');
    const expectedIds = before.changeIds.slice(committed);
    assert(JSON.stringify(after.changeIds) === JSON.stringify(expectedIds), 'Fresh preview identity set changed; review before retry');
  }

  async function previewFile(item, mode, journal) {
    const {value, record} = await post('preview', item, mode, journal);
    checkPreview(value, item.entry, mode);
    record.state = 'VALIDATED'; item.previewAt = Date.now(); checkpoint(journal);
    return value;
  }

  async function applyFile(item, mode, journal, initial, receipts) {
    let preview = await previewFile(item, mode, journal);
    assert(preview.sha256 === initial.sha256 && JSON.stringify(preview.plan) === JSON.stringify(initial.plan),
      'Preflight preview changed; stop and review fresh previews');
    for (;;) {
      const {value, record} = await post('apply', item, mode, journal, preview);
      const committed = checkResult(value, preview, item.entry, mode, receipts);
      record.state = 'VALIDATED'; checkpoint(journal);
      assert(value.failure === null, 'Partial failure: ' + value.failure + '; stop and obtain fresh previews');
      assert(value.complete || committed > 0, 'No progress; stop and obtain fresh previews');
      const next = await previewFile(item, mode, journal);
      checkProgress(preview, next, committed, mode);
      // Completion verification is read-only. A future empty apply retry is a new,
      // explicit invocation, with fresh previews and its own retained evidence.
      if (value.complete) return;
      preview = next;
    }
  }

  async function run(mode) {
    assert(mode === 'MISSING' || mode === 'CORRECTIONS', 'Explicit single mode MISSING or CORRECTIONS is required');
    assert(location.origin === ORIGIN, 'Open Goldys first');
    assert(!running, 'A recovery invocation is already running');
    running = true;
    const journal = {schema: 'goldys-history-operator-v1', id: crypto.randomUUID(), mode,
      startedAt: Date.now(), state: 'RUNNING', requests: []};
    window.goldysHistoryRecoveryEvidence ??= [];
    window.goldysHistoryRecoveryEvidence.push(journal);
    try {
      checkpoint(journal);
      const selected = await selectOriginals(await chooseFiles());
      journal.files = selected.map(({entry}) => entry);
      requireReconciled(selected, mode);
      const previews = [];
      // Any conflict across the approved population blocks the first write.
      for (const item of selected) previews.push(await previewFile(item, mode, journal));
      const receipts = new Set();
      for (let i = 0; i < selected.length; i++) await applyFile(selected[i], mode, journal, previews[i], receipts);
      journal.state = 'COMPLETE';
      return journal;
    } catch (error) {
      journal.state = 'STOPPED'; journal.error = String(error.message || error);
      throw error;
    } finally {
      journal.finishedAt = Date.now();
      try { checkpoint(journal); } catch (error) { journal.persistenceError = String(error.message || error); }
      try { download(journal); } catch (error) { journal.downloadError = String(error.message || error); }
      running = false;
      console.log('Recovery ' + journal.state + '. Preserve evidence; independently reconcile before retry or compensation.');
    }
  }

  assert(!window.goldysHistoryRecovery, 'Recovery tool already loaded; preserve its evidence');
  window.goldysHistoryRecovery = Object.freeze({run, acknowledgeReconciliation, limits: LIMITS});
})();
