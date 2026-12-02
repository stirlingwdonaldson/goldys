import {describe, expect, test} from 'bun:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source = readFileSync(new URL('./browser-recovery.js', import.meta.url), 'utf8');
const manifest = JSON.parse(readFileSync(new URL('../../../backend/src/main/resources/lightspeed-history-20261126.json', import.meta.url))).files;
const digest = n => n.toString(16).padStart(64, '0');
const uuid = n => '00000000-0000-4000-8000-' + n.toString(16).padStart(12, '0');
const json = value => new Response(JSON.stringify(value), {headers: {'Content-Type': 'application/json'}});

function harness({mode = 'MISSING', pending = 4, partialFile = 0, onRequest, storageFail, files: suppliedFiles} = {}) {
  const calls = [], downloads = [], storage = new Map();
  const files = suppliedFiles ?? manifest.map((f, i) => new File([new Uint8Array([i])], f.file));
  const states = manifest.map((f, i) => ({ids: i === partialFile ? Array.from({length: pending}, (_, j) => String(j).padStart(6, '0')) : [], revision: 0}));
  let now = 1000, sequence = 1;
  const window = {};
  const preview = i => {
    const f = manifest[i], s = states[i];
    return {sha256: digest(100 + i * 100 + s.revision), plan: {
      policy: 'goldys-history-20261126-v2', exportSha256: f.sha256, stateSha256: digest(900 + s.revision), mode,
      rows: f.rows, retained: mode === 'MISSING' ? f.rows - s.ids.length : f.rows,
      pending: s.ids.length, financialCorrections: mode === 'CORRECTIONS' ? s.ids.length : 0,
      retainedNameDifferences: 0, changeIds: [...s.ids], qualifications: ['Fixture qualification'],
    }};
  };
  const apply = (i, {committed = Math.min(2000, states[i].ids.length), failure = null} = {}) => {
    const approved = preview(i);
    states[i].ids.splice(0, committed); if (committed > 0) states[i].revision++;
    return {preview: approved, csvRawId: uuid(sequence++), planRawId: uuid(sequence++),
      inserted: mode === 'MISSING' ? committed : 0, corrected: mode === 'CORRECTIONS' ? committed : 0,
      complete: failure === null && states[i].ids.length === 0, remaining: states[i].ids.length, failure,
      batchReceiptRawIds: Array.from({length: Math.ceil(committed / 25)}, () => uuid(sequence++)),
    };
  };
  const context = {
    window, location: {origin: 'https://platform.swd.sh'},
    document: {
      cookie: 'XSRF-TOKEN=synthetic-test-token', body: {append() {}},
      createElement(tag) {
        if (tag === 'a') return {click() { downloads.push(window.goldysHistoryRecoveryEvidence.at(-1)); }};
        return {style: {}, files, remove() {}, addEventListener(name, handler) { if (name === 'change') queueMicrotask(handler); }};
      },
    },
    localStorage: {
      get length() { return storage.size; }, key(i) { return [...storage.keys()][i]; }, getItem(key) { return storage.get(key); },
      setItem(key, value) { if (storageFail?.(window.goldysHistoryRecoveryEvidence.at(-1))) throw new Error('Storage unavailable'); storage.set(key, value); }},
    crypto: {
      randomUUID: () => uuid(sequence++),
      subtle: {async digest(_, buffer) { return Uint8Array.from(manifest[new Uint8Array(buffer)[0]].sha256.match(/../g), b => parseInt(b, 16)).buffer; }},
    },
    fetch: async (url, options) => {
      const action = url.split('-').at(-1);
      const index = manifest.findIndex(f => f.file === options.body.get('file').name);
      const call = {action, index, mode: options.body.get('mode'), approved: options.body.get('approvedPreviewSha256'), options};
      calls.push(call);
      return await onRequest?.({call, calls, preview, apply, states, advance: ms => { now += ms; }, window}) ?? json(action === 'preview' ? preview(index) : apply(index));
    },
    Date: class extends Date { static now() { return now; } },
    setTimeout: (handler, ms) => ms === 1000 ? 0 : setTimeout(handler, ms), clearTimeout,
    URL: {createObjectURL() { return 'blob:fixture'; }, revokeObjectURL() {}},
    Blob, Response, FormData, AbortController, structuredClone, console: {log() {}},
  };
  runInNewContext(source, context);
  return {calls, downloads, storage, window, states, context, preview,
    advance: ms => { now += ms; },
    run: requested => window.goldysHistoryRecovery.run(requested ?? mode),
    journal: () => window.goldysHistoryRecoveryEvidence.at(-1),
  };
}

