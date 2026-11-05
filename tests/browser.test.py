"""Browser smoke test (installed Google Chrome via Playwright).
Run: python tests/browser.test.py http://localhost:8833
Checks every route renders without console errors or NaN/undefined text, the storage key is acct2200-exam3-v1 only,
practice grading, a full correct T-account answer at every level, the 43-question exam, Teach It Back auto-check, and
phone-width layout."""
import sys, json
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8833'
ROUTES = ['', 'guide', 'guide/PPE', 'guide/DEBT', 'guide/EQ', 'formulas', 'formulas/onepage', 'flashcards', 'diagnostic', 'lab', 'practice', 'mixed', 'teach', 'exam', 'journal', 'journal/builder', 'journal/accounts', 'journal/dc', 'journal/adaptive', 'journal/challenge', 'journal/tacct/1', 'journal/tacct/2', 'journal/tacct/3', 'journal/tacct/4', 'report', 'mistakes', 'sources', 'watch']
passed, failed = 0, []
def ok(name, cond, info=''):
    global passed
    if cond: passed += 1
    else: failed.append(f'{name} {info}')

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True)
    pg = b.new_page(viewport={'width': 1280, 'height': 900})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'fonts.g' not in m.text else None)
    pg.goto(BASE + '/index.html'); pg.wait_for_timeout(500)
    for r in ROUTES:
        pg.evaluate(f"location.hash = '#/{r}'"); pg.wait_for_timeout(120)
        t = pg.inner_text('#view')
        ok(f'route {r} renders', len(t) > 80, len(t)); ok(f'route {r} clean text', 'undefined' not in t and 'NaN' not in t)
    # practice: answer correctly via the current question
    for sk in ['tvm_annuity', 'ppe_methods', 'debt_lease', 'eq_treasury', 'tvm_concepts']:
        pg.evaluate(f"location.hash = '#/practice/{sk}'"); pg.wait_for_timeout(150)
        q = pg.evaluate("({type: __q.type, answer: __q.answer, correct: __q.correct})")
        if q['type'] == 'mc': pg.click(f'.choice[data-i="{q["correct"]}"]')
        else: pg.fill('#ans', str(q['answer']))
        pg.click('#check'); pg.wait_for_timeout(100)
        ok(f'practice {sk} graded correct', 'Correct.' in pg.inner_text('#fb'))
    # T-account lab: fill every field with the key at each level
    for lv in [1, 2, 3, 4]:
        pg.evaluate(f"location.hash = '#/journal/tacct/{lv}'"); pg.wait_for_timeout(150)
        fields = pg.evaluate("__ta.p.fields.map(f => [f.key, f.kind, f.answer])")
        for k, kind, ans in fields:
            sel = f'[data-k="{k}"]'
            if kind in ('side', 'type', 'effect'): pg.select_option(sel, str(ans))
            elif kind == 'acct': pg.fill(sel, pg.evaluate(f"JE_CORE.name('{ans}')"))
            else: pg.fill(sel, str(ans))
        pg.click('#tchk'); pg.wait_for_timeout(100)
        fb = pg.inner_text('#tfb'); ok(f'tacct L{lv} all right', f'{len(fields)}/{len(fields)} parts right' in fb, fb[:80])
        # and a wrong answer is tagged
        pg.click('#tnew'); pg.wait_for_timeout(100)
        k0 = pg.evaluate("__ta.p.fields.find(f => f.kind === 'amount' || f.kind === 'side').key")
        kind0 = pg.evaluate(f"__ta.p.fields.find(f => f.key === '{k0}').kind")
        if kind0 == 'side': pg.select_option(f'[data-k="{k0}"]', pg.evaluate(f"__ta.p.fields.find(f => f.key === '{k0}').answer === 'D' ? 'C' : 'D'"))
        else: pg.fill(f'[data-k="{k0}"]', '1')
        pg.click('#tchk'); pg.wait_for_timeout(100)
        ok(f'tacct L{lv} mistake logged', pg.evaluate("APP.S.mistakes.some(m => m.skill === 'je_tacct' && /^ta-/.test(m.tag))"))
    # live T-account preview and adaptive mode
    pg.evaluate("location.hash = '#/journal/tacct/2'"); pg.wait_for_timeout(150)
    f0 = pg.evaluate("__ta.p.fields.filter(f => /^ev0/.test(f.key)).map(f => [f.key, f.answer])")
    for k, ans in f0:
        if k.endswith('s'): pg.select_option(f'[data-k="{k}"]', ans)
        else: pg.fill(f'[data-k="{k}"]', str(ans))
    ok('live T-account shows posting', pg.evaluate("document.querySelector('#tlive').innerText.includes(__ta.p.events[0].text)"))
    ok('T-account ending row has a rule', pg.evaluate("(() => { location.hash; const h = window.TACCT.html({name:'X', normal:'C', beg:5, entries:[{side:'C',label:'a',amt:2}]}); const d = document.createElement('div'); d.innerHTML = h; document.body.appendChild(d); const td = d.querySelector('tr.tend td'); const w = getComputedStyle(td).borderTopWidth; d.remove(); return parseFloat(w) >= 2; })()"))
    pg.evaluate("location.hash = '#/journal/tacct/adaptive'"); pg.wait_for_timeout(150)
    ok('adaptive mode explains its target', 'Targeting' in pg.inner_text('#view') or 'weakest level' in pg.inner_text('#view'))
    # persistence: reload and the T-account attempts are still there
    n_before = pg.evaluate("APP.S.attempts.filter(a => a.skill === 'je_tacct').length")
    pg.reload(); pg.wait_for_timeout(400)
    ok('progress persists after reload', pg.evaluate("APP.S.attempts.filter(a => a.skill === 'je_tacct').length") == n_before and n_before >= 8, n_before)
    pg.evaluate("location.hash = '#/mistakes'"); pg.wait_for_timeout(150)
    ok('mistake notebook shows T-account mistakes', 'T-account' in pg.inner_text('#view') or 'T-Account' in pg.inner_text('#view'))
    pg.evaluate("location.hash = '#/'"); pg.wait_for_timeout(150)
    ok('dashboard shows T-account skill', 'T-account posting' in pg.inner_text('#view'))
    # exam: 43 questions, 36 MC first
    pg.evaluate("location.hash = '#/exam'"); pg.wait_for_timeout(150); pg.click('#gen'); pg.wait_for_timeout(300)
    ex = pg.evaluate("({n: APP.S.examRun.qs.length, mc: APP.S.examRun.qs.filter(q => q.type === 'mc').length})")
    ok('exam 43 questions', ex['n'] == 43, ex); ok('exam 36 MC', ex['mc'] == 36, ex)
    pg.click('#abandon'); pg.wait_for_timeout(100); pg.click('[data-yes]'); pg.wait_for_timeout(100)
    # teach it back auto-check
    pg.evaluate("location.hash = '#/teach/1'"); pg.wait_for_timeout(150)
    pg.fill('#tx', 'An ordinary annuity has payments at the end of each period; an annuity due has payments at the beginning. The table is for ordinary annuities, so multiply by (1 + i).')
    pg.click('#auto'); pg.wait_for_timeout(100); ok('teach auto-check', 'key ideas found' in pg.inner_text('#kp'))
    # storage key isolation
    keys = pg.evaluate("Object.keys(localStorage)")
    ok('storage key exam3 only', 'acct2200-exam3-v1' in keys and 'acct2200-exam2-v1' not in keys, keys)
    # phone width: no horizontal overflow on main pages
    pg.set_viewport_size({'width': 390, 'height': 800})
    for r in ['', 'guide', 'formulas', 'journal/tacct/4', 'practice']:
        pg.evaluate(f"location.hash = '#/{r}'"); pg.wait_for_timeout(150)
        w = pg.evaluate("document.documentElement.scrollWidth"); ok(f'phone {r} no overflow', w <= 392, w)
    ok('no console errors', not errs, errs[:5])
    b.close()

print(f'{passed} passed, {len(failed)} failed')
for f in failed: print('FAIL', f)
sys.exit(1 if failed else 0)
