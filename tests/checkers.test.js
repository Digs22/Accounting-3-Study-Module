// Run: node tests/checkers.test.js — independent checkers for every generator.
// Each checker is written separately from js/engine.js and uses a different method (fresh parse of the printed factor
// table text file, ledger/loop simulations instead of closed forms, month-by-month depreciation, etc.).
// For every skill × level it runs N randomized versions and checks: the generator's answer equals the checker's,
// exactly one correct choice after MC conversion, 5 distinct choices, no distractor equivalent to the answer,
// sane values, and that the written solution states the same answer.
const fs = require('fs'), path = require('path');
require('../app/js/engine.js');
const E = globalThis.ENGINE;
const N = +(process.env.N || 2000);
let pass = 0, fail = 0; const fails = {};
const bad = (key, msg) => { fail++; fails[key] = (fails[key] || 0) + 1; if (fails[key] <= 3) console.log('FAIL', key, msg); };

// ---- independent factor table: parsed from the printed table's text (S14), not from engine.js ----
const txt = fs.readFileSync(path.join(__dirname, '../sources/text/90117556__tvm_table_factors.txt'), 'utf8');
const RATES = [0.5, 3, 5, 6, 8, 9, 10, 12, 15, 20], T = {};
txt.split(/(Future Value of a Lump-Sum|Present Value of a Lump-Sum|Future Value of an Annuity|Present Value of an Annuity)/).reduce((name, part) => {
  const k = { 'Future Value of a Lump-Sum': 'FV', 'Present Value of a Lump-Sum': 'PV', 'Future Value of an Annuity': 'FVA', 'Present Value of an Annuity': 'PVA' }[part];
  if (k) return k; if (name) { T[name] = {}; part.split('\n').forEach(l => { const p = l.trim().split(/\s+/); if (p.length === 11 && /^\d+$/.test(p[0])) T[name][+p[0]] = p.slice(1).map(Number); }); }
  return null;
}, null);
const tf = (k, i, n) => { const row = T[k][n]; if (!row) throw new Error(`no row ${k} n=${n}`); const j = RATES.indexOf(i); if (j < 0) throw new Error(`no rate ${i}`); return row[j]; };
const r0 = (x) => Math.round(x + 1e-9), c2 = (x) => Math.round(x * 100) / 100;

