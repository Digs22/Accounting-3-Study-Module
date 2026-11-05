"""Factor Tables viewer test (Playwright + installed Chrome; needs PyMuPDF for the PDF reference).
Run: <python with playwright + fitz> tests/factor-tables.browser.py http://127.0.0.1:8832
Checks: every rendered cell (840) equals the posted PDF, read here independently from word positions (not via
tools/build_factor_tables.py); the coordinator's distinctive cells; neutral default; hover/tap highlight; Esc, backdrop
and Close (focus returns); the button on every factor question type and not on others (practice, mixed, diagnostic,
Mastery Lab, timed exam, journal lease, Watch MC + Solve, Formula Sheet); typed answers, timer, localStorage and Watch
pause/play unchanged by opening/closing; 1280 and 390 px layout (sticky headers, inner scroll, no page overflow)."""
import sys, pathlib, re, fitz
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8832'
ROOT = pathlib.Path(__file__).resolve().parent.parent
FRAMES = ROOT / 'tests/frames'; FRAMES.mkdir(exist_ok=True)
passed, failed = 0, []
def ok(name, cond, info=''):
    global passed
    if cond: passed += 1
    else: failed.append(f'{name} {info}')

# ---- reference: group PDF words into lines by y, independent of the build script ----
ORDER = ['FV', 'PV', 'FVA', 'PVA']; TITLE = {'Future Value of a Lump-Sum': 'FV', 'Present Value of a Lump-Sum': 'PV', 'Future Value of an Annuity': 'FVA', 'Present Value of an Annuity': 'PVA'}
ref, cur = {}, None
for page in fitz.open(ROOT / 'sources/files/90117556__tvm_table_factors.pdf'):
    lines = {}
    for w in page.get_text('words'): lines.setdefault(round(w[1]), []).append(w)
    for y in sorted(lines):
        words = [w[4] for w in sorted(lines[y], key=lambda w: w[0])]; s = ' '.join(words)
        if s in TITLE: cur = TITLE[s]; ref[cur] = {'head': None, 'rows': []}
        elif cur and words[0] == 'Periods': ref[cur]['head'] = words
        elif cur and len(words) == 11 and all(re.fullmatch(r'[\d.]+', x) for x in words): ref[cur]['rows'].append(words)
SPOT = {('FVA', '8', '½%'): '8.14', ('FVA', '9', '½%'): '9.1821', ('FVA', '7', '8%'): '8.925', ('FVA', '18', '5%'): '28.150', ('PVA', '12', '20%'): '4.400', ('FV', '15', '20%'): '15.407'}
RATES = ['½%', '3%', '5%', '6%', '8%', '9%', '10%', '12%', '15%', '20%']
for k, row in {'FV': '1.348 5.891 18.679 32.987 101.257 176.031 304.482 897.597 4383.99 56347.5', 'FVA': '69.770 163.053 353.584 533.128 1253.21 1944.79 3034.82 7471.64 29219.9 281732', 'PV': '0.741 0.169 0.053 0.030 0.009 0.005 0.003 0.001 0.001 0.001', 'PVA': '51.725 27.675 18.929 16.161 12.376 11.048 9.967 8.324 6.665 4.999'}.items():
    for r, v in zip(RATES, row.split()): SPOT[(k, '60', r)] = v
ok('PDF reference parsed', list(ref) == ORDER and all(len(ref[k]['rows']) == 21 for k in ORDER), {k: len(v['rows']) for k, v in ref.items()})
for (k, n, r), v in SPOT.items():
    row = next((x for x in ref[k]['rows'] if x[0] == n), None)
    ok(f'Diego upload cell {k} n={n} {r} matches Mac PDF', row and row[1 + RATES.index(r)] == v, (row, v))

