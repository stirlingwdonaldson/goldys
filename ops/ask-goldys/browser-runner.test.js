import { expect, test } from 'bun:test';
import { runQuestions } from './browser-runner';
const questions = [{ category: 'sales', question: 'Sales?', expectedRoute: 'get_metric' }, { category: 'stock', question: 'Stock?', expectedRoute: 'get_metric' }];
test('runs separate investigations sequentially and preserves evidence and missing values', async () => {
  const calls = []; let id = 0;
  const evidence = { widget: { value: null }, notices: ['Missing coverage'] };
  const results = await runQuestions({ questions, uuid: () => String(++id), sleep: async () => {},
    request: async (path, init) => {
      calls.push([path, init]);
      if (path === '/api/me') return {};
      if (init?.method === 'POST') return { id: String(id), state: 'QUEUED' };
      return { id: String(id), state: 'COMPLETED', messages: [{ role: 'tool', reporting: evidence }] };
    },
  });
  expect(results).toHaveLength(2);
  expect(results[0].threadId).not.toBe(results[1].threadId);
  expect(results[0].job.messages[0].reporting).toEqual(evidence);
  expect(calls.map(([path]) => path)).toEqual(['/api/me', '/api/workspace/jobs', '/api/workspace/jobs/2', '/api/workspace/jobs', '/api/workspace/jobs/4']);
});
test('auth failure prevents every submission', async () => {
  let count = 0;
  await expect(runQuestions({ questions, request: async () => { count++; throw new Error('401'); } })).rejects.toThrow('401');
  expect(count).toBe(1);
});
test('ambiguous submission failure is not retried and halts the suite', async () => {
  let count = 0;
  const results = await runQuestions({ questions, request: async path => {
    if (path === '/api/me') return {};
    count++; throw new Error('Timeout');
  } });
  expect(count).toBe(1);
  expect(results).toHaveLength(1);
  expect(results[0].error).toBe('Timeout');
});
test('deadline stops only the active test job and prevents the next question', async () => {
  let time = 0; const paths = [];
  const results = await runQuestions({ questions, now: () => time, sleep: async () => { time += 300001; },
    request: async path => { paths.push(path); return path.endsWith('/stop') ? { id: 'test-job', state: 'CANCELLED' } : { id: 'test-job', state: 'RUNNING' }; },
  });
  expect(paths.at(-1)).toBe('/api/workspace/jobs/test-job/stop');
  expect(results).toHaveLength(1);
  expect(results[0].error).toContain('deadline');
});
