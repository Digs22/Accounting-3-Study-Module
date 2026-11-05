// Run: node tests/journal.test.js — journal-entry lab (account bank, generated entries, grading) and the
// T-Account Mastery Lab (independent checker: recomputes every ending balance / X by its own ledger walk).
require('../app/js/taccount.js'); require('../app/js/engine.js'); require('../app/js/journal.js');
const J = globalThis.JE_CORE, T = globalThis.TACCT; let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) pass++; else { fail++; if (fail < 25) console.log('FAIL', name, extra || ''); } };

// 1. account bank: type ↔ normal balance
const NB = { Asset: 'D', Expense: 'D', 'Contra Revenue': 'D', 'Contra Equity': 'D', Liability: 'C', Equity: 'C', Revenue: 'C', 'Contra Asset': 'C' };
Object.entries(J.A).forEach(([id, a]) => ok('normal balance ' + id, NB[a[1]] === a[2], a));
ok('treasury stock is contra equity, debit', J.A.ts[1] === 'Contra Equity' && J.A.ts[2] === 'D');
ok('accumulated depreciation contra asset, credit', J.A.accdep[1] === 'Contra Asset' && J.A.accdep[2] === 'C');
const seen = {}; Object.entries(J.A).forEach(([id, a]) => [a[0]].concat(a[4]).forEach(al => { const n = J.norm(al); if (seen[n] && seen[n] !== id) ok('duplicate alias ' + al, false); seen[n] = id; }));
ok('alias: APIC common', J.matchAccount('Additional Paid-in Capital - Common') === 'picc');
ok('alias: gain on sale of machine', J.matchAccount('Gain on Sale of Machine') === 'gain');

// 2. every entry generator, many seeds: balanced, valid, correct key grades correct
let gens = 0;
J.GEN_KEYS.forEach(k => { let good = true; for (let s = 0; s < 500; s++) { const x = J.makeEntry(k, s * 31 + 7); gens++;
  const d = x.lines.filter(l => l.side === 'D').reduce((t, l) => t + l.amt, 0), c = x.lines.filter(l => l.side === 'C').reduce((t, l) => t + l.amt, 0);
  if (Math.abs(d - c) > 0.005) { good = false; ok('balanced ' + k, false, s); break; }
  if (x.lines.some(l => !J.A[l.a] || !(l.amt > 0))) { good = false; ok('valid lines ' + k, false, JSON.stringify(x.lines)); break; }
  if (new Set(x.lines.map(l => l.a)).size !== x.lines.length || /NaN|undefined/.test(x.text + JSON.stringify(x.lines))) { good = false; ok('text/dup ' + k, false, s); break; }
  if (![3, 4, 5].includes(x.level) || !['PPE', 'DEBT', 'EQ'].includes(x.unit) || !(x.obj && x.obj.length)) { good = false; ok('meta ' + k, false); break; }
  const rows = x.lines.map((l, i) => ({ i, acct: J.name(l.a), dr: l.side === 'D' ? String(l.amt) : '', cr: l.side === 'C' ? String(l.amt) : '' }));
  if (!J.gradeEntry(x, rows).correct) { good = false; ok('key grades correct ' + k, false, s); break; }
  const rev = rows.map(r => ({ ...r, dr: r.cr, cr: r.dr })); if (J.gradeEntry(x, rev).correct) { good = false; ok('reversed entry rejected ' + k, false); break; }
} ok('generator ' + k, good); });

