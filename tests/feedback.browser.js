// Run: node tests/feedback.browser.js http://127.0.0.1:8832  (serve app/ first: python3 -m http.server 8832)
// Real-page check of the feedback wiring: for every generator skill, open Practice, pick a wrong choice (or type a
// distractor value), press Check and confirm the shown "Likely mistake" text is that question's own explanation,
// filler choices claim no mistake, and nothing mentions a month the question doesn't. Uses a throwaway browser profile.
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:8832';
(async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(BASE + '/index.html'); await pg.waitForTimeout(400);
  const skills = await pg.evaluate(() => Object.keys(ENGINE.SKILLS).filter(s => ENGINE.SKILLS[s].gen));
  let pass = 0, fail = 0, shown = 0; const bad = (m) => { fail++; if (fail <= 10) console.log('FAIL', m); };
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  for (const sk of skills) for (let k = 0; k < 12; k++) {
    await pg.evaluate(s => { window.__q = null; location.hash = '#/dashboard'; setTimeout(() => { location.hash = '#/practice/' + s; }, 30); }, sk);
    await pg.waitForFunction(() => window.__q && document.querySelector('#check'), null, { timeout: 5000 }); await pg.waitForTimeout(30);
    const info = await pg.evaluate(() => { const q = window.__q; if (!q) return null; const i = q.type === 'mc' ? q.choiceTags.findIndex((t, j) => j !== q.correct && (q.choiceWhy || [])[j]) : -1;
      const d = q.type === 'num' ? (q.distractors || []).find(x => x.why) : null; const fi = q.type === 'mc' ? q.choiceTags.findIndex((t, j) => j !== q.correct && t === 'other' && !ENGINE.diagnoseResp(q, j).alts.length) : -1;
      return { type: q.type, i, fi, why: i >= 0 ? q.choiceWhy[i] : d ? d.why : null, val: d ? d.v : null, stem: (q.stem || '') + ' ' + q.ask }; });
    if (!info || (!info.why && info.fi < 0)) continue;
    const useFiller = !info.why;
    if (info.type === 'mc') await pg.click(`.choice[data-i="${useFiller ? info.fi : info.i}"]`); else await pg.fill('#ans', String(info.val));
    await pg.click('#check'); await pg.waitForTimeout(40);
    const fb = await pg.innerText('#fb');
    const line = fb.split('\n').find(l => /Likely mistake|Possible mistakes/.test(l)) || '';
    if (useFiller) { line ? bad(`${sk}: filler choice claimed a mistake: ${line}`) : pass++; continue; }
    shown++;
    const plain = info.why.replace(/<[^>]+>/g, '');
    // the page expands abbreviations (PV → present value, DDB → double-declining balance), so compare the numbers in order
    const nums = (t) => (t.match(/\d[\d,.]*/g) || []).join('|');
    (nums(plain).length ? nums(line).includes(nums(plain)) : line.includes(plain)) ? pass++ : bad(`${sk}: expected "${plain}" in "${line}"`);
    MONTHS.forEach(mn => { if (line.includes(mn) && !info.stem.includes(mn) && mn !== 'January' && mn !== 'December' && !info.stem.includes(MONTHS[MONTHS.indexOf(mn) + 1])) bad(`${sk}: ${mn} not in question: ${line}`); });
    /undefined|NaN/.test(fb) ? bad(`${sk}: bad text ${fb}`) : pass++;
  }
  errs.length ? bad('page errors: ' + errs.join(' | ')) : pass++;
  console.log(`\n${pass} browser feedback checks passed, ${fail} failures (${shown} question-specific explanations rendered across ${skills.length} skills).`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
