"""Bounded local demo acceptance; all API requests are intercepted, never production."""
from datetime import datetime, timezone
from pathlib import Path
import json, csv, io, re
from playwright.sync_api import sync_playwright, expect

ROOT = 'http://127.0.0.1:3119'
OUT = Path('/tmp/goldys-ranking-browser-evidence')
OUT.mkdir(exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context(viewport={'width':1440,'height':1100}, accept_downloads=True,
                                  timezone_id='Australia/Melbourne')
    page = context.new_page()
    page.clock.install(time=datetime(2026,12,2,2,0,tzinfo=timezone.utc))
    page.add_init_script("localStorage.setItem('goldys-demo-mode','true'); localStorage.setItem('goldys-show-incomplete-notices','true')")
    def route(request):
        url = request.request.url
        if '/api/' in url:
            profile = {'displayName':'Fixture Owner','department':'ALL','seniority':'OWNER'}
            request.fulfill(json=profile if url.split('?')[0].endswith('/api/me') else [])
        elif not url.startswith(ROOT):
            request.abort()
        else:
            request.continue_()
    page.route('**/*',route)
    errors=[]
    page.on('pageerror',lambda error: errors.append(str(error)))
    page.goto(ROOT+'/dashboard')
    page.wait_for_load_state('networkidle')
    summary=page.locator('summary').filter(has_text='Explore historical products by source')
    expect(summary).to_be_visible()
    summary.focus(); page.keyboard.press('Enter')
    expect(page.get_by_role('cell',name=re.compile('^No sauce '))).to_be_visible()
    explorer=page.locator('details[open]')
    expect(explorer.get_by_role('cell',name=re.compile('^Unknown amount '))).to_be_visible()
    expect(explorer.get_by_text('—',exact=True)).to_have_count(2)
    expect(explorer.get_by_text('Gross revenue',exact=True)).to_be_visible()
    expect(explorer.get_by_role('cell',name=re.compile('^No sauce '))).to_be_visible()
    explorer.screenshot(path=str(OUT/'ranking-desktop-gross.png'))
    # Inspect supporting qualifications via the shared accessible information control.
    note=explorer.get_by_role('button',name='LIGHTSPEED product rankings: source notes',exact=True)
    note.focus(); page.keyboard.press('Enter')
    expect(page.get_by_text('Full-period coverage is unverified; partial history can change rank. An absent product is not zero sales. Signed returns and modifiers remain included separately.',exact=True)).to_be_visible()
    page.keyboard.press('Escape')
    # Units are a separate accessible radio group; selecting it changes deterministic row order.
    units=explorer.get_by_role('radio',name='Signed units',exact=True)
    units.focus(); page.keyboard.press('Space')
    table=explorer.get_by_role('table')
    expect(table.get_by_role('row').nth(1)).to_contain_text('No sauce')
    expected_rows=table.inner_text()
    source=explorer.get_by_role('radio',name='Cooking the Books',exact=True)
    source.focus(); page.keyboard.press('Space')
    expect(explorer.get_by_text('CTB · Gross revenue',exact=False)).to_be_visible()
    explorer.get_by_role('radio',name='Lightspeed',exact=True).click()
    expect(table.get_by_role('row').nth(1)).to_contain_text('No sauce')
    assert table.inner_text()==expected_rows
    # Filter explicitly, use a single calendar day, and export all selected matching groups.
    explorer.get_by_role('radio',name='Cooking the Books',exact=True).click()
    explorer.get_by_label('Product name contains').fill('Return')
    explorer.get_by_role('button',name='Apply name filter',exact=True).click()
    expect(explorer.get_by_role('cell',name=re.compile('^Return '))).to_be_visible()
    explorer.get_by_role('button',name='Today',exact=True).click()
    expect(explorer.get_by_text('CTB · Net revenue',exact=False)).to_be_visible()
    expect(explorer.get_by_text('1 observed dates · 1 matching source groups',exact=False)).to_be_visible()
    with page.expect_download() as download_info:
        explorer.get_by_role('button',name='Export fresh full ranking',exact=True).click()
    download=download_info.value
    target=OUT/download.suggested_filename
    download.save_as(target)
    ranking_csv=target.read_text()
    assert 'CTB' in ranking_csv and 'NET_REVENUE' in ranking_csv and '2026-12-02' in ranking_csv
    assert 'Return' in ranking_csv and ',-2,-45.45,' in ranking_csv
    assert 'partial history can change rank' in ranking_csv
    assert len(ranking_csv.splitlines())==2
    assert 'Chicken schnitzel' not in ranking_csv
    explorer.screenshot(path=str(OUT/'ranking-desktop-filtered-net.png'))
    page.set_viewport_size({'width':390,'height':1000})
    explorer.screenshot(path=str(OUT/'ranking-mobile-filtered-net.png'))
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert table.evaluate('(table)=>{const box=table.parentElement; box.scrollLeft=box.scrollWidth; return box.scrollWidth>box.clientWidth && box.scrollLeft>0}')
    explorer.screenshot(path=str(OUT/'ranking-mobile-scrolled.png'))
    assert errors==[], errors
    # The actual-observation report is a separate exact-response snapshot, not a ranking export.
    page.set_viewport_size({'width':1440,'height':1100})
    page.goto(ROOT+'/weekly-report?actualFrom=2026-11-30&actualTo=2026-12-02')
    page.wait_for_load_state('networkidle')
    actual=page.get_by_role('region',name='Actual observations for any date range')
    expect(actual.get_by_text('DEMO · 2026-11-30 – 2026-12-02',exact=False)).to_be_visible()
    expect(actual.get_by_text('LIVE_QUALIFIED',exact=False)).to_be_visible()
    daily=actual.locator('summary').filter(has_text='Daily observations and source qualifications')
    daily.focus(); page.keyboard.press('Enter')
    expect(actual.get_by_role('cell',name='UNRESOLVED',exact=True)).to_have_count(5)
    expect(actual.get_by_role('cell',name='ZERO',exact=True)).to_have_count(5)
    expect(actual.get_by_role('cell',name='$0.00',exact=True)).to_have_count(5)
    expect(actual.get_by_role('cell',name='—',exact=True)).to_have_count(5)
    actual.screenshot(path=str(OUT/'actual-observations-desktop.png'))
    with page.expect_download() as actual_download_info:
        actual.get_by_role('button',name='Download selected observations CSV',exact=True).click()
    actual_download=actual_download_info.value
    actual_target=OUT/actual_download.suggested_filename
    actual_download.save_as(actual_target)
    records=list(csv.DictReader(io.StringIO(actual_target.read_text())))
    assert len(records)==20
    assert {row['From'] for row in records}=={'2026-11-30'}
    assert {row['To'] for row in records}=={'2026-12-02'}
    assert {row['Report status'] for row in records}=={'LIVE_QUALIFIED'}
    assert {row['Timezone'] for row in records}=={'Australia/Melbourne'}
    assert {row['Definition'] for row in records}=={'actual-observations'}
    assert len({row['Generated at'] for row in records})==1
    totals=[row for row in records if row['Grain']=='TOTAL']
    assert len(totals)==5 and sorted(float(row['Value']) for row in totals)==[11,22,33,44,55]
    assert len([row for row in records if row['Date']=='2026-11-30' and row['Grain']=='DAY' and row['Value']=='0' and row['Missing status']=='ZERO'])==5
    assert len([row for row in records if row['Date']=='2026-12-01' and row['Value']=='' and row['Missing status']=='UNRESOLVED'])==5
    assert all('source completeness is unverified' in row['Qualifications'] for row in records)
    assert all(json.loads(row['Provenance'])['trust']['state']=='CONFLICTED' for row in records)
    page.set_viewport_size({'width':390,'height':1000})
    actual.screenshot(path=str(OUT/'actual-observations-mobile.png'))
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert errors==[], errors
    assert actual.get_by_role('table').first.evaluate('(table)=>{const box=table.parentElement; box.scrollLeft=box.scrollWidth; return box.scrollWidth>box.clientWidth && box.scrollLeft>0}')
    actual.screenshot(path=str(OUT/'actual-observations-mobile-scrolled.png'))
    (OUT/'acceptance.json').write_text(json.dumps({'status':'passed','demoOnly':True,'date':'2026-12-02','screenshots':7,'rankingCsv':target.name,'actualCsv':actual_target.name,'actualCsvRecords':len(records),'documentOverflow':False,'internalTableScrollVerified':True,'pageErrors':errors},indent=2)+'\n')
    context.close(); browser.close()