// 3. course-specific entries (Prof. Smith's conventions)
const sig = (k, s) => J.makeEntry(k, s || 11).lines.map(l => l.side + ':' + l.a).sort().join(',');
ok('buy asset: capitalize + expense repair', sig('buy_asset') === 'C:cash,D:equip,D:repexp');
ok('overhaul is capitalized', sig('overhaul') === 'C:cash,D:equip'); ok('routine repair is expensed', sig('repair') === 'C:cash,D:repexp');
ok('depreciation credits Accumulated Depreciation', sig('dep_sl') === 'C:accdep,D:depexp');
ok('lease amortization credits Leased Asset', sig('lease_amort') === 'C:lasset,D:amexp');
ok('lease inception', sig('lease_start') === 'C:lliab,D:lasset');
ok('treasury purchase at cost', sig('buy_treasury') === 'C:cash,D:ts');
ok('reissue above cost → PIC–Treasury (no gain)', sig('reissue_above') === 'C:pict,C:ts,D:cash');
ok('dividend declaration → Dividends Payable', sig('div_declare') === 'C:divpay,D:div');
for (let s = 0; s < 300; s++) { const x = J.makeEntry('reissue_below', s), pic = x.lines.find(l => l.a === 'pict'), re = x.lines.find(l => l.a === 're'), ts = x.lines.find(l => l.a === 'ts'), cash = x.lines.find(l => l.a === 'cash'), avail = +x.text.match(/a \$([\d,]+) balance/)[1].replace(/,/g, '');
  const short = ts.amt - cash.amt; if (Math.abs((pic ? pic.amt : 0) - Math.min(avail, short)) > 0.01 || Math.abs((re ? re.amt : 0) - Math.max(0, short - avail)) > 0.01) { ok('below-cost reissue PIC then RE', false, s); break; } }
for (let s = 0; s < 300; s++) { const x = J.makeEntry('sell_asset', s), cost = x.lines.find(l => l.a === 'equip').amt, acc = x.lines.find(l => l.a === 'accdep').amt, cash = x.lines.find(l => l.a === 'cash').amt, g = x.lines.find(l => l.a === 'gain'), lo = x.lines.find(l => l.a === 'loss');
  if (Math.abs((g ? g.amt : -lo.amt) - (cash - (cost - acc))) > 0.01) { ok('sale gain/loss = cash − book value', false, s); break; } }
pass++;

// 4. grading rules
const ex = J.makeEntry('mortgage_payment', 5), good = ex.lines.map((l, i) => ({ i, acct: J.name(l.a), dr: l.side === 'D' ? String(l.amt) : '', cr: l.side === 'C' ? String(l.amt) : '' }));
ok('missing line flagged', !J.gradeEntry(ex, good.slice(1)).correct && J.gradeEntry(ex, good.slice(1)).res.complete === false);
ok('wrong amount flagged', J.gradeEntry(ex, good.map((r, i) => i === 0 ? { ...r, dr: String(+r.dr + 5) } : r)).res.amounts === false);
ok('extra account flagged', J.gradeEntry(ex, good.concat([{ i: 9, acct: 'Land', dr: '10', cr: '' }])).res.noExtra === false);
ok('dividends may be debited to Retained Earnings', J.gradeEntry(J.makeEntry('div_declare', 3), J.makeEntry('div_declare', 3).lines.map((l, i) => ({ i, acct: l.a === 'div' ? 'Retained Earnings' : J.name(l.a), dr: l.side === 'D' ? String(l.amt) : '', cr: l.side === 'C' ? String(l.amt) : '' }))).correct);

// 5. T-account component: professor's convention
const spec = { name: 'Accumulated Depreciation', normal: 'C', beg: 45000, entries: [{ side: 'C', label: 'Depreciation', amt: 12000 }, { side: 'D', label: 'Sold', amt: 16000 }] };
ok('component ending', T.ending(spec) === 41000); ok('component ending on normal side', T.rows(spec).slice(-1)[0].side === 'C');
ok('component solves X', T.solve({ ...spec, unknown: 1, end: 41000 }) === 16000 && T.solve({ ...spec, unknown: 'beg', end: 41000 }) === 45000);
ok('component html', /Beginning balance/.test(T.html(spec)) && /\$41,000/.test(T.html(spec)));