const applies = h => h.calls.filter(c => c.action === 'apply');

describe('explicit, bounded operator invocation', () => {
  test('loading has no effect; every invalid or missing mode rejects before requests or file selection', async () => {
    const h = harness();
    expect(h.calls).toHaveLength(0);
    for (const invalid of [undefined, null, '', 'missing', ['MISSING', 'CORRECTIONS'], 'MISSING,CORRECTIONS'])
      await expect(h.window.goldysHistoryRecovery.run(invalid)).rejects.toThrow('Explicit single mode');
    expect(h.calls).toHaveLength(0);
    expect(h.window.goldysHistoryRecoveryEvidence).toBeUndefined();
  });

  for (const mode of ['MISSING', 'CORRECTIONS']) test(`${mode} stays in its mode and retains all receipts`, async () => {
    const h = harness({mode});
    const result = await h.run();
    expect(result.state).toBe('COMPLETE');
    expect(h.calls.every(c => c.mode === mode)).toBe(true);
    expect(h.calls.slice(0, 13).every(c => c.action === 'preview')).toBe(true);
    expect(applies(h)).toHaveLength(13);
    expect(applies(h)[0].approved).toBe(digest(100));
    expect(result.requests.filter(r => r.action === 'apply')[0].response.batchReceiptRawIds).toHaveLength(1);
    expect(result.requests.every(r => r.state === 'VALIDATED')).toBe(true);
    expect(result.requests[0].response.plan.changeIds).toBeUndefined();
    expect(result.requests[0].response.plan.changeIdCount).toBe(4);
    expect(h.storage.size).toBe(1);
    expect(h.downloads).toHaveLength(1);
    expect(h.calls.every(c => c.options.credentials === 'same-origin' && c.options.redirect === 'error')).toBe(true);
  });

  test('normal 2,000-row partial request needs a fresh preview before continuing', async () => {
    const h = harness({pending: 2001, partialFile: 1});
    await h.run();
    const fileCalls = h.calls.filter(c => c.index === 1);
    expect(fileCalls.map(c => c.action)).toEqual(['preview', 'preview', 'apply', 'preview', 'apply', 'preview']);
    const writes = fileCalls.filter(c => c.action === 'apply');
    expect(writes[0].approved).not.toBe(writes[1].approved);
    const responses = h.journal().requests.filter(r => r.action === 'apply' && r.file === manifest[1].file);
    expect(responses.map(r => r.response.inserted)).toEqual([2000, 1]);
    expect(responses[0].response.batchReceiptRawIds).toHaveLength(80);
  });

  test('one active invocation per page prevents competing applies', async () => {
    let release;
    const wait = new Promise(resolve => { release = resolve; });
    const h = harness({onRequest: async ({calls}) => { if (calls.length === 1) await wait; }});
    const first = h.run();
    await expect(h.run()).rejects.toThrow('already running');
    release(); await first;
    expect(h.window.goldysHistoryRecoveryEvidence).toHaveLength(1);
  });

  test('origin, file count, duplicate originals, and size bounds block all requests', async () => {
    const origin = harness(); origin.context.location.origin = 'https://example.invalid';
    await expect(origin.run()).rejects.toThrow('Open Goldys');
    const missing = harness({files: []}); await expect(missing.run()).rejects.toThrow('thirteen');
    const duplicate = harness({files: Array.from({length: 13}, () => new File([new Uint8Array([0])], manifest[0].file))});
    await expect(duplicate.run()).rejects.toThrow('duplicate');
    const huge = harness({files: Array.from({length: 13}, () => ({size: 33 * 1024 * 1024}))});
    await expect(huge.run()).rejects.toThrow('size budget');
    expect([origin, missing, duplicate, huge].every(h => h.calls.length === 0)).toBe(true);
  });

  test('storage failure refuses the first request', async () => {
    const h = harness({storageFail: () => true});
    await expect(h.run()).rejects.toThrow('Storage unavailable');
    expect(h.calls).toHaveLength(0); expect(h.downloads).toHaveLength(1);
    expect(h.journal().persistenceError).toBe('Storage unavailable');
  });
});

