(async () => {
  if (location.origin !== 'https://platform.swd.sh') throw new Error('Use the signed-in Goldy’s page');
  const checks = [
    ['/api/inventory/summary?from=2026-12-01&to=2026-12-07', b => ({
      from: b.from, to: b.to, purchases: b.purchases, wastage: b.wastage,
      foodCostPercent: b.foodCostPercent, notices: b.notices
    })],
    ['/api/reports/weekly?from=2026-11-30&weeks=1', b => ({
      from: b.from, to: b.to, generatedAt: b.generatedAt, timezone: b.timezone,
      weeks: b.weeks?.map(w => ({start: w.start, end: w.end,
        rows: w.rows?.map(r => ({id: r.id, total: r.total, status: r.status, notes: r.notes}))}))
    })],
    ['/api/reports/actual-observations?from=2026-12-01&to=2026-12-07', b => ({
      definitionId: b.definitionId, definitionVersion: b.definitionVersion,
      status: b.status, from: b.from, to: b.to, timezone: b.timezone,
      generatedAt: b.generatedAt, notices: b.notices,
      rows: b.rows?.map(r => ({label: r.label, unit: r.unit, total: r.total}))
    })]
  ];
  for (const [path, select] of checks) {
    const r = await fetch(path, {credentials: 'same-origin', redirect: 'error', signal: AbortSignal.timeout(60000)});
    if (!r.ok) { console.log(JSON.stringify({path, http: r.status})); break; }
    console.log(JSON.stringify({path, http: r.status, result: select(await r.json())}));
  }
})();
