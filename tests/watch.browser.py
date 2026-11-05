"""Watch-tab playback regression (installed Google Chrome via Playwright, real audio element).
Run: python tests/watch.browser.py http://127.0.0.1:8832 PPE [EQ TVM DEBT]  → frames in tests/frames/<unit>-ch<N>.png
Checks: the audio element is the clock (scene time == audio currentTime), play/pause, seek by click, drag and rapid
input, speed, chapter jumps, checkpoints pause at the cue and resume from the exact time, first try vs retry recorded,
Solve It Yourself graded, Mastery attempts + Mistake Notebook + Dashboard updated, resume position after reload,
no console errors."""
import sys, os, json, time
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8832'
UNITS = sys.argv[2:] or ['PPE']
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'frames'); os.makedirs(OUT, exist_ok=True)
passed, failed = 0, []
def ok(name, cond, info=''):
    global passed
    if cond: passed += 1
    else: failed.append(f'{name} {info}')

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 900})
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'fonts.g' not in m.text else None)
    pg.goto(BASE + '/index.html'); pg.evaluate('localStorage.clear()')
    st = lambda: pg.evaluate('WATCH_TEST.state()')
    def wait_ready():
        pg.wait_for_function('(() => { const s = WATCH_TEST.state(); return s.live; })()', timeout=8000)
    def seek_frac(f):  # real pointer click on the seek bar
        box = pg.locator('#vSeek').bounding_box(); pg.mouse.click(box['x'] + 8 + (box['width'] - 16) * f, box['y'] + box['height'] / 2)
    for u in UNITS:
        pg.goto(BASE + f'/index.html#/watch/{u}'); pg.wait_for_selector('#vcan'); pg.wait_for_timeout(400)
        s0 = st(); ok(f'{u} opens', s0['u'] == u and s0['total'] > 120, s0)
        # frames per chapter (picture after the first reveals) for visual inspection
        sc_all = pg.evaluate('WATCH_TEST.scenes()')
        def frame(T, name):  # pause, seek, let the scene settle, capture the canvas only (page scrolled to the top)
            if st()['playing']: pg.click('#vPlay')
            pg.evaluate(f"(() => {{ const r = document.querySelector('#vSeek'); r.value = Math.round({T} / WATCH_TEST.state().total * 1000); r.dispatchEvent(new Event('input')); window.scrollTo(0, 0); }})()")
            pg.wait_for_timeout(250); pg.evaluate("document.querySelector('#bigPlay').hidden = true")
            pg.locator('#vcan').screenshot(path=os.path.join(OUT, name))
        for ci, t0 in enumerate(pg.evaluate('WATCH_TEST.chapters()')):
            pg.locator(f'#vScenes button[data-ch="{ci}"]').click(); pg.wait_for_timeout(300)
            s = st(); ok(f'{u} chapter {ci} jump', abs(s['T'] - t0) < 1.5 and s['playing'], (s['T'], t0))
            frame(t0 + 9, f'{u}-ch{ci + 1}a.png')
            vis = [x for x in sc_all if x['ch'] == ci and x['k'] in ('calc', 'je', 'tacct', 'table', 'steps')]
            for j, x in enumerate(vis): frame(x['start'] + x['dur'] - 1.2, f'{u}-ch{ci + 1}-{x["k"]}{j + 1}.png')
        # play / single clock / pause
        seek_frac(0.02); pg.wait_for_timeout(200)
        if not st()['playing']: pg.click('#vPlay')
        wait_ready(); pg.wait_for_timeout(1500)
        drift = pg.evaluate('(async () => { let m = 0; for (let i = 0; i < 20; i++) { await new Promise(r => requestAnimationFrame(r)); const s = WATCH_TEST.state(); m = Math.max(m, Math.abs(s.T - s.aT)); } return m; })()')
        s = st(); ok(f'{u} playing with audio', s['playing'] and s['live'] and not s['aPaused'], s); ok(f'{u} scene clock == audio clock', drift < 0.06, drift)
        pg.click('#vPlay'); a = st()['T']; pg.wait_for_timeout(600); bb = st()
        ok(f'{u} pause holds', not bb['playing'] and abs(bb['T'] - a) < 0.02 and bb['aPaused'], (a, bb['T']))
        # seek by click, by drag, rapid
        seek_frac(0.5); s = st(); ok(f'{u} click seek', abs(s['T'] / s['total'] - 0.5) < 0.03 and abs(s['aT'] - s['T']) < 0.05, s)
        box = pg.locator('#vSeek').bounding_box(); y = box['y'] + box['height'] / 2
        pg.mouse.move(box['x'] + box['width'] * 0.2, y); pg.mouse.down()
        for k in range(10): pg.mouse.move(box['x'] + box['width'] * (0.2 + 0.05 * (k + 1)), y)
        pg.mouse.up(); s = st(); ok(f'{u} drag seek', abs(s['T'] / s['total'] - 0.7) < 0.04, s['T'] / s['total'])
        for k in range(25): pg.evaluate(f"(() => {{ const r = document.querySelector('#vSeek'); r.value = {(k * 397) % 900 + 30}; r.dispatchEvent(new Event('input')); }})()")
        if pg.locator('#ckpt').count(): pg.evaluate("document.querySelector('#ckpt').remove()")
        target = st()['T']; pg.click('#vPlay'); pg.wait_for_timeout(1500); s = st()
        ok(f'{u} rapid seek then play stays in sync', s['playing'] and abs(s['T'] - s['aT']) < 0.06 and 0.5 < s['T'] - target < 3, (target, s))
        # speed 1.5x: scene time advances at 1.5x wall time, audio rate matches
        pg.click('#vPlay')  # measure speed from 0:05, far from any checkpoint (one could pause playback mid-measurement)
        pg.evaluate("(() => { const r = document.querySelector('#vSeek'); r.value = Math.round(5 / WATCH_TEST.state().total * 1000); r.dispatchEvent(new Event('input')); })()")
        pg.click('#vPlay'); pg.wait_for_timeout(800)
        pg.select_option('#vSpeed', '1.5'); t1, w1 = st()['T'], time.time(); pg.wait_for_timeout(2500); t2, w2 = st()['T'], time.time()
        rate = (t2 - t1) / (w2 - w1); ok(f'{u} speed 1.5x', 1.25 < rate < 1.75 and st()['aRate'] == 1.5, rate)
        pg.select_option('#vSpeed', '1'); pg.click('#vPlay')
        # checkpoints: first MC (wrong then right = retry), first Solve (right on first try)
        cps = pg.evaluate('WATCH_TEST.cps()'); mc = next(c for c in cps if c['k'] == 'mc'); sv = next(c for c in cps if c['k'] == 'solve')
        pg.evaluate(f"(() => {{ const r = document.querySelector('#vSeek'); r.value = Math.floor(({mc['t']} - 1.2) / WATCH_TEST.state().total * 1000); r.dispatchEvent(new Event('input')); }})()")
        pg.click('#vPlay'); pg.wait_for_selector('#ckpt', timeout=6000); s = st()
        ok(f'{u} MC checkpoint pauses at the cue', not s['playing'] and abs(s['T'] - mc['t']) < 0.02 and s['aPaused'] and abs(s['aT'] - mc['t']) < 0.05, (s, mc['t']))
        pg.click('#vPlay'); pg.wait_for_timeout(300); s = st(); ok(f'{u} Play is blocked while a checkpoint is open', not s['playing'] and s['open'] is not None, s)
        wrong = (mc['a'] + 1) % 5
        pg.locator('#ckpt .choice').nth(wrong).click(); pg.click('#ckSub'); pg.click('#ckTry')
        pg.locator('#ckpt .choice').nth(mc['a']).click(); pg.click('#ckSub')
        ok(f'{u} retry message', 'Correct after a retry' in pg.inner_text('#ckpt'))
        pg.click('#ckGo'); pg.wait_for_timeout(1200); s = st()
        ok(f'{u} resumes from the checkpoint time', s['playing'] and 0.6 < s['T'] - mc['t'] < 2.0 and abs(s['T'] - s['aT']) < 0.06, (s['T'], mc['t']))
        pg.click('#vPlay')
        pg.evaluate(f"(() => {{ const r = document.querySelector('#vSeek'); r.value = Math.floor(({sv['t']} - 1.2) / WATCH_TEST.state().total * 1000); r.dispatchEvent(new Event('input')); }})()")
        pg.click('#vPlay'); pg.wait_for_selector('#ckpt', timeout=6000); s = st()
        ok(f'{u} Solve checkpoint pauses at the cue', not s['playing'] and abs(s['T'] - sv['t']) < 0.02, (s['T'], sv['t']))
        pg.locator('#ckpt .choice').nth(pg.evaluate('WATCH_TEST.solve().correct')).click(); pg.click('#ckSub')
        ok(f'{u} solve graded first try', 'Correct on the first try' in pg.inner_text('#ckpt'))
        pg.click('#ckGo'); pg.wait_for_timeout(500); pg.click('#vPlay'); saved = st()['T']
        S = pg.evaluate("JSON.parse(localStorage.getItem('acct2200-exam3-v1'))")
        wq = S.get('watchQ', {})
        ok(f'{u} first-try vs retry stored', wq.get(mc['id'], {}).get('firstOk') is False and wq[mc['id']].get('everOk') and wq.get(sv['id'], {}).get('firstOk') is True, wq)
        wa = [a for a in S.get('attempts', []) if a.get('mode') == 'watch']
        ok(f'{u} Mastery attempts recorded (retry marked assisted)', len(wa) >= 3 and any(a.get('assisted') for a in wa), len(wa))
        ok(f'{u} Mistake Notebook entry', len(S.get('mistakes', [])) >= 1, len(S.get('mistakes', [])))
        # persistence: reload resumes at the saved position
        pg.reload(); pg.evaluate(f"location.hash = '#/watch/{u}'"); pg.wait_for_selector('#vcan'); pg.wait_for_timeout(300); s = st()
        ok(f'{u} resume position after reload', abs(s['T'] - saved) < 1.0, (s['T'], saved))
        pg.evaluate("location.hash = '#/'"); pg.wait_for_timeout(300); dash = pg.inner_text('#view')
        ok(f'{u} Dashboard Watch card', 'correct first try' in dash.lower() and 'resume' in dash.lower(), dash[dash.lower().find('watch'):][:200])
        pg.evaluate("location.hash = '#/mistakes'"); pg.wait_for_timeout(300); ok(f'{u} Mistake Notebook shows it', len(pg.inner_text('#view')) > 100)
    ok('no console errors', not errs, errs[:5])
    # phone width renders the player
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.evaluate(f"location.hash = '#/watch/{UNITS[0]}'"); pg.wait_for_timeout(400)
    ok('phone: no horizontal scroll', pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
    b.close()

print(f'{passed} passed, {len(failed)} failed'); [print('FAIL', f) for f in failed]
sys.exit(1 if failed else 0)