// ---- checkers: data → expected answer (independent re-computation) ----
const C = {
  tvm_lump: (d) => { const i = d.Ra / d.k, n = d.y * d.k, v = r0(d.amt * tf(d.dir, i, n)); return d.ask === 'value' ? v : d.dir === 'FV' ? v - d.amt : d.amt - v; },
  tvm_solve: (d) => {
    if (d.mode === 'n') { const i = d.Ra / d.k, ratio = d.route === 'PV' ? d.pv / d.fv : d.fv / d.pv; const ns = Object.keys(T[d.route]).map(Number).filter(n => Math.abs(T[d.route][n][RATES.indexOf(i)] - ratio) < 0.0006); if (ns.length !== 1) throw new Error('n not unique'); return ns[0] / d.k; }
    const ratio = d.pv / d.fv, hits = RATES.filter((i, j) => Math.abs(T.PV[d.n][j] - ratio) < 0.0006); if (hits.length !== 1) throw new Error('rate not unique'); return hits[0];
  },
  tvm_annuity: (d) => { const i = d.Ra / d.k, n = d.y * d.k; let f = tf(d.kind, i, n); if (d.due) f = f * (100 + i) / 100; const v = r0(d.pmt * f), tot = d.pmt * n; return d.ask === 'value' ? v : d.kind === 'FVA' ? v - tot : tot - v; },
  tvm_payment: (d) => {
    if (d.mode === 'pmt') return r0(d.amt / (tf(d.target, d.i, d.n) * (d.due ? (100 + d.i) / 100 : 1)));
    if (d.mode === 'n') { const ratio = d.fv / (d.pmt * (d.due ? (100 + d.i) / 100 : 1)); const ns = Object.keys(T.FVA).map(Number).filter(n => Math.abs(T.FVA[n][RATES.indexOf(d.i)] - ratio) < 0.0006); if (ns.length !== 1) throw new Error('n'); return ns[0]; }
    const ratio = d.pv / d.pmt, hits = RATES.filter((i, j) => Math.abs(T.PVA[d.n][j] - ratio) < 0.0006); if (hits.length !== 1) throw new Error('rate'); return hits[0];
  },
  tvm_compare: (d) => { const pv = [d.now, r0(d.lump * tf('PV', d.i, d.lumpN)), r0(d.pmt * tf('PVA', d.i, d.annN) * (d.due ? (100 + d.i) / 100 : 1))]; if (!d.which) return pv[d.opt]; const target = d.pay ? Math.min(...pv) : Math.max(...pv); return pv.indexOf(target); },
  ppe_capitalize: (d) => { let cap = d.price, exp = 0; d.caps.forEach(x => cap += x[2]); d.exps.forEach(x => exp += x[2]); return d.ask === 'cap' ? cap : d.ask === 'exp' ? exp : cap + exp; },
  ppe_lumpsum: (d) => { const tot = d.mv.reduce((a, b) => a + b, 0); return d.price * d.mv[d.k] / tot + d.extra; },
  ppe_methods: (d) => {
    const dep = d.cost - d.res;
    if (d.m === 'UOP') { let acc = 0; for (let y = 0; y < d.year; y++) acc += dep * d.use[y] / d.units; return d.ask === 'exp' ? dep * d.use[d.year - 1] / d.units : d.cost - acc; }
    // month-by-month for SL; cumulative-fraction for SYD; fresh floor loop for DDB
    const exps = [];
    if (d.m === 'SL') { let monthsSoFar = 0; for (let y = 1; y <= d.year; y++) { const m = y === 1 ? d.first : 12, before = Math.min(dep, dep * monthsSoFar / (d.life * 12)); monthsSoFar += m; exps.push(Math.min(dep, dep * monthsSoFar / (d.life * 12)) - before); } }
    else if (d.m === 'SYD') { const sum = d.life * (d.life + 1) / 2; for (let y = 1; y <= d.year; y++) exps.push(dep * (d.life + 1 - y) / sum); }
    else { let book = d.cost; for (let y = 1; y <= d.year; y++) { let x = book * (2 / d.life); if (y === 1) x = x * d.first / 12; if (book - x < d.res) x = book - d.res; if (x < 0) x = 0; exps.push(x); book = book - x; } }
    const acc = exps.reduce((a, b) => a + b, 0), v = d.ask === 'exp' ? exps[d.year - 1] : d.ask === 'bv' ? d.cost - acc : acc; return c2(v);
  },
  ppe_change: (d) => {
    if (d.kind === 'uop') { const acc = d.cost * d.used / d.units; return c2((d.cost + d.capex - acc) * d.use2 / (d.units + d.addU - d.used)); }
    const dep = d.cost - d.res, sum = d.life * (d.life + 1) / 2;
    let acc = 0; for (let y = 1; y <= d.used; y++) acc += d.kind === 'syd' ? dep * (d.life + 1 - y) / sum : dep / d.life;
    const base = d.cost + d.capex - acc - d.newRes, rem = d.newLife - d.used;
    return c2(d.kind === 'syd' ? base * (rem + 1 - d.yr) / (rem * (rem + 1) / 2) : base / rem);
  },
  ppe_disposal: (d) => {
    let acc = 0;
    if (d.m === 'SL') acc = (d.cost - d.res) / d.life / 12 * (d.full * 12 + d.months);
    else { let book = d.cost; for (let y = 1; y <= d.full + (d.months ? 1 : 0); y++) { let x = book * 2 / d.life; if (book - x < d.res) x = Math.max(0, book - d.res); if (y > d.full) x = x * d.months / 12; acc += x; book -= x; } }
    acc = c2(acc); const bv = d.cost - acc; return d.ask === 'gl' ? c2(d.cash - bv) : d.ask === 'bv' ? bv : acc;
  },
  debt_amort: (d) => {
    const rows = []; let bal = d.P; const n = d.m + (d.ask === 'cur' ? 12 / d.months : 0);
    for (let k = 0; k < n; k++) { const int = Math.round(bal * d.rate * d.months / 1200 + 1e-9); const prin = d.pmt - int; bal -= prin; rows.push([int, prin, bal]); }
    if (d.ask === 'int1') return rows[0][0]; if (d.ask === 'prin1') return rows[0][1]; if (d.ask === 'intk') return rows[d.m - 1][0]; if (d.ask === 'bal') return rows[d.m - 1][2];
    if (d.ask === 'fin') return rows.reduce((s, x) => s + x[1], 0); if (d.ask === 'op') return rows.reduce((s, x) => s + x[0], 0);
    return rows.slice(d.m).reduce((s, x) => s + x[1], 0);
  },
  debt_lease: (d) => {
    const pv = r0(d.pmt * tf('PVA', d.rate, d.n)), life = d.transfer ? d.econ : d.n, amort = d.method === 'SL' ? r0(pv / life) : r0(pv * 2 / life);
    const ints = [], bals = []; let bal = pv;
    for (let k = 1; k <= d.n; k++) { if (k < d.n) { const i = Math.round(bal * d.rate / 100 + 1e-9); ints.push(i); bal = bal - (d.pmt - i); } else { ints.push(d.pmt - bal); bal = 0; } bals.push(bal); }
    return { pv, amort, int1: ints[0], intk: ints[d.yk - 1], bal: bals[d.yk - 1], exp1: ints[0] + amort, last: ints[d.n - 1] }[d.ask];
  },
  debt_ratios: (d) => ({ de: c2(d.TL / d.TE), tie: c2((d.NI + d.TAX + d.INT) / d.INT) })[d.ask],
  eq_issue: (d) => d.ask === 'pic' ? d.sh * d.price - d.sh * d.par : d.ask === 'stock' ? d.sh * d.par : d.ask === 'avg' ? d.price : c2((d.sh * d.price + d.sh2 * d.price2) / (d.sh + d.sh2)),
  eq_treasury: (d) => { // ledger simulation
    const L = { cash: 0, cs: 0, picC: 0, ts: 0, tsSh: 0, picT: 0, re: 0, out: 0 }, rec = [];
    L.cash += d.N * d.p0; L.cs += d.N * d.par; L.picC += d.N * (d.p0 - d.par); L.out = d.N;
    L.ts += d.T * d.cost; L.tsSh += d.T; L.out -= d.T;
    const reissue = (sh, px) => { const cashIn = sh * px, atCost = sh * d.cost; let pic = 0, re = 0; if (cashIn >= atCost) { L.picT += cashIn - atCost; pic = -(cashIn - atCost); } else { let gap = atCost - cashIn; pic = Math.min(gap, L.picT); L.picT -= pic; gap -= pic; re = gap; } L.ts -= atCost; L.tsSh -= sh; L.out += sh; rec.push({ pic, re }); };
    if (d.r1) reissue(d.r1, d.p1); const after1 = { out: L.out, picT: L.picT };
    const simple = ['pict1', 'ts', 'out1'].indexOf(d.ask) >= 0;
    if (d.ask === 'pict1') return after1.picT; if (d.ask === 'ts') return d.T * d.cost; if (d.ask === 'out1') return after1.out;
    if (!simple) reissue(d.r2, d.p2); const last = rec[rec.length - 1];
    return { re: last.re, picdebit: last.pic, out: L.out, tsbal: L.ts, pictbal: L.picT }[d.ask];
  },
  eq_dividends: (d) => {
    if (d.lvl === 1) { const p = d.ppar * d.psh * d.prate / 100, c = (d.iss - d.tre) * d.dps; return { total: p + c, common: c, pref: p }[d.ask]; }
    let arrears = d.arrears0, out; for (let y = 0; y < d.yk; y++) { const owe = d.annual + (d.cum ? arrears : 0), pp = Math.min(owe, d.avail[y]); out = { pref: pp, common: d.avail[y] - pp }; arrears = d.cum ? owe - pp : 0; out.arrears = arrears; }
    return out[d.ask];
  },
  eq_se: (d) => {
    const pref = d.psh * d.ppar, cs = d.ciss * d.cpar, picP = d.psh * (d.pprice - d.ppar), picC = d.ciss * (d.cprice - d.cpar), endRE = d.begRE + d.ni - d.divs, ts = d.tsh * d.tcost;
    return { pref, out: d.ciss - d.tsh, tcost: ts / d.tsh, avgc: (cs + picC) / d.ciss, picp: picP, total: pref + cs + picP + picC + endRE - ts, cdiv: d.divs - d.ppar * d.prate / 100 * d.psh }[d.ask];
  },
  eq_ratios: (d) => { const eps = (d.ni - d.pd) / d.out; return { roe: c2(100 * d.ni * 2 / (d.beg + d.end)), roe_ni: c2(100 * d.ni * 2 / (d.beg + d.end)), eps: c2(eps), eps_ni: c2(eps), pe: c2(d.price / eps) }[d.ask]; },
};
// rearranged debt-ratio asks (ni/tl) are checked from the stem's numbers
const parseMoney = (s) => +s.replace(/[$,]/g, '');

