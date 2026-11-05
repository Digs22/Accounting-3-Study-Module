// Run: node tests/watch.test.js — validates the Watch-tab scripts: checkpoint keys, misconception labels,
// objectives, solve generators, and every numeric answer recomputed from the course's formulas.
global.window = global;
require('../app/js/taccount.js'); require('../app/js/engine.js'); require('../app/js/watch-lessons.js'); require('../app/js/watch.js');
const E = global.ENGINE, S = E.S, L = global.WATCH_LESSONS, OBJ = global.WATCH_OBJECTIVES, V = global.WATCH_V;
let pass = 0, fail = 0; const ok = (n, c, x) => { if (c) pass++; else { fail++; console.log('FAIL', n, x || ''); } };
V.build(L);
const ids = new Set();
Object.keys(L).forEach(u => L[u].forEach((s, i) => {
  (s.obj || []).forEach(o => ok(`${u}#${i} objective ${o}`, OBJ[u][o]));
  ok(`${u}#${i} has narration`, s.say && s.say.length > 10);
  ok(`${u}#${i} narration never uses "|" answer pauses`, !/\|/.test(s.say));
  ok(`${u}#${i} pause marker written as ".~ " (attached to the sentence end)`, !/\s~/.test(s.say));
  ok(`${u}#${i} captions carry no "~"`, V.chunkify(s.say).every(c => !c.t || !c.t.includes('~')));
  if (s.k === 'mc') {
    ok(`${s.id} unique id`, !ids.has(s.id)); ids.add(s.id);
    ok(`${s.id} five choices`, s.opts.length === 5 && new Set(s.opts).size === 5);
    ok(`${s.id} answer index`, s.a >= 0 && s.a < 5);
    ok(`${s.id} explanation`, s.why && s.why.length > 10);
    ok(`${s.id} skill`, !!E.SKILLS[s.skill]);
    Object.keys(s.miss || {}).forEach(k => ok(`${s.id} misconception on a wrong choice`, +k !== s.a && +k < 5));
    ok(`${s.id} narration does not reveal the answer`, !s.say.toLowerCase().includes(s.opts[s.a].toLowerCase().slice(0, 12)));
  }
  if (s.k === 'solve') {
    ok(`${s.id} unique id`, !ids.has(s.id)); ids.add(s.id);
    ok(`${s.id} generator skill`, E.SKILLS[s.skill] && E.SKILLS[s.skill].gen && !E.SKILLS[s.skill].steps);
    for (let k = 0; k < 60; k++) { const q = E.generate(s.skill, s.level, k * 13 + 1), mc = E.toMC(q, E.rng(k)); if (!isFinite(q.answer) || mc.choices.length !== 5 || mc.correct < 0) { fail++; console.log('FAIL solve gen', s.id); break; } }
    pass++;
  }
  if (s.k === 'mc' || s.k === 'solve') { const sc = V.timeline(u).scenes[i]; ok(`${u}#${i} checkpoint time set`, sc._cp > 0 && sc._cp < sc._dur); }
}));
// every objective is taught somewhere 
Object.keys(OBJ).forEach(u => Object.keys(OBJ[u]).forEach(o => { const taught = L[u].some(s => (s.obj || []).includes(o) && s.k !== 'mc' && s.k !== 'solve'); ok(`objective ${o} taught`, taught); }));
// each unit has checkpoints spread through it (no gap longer than ~4 minutes at estimated pacing)
Object.keys(L).forEach(u => { const tl = V.timeline(u); let last = 0; tl.scenes.forEach(s => { if (s._cp !== undefined) { ok(`${u} checkpoint gap ≤ 240s`, s._start - last <= 240, (s._start - last).toFixed(0)); last = s._start + s._cp; } }); ok(`${u} ends with a memory check near the end`, tl.total - last <= 90); });

