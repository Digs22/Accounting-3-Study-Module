# Run: python tests/lab.browser.py <url> — Mastery Lab attempt saves and survives refresh.
import sys
from playwright.sync_api import sync_playwright
U = sys.argv[1]; S = "JSON.parse(localStorage.getItem('acct2200-exam3-v1')||'{}')"
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True); pg = b.new_context().new_page()
    pg.goto(U + '/#/lab'); pg.wait_for_timeout(500)
    for _ in range(2):  # Explain -> Show -> Guided
        pg.click('#nx'); pg.wait_for_timeout(300)
    host = pg.locator('#labhost')
    if host.locator('input[type=text], input:not([type])').count(): host.locator('input[type=text], input:not([type])').first.fill('1')
    else: host.locator('input[type=radio]').first.check()
    if host.get_by_role('button', name='Sure').count(): host.get_by_role('button', name='Sure').first.click()
    host.get_by_role('button', name='Check').first.click(); pg.wait_for_timeout(200)
    s = pg.evaluate(S); a = s.get('attempts', [])
    print('PASS' if len(a) == 1 else 'FAIL', 'Mastery Lab attempt saved:', len(a), a[-1].get('mode') if a else None)
    pg.reload(); pg.wait_for_timeout(400); print('PASS' if len(pg.evaluate(S).get('attempts', [])) == 1 else 'FAIL', 'Lab attempt survives refresh')
    b.close()
