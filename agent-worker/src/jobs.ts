import { Type } from 'typebox';
import type { AgentSession, ToolDefinition } from '@earendil-works/pi-coding-agent';
import { guardModelRequests, InvestigationBudget, type ModelChargeBound } from './budget';
import { snapshot, stopSession, type NativeSnapshot } from './session';

export interface Claim {
  id: string;
  threadId: string;
  fence: string;
  prompt: string;
  deadline: string;
  revision: number;
  snapshot: NativeSnapshot | null;
}
export interface FollowUp { id: string; prompt: string; state: string }
export interface JobHost {
  settle(claim: Claim, revision: number, state: NativeSnapshot): Promise<FollowUp | null>;
  heartbeat(claim: Claim): Promise<void>;
  publish(claim: Claim, revision: number, state: NativeSnapshot, completed: boolean): Promise<void>;
}


export async function runClaim(claim: Claim, host: JobHost, session: AgentSession, chargeBound: ModelChargeBound, signal?: AbortSignal, budget = new InvestigationBudget()): Promise<void> {
  const lifecycle = new AbortController();
  try {
    guardModelRequests(session, chargeBound, budget, async () => {
      lifecycle.signal.throwIfAborted();
      await host.heartbeat(claim);
      lifecycle.signal.throwIfAborted();
    });
  } catch (error) {
    session.dispose();
    throw error;
  }
  let revision = claim.revision;
  let failure: unknown;
  let stopped = false;
  let publications = Promise.resolve();
  const deadline = Date.parse(claim.deadline);
  if (!Number.isFinite(deadline) || deadline <= Date.now()) {
    session.dispose();
    throw new Error('Investigation deadline ended');
  }
  const stop = (error: unknown) => {
    failure ??= error;
    stopped = true;
    lifecycle.abort(error);
    void stopSession(session);
  };

  const persist = (completed: boolean) => {
    const state = snapshot(session.sessionManager, session.getContextUsage(), session.getSessionStats().tokens.total);
    publications = publications.then(async () => {
      if (stopped) return;
      await host.publish(claim, revision, state, completed);
      revision++;
    }).catch(stop);
  };
  let heartbeatRequest: Promise<void> | null = null;
  const heartbeat = () => {
    if (heartbeatRequest || stopped) return;
    heartbeatRequest = host.heartbeat(claim).catch(stop).finally(() => { heartbeatRequest = null; });
  };
  const unsubscribe = session.subscribe(event => {


    if (event.type === 'message_end') queueMicrotask(() => persist(false));
  });
  let timer = setInterval(() => { void heartbeat(); }, 5000);
  const onAbort = () => stop(new Error("Worker stopped"));
  signal?.addEventListener("abort", onAbort, { once: true });
  const deadlineTimer = setTimeout(() => stop(new Error('Investigation deadline ended')), deadline - Date.now());
  try {
    signal?.throwIfAborted();
    await host.heartbeat(claim);
    signal?.throwIfAborted();
    let prompt: string | null = claim.prompt;
    while (prompt !== null) {
      lifecycle.signal.throwIfAborted();
      await session.prompt(prompt);
      await publications;
      if (failure) throw failure;
      requireCompletedTurn(session);
      clearInterval(timer);
      await heartbeatRequest;
      if (failure) throw failure;
      // Spring atomically completes or takes a durable command. Pi owns every turn in
      // this same native session; pending commands are not a second transcript.
      const next = await host.settle(claim, revision, snapshot(session.sessionManager, session.getContextUsage(), session.getSessionStats().tokens.total));
      revision++;
      if (failure) throw failure;
      prompt = next?.prompt ?? null;
      if (prompt !== null) timer = setInterval(() => { void heartbeat(); }, 5000);
    }
  } finally {
    stopped = true;
    clearInterval(timer);
    clearTimeout(deadlineTimer);
    signal?.removeEventListener("abort", onAbort);
    unsubscribe();
    await stopSession(session);
    session.dispose();
  }
}

function requireCompletedTurn(session: AgentSession): void {
  const last = session.agent.state.messages.at(-1);
  if (last?.role !== 'assistant' || last.stopReason === 'error' || last.stopReason === 'aborted') {
    throw new Error('Pi investigation interrupted');
  }
}

class WorkspaceRequestError extends Error {
  constructor(readonly status: number) { super(`Workspace request rejected (${status})`); }
}