// recorded narration: every scene's measured phrase timings match its caption chunks (so captions/highlights use real timings)
require('../app/js/watch-dur.js');
Object.keys(L).forEach(u => { const D = global.WATCH_DUR[u]; ok(`${u} recorded`, D && D.length === L[u].length, D && D.length);
  (D || []).forEach((d, i) => { const n = V.chunkify(L[u][i].say).filter(c => !c.pause).length; ok(`${u}#${i} phrase timings = captions`, d.segs.length === n, d.segs.length + ' vs ' + n);
    ok(`${u}#${i} phrases ordered`, d.segs.every((g, j) => g[1] > g[0] && (j === 0 || g[0] >= d.segs[j - 1][1]))); }); });
// numeric answers and labeled misconceptions, recomputed independently of the scripts
const find = (id) => { for (const u in L) { const s = L[u].find(x => x.id === id); if (s) return s; } };
const money = (n) => (n < 0 ? '−' : '') + '$' + Math.round(Math.abs(n)).toLocaleString('en-US');
const chk = (id, correct, misses) => { const s = find(id); if (!s) return; ok(`${id} correct value`, s.opts[s.a] === correct, s.opts[s.a] + ' vs ' + correct); Object.entries(misses || {}).forEach(([k, v]) => ok(`${id} misconception ${k} value`, s.opts[k] === v, s.opts[k] + ' vs ' + v)); };
const eqn = (n, a, b) => ok('visual ' + n, Math.abs(a - b) < 0.5, a + ' vs ' + b);
// PP&E
chk('ppe-lump', money(90000 * 70000 / 100000), { 0: money(70000), 2: money(90000 - 30000), 3: money(90000 * 30000 / 100000) });
chk('ppe-sl', money(S.sl(68000, 5000, 5)), { 0: money(68000 / 5) });
chk('ppe-part', money(S.sl(38000, 4000, 4) * 9 / 12), { 0: money(S.sl(38000, 4000, 4)), 3: money(S.sl(38000, 4000, 4) * 3 / 12), 1: money(38000 / 4 * 9 / 12) });
chk('ppe-chg', money(S.revisedSL(35000, 5000, 14 - 6)), { 0: money((35000 - 5000) / 14), 4: money(S.sl(80000, 5000, 10)) });
{ const ad = 8000 * 4 + 8000 * 6 / 12, g = S.gainLoss(20000, 50000, ad);
  chk('ppe-sale', money(g) + ' gain', { 0: money(S.gainLoss(20000, 50000, 32000)) + ' gain', 2: money(S.gainLoss(20000, 50000, 40000)) + ' gain', 3: money(-(20000 - 50000)) + ' loss', 4: money(g) + ' loss' }); }