describe('stop, retain evidence, and explicitly retry with new previews', () => {
  test('failed partial result keeps receipts and stops; new invocation previews remaining work', async () => {
    let failed = false;
    const h = harness({onRequest({call, apply}) {
      if (call.action === 'apply' && !failed) { failed = true; return json(apply(call.index, {committed: 2, failure: 'BATCH_FAILED_OR_PRECONDITION_CHANGED'})); }
    }});
    await expect(h.run()).rejects.toThrow('Partial failure');
    expect(applies(h)).toHaveLength(1);
    const stopped = h.journal();
    expect(stopped.state).toBe('STOPPED');
    expect(stopped.requests.at(-1).response.inserted).toBe(2);
    expect(stopped.requests.at(-1).response.batchReceiptRawIds).toHaveLength(1);
    const oldDigest = applies(h)[0].approved;
    await h.run();
    expect(h.window.goldysHistoryRecoveryEvidence).toHaveLength(2);
    expect(h.storage.size).toBe(2);
    expect(applies(h)[1].approved).not.toBe(oldDigest);
    expect(h.journal().requests.find(r => r.action === 'apply').response.inserted).toBe(2);
    expect(stopped.requests.at(-1).response.batchReceiptRawIds).toHaveLength(1);
  });

  test('lost apply blocks retry across reload until explicit receipt reconciliation, preserving unknown intent', async () => {
    let lost = false;
    const h = harness({onRequest({call, apply}) {
      if (call.action === 'apply' && !lost) { lost = true; apply(call.index); throw new Error('Lost response after commit'); }
    }});
    await expect(h.run()).rejects.toThrow('Lost response');
    expect(applies(h)).toHaveLength(1);
    const stopped = h.journal();
    const intent = stopped.requests.at(-1);
    expect(intent.state).toBe('OUTCOME_UNKNOWN'); expect(intent.approvedPreviewSha256).toBe(digest(100));
    expect(intent.response).toBeUndefined();
    expect(JSON.parse([...h.storage.values()][0]).requests.at(-1).state).toBe('OUTCOME_UNKNOWN');
    await expect(h.run()).rejects.toThrow('Unresolved apply outcome');
    expect(applies(h)).toHaveLength(1);
    delete h.window.goldysHistoryRecovery;
    runInNewContext(source, h.context);
    await expect(h.run()).rejects.toThrow('Unresolved apply outcome');
    expect(applies(h)).toHaveLength(1);
    expect(() => h.window.goldysHistoryRecovery.acknowledgeReconciliation(stopped.id, digest(999), 'Receipts reviewed; server finished and population reconciled.')).toThrow('one unresolved');
    h.window.goldysHistoryRecovery.acknowledgeReconciliation(stopped.id, intent.approvedPreviewSha256,
      'Receipts reviewed; server finished and population reconciled. Private evidence reference test-1.');
    const retained = JSON.parse(h.storage.get('goldys-history-recovery:' + stopped.id));
    expect(retained.requests.at(-1).state).toBe('OUTCOME_UNKNOWN');
    expect(retained.requests.at(-1).reconciliation.note).toContain('test-1');
    await h.run();
    expect(h.journal().requests.find(r => r.action === 'apply').response.inserted).toBe(0);
    expect(applies(h)[1].approved).not.toBe(intent.approvedPreviewSha256);
  });

  test('a new explicit empty retry uses fresh previews without adding canonical work', async () => {
    const h = harness(); await h.run();
    const first = h.journal(); await h.run();
    const retry = h.journal();
    expect(first).not.toBe(retry);
    expect(retry.requests.slice(0, 13).every(r => r.action === 'preview')).toBe(true);
    expect(retry.requests.filter(r => r.action === 'apply').every(r => r.response.inserted === 0 && r.response.corrected === 0 && r.response.batchReceiptRawIds.length === 0)).toBe(true);
    expect(h.storage.size).toBe(2);
  });

  test('an apply timeout leaves an unknown intent and never schedules another request', async () => {
    const h = harness({onRequest: ({call}) => {
      if (call.action === 'apply') return new Promise((resolve, reject) => {
        call.options.signal.addEventListener('abort', () => reject(new Error('Client timeout')), {once: true});
      });
    }});
    const originalTimer = h.context.setTimeout;
    h.context.setTimeout = (handler, ms) => ms === 90 * 1000 ? setTimeout(handler, 1) : originalTimer(handler, ms);
    await expect(h.run()).rejects.toThrow('Client timeout');
    expect(applies(h)).toHaveLength(1); expect(h.journal().requests.at(-1).state).toBe('OUTCOME_UNKNOWN');
    await expect(h.run()).rejects.toThrow('Unresolved apply outcome');
    expect(applies(h)).toHaveLength(1);
  });

  test('empty apply rejects state drift even with identical counts and identities', async () => {
    let applied = false;
    const h = harness({pending: 0, onRequest({call, preview}) {
      if (call.action === 'apply') applied = true;
      else if (applied) { const p = preview(call.index); p.plan.stateSha256 = digest(999); return json(p); }
    }});
    await expect(h.run()).rejects.toThrow('Empty apply state changed');
    expect(applies(h)).toHaveLength(1);
  });

  test('a retained unresolved different mode does not block the explicitly selected mode', async () => {
    const h = harness();
    h.storage.set('goldys-history-recovery:' + uuid(999), JSON.stringify({
      schema: 'goldys-history-operator-v1', id: uuid(999), mode: 'CORRECTIONS', files: manifest,
      requests: [{action: 'apply', state: 'OUTCOME_UNKNOWN', file: manifest[0].file, approvedPreviewSha256: digest(999)}],
    }));
    await h.run(); expect(h.journal().state).toBe('COMPLETE');
    expect(h.calls.every(call => call.mode === 'MISSING')).toBe(true);
  });

  test('malformed retained journals block requests instead of discarding unknown progress', async () => {
    const h = harness(); h.storage.set('goldys-history-recovery:broken', '{');
    await expect(h.run()).rejects.toThrow(); expect(h.calls).toHaveLength(0);
  });

  test('preview transport failure stops before mutation and exports partial evidence', async () => {
    const h = harness({onRequest() { throw new Error('Offline'); }});
    await expect(h.run()).rejects.toThrow('Offline');
    expect(applies(h)).toHaveLength(0); expect(h.journal().requests).toHaveLength(1);
    expect(h.downloads).toHaveLength(1);
  });

  test('preflight state change blocks the first apply', async () => {
    const h = harness({onRequest({call, calls, preview}) {
      if (call.action === 'preview' && calls.length === 14) { const p = preview(call.index); p.sha256 = digest(987); return json(p); }
    }});
    await expect(h.run()).rejects.toThrow('Preflight preview changed'); expect(applies(h)).toHaveLength(0);
  });

  test('conflicting preflight plan with a repeated digest also blocks the first apply', async () => {
    const h = harness({onRequest({call, calls, preview}) {
      if (call.action === 'preview' && calls.length === 14) {
        const p = preview(call.index); p.plan.stateSha256 = digest(988); return json(p);
      }
    }});
    await expect(h.run()).rejects.toThrow('Preflight preview changed'); expect(applies(h)).toHaveLength(0);
  });

  test('expired preview is not dispatched for apply', async () => {
    const h = harness();
    Object.defineProperty(h.context.document, 'cookie', {get() {
      if (h.calls.length === 14) h.advance(60 * 1000);
      return 'XSRF-TOKEN=synthetic-test-token';
    }});
    await expect(h.run()).rejects.toThrow('Preview expired'); expect(applies(h)).toHaveLength(0);
  });

  test('HTTP conflict after a committed file retains every earlier receipt and unknown intent', async () => {
    const h = harness({onRequest({call}) { if (call.action === 'apply' && call.index === 1) return new Response('{"error":"Preview changed"}', {status: 409}); }});
    await expect(h.run()).rejects.toThrow('HTTP 409');
    expect(applies(h)).toHaveLength(2);
    const records = h.journal().requests.filter(r => r.action === 'apply');
    expect(records[0].response.batchReceiptRawIds).toHaveLength(1);
    expect(records[1].state).toBe('OUTCOME_UNKNOWN'); expect(records[1].httpStatus).toBe(409);
  });

  test('storage failure after apply retains receipts in memory and download, then stops', async () => {
    const h = harness({storageFail: journal => journal.requests.some(r => r.action === 'apply' && r.response)});
    await expect(h.run()).rejects.toThrow('Storage unavailable');
    expect(applies(h)).toHaveLength(1); expect(h.downloads[0].requests.at(-1).response.batchReceiptRawIds).toHaveLength(1);
  });

  test('a changed identity set on the continuation preview stops further writes', async () => {
    const h = harness({pending: 2001, partialFile: 1, onRequest({call, states, preview}) {
      if (call.action === 'preview' && call.index === 1 && states[1].revision === 1) {
        const p = preview(1); p.plan.changeIds = ['different-id']; return json(p);
      }
    }});
    await expect(h.run()).rejects.toThrow('identity set changed');
    expect(applies(h).filter(c => c.index === 1)).toHaveLength(1);
    expect(h.journal().requests.find(r => r.action === 'apply' && r.file === manifest[1].file).response.batchReceiptRawIds).toHaveLength(80);
  });
});

