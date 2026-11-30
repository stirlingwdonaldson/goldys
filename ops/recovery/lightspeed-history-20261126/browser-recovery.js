// Run on https://platform.swd.sh in an authenticated owner browser session.
// Select the thirteen ORIGINAL sale-line CSVs. Credentials never leave the browser.
(async () => {
  if (location.origin !== 'https://platform.swd.sh') throw new Error('Open Goldys first');
  const input = document.createElement('input');
  input.type = 'file'; input.multiple = true; input.accept = '.csv';
  input.style.cssText = 'position:fixed;top:20px;left:20px;z-index:2147483647;background:white;padding:20px;color:black';
  document.body.append(input);
  const files = await new Promise(resolve => input.addEventListener('change', () => resolve([...input.files]), {once:true}));
  input.remove();
  if (files.length !== 13) throw new Error('Select exactly twelve monthly 2025 exports and the 2023-12-31 export');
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
  const byHash = new Map(expected.map(f => [f.sha256, f]));
  const selected = [];
  for (const file of files) {
    const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))].map(b => b.toString(16).padStart(2,'0')).join('');
    const entry = byHash.get(digest);
    if (!entry) throw new Error('Unapproved or duplicate original file: ' + file.name);
    byHash.delete(digest); selected.push({file, entry});
  }
  selected.sort((a,b) => a.entry.file.localeCompare(b.entry.file));
  async function post(action, file, mode, sha) {
    const token = document.cookie.split('; ').find(v => v.startsWith('XSRF-TOKEN='));
    if (!token) throw new Error('Sign in and refresh Goldys; do not export credentials');
    const body = new FormData(); body.append('file', file); body.append('mode', mode);
    if (sha) body.append('approvedPreviewSha256', sha);
    const response = await fetch('/api/connectors/lightspeed/historical-repair/manifest-' + action, {
      method:'POST', credentials:'same-origin', headers:{'X-XSRF-TOKEN':decodeURIComponent(token.slice(11))}, body
    });
    if (!response.ok) throw new Error(action + ' HTTP ' + response.status + '; stop and obtain a fresh preview before resuming');
    return response.json();
  }
  function check(preview, entry, mode) {
    const p = preview.plan;
    if (p.exportSha256 !== entry.sha256 || p.rows !== entry.rows || p.mode !== mode || p.policy !== 'goldys-history-20261126-v1')
      throw new Error('Preview differs from reviewed manifest');
  }
  const evidence = [];
  // Inspect every file before the first mutation, so any unresolved conflict stops the whole run.
  for (const {file,entry} of selected) {
    const preview = await post('preview',file,'MISSING'); check(preview,entry,'MISSING');
    evidence.push({file:entry.file,initial:preview});
  }
  window.goldysHistoryRecoveryEvidence = evidence;
  console.table(evidence.map(e => ({file:e.file,missing:e.initial.plan.pending,retained:e.initial.plan.retained,corrections:e.initial.plan.financialCorrections})));
  for (const mode of ['MISSING','CORRECTIONS']) {
    for (const {file,entry} of selected) {
      for (;;) {
        const preview = await post('preview',file,mode); check(preview,entry,mode);
        const result = await post('apply',file,mode,preview.sha256);
        evidence.push({file:entry.file,mode,result});
        console.log(entry.file,mode,{inserted:result.inserted,corrected:result.corrected,remaining:result.remaining,complete:result.complete});
        if (result.failure) throw new Error(result.failure);
        if (result.complete) break;
        if (result.inserted + result.corrected === 0) throw new Error('No progress; stop');
      }
      const retry = await post('preview',file,mode); check(retry,entry,mode);
      if (retry.plan.pending !== 0) throw new Error('Verification found pending work');
      const result = await post('apply',file,mode,retry.sha256);
      if (result.inserted || result.corrected || !result.complete || result.failure) throw new Error('Retry was not empty');
      evidence.push({file:entry.file,mode,retry:result});
    }
  }
  const blob = new Blob([JSON.stringify(evidence,null,2)],{type:'application/json'});
  const link = document.createElement('a'); link.href=URL.createObjectURL(blob);
  link.download='goldys-history-recovery-results.json'; link.click();
  console.log('Application recovery and retries completed. Independent database/provenance/projection verification is still required.');
  return evidence;
})();