eqn('PPE ex1 capitalized', 160000 + 2500 + 2800 + 1000, 166300);
eqn('PPE ex2 land', 70000 * 16000 / 80000, 14000); eqn('PPE ex2 bldg', 70000 * 24000 / 80000, 21000); eqn('PPE ex2 equip', 70000 * 40000 / 80000, 35000);
eqn('PPE ex3 SL', S.sl(38000, 4000, 4), 8500); [29500, 21000, 12500, 4000].forEach((bv, y) => eqn('PPE ex3 BV' + (y + 1), 38000 - 8500 * (y + 1), bv));
eqn('PPE T-acct AD', 8500 * 2, 17000); eqn('PPE T-acct BV', 38000 - 17000, 21000);
[13600, 10200, 6800, 3400].forEach((d, y) => eqn('PPE SYD y' + (y + 1), S.syd(38000, 4000, 4, y + 1), d));
{ const dd = S.ddbSchedule(38000, 4000, 4, 4); [19000, 9500, 4750, 750].forEach((d, y) => eqn('PPE DDB y' + (y + 1), dd[y].exp, d)); eqn('PPE DDB ends at residual', dd[3].bv, 4000); }
eqn('PPE UOP rate', S.uopRate(38000, 4000, 85000), 0.40); eqn('PPE UOP 2031', 22000 * 0.40, 8800); eqn('PPE partial SL', Math.round(8500 * 5 / 12), 3542);
eqn('PPE ex4 old', S.sl(80000, 5000, 10), 7500); eqn('PPE ex4 BV', 80000 - 7500 * 6, 35000); eqn('PPE ex4 new', S.revisedSL(35000, 5000, 8), 3750);
eqn('PPE ex6 repairs', 150 + 520, 670); eqn('PPE ex6 BV', 60000 + 10000 - 48000, 22000); eqn('PPE ex6 new', S.revisedSL(22000, 1000, 4), 5250);
eqn('PPE ex7 AD', 12000 * 3.75, 45000); eqn('PPE ex7 gain', S.gainLoss(24000, 64000, 45000), 5000); eqn('PPE ex7 balanced', 24000 + 45000, 5000 + 64000);
eqn('PPE ex7 var loss', S.gainLoss(24000, 64000, 36000), -4000); eqn('PPE ex7 var balanced', 24000 + 36000 + 4000, 64000);
chk('ppe-uop', money(20000 * S.uopRate(38000, 4000, 85000)), { 0: money(68500 * S.uopRate(38000, 4000, 85000)), 2: money(S.sl(38000, 4000, 4)), 3: money(20000 * 38000 / 85000), 4: money(S.syd(38000, 4000, 4, 3)) });
eqn('PPE ex1 JE cash', 166300 + 2000, 168300);
[8500, 17000, 25500, 34000].forEach((ad, y) => eqn('PPE SL table AD' + (y + 1), S.sl(38000, 4000, 4) * (y + 1), ad));
{ let bv = 38000; [24400, 14200, 7400, 4000].forEach((b, y) => { bv -= S.syd(38000, 4000, 4, y + 1); eqn('PPE SYD BV' + (y + 1), bv, b); }); }
{ const dd = S.ddbSchedule(38000, 4000, 4, 4); [19000, 9500, 4750, 4000].forEach((b, y) => eqn('PPE DDB BV' + (y + 1), dd[y].bv, b)); }
eqn('PPE UOP 2032', 26500 * S.uopRate(38000, 4000, 85000), 10600);
eqn('PPE partial DDB', Math.round(S.ddbSchedule(38000, 4000, 4, 1)[0].exp * 5 / 12), 7917);
eqn('PPE ex5 SYD change', (900000 - 304000 - 45000) * 4 / (4 * 5 / 2), 220400); eqn('PPE ex5 base', 900000 - 304000 - 45000, 551000);
eqn('PPE ex6 JE', 10000 + 670, 10670);
eqn('PPE sale T-acct', 36000 + 12000 * 9 / 12 - 45000, 0);
// Equity (independent arithmetic + engine solvers for dividends, arrears, treasury below cost, ratios)
chk('eq-issue', money(8000 * (30 - 20)), { 0: money(8000 * 30), 1: money(8000 * 20) });
chk('eq-ts', money(5000 * 20), { 0: money(5000 * 10) });
{ const r = S.reissueBelow(750 * (28 - 21), 3200); chk('eq-below', money(r.re), { 1: money(750 * 7), 2: money(0), 3: money(r.pic), 4: money(750 * 21) }); }
chk('eq-se', money(120000 + 60000 + 2000 + 90000 - 50000), { 0: money(120000 + 60000 + 2000 + 90000 + 50000), 2: money(120000 + 60000 + 90000 - 50000), 3: money(120000 + 60000 + 2000 + 90000), 4: money(120000 + 60000 + 2000) });
{ const c = S.cumulative(36000, [60000, 20000, 60000], 0, true); chk('eq-cum', money(c[2].common), { 0: money(60000 - 36000), 3: money(c[2].pref), 4: money(c[1].arrears) }); }
{ const sh = 120000 / 30; chk('eq-rev', '$' + ((120000 + 6000) / sh).toFixed(2), { 1: '$30.00', 2: '$' + (6000 / sh).toFixed(2), 3: '$' + ((120000 + 6000) / (sh - 100)).toFixed(2), 4: '$32.00' }); }
chk('eq-eps', '$' + S.eps(125000, 7000, 9000).toFixed(2), { 0: '$' + (125000 / 9000).toFixed(2), 2: '$' + S.eps(125000, 7000, 12000).toFixed(2), 3: '$' + (125000 / 12000).toFixed(2), 4: '$' + ((125000 - 7000) / 14000).toFixed(2) });
eqn('EQ ex1 common', 5000 * 14, 70000); eqn('EQ ex1 CS', 5000 * 10, 50000); eqn('EQ ex1 PIC-C', 5000 * 4, 20000);
eqn('EQ ex1 pref cash', 3000 * 112, 336000); eqn('EQ ex1 PS', 3000 * 100, 300000); eqn('EQ ex1 PIC-P', 3000 * 12, 36000);
eqn('EQ HW1 outstanding', 50000 - 1000, 49000);
eqn('EQ ex2 issue', 10000 * 18, 180000); eqn('EQ ex2 CS', 10000 * 12, 120000); eqn('EQ ex2 TS', 8000 * 20, 160000); eqn('EQ ex2 out1', 10000 - 8000, 2000);
eqn('EQ ex2 aug cash', 2500 * 22, 55000); eqn('EQ ex2 aug TS', 2500 * 20, 50000); eqn('EQ ex2 aug PIC-T', 2500 * 2, 5000); eqn('EQ ex2 out2', 2000 + 2500, 4500);
{ const r = S.reissueBelow(3000 * (20 - 16), 5000); eqn('EQ ex2 oct cash', 3000 * 16, 48000); eqn('EQ ex2 oct TS', 3000 * 20, 60000); eqn('EQ ex2 oct PIC-T', r.pic, 5000); eqn('EQ ex2 oct RE', r.re, 7000); eqn('EQ ex2 oct balanced', 48000 + 5000 + 7000, 60000); eqn('EQ ex2 out3', 4500 + 3000, 7500); }
eqn('EQ TS T-acct', 160000 - 50000 - 60000, 50000); eqn('EQ TS = shares x cost', (8000 - 2500 - 3000) * 20, 50000);
{ const r = S.reissueBelow(3000 * (20 - 19), 5000); eqn('EQ alt $19 PIC-T', r.pic, 3000); eqn('EQ alt $19 RE', r.re, 0); eqn('EQ alt PIC-T left', 5000 - r.pic, 2000); const h = S.reissueBelow(3000, 0); eqn('EQ HW3d all RE', h.re, 3000); }
eqn('EQ HW1 contributed', 50000 + 75000, 125000); eqn('EQ HW1 total', 125000 + 90000 - 3000, 212000);
eqn('EQ ex3 pref', S.prefDividend(100, 8, 5000), 40000); eqn('EQ ex3 common', (200000 - 2000) * 2.5, 495000); eqn('EQ ex3 total', 40000 + 495000, 535000);
{ const c = S.cumulative(4000, [12200, 7000, 2000, 0, 4000, 7000, 15000, 3000], 0, true);
  [[4000, 8200, 0], [4000, 3000, 0], [2000, 0, 2000], [0, 0, 6000], [4000, 0, 6000], [7000, 0, 3000], [7000, 8000, 0], [3000, 0, 1000]].forEach((x, y) => { eqn('EQ ex4 y' + (y + 1) + ' pref', c[y].pref, x[0]); eqn('EQ ex4 y' + (y + 1) + ' common', c[y].common, x[1]); eqn('EQ ex4 y' + (y + 1) + ' arrears', c[y].arrears, x[2]); }); }
{ const ann = S.prefDividend(10, 8, 20000); eqn('EQ HW7 annual', ann, 16000);
  const nc = S.cumulative(ann, [10000, 80000], 0, false), cu = S.cumulative(ann, [10000, 80000], 0, true), c2 = S.cumulative(ann, [0, 0, 10000, 80000], 0, true);
  eqn('EQ HW7 2025 pref', nc[0].pref, 10000); eqn('EQ HW7 nc pref', nc[1].pref, 16000); eqn('EQ HW7 nc common', nc[1].common, 64000); eqn('EQ HW7 cum pref', cu[1].pref, 22000); eqn('EQ HW7 cum common', cu[1].common, 58000); eqn('EQ HW7 2yr pref', c2[3].pref, 54000); eqn('EQ HW7 2yr common', c2[3].common, 26000); }