describe('trust-boundary response validation', () => {
  const invalidPreviews = {
    null: () => null,
    policy: p => ({...p, plan: {...p.plan, policy: 'goldys-history-20261126-v1'}}),
    mode: p => ({...p, plan: {...p.plan, mode: 'CORRECTIONS'}}),
    hash: p => ({...p, sha256: 'bad'}),
    rows: p => ({...p, plan: {...p.plan, rows: 5}}),
    fractionalCount: p => ({...p, plan: {...p.plan, pending: 0.1}}),
    duplicateIds: p => ({...p, plan: {...p.plan, changeIds: ['same', 'same', 'same', 'same']}}),
    qualifications: p => ({...p, plan: {...p.plan, qualifications: []}}),
  };
  for (const [name, change] of Object.entries(invalidPreviews)) test(`invalid ${name} preview stops all writes`, async () => {
    const h = harness({onRequest({call, preview}) { return json(change(preview(call.index))); }});
    await expect(h.run()).rejects.toThrow(); expect(applies(h)).toHaveLength(0); expect(h.downloads).toHaveLength(1);
  });

  const invalidResults = {
    wrongMode: r => { r.corrected = r.inserted; r.inserted = 0; },
    digest: r => { r.preview.sha256 = digest(999); },
    previewPlan: r => { r.preview.plan.stateSha256 = digest(999); },
    missingReceipts: r => { r.batchReceiptRawIds = []; },
    duplicateReceipts: r => { r.batchReceiptRawIds.push(r.batchReceiptRawIds[0]); },
    invalidReceipt: r => { r.batchReceiptRawIds = ['not-a-uuid']; },
    missingOperation: r => { delete r.csvRawId; },
    remaining: r => { r.remaining = -1; },
    fractional: r => { r.inserted = 1.5; },
    complete: r => { r.complete = false; },
    noProgress: r => { r.inserted = 0; r.remaining = 4; r.complete = false; r.batchReceiptRawIds = []; },
    failure: r => { delete r.failure; },
  };
  for (const [name, change] of Object.entries(invalidResults)) test(`invalid ${name} apply retains response then stops`, async () => {
    const h = harness({onRequest({call, apply}) {
      if (call.action === 'apply') { const result = apply(call.index); change(result); return json(result); }
    }});
    await expect(h.run()).rejects.toThrow(); expect(applies(h)).toHaveLength(1);
    expect(h.journal().requests.at(-1).response).toBeDefined();
    expect(h.journal().requests.at(-1).state).toBe('OUTCOME_UNKNOWN');
    expect(h.downloads).toHaveLength(1);
  });

  test('a receipt reused by another request is retained but rejected', async () => {
    let receipt;
    const h = harness({pending: 2001, partialFile: 1, onRequest: ({call, apply}) => {
      if (call.action !== 'apply' || call.index !== 1) return;
      const r = apply(1);
      if (receipt) r.batchReceiptRawIds = [receipt];
      else receipt = r.batchReceiptRawIds[0];
      return json(r);
    }});
    await expect(h.run()).rejects.toThrow('batch receipts');
    const records = h.journal().requests.filter(r => r.action === 'apply' && r.file === manifest[1].file);
    expect(records).toHaveLength(2);
    expect(records[1].response.batchReceiptRawIds).toEqual([receipt]);
  });

  test('malformed JSON on apply preserves bounded response text and unknown outcome', async () => {
    const h = harness({onRequest({call}) { if (call.action === 'apply') return new Response('{not-json'); }});
    await expect(h.run()).rejects.toThrow('Malformed JSON'); expect(applies(h)).toHaveLength(1);
    expect(h.journal().requests.at(-1).responseText).toBe('{not-json');
    expect(h.journal().requests.at(-1).state).toBe('OUTCOME_UNKNOWN');
  });

  test('operator elapsed budget stops without dispatching the next write', async () => {
    const h = harness({onRequest({calls, advance}) { if (calls.length === 13) advance(2 * 60 * 60 * 1000); }});
    await expect(h.run()).rejects.toThrow('request/time budget'); expect(applies(h)).toHaveLength(0);
  });

  test('oversize response stops before unbounded accumulation', async () => {
    const h = harness({onRequest() { return new Response(new Uint8Array(8 * 1024 * 1024 + 1)); }});
    await expect(h.run()).rejects.toThrow('Response size budget'); expect(applies(h)).toHaveLength(0);
  });
});
