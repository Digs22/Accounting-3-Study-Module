// Run: node tests/feedback.test.js — keeps "Likely mistake" feedback consistent with the question it is shown on.
// Regression for: a straight-line question (bought January 1, 2030, sold December 1, 2033) whose feedback cited an
// "Aug 1" purchase and an "Oct 1" sale. Cause: the generic mistake table carried example dates; every question with
// that tag showed them. Rules enforced here:
//  1. Generic MISTAKES[tag].fix text contains no example numbers or dates (only course citations like "PPE M6 [02:54]").
//  2. Every distractor tag exists in MISTAKES; every question-specific `why` mentions only dates, years and dollar
//     amounts that appear in that question (stem, question, solution or answer choices) or in the distractor itself.
//  3. No generated text contains undefined / NaN / null / [object.
//  4. MC conversion keeps each choice's `why` aligned with its value; filler choices claim no mistake.
//  5. Partial-year and month-count explanations state the month count the question actually implies.
//  6. When an answer matches more than one mistake, the feedback says so instead of picking one.
//  7. A missing distractor (null) never becomes a "$0" answer choice.
require('../app/js/engine.js');
require('../app/js/engine-plus.js');
const E = globalThis.ENGINE;
const N = +(process.env.N || 400);
let pass = 0, fail = 0; const fails = {};
const ok = (cond, key, msg) => { if (cond) { pass++; return; } fail++; fails[key] = (fails[key] || 0) + 1; if (fails[key] <= 3) console.log('FAIL', key, msg); };
const strip = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
const MONTHS = E.MONTHS, monthRe = new RegExp('\\b(' + MONTHS.join('|') + '|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\\b', 'g');
const moneyRe = /\$[\d,]+(?:\.\d+)?/g, yearRe = /\b20\d\d\b/g;
const normMoney = (s) => s.replace(/[$,]/g, '').replace(/\.0+$/, '');

// 1. generic fixes: strip course citations, then no digits and no month names may remain
// (formula constants such as "2/life", "by 1", "3 decimals" are allowed; amounts, rates, dates, years and counts are not)
Object.entries(E.MISTAKES).forEach(([tag, m]) => {
  const t = m.fix.replace(/\[[\d:\-– ]+\]/g, '');
  ok(!/\$\s?\d|\d+(\.\d+)?\s?%|\b20\d\d\b|\d+\s+(months?|quarters?|years?|periods?|payments?|shares?)\b|\b\d+\.\d+\b/.test(t), 'generic-fix-numbers', `${tag}: "${m.fix}"`);
  ok(!new RegExp('\\b(' + MONTHS.join('|') + '|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\\.? ?\\d').test(t), 'generic-fix-date', `${tag}: "${m.fix}"`);
});

