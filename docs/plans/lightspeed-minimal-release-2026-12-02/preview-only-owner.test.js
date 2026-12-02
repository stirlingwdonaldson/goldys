import {test, expect} from 'bun:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

const source = readFileSync(new URL('./preview-only-owner.js', import.meta.url), 'utf8');
const originals = JSON.parse(source.match(/const originals = (\[[\s\S]*?\]);/)[1]);
const packet = JSON.parse(readFileSync(new URL('./missing-only-approval-packet.json', import.meta.url)));

function harness({badSelection = false, failure = null} = {}) {
  const calls = [], downloads = [], timers = [];
  let selections = 0;
  const files = originals.map((entry, index) => ({name: entry.file,
    size: entry.bytes + (badSelection && index === 12 ? 1 : 0),
    arrayBuffer: async () => new Uint8Array([index]).buffer}));
  const context = {
    location: {origin: 'https://platform.swd.sh'},
    crypto: {randomUUID: () => 'test-run', subtle: {digest: async (algorithm, bytes) => {
      if (bytes.byteLength === 1) return Uint8Array.from(Buffer.from(originals[new Uint8Array(bytes)[0]].sha256, 'hex')).buffer;
      return webcrypto.subtle.digest(algorithm, bytes);
    }}},
    Blob, TextEncoder, AbortController, FormData, structuredClone,
    setTimeout: (callback, delay) => { timers.push({callback, delay}); return timers.length; },
    clearTimeout: () => {},
    URL: {createObjectURL: blob => { downloads.push(blob); return 'blob:test'; }, revokeObjectURL: () => {}},
    document: {cookie: 'XSRF-TOKEN=private-csrf-marker', body: {append: () => {}},
      createElement: () => ({click: () => {}, remove: () => {}})},
    fetch: async (path, options) => {
      calls.push({path, options});
      const entry = originals[calls.length - 1];
      const responseText = JSON.stringify({sha256: 'a'.repeat(64), plan: {
        policy: 'goldys-history-20261126-v2', mode: failure === 'wrong-mode' ? 'CORRECTIONS' : 'MISSING',
        exportSha256: entry.sha256, stateSha256: 'b'.repeat(64), rows: entry.original_rows,
        retained: entry.original_rows, pending: 0, financialCorrections: 0,
        retainedNameDifferences: 0, changeIds: [], qualifications: ['Qualified source observation'],
      }});
      return {ok: failure !== 'http', status: failure === 'http' ? 403 : 200,
        body: new ReadableStream({start(controller) {
          controller.enqueue(failure === 'oversize' ? new Uint8Array(8 * 1024 * 1024 + 1) :
            new TextEncoder().encode(responseText));
          controller.close();
        }})};
    },
    ReadableStream,
  };
  context.window = context;
  context.showOpenFilePicker = async () => { selections++; return files.map(file => ({getFile: async () => file})); };
  vm.runInNewContext(source, context);
  return {api: context.goldysHistoryPreviewOnly, calls, downloads, timers,
    selections: () => selections};
}

test('embedded originals exactly match the proposal and loading is inert', () => {
  expect(originals).toEqual(packet.files.map(({scope, file, sha256, bytes, original_rows}) =>
    ({scope, file, sha256, bytes, original_rows})));
  const h = harness();
  expect(h.calls).toHaveLength(0);
  expect(h.selections()).toBe(0);
  expect(h.downloads).toHaveLength(0);
});

test('collect sends only thirteen fixed previews, preserves full responses and excludes credentials', async () => {
  const h = harness();
  const result = await h.api.collect();
  expect(result.complete).toBe(true);
  expect(result.validated).toBe(13);
  expect(h.calls).toHaveLength(13);
  for (const {path, options} of h.calls) {
    expect(path).toBe('/api/connectors/lightspeed/historical-repair/manifest-preview');
    expect(options.method).toBe('POST');
    expect(options.credentials).toBe('same-origin');
    expect([...options.body.keys()]).toEqual(['file', 'mode']);
    expect(options.body.get('mode')).toBe('MISSING');
  }
  const evidence = h.api.evidence();
  expect(evidence[0].requests.every(r => r.responseText && r.responseTextSha256.length === 64)).toBe(true);
  expect(JSON.stringify(evidence)).not.toContain('private-csrf-marker');
  expect(h.downloads).toHaveLength(1);
  expect(h.timers.filter(t => t.delay === 90_000)).toHaveLength(13);
  await expect(h.api.collect()).rejects.toThrow('One collection per page');
});

test('complete file selection is checked before any request', async () => {
  const h = harness({badSelection: true});
  expect((await h.api.collect()).complete).toBe(false);
  expect(h.calls).toHaveLength(0);
  expect(h.downloads).toHaveLength(1);
});

for (const failure of ['http', 'wrong-mode', 'oversize']) {
  test(`${failure} stops after one preview and retains failure evidence`, async () => {
    const h = harness({failure});
    const result = await h.api.collect();
    expect(result.complete).toBe(false);
    expect(result.validated).toBe(0);
    expect(h.calls).toHaveLength(1);
    expect(h.api.evidence()[0].requests[0].state).toBe('FAILED');
    expect(h.downloads).toHaveLength(1);
  });
}

test('mode and endpoint arguments are rejected before selection', async () => {
  const h = harness();
  await expect(h.api.collect('MISSING')).rejects.toThrow('no mode or endpoint');
  expect(h.calls).toHaveLength(0);
  expect(h.selections()).toBe(0);
});