const strip = (h) => String(h).replace(/<[^>]+>/g, ' ');
let totalQ = 0;
Object.keys(E.SKILLS).filter(s => E.SKILLS[s].gen).forEach(skill => {
  if (!C[skill]) { bad(skill, 'no checker'); return; }
  for (let level = 1; level <= 3; level++) {
    const key = `${skill} L${level}`; let ok = 0;
    for (let k = 0; k < N; k++) {
      const seed = 1000003 * level + k * 7919 + skill.length * 31; let q, mc;
      try { q = E.generate(skill, level, seed); mc = E.toMC(q, E.rng(seed + 1)); } catch (e) { bad(key, 'generator threw ' + e.message); continue; }
      totalQ++;
      let want;
      try {
        if (skill === 'debt_ratios' && (q.data.ask === 'ni' || q.data.ask === 'tl')) { const nums = strip(q.stem).match(/\$[\d,]+|\d+(\.\d+)?(?= )/g); const t2 = parseFloat(strip(q.stem).match(/ratio (?:was|of) ([\d.]+)/)[1]); want = q.data.ask === 'ni' ? t2 * q.data.INT - q.data.TAX - q.data.INT : t2 * q.data.TE; }
        else want = C[skill](q.data);
      } catch (e) { bad(key, 'checker threw ' + e.message + ' seed ' + seed); continue; }
      const tol = q.type === 'mc' ? 0 : Math.max(q.tol, 1e-6);
      // 1. same answer
      if (!isFinite(q.answer) || Math.abs(q.answer - want) > tol) { bad(key, `answer ${q.answer} vs checker ${want} (seed ${seed})`); continue; }
      // 2. sane values / text
      const text = q.stem + q.ask + q.solution.join(' ');
      if (/NaN|undefined|Infinity|null/.test(text)) { bad(key, 'bad text seed ' + seed); continue; }
      if (q.type !== 'mc' && q.fmt !== 'gl' && q.answer < 0) { bad(key, 'negative answer ' + q.answer); continue; }
      if (q.type !== 'mc' && Math.abs(q.answer) > 5e8) { bad(key, 'implausible size ' + q.answer); continue; }
      if (!q.obj || !q.obj.length || !q.src || !q.src.length || !q.method || !q.id) { bad(key, 'missing metadata'); continue; }
      // 3. MC: one correct, distinct, no equivalent distractors
      if (mc.choices.length !== 5 || new Set(mc.choices).size !== 5) { bad(key, 'choices not 5 distinct ' + mc.choices); continue; }
      if (q.type === 'mc') { if (mc.correct !== want) { bad(key, 'mc key mismatch'); continue; } }
      else {
        const vals = mc.choiceVals, within = vals.filter(v => Math.abs(v - want) <= tol);
        if (within.length !== 1 || Math.abs(vals[mc.correct] - want) > tol) { bad(key, `not exactly one correct choice ${mc.choices} (seed ${seed})`); continue; }
        const gap = E.gapFor(q); let close = false; for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) if (Math.abs(vals[a] - vals[b]) < gap - 1e-9) close = true;
        if (close) { bad(key, 'two choices too close ' + mc.choices); continue; }
        if (q.fmt !== 'gl' && vals.some(v => v < 0)) { bad(key, 'negative choice ' + mc.choices); continue; }
      }
      // 4. explanation states the answer
      const last = strip(q.solution[q.solution.length - 1]);
      const shown = q.type === 'mc' ? 'Option ' + (want + 1) : E.fmtVal(q.answer, q.fmt);
      if (!strip(q.solution.join(' ')).includes(shown) || (q.type !== 'mc' && !last.includes(shown))) { bad(key, `solution does not state ${shown} (seed ${seed})`); continue; }
      ok++;
    }
    if (ok === N) pass++; else console.log(`  ${key}: ${ok}/${N} ok`);
  }
});
console.log(`${totalQ} generated questions checked; ${pass} skill-levels fully passed, ${fail} failures`);
process.exitCode = fail ? 1 : 0;