eqn('EQ ex5 PS', 8000 * 60, 480000); eqn('EQ ex5 avg common', (558000 + 806000) / 62000, 22); eqn('EQ ex5 PIC-P', 8000 * (72 - 60), 96000); eqn('EQ ex5 TS cost', 48750 / 3250, 15);
eqn('EQ ex5 dividends', 100000 + 82000 - 125000, 57000); eqn('EQ ex5 pref', S.prefDividend(60, 7, 8000), 33600); eqn('EQ ex5 common', 57000 - 33600, 23400);
eqn('EQ HW6 avg', (432000 + 532000) / 2, 482000); eqn('EQ HW6 NI', 200000 - 100000 + 25000, 125000);
ok('EQ HW6 ROE shown 25.93% (exact)', (S.roe(125000, 432000, 532000) * 100).toFixed(2) === '25.93'); eqn('EQ HW6 EPS', Math.round(S.eps(125000, 7000, 9000) * 100) / 100, 13.11);
// TVM: posted-table factors (S.factor) for every course answer; exact formulas only where the video shows "exact"
const F = S.factor, X = { FV: (i, n) => Math.pow(1 + i / 100, n), PV: (i, n) => Math.pow(1 + i / 100, -n), FVA: (i, n) => (Math.pow(1 + i / 100, n) - 1) / (i / 100), PVA: (i, n) => (1 - Math.pow(1 + i / 100, -n)) / (i / 100) };
chk('tvm-pv', money(20000 * F('PV', 3, 16)), { 0: money(20000 * F('PV', 12, 4)), 2: money(20000 * F('PV', 3, 4)), 3: money(20000 * F('PV', 12, 16)), 4: money(20000 * F('FV', 3, 16)) });
ok('tvm-n factor row', S.findN('PV', 3, 0.623) === 16 && find('tvm-n').opts[find('tvm-n').a] === 16 / 4 + ' years');
chk('tvm-due', money(3000 * F('FVA', 6, 8) * 1.06), { 0: money(3000 * F('FVA', 6, 8)), 2: money(3000 * F('FVA', 6, 8) * 1.12), 3: money(3000 * F('PVA', 6, 8) * 1.06), 4: money(3000 * 8) });
chk('tvm-pmt', money(S.annuityPayment(50000, 'PVA', 8, 5)), { 0: money(50000 / 5), 2: money(50000 / F('FVA', 8, 5)), 3: money(S.annuityPayment(50000, 'PVA', 8, 5, true)) });
eqn('TVM simple', 10000 * 0.10 * 5, 5000); eqn('TVM compound exact', 10000 * X.FV(10, 5), 16105); eqn('TVM compound table', S.tvmLump(10000, 'FV', 10, 5), 16100);
[['FV', 10, 5, 1.610, 1.6105], ['FVA', 8, 7, 8.925, 8.9228], ['PVA', 10, 3, 2.487, 2.4869], ['PVA', 0.5, 25, 23.445, 23.4456]].forEach(([k, i, n, t, e]) => { ok(`TVM table ${k} ${i}/${n}`, F(k, i, n) === t); ok(`TVM exact ${k} ${i}/${n}`, X[k](i, n).toFixed(4) === e.toFixed(4), X[k](i, n)); });
eqn('TVM ex1a', S.tvmLump(10000, 'FV', 10, 5), 16100); eqn('TVM ex1b', S.tvmLump(10000, 'FV', 5, 10), 16290);
eqn('TVM ex2a', S.tvmLump(25000, 'PV', 6, 6), 17625); eqn('TVM ex2b', S.tvmLump(25000, 'PV', 3, 12), 17525); eqn('TVM ex2 int', 25000 - 17625, 7375); eqn('TVM ex2 int b', 25000 - 17525, 7475);
eqn('TVM ex3 factor', Math.round(34440 / 70000 * 1000) / 1000, 0.492); ok('TVM ex3 n', S.findN('PV', 3, 0.492) === 24 && S.findN('FV', 3, 2.033) === 24); eqn('TVM ex3 FV factor', Math.round(70000 / 34440 * 1000) / 1000, 2.033);
ok('TVM ex3 neighbours', F('PV', 3, 22) === 0.522 && F('PV', 3, 23) === 0.507);
eqn('TVM ex4a', S.tvmAnnuity(5000, 'FVA', 12, 5), 31765); eqn('TVM ex4 int', 31765 - 25000, 6765); eqn('TVM ex4b', S.tvmAnnuity(2500, 'FVA', 6, 10), 32950); eqn('TVM ex4b exact', 2500 * X.FVA(6, 10), 32952); eqn('TVM ex4c', S.tvmAnnuity(2500, 'FVA', 6, 10, true), 34927);
eqn('TVM ex5a', S.tvmAnnuity(10000, 'PVA', 10, 3), 24870); eqn('TVM ex5 int', 30000 - 24870, 5130); eqn('TVM ex5b base', 5000 * F('PVA', 5, 6), 25380); eqn('TVM ex5b', S.tvmAnnuity(5000, 'PVA', 5, 6, true), 26649);
eqn('TVM ex6 factor', 192780 / (20000 * 1.08), 8.925); ok('TVM ex6 n', S.findN('FVA', 8, 8.925) === 7); ok('TVM ex6 exact not in table', X.FVA(8, 7).toFixed(3) === '8.923');
eqn('TVM rate factor', 21440 / 10000, 2.144); ok('TVM rate = 10%', S.findRate('FV', 8, 2.144) === 10 && F('FV', 9, 8) === 1.992);
eqn('TVM cost B', S.tvmAnnuity(30000, 'PVA', 8, 4), 99360); eqn('TVM cost C', S.tvmLump(125000, 'PV', 8, 3), 99125); ok('TVM cost C lowest', 99125 < 99360 && 99360 < 100000);
eqn('TVM hw9 financed', 33500 - 5366, 28134); eqn('TVM hw9 pmt', S.annuityPayment(28134, 'PVA', 0.5, 25), 1200);
eqn('TVM ex7 opt2', S.tvmLump(110000, 'PV', 10, 5), 68310); eqn('TVM ex7 opt3', S.tvmAnnuity(14000, 'PVA', 10, 7), 68152);
// Debt: loan tables (S.amortize), lease table with forced last row (S.leaseTable), cents tables recomputed here
const c2 = (x) => Math.round(x * 100) / 100;
chk('debt-int', money(40000 * 0.10 * 6 / 12), { 1: money(40000 * 0.05 * 6 / 12), 2: money(40000 * 0.10), 3: money(5200), 4: money(5200 - 2000) });
chk('debt-amz', money(31700 / 5), { 0: money(31700 / 4), 2: money(40000 / 5), 3: money(10000), 4: money(31700 * 0.10) });
chk('debt-tie', S.tie(90000, 30000, 20000).toFixed(1), { 0: (90000 / 20000).toFixed(1), 1: ((90000 + 30000) / 20000).toFixed(1), 3: ((90000 + 20000) / 20000).toFixed(1), 4: (20000 / 140000).toFixed(2) });
{ const e1 = S.amortize(40000, 5200, 10, 6, 3, 0); [[2000, 3200, 36800], [1840, 3360, 33440], [1672, 3528, 29912]].forEach((r, k) => { eqn('DEBT ex1 int' + k, e1[k].int, r[0]); eqn('DEBT ex1 prin' + k, e1[k].prin, r[1]); eqn('DEBT ex1 bal' + k, e1[k].bal, r[2]); }); }
{ const e2 = S.amortize(240000, 4640, 6, 1, 4, 0); [[1200, 3440, 236560], [1183, 3457, 233103], [1166, 3474, 229629], [1148, 3492, 226137]].forEach((r, k) => { eqn('DEBT ex2 int' + k, e2[k].int, r[0]); eqn('DEBT ex2 prin' + k, e2[k].prin, r[1]); eqn('DEBT ex2 bal' + k, e2[k].bal, r[2]); });
  eqn('DEBT ex2 interest total', e2.reduce((a, r) => a + r.int, 0), 4697); eqn('DEBT ex2 principal total', e2.reduce((a, r) => a + r.prin, 0), 13863); eqn('DEBT ex2 cash', 4 * 4640, 18560); eqn('DEBT ex2 JE', 1200 + 3440, 4640); }
{ const h5 = S.amortize(200000, 2200, 12, 1, 2, 0); eqn('DEBT hw5 nov int', h5[0].int, 2000); eqn('DEBT hw5 nov prin', h5[0].prin, 200); eqn('DEBT hw5 dec int', h5[1].int, 1998); eqn('DEBT hw5 dec prin', h5[1].prin, 202); }
{ const b0 = 55816.38, i1 = c2(b0 * 0.06), p1 = c2(16100 - i1), b1 = c2(b0 - p1), i2 = c2(b1 * 0.06), p2 = c2(16100 - i2);
  ok('DEBT hw7 row1', i1 === 3348.98 && p1 === 12751.02 && b1 === 43065.36, [i1, p1, b1]); ok('DEBT hw7 row2', i2 === 2583.92 && p2 === 13516.08, [i2, p2]);
  ok('DEBT hw7 current', c2(p1 + p2) === 26267.10 && find('debt-cur').opts[find('debt-cur').a] === '$26,267.10'); ok('DEBT hw7 long-term', c2(b0 - p1 - p2) === 29549.28 && find('debt-cur').opts[4] === '$29,549.28'); ok('DEBT hw7 two payments', find('debt-cur').opts[0] === '$32,200.00'); }
{ const pv = S.tvmAnnuity(10000, 'PVA', 10, 4), t = S.leaseTable(pv, 10000, 10, 4); eqn('DEBT ex3 PV', pv, 31700);
  [[3170, 6830, 24870], [2487, 7513, 17357], [1736, 8264, 9093], [907, 9093, 0]].forEach((r, k) => { eqn('DEBT ex3 int' + k, t[k].int, r[0]); eqn('DEBT ex3 prin' + k, t[k].prin, r[1]); eqn('DEBT ex3 bal' + k, t[k].bal, r[2]); });
  eqn('DEBT ex3 unforced leaves $2', 9093 - (10000 - Math.round(9093 * 0.10)), 2); eqn('DEBT ex3 amort term', pv / 4, 7925); eqn('DEBT ex3 amort life', pv / 5, 6340); eqn('DEBT ex3 JE', 3170 + 6830, 10000); eqn('DEBT ex3 T sum', 6830 + 7513 + 8264 + 9093, 31700); }
{ const pv = S.tvmAnnuity(5000, 'PVA', 15, 5); eqn('DEBT hw4 PV', pv, 16760); eqn('DEBT hw4 int', Math.round(pv * 0.15), 2514); eqn('DEBT hw4 prin', 5000 - 2514, 2486); eqn('DEBT hw4 DDB', S.ddbSchedule(pv, 0, 8, 1)[0].exp, 4190); }
{ let b = c2(60000 * S.factor('PVA', 9, 7)); ok('DEBT hw2 PV', b === 301980); for (let y = 0; y < 2; y++) b = c2(b - c2(60000 - c2(b * 0.09))); const cur = c2(60000 - c2(b * 0.09)); ok('DEBT hw2 balance 2027', b === 233382.44, b); ok('DEBT hw2 current', cur === 38995.58, cur); ok('DEBT hw2 long-term', c2(b - cur) === 194386.86); }
chk('debt-cur2', money(3360 + 3528), { 0: money(2 * 5200), 2: money(3360), 3: money(36800), 4: money(36800 - 3360 - 3528) });
eqn('DEBT TIE example', S.tie(50000, 20000, 10000), 8); eqn('DEBT TIE NI only', 50000 / 10000, 5);
console.log(`\n${pass} watch checks passed, ${fail} failures.`);
process.exit(fail ? 1 : 0);