FACTOR_SKILLS = {'tvm_lump', 'tvm_solve', 'tvm_annuity', 'tvm_payment', 'tvm_compare', 'debt_lease'}
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 1280, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'fonts.g' not in m.text else None)
    pg.goto(BASE + '/index.html'); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(300)
    go = lambda h: (pg.evaluate(f"location.hash = '#/{h}'"), pg.wait_for_timeout(150))
    has_btn = lambda sel='#view': pg.locator(f'{sel} [data-ft]').count() > 0
    store = lambda: pg.evaluate("JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)]))")

    # ---- Formula Sheet button, cells, default, highlight, close paths ----
    go('formulas'); ok('Formula Sheet has exactly one button (TVM section)', pg.locator('#view [data-ft]').count() == 1)
    ok('Formula Sheet button sits under the TVM heading', pg.evaluate("(() => { const b = document.querySelector('#view [data-ft]'); let h = b.closest('.row').previousElementSibling; return h && h.tagName === 'H2' && /Time Value/.test(h.textContent); })()"))
    pg.click('#view [data-ft]'); pg.wait_for_selector('.ftbox')
    d = pg.evaluate("({tab: document.querySelector('.ftbox [aria-selected=true]').dataset.k, hi: document.querySelectorAll('.ft-hi,.ft-x').length, st: document.querySelector('.ft-scroll').scrollTop, sl: document.querySelector('.ft-scroll').scrollLeft, focus: document.activeElement.hasAttribute('data-ft-close'), tabs: [...document.querySelectorAll('.ftbox [role=tab]')].map(t => t.textContent)})")
    ok('opens on first tab, nothing highlighted, scrolled to start, focus on Close', d['tab'] == 'FV' and d['hi'] == 0 and d['st'] == 0 and d['sl'] == 0 and d['focus'], d)
    ok('four tabs named as specified', d['tabs'] == ['FV of $1', 'PV of $1', 'FV ordinary annuity', 'PV ordinary annuity'], d['tabs'])
    total = 0
    for i, k in enumerate(ORDER):
        pg.locator('.ftbox [role=tab]').nth(i).click()
        got = pg.evaluate("(() => { const t = document.querySelector('.ft-table'); return { k: t.dataset.table, head: [...t.querySelectorAll('thead th')].map(x => x.textContent), rows: [...t.querySelectorAll('tbody tr')].map(r => [...r.children].map(x => x.textContent)) }; })()")
        ok(f'{k} tab shows {k}', got['k'] == k); ok(f'{k} header = PDF', got['head'] == ref[k]['head'], (got['head'], ref[k]['head']))
        bad = [(r[0], j, r[j], s[j]) for r, s in zip(got['rows'], ref[k]['rows']) for j in range(11) if r[j] != s[j]]
        n = sum(len(r) - 1 for r in got['rows']); total += n
        ok(f'{k}: all {n} cells equal the PDF exactly', len(got['rows']) == 21 and n == 210 and not bad, bad[:5])
    ok('840 cells checked', total == 840, total)
    cell = pg.locator('.ft-table tbody tr').nth(4).locator('td').nth(4); cell.hover()
    h = pg.evaluate("({hi: document.querySelectorAll('.ft-hi').length, x: document.querySelectorAll('.ft-x').length, bg: getComputedStyle(document.querySelector('.ft-x')).backgroundColor, gold: getComputedStyle(document.querySelector('.formula.gold') || document.querySelector('.fcell .f')).backgroundColor})")
    ok('hover highlights its row + column (gold, same as formula highlight)', h['hi'] == 11 + 22 - 1 and h['x'] == 1 and h['bg'] == h['gold'], h)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(50)
    ok('Esc closes, focus back on trigger', pg.locator('.ftwrap').count() == 0 and pg.evaluate("document.activeElement.hasAttribute('data-ft')"))
    pg.click('#view [data-ft]'); pg.mouse.click(5, 5); pg.wait_for_timeout(50)
    ok('backdrop click closes', pg.locator('.ftwrap').count() == 0 and pg.evaluate("document.activeElement.hasAttribute('data-ft')"))
    pg.click('#view [data-ft]'); pg.locator('.ftbox [role=tab]').nth(3).click(); pg.click('[data-ft-close]')
    pg.click('#view [data-ft]'); ok('reopens on the neutral default (first tab, no highlight)', pg.evaluate("document.querySelector('.ftbox [aria-selected=true]').dataset.k === 'FV' && !document.querySelector('.ft-hi')"))
    pg.click('[data-ft-close]'); ok('Close button closes', pg.locator('.ftwrap').count() == 0)

    # ---- presence by question type (practice, fill-in and MC, all levels) ----
    skills = pg.evaluate('Object.keys(ENGINE.SKILLS)'); miss = []
    for sk in skills:
        for lv in [1, 2, 3]:
            for fm in ['num', 'mc']:
                pg.evaluate(f"window.__pr = {{ skill: '{sk}', level: {lv}, fmt: '{fm}', hints: true }}"); go(f'practice/{sk}')
                if has_btn('#qhost') != (sk in FACTOR_SKILLS): miss.append((sk, lv, fm))
    ok('practice: button on every factor skill, none elsewhere (all skills x levels x formats)', not miss, miss)
    # typed answer + storage survive open/close
    pg.evaluate("window.__pr = { skill: 'tvm_annuity', level: 2, fmt: 'num', hints: true }"); go('practice/tvm_annuity')
    pg.fill('#ans', '12345'); seed = pg.evaluate('__q.seed'); s0 = store()
    pg.click('#qhost [data-ft]'); pg.keyboard.press('Space'); pg.keyboard.press('Enter'); pg.keyboard.press('Escape')
    ok('practice: typed answer, question and storage unchanged', pg.input_value('#ans') == '12345' and pg.evaluate('__q.seed') == seed and store() == s0 and pg.locator('#fb .fb').count() == 0)
    go('mixed'); mm = []
    for _ in range(40):
        sk = pg.evaluate('__q.skill')
        if has_btn('#qhost') != (sk in FACTOR_SKILLS): mm.append(sk)
        pg.click('#giveup'); pg.click('#next'); pg.wait_for_timeout(30)
    ok('mixed practice: button iff factor question (40 questions)', not mm, mm)
    # diagnostic: all 20
    go('diagnostic'); pg.click('#go'); dm, seen = [], set()
    for i in range(20):
        sk = pg.evaluate('__q.skill'); seen.add(sk)
        if has_btn('#qhost') != (sk in FACTOR_SKILLS): dm.append(sk)
        pg.click('#giveup'); pg.click('#next'); pg.wait_for_timeout(40)
    ok('diagnostic: button iff factor question (all 20)', not dm and FACTOR_SKILLS & seen, (dm, seen))
    # Mastery Lab: worked example and guided/independent stages, factor + non-factor skills
    lm = []
    for sk in ['tvm_lump', 'tvm_payment', 'debt_lease', 'ppe_methods', 'eq_ratios', 'debt_amort']:
        for stage in [1, 2, 3, 4, 5]:
            pg.evaluate(f"window.__lab = {{ skill: '{sk}', stage: {stage}, retrieval: [], count: 1, misses: 0 }}"); go('report'); go('lab')
            if has_btn('#labhost') != (sk in FACTOR_SKILLS): lm.append((sk, stage))
    ok('Mastery Lab: button iff factor skill (stages 1-5)', not lm, lm)
    # journal: lease inception has it, other entries don't
    go('journal/builder'); pg.select_option('#u', 'DEBT'); pg.select_option('#lv', '5'); jm, lease = [], 0
    for _ in range(60):
        k = pg.evaluate('__je.key'); lease += k == 'lease_start'
        if has_btn('#ws') != (k == 'lease_start'): jm.append(k)
        pg.evaluate("document.querySelector('#lv').dispatchEvent(new Event('change'))"); pg.wait_for_timeout(20)
    ok('journal: button on lease inception only', not jm and lease > 0, (jm, lease))

    # ---- timed exam: presence on every question, timer keeps running, answers + storage unchanged ----
    go('exam'); pg.click('#gen'); pg.wait_for_timeout(200)
    qs = pg.evaluate('APP.S.examRun.qs.map(q => q.skill)'); xm = []
    for i, sk in enumerate(qs):
        pg.click(f'[data-go="{i}"]'); pg.wait_for_timeout(15)
        if has_btn() != (sk in FACTOR_SKILLS): xm.append((i, sk))
    ok(f'timed exam: button iff factor question (all {len(qs)})', not xm and any(s in FACTOR_SKILLS for s in qs), xm)
    fi = next(i for i, q in enumerate(pg.evaluate('APP.S.examRun.qs.map(q => [q.skill, q.type])')) if q[0] in FACTOR_SKILLS and q[1] == 'num') if any(q[0] in FACTOR_SKILLS and q[1] == 'num' for q in pg.evaluate('APP.S.examRun.qs.map(q => [q.skill, q.type])')) else None
    mi = next(i for i, sk in enumerate(qs) if sk in FACTOR_SKILLS)
    pg.click(f'[data-go="{mi}"]')
    if pg.locator('#view .choice').count(): pg.locator('#view .choice').nth(2).click()
    else: pg.fill('#ans', '4321')
    if fi is not None: pg.click(f'[data-go="{fi}"]'); pg.fill('#ans', '98765')
    start, t0, s0 = pg.evaluate('APP.S.examRun.start'), pg.inner_text('#tm'), store()
    pg.click('#view [data-ft]'); pg.wait_for_timeout(2300); t1 = pg.inner_text('#tm')
    pg.keyboard.press('Escape')
    ok('timed exam: timer keeps running while the viewer is open', t1 != t0 and pg.evaluate('APP.S.examRun.start') == start, (t0, t1))
    ok('timed exam: typed answer and saved answers unchanged', (fi is None or pg.input_value('#ans') == '98765') and store() == s0)
    pg.evaluate("APP.S.examRun = null; APP.save()")

    # ---- Watch: MC + Solve checkpoints; play/pause state unchanged ----
    FT_MC = {'tvm-pv', 'tvm-n', 'tvm-due', 'tvm-pmt'}  # MC checkpoints that need a factor (others give the PV or are concepts)
    FT_SOLVE = {'tvm-s1', 'tvm-s2', 'tvm-s3', 'tvm-s4', 'tvm-s5', 'debt-s3'}  # Solve It Yourself on TVM skills + the lease
    wm, nck = [], 0
    for u in ['TVM', 'DEBT', 'PPE', 'EQ']:
        pg.goto(BASE + f'/index.html#/watch/{u}'); pg.wait_for_selector('#vcan'); pg.wait_for_timeout(300)
        for c in pg.evaluate('WATCH_TEST.cps()'):
            pg.evaluate(f"(() => {{ const r = document.querySelector('#vSeek'); r.value = Math.floor(({c['t']} - 0.6) / WATCH_TEST.state().total * 1000); r.dispatchEvent(new Event('input')); }})()")
            pg.click('#vPlay'); pg.wait_for_selector('#ckpt', timeout=6000); nck += 1
            have, want = pg.locator('#ckpt [data-ft]').count() > 0, c['id'] in (FT_MC if c['k'] == 'mc' else FT_SOLVE)
            if have != want: wm.append((u, c['id']))
            if c['id'] == 'tvm-pv':  # open/close keeps the checkpoint open and the video paused; Space inside the viewer doesn't play
                pg.locator('#ckpt .choice').nth(1).click(); s0 = pg.evaluate('WATCH_TEST.state()')
                pg.click('#ckpt [data-ft]'); pg.keyboard.press('Space'); pg.wait_for_timeout(400); s1 = pg.evaluate('WATCH_TEST.state()'); pg.keyboard.press('Escape')
                ok('Watch: checkpoint stays open + paused with the viewer open, Space ignored, selection kept', not s1['playing'] and s1['aPaused'] and s1['open'] == s0['open'] and abs(s1['T'] - s0['T']) < 0.01 and pg.locator('#ckpt .choice.sel').count() == 1, (s0, s1))
            pg.goto(BASE + f'/index.html#/watch/{u}'); pg.wait_for_selector('#vcan'); pg.wait_for_timeout(250)
    ok(f'Watch: checked {nck} checkpoints', nck >= 50, nck)
    ok('Watch: button on factor checkpoints only (all MC + Solve, 4 videos)', not wm, wm)
    # viewer opened while the video plays leaves it playing
    pg.goto(BASE + '/index.html#/watch/TVM'); pg.wait_for_selector('#vcan'); pg.wait_for_timeout(300); pg.click('#vPlay'); pg.wait_for_timeout(800)
    a = pg.evaluate('WATCH_TEST.state()'); pg.evaluate('FT.open()'); pg.keyboard.press('Space'); pg.wait_for_timeout(900); bst = pg.evaluate('WATCH_TEST.state()'); pg.keyboard.press('Escape'); pg.wait_for_timeout(300); c2 = pg.evaluate('WATCH_TEST.state()')
    ok('Watch: playing video keeps playing through open/Space/close', a['playing'] and bst['playing'] and c2['playing'] and c2['T'] > a['T'] + 1, (a, bst, c2))
    pg.click('#vPlay')

    # ---- layout at 1280 and 390 ----
    for w, hgt in [(1280, 720), (390, 844)]:
        pg.set_viewport_size({'width': w, 'height': hgt}); go('formulas'); pg.wait_for_timeout(100)
        pg.click('#view [data-ft]'); pg.locator('.ftbox [role=tab]').nth(2).click()
        pg.screenshot(path=str(FRAMES / f'factor-tables-{w}.png'))
        pg.evaluate("(() => { const s = document.querySelector('.ft-scroll'); s.scrollTop = 300; s.scrollLeft = 400; })()"); pg.wait_for_timeout(80)
        m = pg.evaluate("""(() => { const s = document.querySelector('.ft-scroll'), sr = s.getBoundingClientRect(), th = document.querySelector('.ft-table thead th:nth-child(5)').getBoundingClientRect(), rh = document.querySelector('.ft-table tbody tr:nth-child(12) th').getBoundingClientRect(), box = document.querySelector('.ftbox').getBoundingClientRect();
          return { pageOverflow: document.documentElement.scrollWidth > innerWidth, boxFits: box.left >= 0 && box.right <= innerWidth + 0.5 && box.bottom <= innerHeight + 0.5, innerScrollsX: s.scrollWidth > s.clientWidth, scrolledX: s.scrollLeft > 0, headStuck: Math.abs(th.top - sr.top) < 3, rowStuck: Math.abs(rh.left - sr.left) < 3 }; })()""")
        pg.screenshot(path=str(FRAMES / f'factor-tables-{w}-scrolled.png'))
        ok(f'{w}px: no page overflow, dialog fits, sticky header row + period column', not m['pageOverflow'] and m['boxFits'] and m['headStuck'] and m['rowStuck'], m)
        if w == 390: ok('390px: table scrolls horizontally inside the dialog', m['innerScrollsX'] and m['scrolledX'], m)
        pg.locator('.ft-table tbody tr').nth(3).locator('td').nth(1).click()
        ok(f'{w}px: tap highlights row + column', pg.locator('.ft-x').count() == 1 and pg.locator('.ft-hi').count() == 32)
        pg.keyboard.press('Escape')
    ok('no console errors', not errs, errs[:5])
    b.close()
print(f'factor-tables browser: {passed}/{passed + len(failed)}')
for f in failed: print('FAIL', f)
sys.exit(1 if failed else 0)