// 6. T-Account Mastery Lab: independent checker (own ledger walk), N problems per level
const N = +(process.env.N || 2000), walk = (beg, normal, ev) => { let d = normal === 'D' ? beg : 0, c = normal === 'C' ? beg : 0; ev.forEach(e => { if (e.side === 'D') d += e.amt; else c += e.amt; }); return normal === 'D' ? d - c : c - d; };
for (let lv = 1; lv <= 4; lv++) { let good2 = 0;
  for (let k = 0; k < N; k++) { const p = J.tGen(lv, 7000 + lv * 100003 + k * 13);
    let bad = false; const resp = {};
    p.fields.forEach(f => { resp[f.key] = f.answer; });
    p.accounts.forEach(ac => { const ev = p.events.filter(e => e.acct === ac.id); if (ev.some(e => !(e.amt > 0))) bad = true; const end = walk(ac.beg, ac.normal, ev); if (end < 0) bad = true;
      const fEnd = p.fields.find(f => f.key === 'end' || f.key === 'end_' + ac.id); if (fEnd && Math.abs(fEnd.answer - Math.abs(end)) > 0.005) bad = true;
      const fSide = p.fields.find(f => f.key === 'endside' || f.key === 'endside_' + ac.id); if (fSide && !fSide.zeroOk && fSide.answer !== (end >= 0 ? ac.normal : (ac.normal === 'D' ? 'C' : 'D'))) bad = true;
      if (lv === 1 && (p.fields[0].answer !== J.A[ac.id][1] || p.fields[1].answer !== J.A[ac.id][2])) bad = true; });
    if (lv === 4) [0, 1].forEach(k => { let d = 0; p.entries[k].lines.forEach(l => { const t = J.A[l.a][1]; if (t === 'Revenue') d += l.side === 'C' ? l.amt : -l.amt; else if (t === 'Expense') d += l.side === 'D' ? -l.amt : l.amt; }); if (p.fields.find(f => f.key === 'ni' + (k + 1)).answer !== (d > 0 ? 'Increase' : d < 0 ? 'Decrease' : 'No effect')) bad = true; });
    if (p.fields.some(f => f.kind === 'side' && !f.key.startsWith('endside') && !f.why)) bad = true;
    p.events.forEach(e => { const inc = (J.T_EVENTS[e.acct] || []).find(x => x[0] === e.text); if (inc && e.side !== (inc[1] === 'inc' ? J.A[e.acct][2] : (J.A[e.acct][2] === 'D' ? 'C' : 'D'))) bad = true; });
    if (lv === 3) { const ac = p.accounts[0], x = T.solve({ normal: ac.normal, beg: ac.beg, entries: p.events, unknown: p.unknown, end: p.end }); if (Math.abs(x - p.fields[0].answer) > 0.005) bad = true; }
    if (lv === 4) { const lines = p.entries[0].lines.concat(p.entries[1].lines); if (lines.length !== p.events.length || lines.some((l, i) => l.a !== p.events[i].acct || l.side !== p.events[i].side || l.amt !== p.events[i].amt)) bad = true; }
    const g = J.tGrade(p, resp); if (!g.correct) bad = true;
    // one wrong field → exactly that field marked wrong with a ta- tag
    const f0 = p.fields[k % p.fields.length], wrong = Object.assign({}, resp); wrong[f0.key] = f0.kind === 'amount' ? f0.answer + 1000 : f0.kind === 'side' ? (f0.answer === 'D' ? 'C' : 'D') : f0.kind === 'type' ? (f0.answer === 'Asset' ? 'Liability' : 'Asset') : f0.kind === 'effect' ? (f0.answer === 'Increase' ? 'Decrease' : 'Increase') : 'Land and Buildings';
    const g2 = J.tGrade(p, wrong); if (!f0.zeroOk && (g2.right !== p.fields.length - 1 || !/^ta-/.test(g2.fields[f0.key].tag || ''))) bad = true;
    if (!bad) good2++; else if (good2 === k && k < 3) console.log('T-lab problem failed', lv, JSON.stringify(p).slice(0, 300)); }
  ok(`T-lab level ${lv}: ${good2}/${N}`, good2 === N, `${good2}/${N}`); }
ok('T-lab direction tag', (() => { const p = J.tGen(3, 99); const alt = J.tAlternatives(p).find(a => Math.abs(a - p.fields[0].answer) > 0.5); return alt === undefined || J.tGrade(p, { x: alt }).fields.x.tag === 'ta-direction'; })());

console.log(`${pass} passed, ${fail} failed (${gens} generated entries; ${4 * N} T-account problems)`);
process.exitCode = fail ? 1 : 0;
