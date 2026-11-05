"""Targeted progress test (live URL): two independent browser profiles, refresh persistence,
Export -> Import into a fresh profile, Exam 2 key untouched. Saves are made through the real UI."""
import sys, json, tempfile, os
from playwright.sync_api import sync_playwright
U = sys.argv[1]; R = []
def ok(n, c, x=''): R.append((n, bool(c))); print('PASS' if c else 'FAIL', n, '' if c else x)
S = "JSON.parse(localStorage.getItem('acct2200-exam3-v1')||'{}')"
def answer_card(pg):
    if pg.locator('#qhost input[type=text], #qhost input:not([type])').count(): pg.locator('#qhost input[type=text], #qhost input:not([type])').first.fill('1')
    elif pg.locator('#qhost input[type=radio]').count(): pg.locator('#qhost input[type=radio]').first.check()
    else: pg.locator('#qhost .opt, #qhost [data-i]').first.click()
    if pg.get_by_role('button', name='Sure').count(): pg.get_by_role('button', name='Sure').first.click()
    pg.get_by_role('button', name='Check').first.click(); pg.wait_for_timeout(80)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True)
    A = b.new_context(accept_downloads=True); pa = A.new_page()
    pa.goto(U); pa.evaluate("localStorage.setItem('acct2200-exam2-v1', JSON.stringify({sentinel: 'exam2-untouched'}))")
    # diagnostic, all 20 through the UI
    pa.goto(U + '/#/diagnostic'); pa.wait_for_timeout(400)
    pa.get_by_role('button', name='Start').first.click(); pa.wait_for_timeout(200)
    for i in range(20):
        answer_card(pa); nxt = pa.get_by_role('button', name='See my report' if i == 19 else 'Next')
        nxt.first.click(); pa.wait_for_timeout(120)
    s = pa.evaluate(S); ok('diagnostic saved (20 results)', s.get('diag') and len(s['diag']['res']) == 20, s.get('diag'))
    # flashcards
    pa.goto(U + '/#/flashcards'); pa.wait_for_timeout(300); pa.click('#flip'); pa.click('#got'); pa.wait_for_timeout(100); pa.click('#flip'); pa.click('#miss'); pa.wait_for_timeout(100)
    s = pa.evaluate(S); ok('flashcards saved (2 cards)', len(s.get('cards', {})) == 2, s.get('cards'))
    # practice
    pa.goto(U + '/#/practice'); pa.wait_for_timeout(300); answer_card(pa)
    s = pa.evaluate(S); n_att = len(s['attempts']); ok('practice attempt saved', n_att >= 21, n_att)
    # timed exam: generate, answer the first question, submit
    pa.goto(U + '/#/exam'); pa.wait_for_timeout(300); pa.click('#gen'); pa.wait_for_timeout(300)
    pa.evaluate("APP.ask = (m, y) => y && y()")  # auto-confirm the in-page 'submit with blanks?' dialog
    btn = pa.get_by_role('button', name='Submit')
    if btn.count(): btn.first.click(); pa.wait_for_timeout(400)
    else:
        for t in ['Finish', 'Submit exam', 'Grade']:
            if pa.get_by_role('button', name=t).count(): pa.get_by_role('button', name=t).first.click(); break
    yes = pa.locator('[data-yes]')
    if yes.count(): yes.first.click(); pa.wait_for_timeout(400)
    s = pa.evaluate(S); ok('timed exam result saved', len(s.get('exams', [])) == 1, [k for k in s])
    # Watch: play 3 s of PP&E, pause -> position saved
    pa.goto(U + '/#/watch'); pa.wait_for_timeout(800); pa.get_by_role('button', name='Play').first.click(); pa.wait_for_timeout(3500)
    pa.get_by_role('button', name='Play or pause').first.click(); pa.wait_for_timeout(500)
    s = pa.evaluate(S); ok('video position saved', any(v > 1 for v in (s.get('watchPos') or {}).values()), s.get('watchPos'))
    # Mastery Lab: answer one lab question
    pa.goto(U + '/#/lab'); pa.wait_for_timeout(400)
    before = len(pa.evaluate(S)['attempts'])
    for t in ['Start', 'Begin', 'Start the lab']:
        if pa.get_by_role('button', name=t).count(): pa.get_by_role('button', name=t).first.click(); pa.wait_for_timeout(300); break
    try: answer_card(pa)
    except Exception as e: print('lab answer note:', str(e)[:120])
    s = pa.evaluate(S); ok('Mastery Lab attempt saved', len(s['attempts']) > before, (before, len(s['attempts'])))
    # refresh persistence
    snap = pa.evaluate(S); pa.reload(); pa.wait_for_timeout(600); ok('survives refresh', pa.evaluate(S) == snap)
    # second profile is independent
    B = b.new_context(); pb = B.new_page(); pb.goto(U); pb.wait_for_timeout(500)
    sb = pb.evaluate(S); ok('profile B starts empty (no A data)', not sb.get('diag') and not sb.get('attempts') and not sb.get('exams'), sb)
    pb.goto(U + '/#/practice'); pb.wait_for_timeout(300); answer_card(pb)
    ok('B progress does not change A', pa.evaluate(S) == snap)
    ok('A unchanged, B has its own 1 attempt', len(pb.evaluate(S)['attempts']) == 1)
    # export from A, import into a fresh profile C
    pa.goto(U + '/#/'); pa.wait_for_timeout(300)
    with pa.expect_download() as d: pa.click('#exportBtn')
    f = os.path.join(tempfile.mkdtemp(), 'export.json'); d.value.save_as(f)
    C = b.new_context(); pc = C.new_page(); pc.goto(U); pc.wait_for_timeout(500)
    pc.set_input_files('#importFile', f); pc.wait_for_timeout(600)
    sc = pc.evaluate(S)
    for k in ['diag', 'cards', 'attempts', 'exams', 'watchPos', 'watch', 'watchQ', 'mistakes', 'labDone']:
        ok(f'import restores {k}', json.dumps(sc.get(k), sort_keys=True) == json.dumps(snap.get(k), sort_keys=True), k)
    pc.reload(); pc.wait_for_timeout(500); ok('imported progress survives refresh', pc.evaluate(S) == sc)
    ok('Exam 2 key untouched', json.loads(pa.evaluate("localStorage.getItem('acct2200-exam2-v1')")) == {'sentinel': 'exam2-untouched'})
    ok('only exam3 keys written', all(k.startswith('acct2200-exam3') or k == 'acct2200-exam2-v1' for k in pa.evaluate('Object.keys(localStorage)')), pa.evaluate('Object.keys(localStorage)'))
    b.close()
print(sum(c for _, c in R), 'passed,', sum(not c for _, c in R), 'failed')
