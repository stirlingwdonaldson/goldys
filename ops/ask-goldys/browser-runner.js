export async function runQuestions({ request, questions, onUpdate = () => {}, shouldStop = () => false, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)), now = Date.now, uuid = () => crypto.randomUUID() }) {
  const results = [];
  const terminal = new Set(['COMPLETED', 'CANCELLED', 'INTERRUPTED', 'FAILED', 'BUDGET_EXHAUSTED']);
  await request('/api/me');
  for (const question of questions) {
    if (shouldStop()) break;
    const row = { ...question, startedAt: new Date(now()).toISOString(), requestId: uuid(), threadId: uuid(), job: null, error: null };
    results.push(row);
    onUpdate(results);
    try {
      row.job = await request('/api/workspace/jobs', { method: 'POST', body: JSON.stringify({
        requestId: row.requestId, threadId: row.threadId,
        prompt: question.question,
      }) });
      const deadline = now() + 5 * 60 * 1000;
      while (!terminal.has(row.job.state)) {
        if (shouldStop() || now() >= deadline) {
          row.job = await request(`/api/workspace/jobs/${row.job.id}/stop`, { method: 'POST', body: '{}' });
          row.error = shouldStop() ? 'Stopped by user' : 'Five-minute question deadline reached';
          break;
        }
        await sleep(2000);
        row.job = await request(`/api/workspace/jobs/${row.job.id}`);
        onUpdate(results);
      }
    } catch (error) {
      row.error = error instanceof Error ? error.message : 'Request failed';
      onUpdate(results);
      break;
    }
    onUpdate(results);
    if (row.error || row.job.state !== 'COMPLETED') break;
  }
  return results;
}

export async function startBrowserRun(questions) {
  if (location.origin !== 'https://platform.swd.sh') throw new Error('Run this only in the signed-in https://platform.swd.sh tab.');
  if (window.goldysQuestionRun?.running) throw new Error('A question run is already active.');
  const state = { running: true, stopped: false, results: [], error: null };
  window.goldysQuestionRun = state;
  const panel = document.createElement('section');
  panel.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:2147483647;background:white;color:#111;border:1px solid #ccc;border-radius:8px;padding:16px;max-width:360px;font:14px system-ui;box-shadow:0 4px 20px #0002';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const stop = document.createElement('button');
  stop.textContent = 'Stop question run';
  stop.onclick = () => { state.stopped = true; status.textContent = 'Stopping after the current request…'; };
  const download = document.createElement('button');
  download.textContent = 'Download results';
  download.style.marginLeft = '12px';
  download.onclick = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({
      capturedAt: new Date().toISOString(), origin: location.origin,
      note: 'Production baseline; local branch changes are not deployed. Expected routes are hypotheses, not pass/fail scores. API exposes reporting evidence but not every raw tool call.',
      ...state,
    }, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url; link.download = 'goldys-question-results.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  panel.append(status, stop, download);
  document.body.append(panel);
  const request = async (path, init = {}) => {
    const headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
    if (init.method === 'POST') {
      const csrf = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
      if (csrf) headers['X-XSRF-TOKEN'] = decodeURIComponent(csrf[1]);
    }
    const response = await fetch(path, { ...init, headers, credentials: 'same-origin', redirect: 'error', signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${path}. Run stopped; no submission was retried.`);
    return response.json();
  };
  try {
    state.results = await runQuestions({ request, questions,
      shouldStop: () => state.stopped,
      onUpdate: results => {
        state.results = results;
        const last = results.at(-1);
        status.textContent = `${results.length}/${questions.length}: ${last?.category ?? 'starting'} — ${last?.error ?? last?.job?.state ?? 'submitting'}`;
      },
    });
  } catch (error) { state.error = error instanceof Error ? error.message : 'Run failed'; }
  finally {
    state.running = false;
    stop.disabled = true;
    status.textContent = state.error ?? state.results.at(-1)?.error ?? `Run ended: ${state.results.filter(row => row.job?.state === 'COMPLETED').length}/${questions.length} completed. Download results for review.`;
  }
  return state;
}
