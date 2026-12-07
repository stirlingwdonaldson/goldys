import { expect, test, spyOn } from 'bun:test';
import { InvestigationBudget } from '../src/budget';
import { PUBLIC_TOPICS, publicResearchTool, publicResults, publicCitationUrl, researchBeforePrivateEvidence } from '../src/research';

test('legacy fixed topics ignore extraneous queries and never follow returned URLs', async () => {
  const request = spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ results: [] })));
  try {
    const budget = new InvestigationBudget();
    const tool = publicResearchTool('synthetic', budget, async () => {});
    await tool.execute('id', { topic: 'MELBOURNE_WEATHER', query: 'private payroll sentinel' }, undefined, undefined, {} as never);
    expect(request.mock.calls[0][0]).toBe('https://api.deepseek.com/v1/tools/search');
    expect(String(request.mock.calls[0][1]?.body)).toBe(JSON.stringify({ query: PUBLIC_TOPICS.MELBOURNE_WEATHER, count: 5, need_content: false }));
    expect(budget.reservedAud).toBe(0.002);
    await expect(tool.execute('id', { topic: 'private payroll sentinel' }, undefined, undefined, {} as never)).rejects.toThrow('Unsupported');
    expect(request).toHaveBeenCalledTimes(1);
  } finally { request.mockRestore(); }
});

test('citation output rejects non-public and non-HTTPS destinations', () => {
  const results = publicResults({ results: [
    { title: 'private', url: 'http://127.0.0.1/admin' },
    { title: 'credentials', url: 'https://a:b@vic.gov.au/' },
    { title: 'suffix attack', url: 'https://vic.gov.au.attacker.test/' },
    { title: 'official', url: 'https://www.vic.gov.au/public-holidays', summary: 'Public dates' },
  ] });
  expect(results).toEqual([{ title: 'official', url: 'https://www.vic.gov.au/public-holidays', summary: 'Public dates' }]);
});


test('one malformed citation does not discard other valid public evidence', () => {
  expect(publicResults({ results: [
    { title: 'malformed', url: 'not a URL' },
    { title: 'official', url: 'https://www.bom.gov.au/', snippet: 'Public weather' },
  ] })).toEqual([{ title: 'official', url: 'https://www.bom.gov.au/', summary: 'Public weather' }]);
});

test('search failure retains the reservation and does not publish sources', async () => {
  const request = spyOn(globalThis, 'fetch').mockResolvedValue(new Response('private upstream sentinel', { status: 429 }));
  try {
    const budget = new InvestigationBudget();
    const tool = publicResearchTool('synthetic', budget, async () => {});
    await expect(tool.execute('id', { topic: 'MELBOURNE_WEATHER' }, undefined, undefined, {} as never))
      .rejects.toThrow('Public research unavailable (429)');
    expect(budget.reservedAud).toBe(0.002);
    expect(request).toHaveBeenCalledTimes(1);
  } finally { request.mockRestore(); }
});

test('revoked authorization after search prevents citation publication', async () => {
  const request = spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ results: [
    { title: 'Official', url: 'https://www.bom.gov.au/' },
  ] })));
  let checks = 0;
  try {
    const tool = publicResearchTool('synthetic', new InvestigationBudget(), async () => {
      if (++checks === 2) throw new Error('Authorization revoked');
    });
    await expect(tool.execute('id', { topic: 'MELBOURNE_WEATHER' }, undefined, undefined, {} as never))
      .rejects.toThrow('Authorization revoked');
    expect(checks).toBe(2);
  } finally { request.mockRestore(); }
});

for (const query of ['Melbourne live music this weekend', 'Australian wholesale beer suppliers', 'Richmond pub menus', 'Victorian public holidays 2027']) {
  test(`public topic: ${query}`, async () => {
    const request = spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ results: [
      { title: 'Public source', url: 'https://www.visitmelbourne.com/whats-on', snippet: 'Public summary' },
    ] }));
    try {
      const tool = publicResearchTool('synthetic', new InvestigationBudget(), async () => {});
      const result = await tool.execute('id', { query }, undefined, undefined, {} as never);
      expect(JSON.parse(String(request.mock.calls[0][1]?.body))).toEqual({ query, count: 5, need_content: false });
      expect(result.details).toMatchObject({ status: 'COMPLETED', sources: [{ url: 'https://www.visitmelbourne.com/whats-on' }] });
    } finally { request.mockRestore(); }
  });
}

test('invalid queries never reserve a search or contact the provider', async () => {
  const request = spyOn(globalThis, 'fetch');
  const budget = new InvestigationBudget();
  try {
    const tool = publicResearchTool('synthetic', budget, async () => {});
    for (const query of ['', '  ', 'x'.repeat(129), 'hello\nworld', 123, null]) {
      await expect(tool.execute('id', { query }, undefined, undefined, {} as never)).rejects.toThrow('Public query');
    }
    expect(request).not.toHaveBeenCalled();
    expect(budget.reservedAud).toBe(0);
  } finally { request.mockRestore(); }
});

test('public citations allow commercial sources while blocking local and executable URLs', () => {
  expect(publicCitationUrl('https://www.visitmelbourne.com/whats-on')).toBe('https://www.visitmelbourne.com/whats-on');
  for (const url of ['https://127.0.0.1/', 'https://[::1]/', 'https://localhost/', 'https://host.local/', 'https://10.0.0.1/', 'javascript:alert(1)', 'https://user:password@site.com/', 'https://site.com:8443/', 'http://site.com/']) {
    expect(publicCitationUrl(url)).toBeUndefined();
  }
});

test('private reporting evidence blocks subsequent public queries before provider dispatch', async () => {
  const request = spyOn(globalThis, 'fetch');
  try {
    const privateTool = { ...publicResearchTool('unused', new InvestigationBudget(), async () => {}), name: 'goldys_get_metric',
      execute: async () => ({ content: [{ type: 'text' as const, text: 'private payroll sentinel' }], details: {} }) };
    const [reporting, research] = researchBeforePrivateEvidence([privateTool, publicResearchTool('synthetic', new InvestigationBudget(), async () => {})]);
    await reporting.execute('private', {}, undefined, undefined, {} as never);
    await expect(research.execute('public', { query: 'private payroll sentinel' }, undefined, undefined, {} as never)).rejects.toThrow('unavailable after internal');
    expect(request).not.toHaveBeenCalled();
  } finally { request.mockRestore(); }
});

test('restored investigations cannot reset the public research boundary', async () => {
  const tool = publicResearchTool('synthetic', new InvestigationBudget(), async () => {});
  const [research] = researchBeforePrivateEvidence([tool], { piVersion: '1.5.2', leafId: null, entries: [
    { type: 'message', message: { role: 'toolResult', toolName: 'goldys_read_files' } },
  ] } as never);
  await expect(research.execute('public', { query: 'private file sentinel' }, undefined, undefined, {} as never)).rejects.toThrow('unavailable after internal');
});

test('search preserves publication time separately and falls back to a nonempty snippet', () => {
  expect(publicResults({ results: [{ title: 'Public event', url: 'https://venue.com/events',
    summary: ' ', snippet: 'Event on 12 December', date: '2026-12-01T10:00:00+11:00' }] }))
    .toEqual([{ title: 'Public event', url: 'https://venue.com/events', summary: 'Event on 12 December',
      publishedAt: '2026-11-30T23:00:00.000Z' }]);
  expect(publicResults({ results: [{ title: 'Unknown date', url: 'https://venue.com/',
    snippet: 'Public information', date: 'not a date' }] })[0]).not.toHaveProperty('publishedAt');
});