export class SpringJobs implements JobHost {
  constructor(private readonly origin: string, private readonly token: string) {
    const url = new URL(origin);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
      throw new Error('Worker requires an HTTPS Spring origin');
    }
    if (token.length < 32) throw new Error('Worker token is not configured');
  }
  private async post(path: string, body: unknown, signal?: AbortSignal): Promise<Response> {
    const response = await fetch(new URL(`/api/workspace-worker/${path}`, this.origin), {
      method: 'POST', redirect: 'error', signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000),
      headers: { 'Content-Type': 'application/json', 'X-Workspace-Token': this.token },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new WorkspaceRequestError(response.status);
    return response;
  }
  async claim(): Promise<Claim | null> {
    const response = await this.post('claim', {});
    const text = await response.text();
    if (!text) return null;
    const value = JSON.parse(text) as Claim;
    if (![value.id, value.threadId, value.fence].every(id => /^[0-9a-f-]{36}$/.test(id))
      || typeof value.prompt !== 'string' || value.prompt.length > 16000
      || !Number.isSafeInteger(value.revision) || value.revision < 0
      || !Number.isFinite(Date.parse(value.deadline))) throw new Error('Invalid workspace claim');
    return value;
  }
  async tools(claim: Claim): Promise<ToolDefinition[]> {
    const response = await this.post(`${claim.id}/tools`, { fence: claim.fence });
    const specs = await response.json() as { id: string; name: string; description: string; parameters: Record<string, unknown> }[];
    if (!Array.isArray(specs) || specs.length > 32) throw new Error('Invalid reporting catalogue');
    return specs.map(spec => {
      if (!/^[A-Z_]+$/.test(spec.id) || !/^goldys_[a-z0-9_]+$/.test(spec.name)
        || typeof spec.description !== 'string' || spec.parameters?.type !== 'object') {
        throw new Error('Invalid reporting tool');
      }
      return {
        name: spec.name, label: spec.name, description: spec.description,
        parameters: Type.Unsafe(spec.parameters),
        execute: async (_callId, arguments_, signal) => {
          try {
            const result = await this.post(`${claim.id}/reporting`, {
              fence: claim.fence, tool: spec.id, arguments: arguments_,
            }, signal);
            const details: unknown = await result.json();
            return { content: [{ type: 'text' as const, text: JSON.stringify(details) }], details };
          } catch (error) {
            if (error instanceof WorkspaceRequestError && error.status === 400) {
              return { content: [{ type: 'text' as const, text: 'Invalid reporting arguments. Check the tool schema, metric definitions, dates and limits, then correct the call. For metric analysis, every chart query must use the same unit and grain; do not mix TOTAL with DAY or currency with covers. Omit chart to inspect values and coverage before retrying a rejected chart. No reporting result was produced.' }],
                details: { status: 'INVALID_ARGUMENTS' } };
            }
            if (!(error instanceof WorkspaceRequestError) || error.status !== 403) throw error;
            return { content: [{ type: 'text' as const, text: 'Not permitted to access this reporting result.' }],
              details: { status: 'NOT_PERMITTED' } };
          }
        },
      };
    });
  }
  async reserveUsage(claim: Claim, requestId: string, kind: 'MODEL' | 'SEARCH', aud: number): Promise<void> {
    await this.post(`${claim.id}/usage`, { fence: claim.fence, requestId, kind, aud });
  }
  async salesDataset(claim: Claim, from: string, to: string): Promise<unknown> {
    const response = await this.post(`${claim.id}/sales-dataset`, { fence: claim.fence, from, to });
    return response.json();
  }
  async fileList(claim: Claim): Promise<unknown> {
    return (await this.post(`${claim.id}/file-list`, { fence: claim.fence })).json();
  }
  async files(claim: Claim, fileIds?: string[]): Promise<{ info: { id: string; name: string }; bytes: string }[]> {
    const response = await this.post(`${claim.id}/files`, { fence: claim.fence, fileIds });
    return await response.json() as { info: { id: string; name: string }; bytes: string }[];
  }
  async artifact(claim: Claim, name: string, bytes: string): Promise<unknown> {
    const response = await this.post(`${claim.id}/artifacts`, { fence: claim.fence, name, bytes });
    return response.json();
  }
  async fail(claim: Claim, outcome: 'INTERRUPTED' | 'FAILED' | 'BUDGET_EXHAUSTED'): Promise<void> {
    await this.post(`${claim.id}/failure`, { fence: claim.fence, outcome });
  }
  async interrupt(claim: Claim): Promise<void> {
    await this.post(`${claim.id}/interrupt`, { fence: claim.fence });
  }
  async settle(claim: Claim, revision: number, snapshot: NativeSnapshot): Promise<FollowUp | null> {
    const response = await this.post(`${claim.id}/settle`, { fence: claim.fence, revision, snapshot, completed: false });
    const body = await response.text();
    if (!body) return null;
    const next = JSON.parse(body) as FollowUp;
    if (typeof next.prompt !== 'string' || !next.prompt.trim() || next.prompt.length > 16000 || next.state !== 'TAKEN') {
      throw new Error('Invalid workspace follow-up');
    }
    return next;
  }
  async heartbeat(claim: Claim): Promise<void> { await this.post(`${claim.id}/heartbeat`, { fence: claim.fence }); }
  async publish(claim: Claim, revision: number, snapshot: NativeSnapshot, completed: boolean): Promise<void> {
    await this.post(`${claim.id}/snapshot`, { fence: claim.fence, revision, snapshot, completed });
  }
}