const skills = Object.keys(E.SKILLS).filter(s => E.SKILLS[s].gen && E.G[s]);
let withWhy = 0, totalD = 0;
skills.forEach(skill => [1, 2, 3].forEach(level => {
  for (let seed = 1; seed <= N; seed++) {
    let q; try { q = E.generate(skill, level, seed * 7919 + level); } catch (e) { ok(false, 'generate', `${skill} L${level} ${seed}: ${e.message}`); continue; }
    const mc = E.toMC(q, E.rng(seed));
    const ctx = strip([q.stem, q.ask, (q.solution || []).join(' '), (mc.choices || []).join(' ')].join(' '));
    const dataNums = new Set(); const walk = (x) => { if (typeof x === 'number') dataNums.add(Math.round(x)); else if (x && typeof x === 'object') Object.values(x).forEach(walk); }; walk(q.data); if (q.data && q.data.pmt && q.data.k) dataNums.add(Math.round(q.data.pmt * q.data.k)); (q.distractors || []).forEach(d => dataNums.add(Math.round(Math.abs(d.v)))); dataNums.add(Math.round(Math.abs(q.answer)));
    // a dollar amount is "from this question" if it is one step (× + − ÷) from two numbers the question shows or uses
    const nums = [...new Set((ctx.match(/\d[\d,]*(?:\.\d+)?/g) || []).map(x => +x.replace(/,/g, '')).concat([...dataNums]))].filter(x => x > 0);
    const derivable = (v) => nums.some(x => nums.some(y => [x * y, x + y, x - y, x / y].some(z => Math.abs(z - v) < 0.51)));
    const ctxMonths = new Set(ctx.match(monthRe) || []), ctxYears = new Set(ctx.match(yearRe) || []), ctxMoney = new Set((ctx.match(moneyRe) || []).map(normMoney));
    // 3. text sanity
    const all = [q.stem, q.ask, (q.solution || []).join(' ')].concat((q.distractors || []).map(d => d.why || ''));
    ok(!all.some(t => /undefined|NaN|\bnull\b|\[object/.test(strip(t))), 'text-sanity', `${skill} L${level} s${seed}`);
    (q.distractors || []).forEach(d => {
      totalD++;
      ok(!!E.MISTAKES[d.tag], 'tag-exists', `${skill}: ${d.tag}`);
      if (!d.why) return; withWhy++;
      const w = strip(d.why), key = `${skill}/${d.tag}`;
      // month names: must appear in the question, be a calendar-year boundary (January / December), or be the month before a
      // month in the question ("sold August 1 → January through July"; the sale-months check below verifies the count)
      (w.match(monthRe) || []).forEach(mn => ok(ctxMonths.has(mn) || mn === 'January' || mn === 'December' || (MONTHS.indexOf(mn) >= 0 && ctxMonths.has(MONTHS[MONTHS.indexOf(mn) + 1])), 'why-month', `${key} L${level} s${seed}: "${mn}" not in question — ${w}`));
      // years: must fall inside the span of years the question mentions (or the year right after, for "next payment" rows)
      const ys = [...ctxYears].map(Number), lo = Math.min(...ys), hi = Math.max(...ys);
      (w.match(yearRe) || []).forEach(y => ok(ys.length && +y >= lo && +y <= hi + 1, 'why-year', `${key} L${level} s${seed}: ${y} outside the question's years ${lo}–${hi} — ${w}`));
      // dollar amounts: must appear in the question/solution/choices, be the distractor itself, or be this question's own computed value
      (w.match(moneyRe) || []).forEach(m => { const v = normMoney(m); ok(v === '1' || ctxMoney.has(v) || Math.abs(+v - Math.abs(d.v)) < 1.01 || dataNums.has(Math.round(+v)) || derivable(+v), 'why-money', `${key} L${level} s${seed}: ${m} not in question — ${w}`); });
    });
    // 4. MC alignment; no missing distractor value may become a "$0" choice (isFinite(null) === true bug)
    ok((q.distractors || []).every(d => typeof d.v === 'number' && isFinite(d.v)), 'distractor-numeric', `${skill} L${level} s${seed}`);
    ok(!mc.choiceVals || mc.choiceVals.every(v => typeof v === 'number' && isFinite(v)), 'mc-choice-numeric', `${skill} L${level} s${seed}`);
    if (mc.choiceWhy && mc.choiceVals) mc.choiceWhy.forEach((w, i) => {
      if (!w) return; const d = q.distractors.find(x => x.why === w);
      ok(d && Math.abs(d.v - mc.choiceVals[i]) < 1e-6, 'mc-why-aligned', `${skill} L${level} s${seed} choice ${i}`);
    });
    if (mc.choiceTags) mc.choiceTags.forEach((t, i) => { if (t === 'other') ok(E.mistakeHTML(Object.assign({ ok: false }, E.diagnoseResp(mc, i))) === '' || (E.diagnoseResp(mc, i).alts || []).length === 0, 'filler-no-claim', `${skill} s${seed}`); });
    // 5. month counts in partial-year / month-count explanations
    (q.distractors || []).filter(d => d.why && (d.tag === 'ppe-month-count' || d.tag === 'ppe-partial-year')).forEach(d => {
      const w = strip(d.why);
      let m = w.match(/Sold (\w+) 1 → count January through (\w+) = (\d+) month/);
      if (m) { const k = MONTHS.indexOf(m[1]); ok(k > 0 && MONTHS[k - 1] === m[2] && +m[3] === k, 'sale-months', `${skill}: ${w}`); ok(ctx.includes(m[1] + ' 1,'), 'sale-date-in-stem', `${skill}: ${w}`); }
      m = w.match(/Bought (\w+) 1 → count \1 through December = (\d+) months/);
      if (m) { const k = MONTHS.indexOf(m[1]); ok(+m[2] === 12 - k, 'buy-months', `${skill}: ${w}`); ok(ctx.includes(m[1] + ' 1,'), 'buy-date-in-stem', `${skill}: ${w}`); }
      m = w.match(/bought on (\w+) 1, (\d{4}), so \d{4} gets only (\d+)\/12/);
      if (m) ok(+m[3] === 12 - MONTHS.indexOf(m[1]), 'buy-months2', `${skill}: ${w}`);
    });
  }
}));

// the reported question shape: bought January 1, 2030, sold December 1, 2033, straight-line
let found = 0;
for (let seed = 0; seed < 20000 && found < 3; seed++) {
  const q = E.generate('ppe_disposal', 2 + (seed % 2), seed);
  if (!/December 1, 20\d\d/.test(q.stem) || !/straight-line/.test(q.stem)) continue; found++;
  const mc = E.toMC(q, E.rng(seed)), text = strip(q.distractors.map(d => d.why || E.MISTAKES[d.tag].fix).join(' '));
  ok(!/\bAug(ust)?\b|\bOct(ober)?\b/.test(text), 'regression-aug-oct', text);
  const mcount = q.distractors.find(d => d.tag === 'ppe-month-count');
  if (mcount) ok(/12 months of \d{4}/.test(mcount.why) && /= 11 months/.test(mcount.why), 'regression-dec1-months', mcount.why);
  mc.choices.forEach((c, i) => { const html = E.mistakeHTML(Object.assign({ ok: i === mc.correct }, E.diagnoseResp(mc, i))); ok(!/Aug|Oct/.test(html), 'regression-mc-html', html); });
}
ok(found > 0, 'regression-found', 'no December 1 straight-line sale generated');

// 6. ambiguity is reported, not hidden
const fake = { type: 'num', answer: 100, tol: 1, distractors: [E.D(150, 'ppe-partial-year', 'why A'), E.D(150, 'ppe-month-count', 'why B'), E.D(300, 'ppe-year-count', 'why C')] };
const dA = E.diagnoseResp(fake, 150), hA = E.mistakeHTML(Object.assign({ ok: false }, dA));
ok(/Possible mistakes/.test(hA) && /why A/.test(hA) && /why B/.test(hA), 'ambiguity-reported', hA);
const dB = E.diagnoseResp(fake, 300), hB = E.mistakeHTML(Object.assign({ ok: false }, dB));
ok(/Likely mistake/.test(hB) && /why C/.test(hB) && !/Possible/.test(hB), 'single-diagnosis', hB);
ok(E.mistakeHTML(Object.assign({ ok: false }, E.diagnoseResp(fake, 777))) === '', 'no-invented-diagnosis', 'unmatched answer got a diagnosis');
ok(E.mistakeHTML({ ok: false, tag: 'other' }) === '', 'other-silent', 'other tag shown');

console.log(`\n${pass} feedback checks passed, ${fail} failures (${skills.length} generators × 3 levels × ${N} seeds; ${withWhy}/${totalD} distractors carry a question-specific explanation).`);
if (fail) { console.log(fails); process.exit(1); }
