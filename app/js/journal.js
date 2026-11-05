/* Journal Entries & Account Mastery Lab — Exam 3.
   Accounts and entries follow Prof. Smith's Exam 3 materials: capitalized acquisition costs (repairs after use expensed),
   lump-sum allocation, depreciation to Accumulated Depreciation, capital vs revenue expenditures, sale of PP&E with
   gain/loss (asset removed at cost); notes and mortgages split into interest and principal; leases (Dr Leased Asset /
   Cr Lease Liability at PV; amortization credits Leased Asset); stock at par with Paid-in Capital; treasury stock at cost,
   below-cost reissue from PIC–Treasury then Retained Earnings; dividends declared to Dividends Payable. Core logic is pure
   (tests/journal.test.js). */
(function (root) {
  'use strict';
  const E = root.ENGINE;
  const R = E.R, money = E.money;

  // ---------------- account bank ----------------
  // [name, type, normal balance, unit, aliases]
  const A = {
    cash: ['Cash', 'Asset', 'D', 'PPE', ['cash']],
    land: ['Land', 'Asset', 'D', 'PPE', ['land']],
    bldg: ['Building', 'Asset', 'D', 'PPE', ['building', 'buildings', 'factory building']],
    equip: ['Equipment', 'Asset', 'D', 'PPE', ['equipment', 'machine', 'machinery', 'truck', 'delivery truck', 'printing press', 'vehicle', 'office equipment']],
    accdep: ['Accumulated Depreciation', 'Contra Asset', 'C', 'PPE', ['accumulated depreciation', 'accumulated depreciation equipment', 'accumulated depreciation machine', 'accum depreciation', 'accumulated dep']],
    depexp: ['Depreciation Expense', 'Expense', 'D', 'PPE', ['depreciation expense', 'depreciation']],
    repexp: ['Repair Expense', 'Expense', 'D', 'PPE', ['repair expense', 'repairs expense', 'repair and maintenance expense', 'maintenance expense', 'repairs and maintenance expense']],
    gain: ['Gain on Sale', 'Revenue', 'C', 'PPE', []],
    loss: ['Loss on Sale', 'Expense', 'D', 'PPE', []],
    np: ['Notes Payable', 'Liability', 'C', 'DEBT', ['notes payable', 'note payable', 'loan payable', 'bank loan payable', 'long term notes payable', 'long-term notes payable']],
    mort: ['Mortgage Payable', 'Liability', 'C', 'DEBT', ['mortgage payable', 'mortgage', 'mortgages payable']],
    intexp: ['Interest Expense', 'Expense', 'D', 'DEBT', ['interest expense']],
    lasset: ['Leased Asset', 'Asset', 'D', 'DEBT', ['leased asset', 'leased equipment', 'right of use asset', 'right-of-use asset']],
    lliab: ['Lease Liability', 'Liability', 'C', 'DEBT', ['lease liability', 'lease liabilities', 'lease payable', 'lease obligation']],
    amexp: ['Amortization Expense', 'Expense', 'D', 'DEBT', ['amortization expense', 'amortization']],
    cs: ['Common Stock', 'Equity', 'C', 'EQ', ['common stock']],
    ps: ['Preferred Stock', 'Equity', 'C', 'EQ', ['preferred stock']],
    picc: ['Paid-in Capital – Common', 'Equity', 'C', 'EQ', ['paid in capital common', 'paid-in capital common', 'paid in capital common stock', 'additional paid in capital common', 'apic common', 'paid in capital in excess of par common', 'paid in capital excess of par common']],
    picp: ['Paid-in Capital – Preferred', 'Equity', 'C', 'EQ', ['paid in capital preferred', 'paid-in capital preferred', 'paid in capital preferred stock', 'additional paid in capital preferred', 'apic preferred', 'paid in capital in excess of par preferred']],
    pict: ['Paid-in Capital – Treasury', 'Equity', 'C', 'EQ', ['paid in capital treasury', 'paid-in capital treasury', 'paid in capital treasury stock', 'paid in capital from treasury stock', 'apic treasury', 'additional paid in capital treasury']],
    ts: ['Treasury Stock', 'Contra Equity', 'D', 'EQ', ['treasury stock', 'treasury shares']],
    re: ['Retained Earnings', 'Equity', 'C', 'EQ', ['retained earnings']],
    div: ['Dividends', 'Contra Equity', 'D', 'EQ', ['dividends', 'dividend', 'cash dividends', 'dividends declared']],
    divpay: ['Dividends Payable', 'Liability', 'C', 'EQ', ['dividends payable', 'dividend payable']],
  };
  const NOTES = {
    accdep: 'Contra asset: shown under the asset it relates to and subtracted to get book value; normal credit balance (PPE M3).',
    gain: 'A gain is a revenue — it increases net income; normal credit balance (PPE M11 [00:46]).',
    loss: 'A loss is an expense — it decreases net income; normal debit balance (PPE M11 [00:46]).',
    repexp: 'Revenue expenditures (ordinary repairs/maintenance) are expensed here; never capitalized (PPE M10).',
    lasset: 'The lessee records the leased asset at the present value of the lease payments; amortization credits this account directly (Debt M3).',
    lliab: 'Recorded at the present value of the lease payments and reduced by the principal part of each payment (Debt M3).',
    amexp: 'Depreciation of a leased asset is called amortization (Debt M3 [03:33]).',
    pict: 'Excess of reissue price over cost of treasury stock — equity, NOT a gain (Equity M4).',
    ts: 'Contra equity at reacquisition cost; issued but not outstanding; normal debit balance (Equity M3).',
    div: 'Contra equity with a normal debit balance; not an expense (Equity M5). Debiting Retained Earnings directly is also accepted.',
    divpay: 'A liability created on the date of declaration (Equity M5).',
    picc: 'Excess of the issue price over par for common stock (Equity M1).',
    picp: 'Excess of the issue price over par for preferred stock (Equity M2).',
  };
  const name = (id) => A[id][0];
  const TYPES = ['Asset', 'Contra Asset', 'Liability', 'Equity', 'Contra Equity', 'Revenue', 'Contra Revenue', 'Expense'];
  const CONTRA_PAIR = { accdep: 'equip', ts: 'cs', div: 're' };

  const norm = (s) => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[–—-]/g, ' ').replace(/[^a-z/ ]/g, ' ').replace(/\b(the|a|an|account|acct)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const ALIAS = {}; Object.keys(A).forEach(id => { ALIAS[norm(A[id][0])] = id; A[id][4].forEach(al => ALIAS[norm(al)] = id); });
  function matchAccount(raw) {
    const n = norm(raw); if (!n) return null;
    if (ALIAS[n]) return ALIAS[n];
    if (/^(realized )?gain( on( sale| disposal)?( of [a-z ]+)?)?$/.test(n)) return 'gain';
    if (/^(realized )?loss( on( sale| disposal)?( of [a-z ]+)?)?$/.test(n)) return 'loss';
    const n2 = n.replace(/s\b/g, ''); for (const k in ALIAS) if (k.replace(/s\b/g, '') === n2) return ALIAS[k];
    return null;
  }
  const EQUIV = { div: 're', re: 'div' }; // a dividend declaration may be debited to Dividends or Retained Earnings

  // ---------------- entry generators ----------------
  // each → { key, unit, level (3 simple, 4 multi-account, 5 calculation), text, lines:[{a,side,amt,why}], hint, decoys:[ids], calc, obj:[objective IDs] }
  const co = (r) => R.pick(r, ['Buckeye Supply', 'Olentangy Outfitters', 'Scioto Tools', 'Hilltop Hardware', 'Lane Avenue Lighting', 'Polaris Parts', 'Easton Electric', 'Clintonville Cycles', 'Grandview Glassworks', 'Worthington Woodworks']);
  const L = (a, side, amt, why) => ({ a, side, amt: Math.round(amt * 100) / 100, why });
  const rd = (x) => Math.round(x + 1e-9);
  const GEN = {
    buy_asset: (r) => { const c = co(r), p = R.step(r, 20000, 200000, 1000), f = R.step(r, 300, 4000, 50), ins = R.step(r, 500, 6000, 50), rep = R.step(r, 200, 3000, 50); return { unit: 'PPE', level: 5, calc: true, obj: ['E3-PPE-OBJ02'], text: `${c} buys a machine for ${money(p)} cash, pays ${money(f)} freight and ${money(ins)} installation, and two months after the machine goes into use pays ${money(rep)} for a repair. Record all of these payments in one entry.`, lines: [L('equip', 'D', p + f + ins, `Capitalized cost = price + freight + installation = ${money(p + f + ins)} (costs to get it ready for use).`), L('repexp', 'D', rep, 'A repair after the asset is in use is expensed (PPE M1 [04:17]).'), L('cash', 'C', p + f + ins + rep, 'Total cash paid.')], hint: 'Which costs were needed to get the machine ready for use?', decoys: ['accdep', 'depexp', 'land'] }; },
    lump_sum: (r) => { const c = co(r), ratio = R.pick(r, [0.8, 0.9, 1.1, 1.2]), mv = [R.step(r, 20000, 150000, 10000), R.step(r, 100000, 500000, 10000), R.step(r, 20000, 150000, 10000)], tot = mv[0] + mv[1] + mv[2], price = tot * ratio; return { unit: 'PPE', level: 5, calc: true, obj: ['E3-PPE-OBJ03'], text: `${c} pays ${money(price)} cash for land, a building and equipment with market values of ${money(mv[0])}, ${money(mv[1])} and ${money(mv[2])}.`, lines: [L('land', 'D', mv[0] * ratio, `${money(mv[0])} ÷ ${money(tot)} × ${money(price)}.`), L('bldg', 'D', mv[1] * ratio, `${money(mv[1])} ÷ ${money(tot)} × ${money(price)}.`), L('equip', 'D', mv[2] * ratio, `${money(mv[2])} ÷ ${money(tot)} × ${money(price)}.`), L('cash', 'C', price, 'Cash paid.')], hint: 'Allocate the price by relative market value; record each asset separately.', decoys: ['accdep', 'gain'] }; },
    dep_sl: (r) => { const c = co(r), life = R.int(r, 3, 10), dep = life * R.step(r, 1000, 20000, 100), res = R.step(r, 0, 10000, 500); return { unit: 'PPE', level: 5, calc: true, obj: ['E3-PPE-OBJ05', 'E3-PPE-OBJ06'], text: `${c} records a full year of straight-line depreciation on equipment that cost ${money(dep + res)} with a ${money(res)} residual value and a ${life}-year life.`, lines: [L('depexp', 'D', dep / life, `(${money(dep + res)} − ${money(res)}) ÷ ${life}.`), L('accdep', 'C', dep / life, 'Contra asset increases (credit).')], hint: 'Adjusting entry: expense up, contra asset up.', decoys: ['equip', 'cash', 'repexp'] }; },
    dep_accel: (r) => { const c = co(r), m = R.pick(r, ['SYD', 'DDB', 'UOP']), life = R.int(r, 3, 8), syd = life * (life + 1) / 2, dep = syd * life * R.step(r, 50, 2000, 10), res = R.step(r, 0, 8000, 500), cost = dep + res, units = R.pick(r, [50000, 80000, 100000]), used = R.step(r, units * 0.1, units * 0.3, 1000);
      const x = m === 'SYD' ? dep * life / syd : m === 'DDB' ? cost * 2 / life : dep / units * used, how = m === 'SYD' ? `(${money(cost)} − ${money(res)}) × ${life}/${syd}` : m === 'DDB' ? `${money(cost)} × 2/${life} (residual ignored in the calculation)` : `(${money(cost)} − ${money(res)}) ÷ ${units.toLocaleString()} × ${used.toLocaleString()} units`;
      return { unit: 'PPE', level: 5, calc: true, obj: ['E3-PPE-OBJ07', 'E3-PPE-OBJ08', 'E3-PPE-OBJ09'], text: `${c} records first-year depreciation on a machine bought January 1 for ${money(cost)} (residual ${money(res)}, ${life}-year life${m === 'UOP' ? `, ${units.toLocaleString()} units expected; ${used.toLocaleString()} produced this year` : ''}) using the ${m === 'SYD' ? "sum-of-the-years'-digits" : m === 'DDB' ? 'double-declining-balance' : 'units-of-production'} method.`, lines: [L('depexp', 'D', x, how + '.'), L('accdep', 'C', x, 'Contra asset increases.')], hint: 'Compute the first-year amount for this method.', decoys: ['equip', 'cash'] }; },
    overhaul: (r) => { const c = co(r), x = R.step(r, 4000, 40000, 500); return { unit: 'PPE', level: 3, obj: ['E3-PPE-OBJ04', 'E3-PPE-OBJ13'], text: `${c} pays ${money(x)} cash for a major overhaul that extends a truck's useful life by three years.`, lines: [L('equip', 'D', x, 'Capital expenditure → added to the asset (capitalized).'), L('cash', 'C', x, 'Cash paid.')], hint: 'Does it extend the life?', decoys: ['repexp', 'accdep', 'depexp'] }; },
    repair: (r) => { const c = co(r), x = R.step(r, 100, 3000, 10); return { unit: 'PPE', level: 3, obj: ['E3-PPE-OBJ04'], text: `${c} pays ${money(x)} cash for routine maintenance and minor repairs on its equipment.`, lines: [L('repexp', 'D', x, 'Revenue expenditure → expensed; never capitalized.'), L('cash', 'C', x, 'Cash paid.')], hint: 'Does it extend the life or just keep the asset working?', decoys: ['equip', 'accdep'] }; },
    sell_asset: (r) => { const c = co(r), cost = R.step(r, 20000, 200000, 1000), acc = R.step(r, cost * 0.2, cost * 0.8, 500), bv = cost - acc, cash = Math.max(500, R.step(r, bv * 0.6, bv * 1.4, 500)), g = cash - bv; if (g === 0) return GEN.sell_asset(r); return { unit: 'PPE', level: 5, calc: true, obj: ['E3-PPE-OBJ14'], text: `${c} sells equipment that cost ${money(cost)} (accumulated depreciation ${money(acc)}, already updated to the sale date) for ${money(cash)} cash.`, lines: [L('cash', 'D', cash, 'Cash received.'), L('accdep', 'D', acc, 'Remove all of its accumulated depreciation.'), g > 0 ? L('gain', 'C', g, `Cash ${money(cash)} − book value ${money(bv)} = gain.`) : L('loss', 'D', -g, `Cash ${money(cash)} − book value ${money(bv)} = loss.`), L('equip', 'C', cost, 'Remove the asset at its cost.')], hint: 'Book value = cost − accumulated depreciation; compare with the cash.', decoys: ['depexp', 'repexp'] }; },
    borrow_note: (r) => { const c = co(r), x = R.step(r, 10000, 300000, 1000); return { unit: 'DEBT', level: 3, obj: ['E3-DEBT-OBJ02'], text: `${c} borrows ${money(x)} from its bank on a four-year note payable.`, lines: [L('cash', 'D', x, 'Cash received.'), L('np', 'C', x, 'Liability recorded at the amount borrowed.')], hint: 'Cash in, liability up.', decoys: ['intexp', 'mort'] }; },
    note_payment: (r) => { const c = co(r), bal = R.step(r, 20000, 200000, 1000), rate = R.pick(r, [6, 8, 10, 12]), semi = R.chance(r, 0.6), i = rd(bal * rate / 100 * (semi ? 6 : 12) / 12), pmt = i + R.step(r, 1000, bal * 0.3, 100); return { unit: 'DEBT', level: 5, calc: true, obj: ['E3-DEBT-OBJ01', 'E3-DEBT-OBJ02'], text: `${c} makes a ${semi ? 'semi-annual' : 'annual'} payment of ${money(pmt)} on a note payable. The balance before the payment is ${money(bal)} and the annual interest rate is ${rate}%${semi ? ', compounded semi-annually' : ''}. (Round to the nearest dollar.)`, lines: [L('intexp', 'D', i, `${money(bal)} × ${rate}% × ${semi ? 6 : 12}/12.`), L('np', 'D', pmt - i, 'The rest of the payment reduces principal.'), L('cash', 'C', pmt, 'Cash paid.')], hint: 'Interest = balance × rate × months/12.', decoys: ['intpay', 'mort'].filter(k => A[k]) }; },
    mortgage_payment: (r) => { const c = co(r), bal = R.step(r, 60000, 400000, 1000), rate = R.pick(r, [6, 9, 12]), i = rd(bal * rate / 1200), pmt = i + R.step(r, 200, 4000, 10); return { unit: 'DEBT', level: 5, calc: true, obj: ['E3-DEBT-OBJ02', 'E3-DEBT-OBJ03'], text: `${c} makes its monthly mortgage payment of ${money(pmt)}. The mortgage balance before the payment is ${money(bal)}; the interest rate is ${rate}% compounded monthly. (Round to the nearest dollar.)`, lines: [L('intexp', 'D', i, `${money(bal)} × ${rate}% × 1/12.`), L('mort', 'D', pmt - i, 'Principal reduction = payment − interest.'), L('cash', 'C', pmt, 'Cash paid.')], hint: 'Split the payment into interest and principal.', decoys: ['np'] }; },
    lease_start: (r) => { const c = co(r), n = R.pick(r, [3, 4, 5, 6, 7, 8]), rate = R.pick(r, [6, 8, 9, 10, 12]), pmt = R.step(r, 2000, 60000, 500), pv = rd(pmt * E.factor('PVA', rate, n)); return { unit: 'DEBT', level: 5, calc: true, obj: ['E3-DEBT-OBJ07'], text: `On January 1, ${c} leases equipment: ${n} annual payments of ${money(pmt)}, the first due December 31; interest rate ${rate}%. Record the inception of the lease (use the posted PVA table; round to the dollar).`, lines: [L('lasset', 'D', pv, `PV = ${money(pmt)} × ${E.factor('PVA', rate, n).toFixed(3)} = ${money(pv)}.`), L('lliab', 'C', pv, 'Liability at the same present value.')], hint: 'Start with the present value of the payments.', decoys: ['cash', 'equip', 'amexp'] }; },
    lease_amort: (r) => { const c = co(r), pv = R.step(r, 10000, 300000, 100), n = R.int(r, 3, 8), econ = n + R.int(r, 1, 4), tr = R.chance(r, 0.5), life = tr ? econ : n; return { unit: 'DEBT', level: 5, calc: true, obj: ['E3-DEBT-OBJ08'], text: `${c}'s leased asset was recorded at ${money(pv)}. The ${n}-year lease ${tr ? 'transfers ownership to ' + c + ' at the end' : 'requires the asset to be returned to the lessor'}; economic life ${econ} years. Record one year of straight-line amortization (round to the dollar).`, lines: [L('amexp', 'D', rd(pv / life), `${money(pv)} ÷ ${life} (${tr ? 'economic life' : 'lease term'}; residual 0).`), L('lasset', 'C', rd(pv / life), 'Amortization reduces the leased asset directly.')], hint: 'Returned → lease term; transfer → economic life.', decoys: ['lliab', 'accdep', 'depexp'] }; },
    lease_payment: (r) => { const c = co(r), bal = R.step(r, 20000, 300000, 100), rate = R.pick(r, [6, 8, 9, 10, 12]), i = rd(bal * rate / 100), pmt = i + R.step(r, 1000, bal * 0.4, 100); return { unit: 'DEBT', level: 5, calc: true, obj: ['E3-DEBT-OBJ09'], text: `${c} makes its annual lease payment of ${money(pmt)}. The lease liability before the payment is ${money(bal)}; the lease rate is ${rate}%. (Round to the nearest dollar.)`, lines: [L('intexp', 'D', i, `${money(bal)} × ${rate}%.`), L('lliab', 'D', pmt - i, 'Principal reduction of the lease liability.'), L('cash', 'C', pmt, 'Cash paid.')], hint: 'Interest on the liability balance; the rest reduces the liability.', decoys: ['lasset', 'amexp'] }; },
    issue_common: (r) => { const c = co(r), sh = R.step(r, 1000, 50000, 500), par = R.pick(r, [1, 2, 5, 10]), p = par + R.pick(r, [2, 4, 5, 8, 10]); return { unit: 'EQ', level: 4, calc: true, obj: ['E3-EQ-OBJ02'], text: `${c} issues ${sh.toLocaleString()} shares of ${money(par)} par common stock for ${money(p)} per share.`, lines: [L('cash', 'D', sh * p, 'Cash received.'), L('cs', 'C', sh * par, 'Stock at par only.'), L('picc', 'C', sh * (p - par), 'Excess over par.')], hint: 'Stock account at par; excess to paid-in capital.', decoys: ['re', 'gain', 'ps'] }; },
    issue_pref: (r) => { const c = co(r), sh = R.step(r, 500, 10000, 100), par = R.pick(r, [20, 50, 100]), p = par + R.pick(r, [2, 5, 8, 12]); return { unit: 'EQ', level: 4, calc: true, obj: ['E3-EQ-OBJ02'], text: `${c} issues ${sh.toLocaleString()} shares of ${money(par)} par preferred stock for ${money(p)} per share.`, lines: [L('cash', 'D', sh * p, 'Cash received.'), L('ps', 'C', sh * par, 'Preferred stock at par.'), L('picp', 'C', sh * (p - par), 'Excess over par.')], hint: 'Same accounting as common stock.', decoys: ['cs', 'picc'] }; },
    buy_treasury: (r) => { const c = co(r), sh = R.step(r, 100, 10000, 100), p = R.int(r, 8, 60); return { unit: 'EQ', level: 3, obj: ['E3-EQ-OBJ05'], text: `${c} reacquires ${sh.toLocaleString()} shares of its own common stock for ${money(p)} per share.`, lines: [L('ts', 'D', sh * p, 'Treasury stock at reacquisition cost (contra equity, debit).'), L('cash', 'C', sh * p, 'Cash paid.')], hint: 'Record treasury stock at cost.', decoys: ['cs', 'picc', 'loss'] }; },
    reissue_above: (r) => { const c = co(r), sh = R.step(r, 100, 5000, 100), cost = R.int(r, 10, 50), p = cost + R.int(r, 1, 6); return { unit: 'EQ', level: 5, calc: true, obj: ['E3-EQ-OBJ06'], text: `${c} reissues ${sh.toLocaleString()} treasury shares, which cost ${money(cost)} each, for ${money(p)} per share.`, lines: [L('cash', 'D', sh * p, 'Cash received.'), L('ts', 'C', sh * cost, 'Remove treasury stock at cost.'), L('pict', 'C', sh * (p - cost), 'Excess to Paid-in Capital – Treasury (not a gain).')], hint: 'Treasury stock leaves at cost.', decoys: ['gain', 'picc', 're'] }; },
    reissue_below: (r) => { const c = co(r), sh = R.step(r, 100, 5000, 100), cost = R.int(r, 12, 50), p = cost - R.int(r, 1, 6), short = sh * (cost - p), pict = R.chance(r, 0.25) ? 0 : R.step(r, 100, short * 1.5, 100), fromPic = Math.min(pict, short), toRe = short - fromPic; const lines = [L('cash', 'D', sh * p, 'Cash received.')]; if (fromPic) lines.push(L('pict', 'D', fromPic, `Use PIC–Treasury first, only down to zero (${money(pict)} available).`)); if (toRe) lines.push(L('re', 'D', toRe, 'Remaining shortfall reduces retained earnings.')); lines.push(L('ts', 'C', sh * cost, 'Remove treasury stock at cost.')); return { unit: 'EQ', level: 5, calc: true, obj: ['E3-EQ-OBJ07'], text: `${c} reissues ${sh.toLocaleString()} treasury shares, which cost ${money(cost)} each, for ${money(p)} per share. Paid-in Capital – Treasury has a ${money(pict)} balance before this entry.`, lines, hint: 'Shortfall: PIC–Treasury first (to zero), then retained earnings.', decoys: ['loss', 'picc'] }; },
    div_declare: (r) => { const c = co(r), ppar = R.pick(r, [20, 50, 100]), prate = R.pick(r, [5, 6, 8]), psh = R.step(r, 500, 8000, 100), iss = R.step(r, 10000, 100000, 1000), tre = R.step(r, 0, iss * 0.1, 500), dps = R.pick(r, [0.5, 1, 1.5, 2]), x = ppar * prate / 100 * psh + (iss - tre) * dps; return { unit: 'EQ', level: 5, calc: true, obj: ['E3-EQ-OBJ09'], text: `${c} declares the annual dividend on ${psh.toLocaleString()} shares of ${prate}%, ${money(ppar)} par preferred stock and a ${money(dps, { cents: true })} per share dividend on common stock (${iss.toLocaleString()} shares issued, ${tre.toLocaleString()} held in treasury). Record the declaration.`, lines: [L('div', 'D', x, `Preferred ${money(ppar * prate / 100 * psh)} + common ${money((iss - tre) * dps)} on outstanding shares (Dividends or Retained Earnings accepted).`), L('divpay', 'C', x, 'Liability created at declaration.')], hint: 'Preferred = par × rate × shares; common on outstanding shares only.', decoys: ['cash', 'ts'] }; },
    div_pay: (r) => { const c = co(r), x = R.step(r, 5000, 300000, 500); return { unit: 'EQ', level: 3, obj: ['E3-EQ-OBJ09'], text: `${c} pays the ${money(x)} cash dividend it declared last month.`, lines: [L('divpay', 'D', x, 'The liability is paid off.'), L('cash', 'C', x, 'Cash paid (financing outflow).')], hint: 'The dividend was already recorded at declaration.', decoys: ['div', 're'] }; },
  };
  const GEN_KEYS = Object.keys(GEN);

  function makeEntry(key, seed) { const r = E.rng(seed); const x = GEN[key](r); x.key = key; x.seed = seed; return x; }
  function pickEntry(opts, seed) { // opts: {levels:[...], unit}
    const r = E.rng(seed);
    for (let i = 0; i < 80; i++) { const k = R.pick(r, GEN_KEYS), x = makeEntry(k, seed + i * 7); if ((!opts.levels || opts.levels.includes(x.level)) && (!opts.unit || x.unit === opts.unit) && (!opts.minLines || x.lines.length >= opts.minLines)) return x; }
    for (const k of GEN_KEYS) { const x = makeEntry(k, seed); if ((!opts.levels || opts.levels.includes(x.level)) && (!opts.unit || x.unit === opts.unit)) return x; } // was 'sale_credit', an Exam 2 key that doesn't exist here
    return makeEntry('sell_asset', seed);
  }

  // ---------------- grading ----------------
  function gradeEntry(ex, rows) {
    const issues = [], used = rows.filter(r => (r.acct || '').trim() || String(r.dr || '').trim() || String(r.cr || '').trim());
    const parsed = used.map((r, i) => { const dr = parseAmt(r.dr), cr = parseAmt(r.cr); return { i: r.i === undefined ? i : r.i, raw: r.acct, id: matchAccount(r.acct), dr, cr, badNum: (String(r.dr || '').trim() && isNaN(dr)) || (String(r.cr || '').trim() && isNaN(cr)) }; });
    const rowStatus = {};
    parsed.forEach(p => { if (!String(p.raw || '').trim()) { issues.push({ k: 'format', row: p.i, msg: 'A row has an amount but no account name.' }); rowStatus[p.i] = 'bad'; } else if (!p.id) { issues.push({ k: 'unknown', row: p.i, msg: `"${p.raw}" isn't an account used in this course (check the spelling or the chart of accounts list).` }); rowStatus[p.i] = 'bad'; } if (p.badNum) { issues.push({ k: 'format', row: p.i, msg: 'An amount is not a valid number.' }); rowStatus[p.i] = 'bad'; } if (!isNaN(p.dr) && !isNaN(p.cr) && p.dr && p.cr) { issues.push({ k: 'format', row: p.i, msg: `${p.raw}: enter an amount in the debit OR the credit column, not both.` }); rowStatus[p.i] = 'bad'; } if ((isNaN(p.dr) || !p.dr) && (isNaN(p.cr) || !p.cr) && p.id) { issues.push({ k: 'format', row: p.i, msg: `${p.raw}: no amount entered.` }); rowStatus[p.i] = 'bad'; } });
    const sideOf = (p) => (!isNaN(p.dr) && p.dr) ? 'D' : (!isNaN(p.cr) && p.cr) ? 'C' : null, amtOf = (p) => (!isNaN(p.dr) && p.dr) ? p.dr : (!isNaN(p.cr) && p.cr) ? p.cr : 0;
    const exp = ex.lines.map(l => ({ ...l, found: null }));
    const res = { accounts: true, debits: true, credits: true, amounts: true, balanced: true, complete: true, noExtra: true };
    parsed.forEach(p => {
      if (!p.id) return;
      let e = exp.find(x => !x.found && (x.a === p.id || EQUIV[x.a] === p.id));
      if (!e) { if (exp.some(x => x.a === p.id || EQUIV[x.a] === p.id)) { issues.push({ k: 'dup', row: p.i, msg: `${name(p.id)} appears more than once.` }); rowStatus[p.i] = 'warn'; } else { issues.push({ k: 'extra', row: p.i, msg: `${name(p.id)} does not belong in this entry.` }); res.noExtra = false; res.accounts = false; rowStatus[p.i] = 'extra'; } return; }
      e.found = p; const s = sideOf(p);
      if (s && s !== e.side) { issues.push({ k: 'side', row: p.i, msg: `${name(e.a)} should be ${e.side === 'D' ? 'DEBITED' : 'CREDITED'}, not ${s === 'D' ? 'debited' : 'credited'}.`, a: e.a }); if (e.side === 'D') res.debits = false; else res.credits = false; rowStatus[p.i] = 'bad'; }
      else if (s && Math.abs(amtOf(p) - e.amt) > 0.5) { issues.push({ k: 'amount', row: p.i, msg: `${name(e.a)}: the amount is not right.`, a: e.a }); res.amounts = false; rowStatus[p.i] = 'amt'; }
      else if (s) rowStatus[p.i] = rowStatus[p.i] || 'ok';
    });
    exp.filter(x => !x.found).forEach(x => { issues.push({ k: 'missing', msg: `An account is missing from your entry (${x.side === 'D' ? 'a debit' : 'a credit'}).`, a: x.a }); res.complete = false; res.accounts = false; if (x.side === 'D') res.debits = false; else res.credits = false; });
    const td = parsed.reduce((t, p) => t + (isNaN(p.dr) ? 0 : (p.dr || 0)), 0), tc = parsed.reduce((t, p) => t + (isNaN(p.cr) ? 0 : (p.cr || 0)), 0);
    if (Math.abs(td - tc) > 0.5) { res.balanced = false; issues.push({ k: 'unbalanced', msg: `Debits (${money(td)}) do not equal credits (${money(tc)}).` }); }
    if (parsed.some(p => !p.id && String(p.raw || '').trim())) res.accounts = false;
    if (!parsed.length) { Object.keys(res).forEach(k => res[k] = false); issues.push({ k: 'missing', msg: 'No entry was made.' }); }
    const correct = issues.length === 0;
    return { correct, res, issues, rowStatus, td, tc, empty: !parsed.length };
  }
  function parseAmt(s) { const t = String(s === undefined || s === null ? '' : s).replace(/[$,\s]/g, ''); if (!t) return 0; if (!/^-?\d*\.?\d+$/.test(t)) return NaN; return parseFloat(t); }

  // normal-balance logic for the Debit-or-Credit mode
  function effect(id, side) { const inc = side === A[id][2]; return inc ? 'increases' : 'decreases'; }
  function niEffect(ex) { let d = 0; ex.lines.forEach(l => { const t = A[l.a][1]; if (t === 'Revenue') d += l.side === 'C' ? l.amt : -l.amt; else if (t === 'Expense' || t === 'Contra Revenue') d += l.side === 'D' ? -l.amt : l.amt; }); return d > 0 ? 'Increase' : d < 0 ? 'Decrease' : 'No effect'; }


  // ---------------- T-account lab: pure core ----------------
  // Accounts and the events that change them, from the Exam 3 materials. inc = event on the normal-balance side.
  const T_EVENTS = {
    accdep: [['Depreciation expense recorded for the year', 'inc', 2000, 40000, 'E3-PPE-OBJ05'], ['Accumulated depreciation removed on equipment sold', 'dec', 1000, 30000, 'E3-PPE-OBJ14']],
    equip: [['Equipment purchased (capitalized cost)', 'inc', 5000, 90000, 'E3-PPE-OBJ02'], ['Overhaul that extends the life (capital expenditure)', 'inc', 2000, 20000, 'E3-PPE-OBJ13'], ['Cost of equipment sold', 'dec', 5000, 60000, 'E3-PPE-OBJ14']],
    lasset: [['New lease recorded at present value', 'inc', 10000, 120000, 'E3-DEBT-OBJ07'], ['Amortization of the leased asset', 'dec', 2000, 30000, 'E3-DEBT-OBJ08']],
    lliab: [['New lease recorded at present value', 'inc', 10000, 120000, 'E3-DEBT-OBJ07'], ['Principal portion of lease payments', 'dec', 2000, 30000, 'E3-DEBT-OBJ09']],
    mort: [['New mortgage borrowed', 'inc', 20000, 200000, 'E3-DEBT-OBJ02'], ['Principal portion of mortgage payments', 'dec', 2000, 25000, 'E3-DEBT-OBJ03']],
    np: [['New note payable borrowed', 'inc', 10000, 150000, 'E3-DEBT-OBJ02'], ['Principal repaid on notes', 'dec', 2000, 40000, 'E3-DEBT-OBJ01']],
    ts: [['Shares reacquired (at cost)', 'inc', 2000, 60000, 'E3-EQ-OBJ05'], ['Treasury shares reissued (removed at cost)', 'dec', 1000, 40000, 'E3-EQ-OBJ06']],
    re: [['Net income for the year', 'inc', 10000, 150000, 'E3-EQ-OBJ11'], ['Dividends declared', 'dec', 2000, 60000, 'E3-EQ-OBJ09'], ['Shortfall on treasury reissue below cost (after PIC–Treasury is used up)', 'dec', 500, 8000, 'E3-EQ-OBJ07']],
    pict: [['Treasury shares reissued above cost', 'inc', 500, 12000, 'E3-EQ-OBJ06'], ['Treasury shares reissued below cost (shortfall)', 'dec', 300, 6000, 'E3-EQ-OBJ07']],
    divpay: [['Dividends declared', 'inc', 5000, 80000, 'E3-EQ-OBJ09'], ['Dividends paid', 'dec', 5000, 80000, 'E3-EQ-OBJ09']],
  };
  const T_KEYS = Object.keys(T_EVENTS);
  const opp = (s) => s === 'D' ? 'C' : 'D';
  const T_LEVELS = ['Fundamentals', 'Posting', 'Missing-balance reconciliation', 'Advanced mixed (multi-account posting)'];
  function tEnding(beg, normal, events) { return events.reduce((v, e) => v + (e.side === normal ? 1 : -1) * e.amt, beg); }
  // problem: { level, accounts:[{id, name, normal, beg}], events:[{acct, side, amt, text, obj}], unknown, fields:[{key, kind, answer, label, acct}] , obj:[...] }
  const sideWord = (x) => x === 'D' ? 'debit' : 'credit';
  const whySide = (id, side) => `${name(id)} is a${/^[AEIOU]/.test(A[id][1]) ? 'n' : ''} ${A[id][1].toLowerCase()} with a normal ${sideWord(A[id][2])} balance; this ${side === A[id][2] ? 'increases' : 'decreases'} it, so it goes on the ${sideWord(side)} side.`;
  function tGen(level, seed, pref) {
    const r = E.rng(seed), p = { level, seed, accounts: [], events: [], fields: [], obj: [] };
    const evt = (id, k, r2) => { const ev = T_EVENTS[id][k], amt = R.step(r2, ev[2], ev[3], 100); return { acct: id, side: ev[1] === 'inc' ? A[id][2] : opp(A[id][2]), amt, text: ev[0], obj: ev[4] }; };
    if (level <= 3) {
      const id = pref && pref.acct && T_EVENTS[pref.acct] && R.chance(r, 0.7) ? pref.acct : R.pick(r, T_KEYS), normal = A[id][2], nEv = level === 1 ? 3 : R.int(r, 3, 4);
      const events = []; for (let i = 0; i < nEv; i++) events.push(evt(id, R.int(r, 0, T_EVENTS[id].length - 1), r));
      let beg = R.step(r, 5000, 150000, 100); while (tEnding(beg, normal, events) < 0) beg += 20000;
      p.accounts.push({ id, name: name(id), normal, beg }); p.events = events; p.obj = [...new Set(events.map(e => e.obj))];
      if (level === 1) { p.fields.push({ key: 'type', kind: 'type', answer: A[id][1], label: `Classification of ${name(id)}`, why: NOTES[id] || `${name(id)} is a${/^[AEIOU]/.test(A[id][1]) ? 'n' : ''} ${A[id][1].toLowerCase()}.` }); p.fields.push({ key: 'normal', kind: 'side', answer: normal, label: `Side where ${name(id)}'s beginning and ending balances go`, why: `Beginning and ending balances sit on the normal-balance side (${sideWord(normal)}) — AR M4 [10:05].` }); events.forEach((e, i) => p.fields.push({ key: 'ev' + i, kind: 'side', answer: e.side, label: e.text, why: whySide(id, e.side) })); }
      else if (level === 2) { events.forEach((e, i) => { p.fields.push({ key: 'ev' + i + 's', kind: 'side', answer: e.side, label: e.text + ' — side', why: whySide(id, e.side) }); p.fields.push({ key: 'ev' + i + 'a', kind: 'amount', answer: e.amt, label: e.text + ' — amount' }); }); const end = tEnding(beg, normal, events); p.fields.push({ key: 'end', kind: 'amount', answer: Math.abs(end), label: 'Ending balance' }); p.fields.push({ key: 'endside', kind: 'side', answer: end >= 0 ? normal : opp(normal), label: 'Side of the ending balance', zeroOk: end === 0 }); }
      else { const u = R.pick(r, ['beg', 'end'].concat(events.map((_, i) => i))); p.unknown = u; const end = tEnding(beg, normal, events); p.end = end; p.fields.push({ key: 'x', kind: 'amount', answer: u === 'beg' ? beg : u === 'end' ? end : events[u].amt, label: 'X' }); }
    } else {
      // two journal entries posted into every account they touch (only entries with 3+ lines)
      const keys = ['sell_asset', 'reissue_below', 'reissue_above', 'issue_common', 'issue_pref', 'mortgage_payment', 'lease_payment', 'note_payment', 'buy_asset', 'lump_sum', 'div_declare', 'div_pay', 'dep_sl', 'buy_treasury', 'lease_amort'];
      const e1 = makeEntry(R.pick(r, keys), seed + 11), e2 = makeEntry(R.pick(r, keys), seed + 23);
      const lines = e1.lines.map(l => Object.assign({ entry: 1 }, l)).concat(e2.lines.map(l => Object.assign({ entry: 2 }, l)));
      const ids = [...new Set(lines.map(l => l.a))]; if (ids.length < 3) return tGen(level, seed + 101);
      ids.forEach(id => { const ev = lines.filter(l => l.a === id).map(l => ({ side: l.side, amt: l.amt })); let beg = R.step(r, 2000, 120000, 100); while (tEnding(beg, A[id][2], ev) < 0) beg += 25000; p.accounts.push({ id, name: name(id), normal: A[id][2], beg }); });
      p.entries = [e1, e2]; p.events = lines.map(l => ({ acct: l.a, side: l.side, amt: l.amt, text: `Entry ${l.entry}: ${name(l.a)}`, entry: l.entry }));
      p.obj = [...new Set((e1.obj || []).concat(e2.obj || []))];
      const whyL = lines.map(l => l.why);
      p.events.forEach((e, i) => { p.fields.push({ key: 'ev' + i + 'acct', kind: 'acct', answer: e.acct, label: `Line ${i + 1} account` }); p.fields.push({ key: 'ev' + i + 's', kind: 'side', answer: e.side, label: `Line ${i + 1} side (${name(e.acct)})`, why: whySide(e.acct, e.side) + ' ' + (whyL[i] || '') }); p.fields.push({ key: 'ev' + i + 'a', kind: 'amount', answer: e.amt, label: `Line ${i + 1} amount` }); });
      [e1, e2].forEach((ex, k) => p.fields.push({ key: 'ni' + (k + 1), kind: 'effect', answer: niEffect(ex), label: `Entry ${k + 1}: effect on net income`, why: niEffect(ex) === 'No effect' ? 'Only balance-sheet accounts are involved — no revenue, gain, expense or loss.' : 'A revenue/gain raises net income; an expense/loss lowers it.' }));
      p.accounts.forEach(ac => { const end = tEnding(ac.beg, ac.normal, p.events.filter(e => e.acct === ac.id)); p.fields.push({ key: 'end_' + ac.id, kind: 'amount', answer: Math.abs(end), label: `${ac.name} ending balance`, acct: ac.id }); p.fields.push({ key: 'endside_' + ac.id, kind: 'side', answer: end >= 0 ? ac.normal : opp(ac.normal), label: `${ac.name} ending side`, acct: ac.id, zeroOk: end === 0 }); });
    }
    return p;
  }
  // per-field grading with mistake tags; resp = { key: value }
  function tGrade(p, resp) {
    const out = {}; let right = 0;
    p.fields.forEach(f => {
      const v = resp[f.key]; let ok, tag = null;
      if (f.kind === 'amount') { const n = parseAmt(v); ok = !isNaN(n) && String(v === undefined || v === null ? '' : v).trim() !== '' && Math.abs(n - f.answer) <= 0.5;
        if (!ok) { if (f.key === 'x') { const alt = tAlternatives(p); tag = alt.some(a => Math.abs(a - n) <= 0.5) ? 'ta-direction' : 'ta-balancing'; } else tag = /^end/.test(f.key) ? 'ta-ending-amount' : 'ta-amount'; } }
      else if (f.kind === 'type') { ok = v === f.answer; if (!ok) tag = 'ta-classification'; }
      else if (f.kind === 'effect') { ok = v === f.answer; if (!ok) tag = 'ta-fs-effect'; }
      else if (f.kind === 'side') { ok = f.zeroOk ? true : v === f.answer; if (!ok) tag = f.key === 'normal' ? 'ta-normal-balance' : /^endside/.test(f.key) ? 'ta-ending-side' : 'ta-side'; }
      else { ok = matchAccount(v) === f.answer || v === f.answer; if (!ok) tag = 'ta-account'; }
      out[f.key] = { ok, tag, right: f.answer }; if (ok) right++;
    });
    return { fields: out, right, total: p.fields.length, correct: right === p.fields.length };
  }
  // wrong-direction answers for the missing-balance level (X solved with a sign flipped)
  function tAlternatives(p) {
    const ac = p.accounts[0], ev = p.events, s = (e) => e.side === ac.normal ? 1 : -1, u = p.unknown, out = [];
    if (u === 'end') out.push(ev.reduce((v, e) => v - s(e) * e.amt, ac.beg));
    if (u === 'beg') out.push(p.end + ev.reduce((v, e) => v + s(e) * e.amt, 0));
    if (typeof u === 'number') { const known = ev.reduce((v, e, i) => v + (i === u ? 0 : s(e) * e.amt), 0); out.push(-(p.end - ac.beg - known) / s(ev[u])); out.push(ac.beg + known - p.end); }
    return out;
  }
  function tSpec(p, ac, opts) { // T-account spec for display
    const ev = p.events.filter(e => e.acct === ac.id);
    return { name: ac.name, normal: ac.normal, beg: ac.beg, entries: ev.map(e => ({ side: e.side, label: e.text.replace(/^Entry \d: .*/, 'Entry ' + e.entry), amt: e.amt })), unknown: opts && opts.unknown, end: opts && opts.end, hideEnd: opts && opts.hideEnd };
  }
  const CORE = { A, NOTES, TYPES, GEN, GEN_KEYS, makeEntry, pickEntry, gradeEntry, matchAccount, norm, effect, niEffect, name, parseAmt, CONTRA_PAIR, T_EVENTS, T_LEVELS, tGen, tGrade, tEnding, tSpec, tAlternatives };
  root.JE_CORE = CORE;
  if (typeof document === 'undefined' || !root.APP) return;

  // =====================================================================
  // UI
  // =====================================================================
  const APP = root.APP, esc = APP.esc, $ = (s, el) => (el || document).querySelector(s);
  const S = () => APP.S;
  const AREAS = { je_names: 'Account name recognition', je_class: 'Account classification', je_normal: 'Normal balance identification', je_dc: 'Correct debit/credit selection', je_amount: 'Journal entry amount calculations', je_multi: 'Multi-account journal entries', je_interp: 'Transaction interpretation', je_effects: 'Financial statement effects' };
  root.JE_AREAS = AREAS;
  const UN = { PPE: 'Property-Plant-Equipment', DEBT: 'Debt Financing', EQ: 'Equity Financing' };
  const newSeed = () => Math.floor(Math.random() * 2 ** 31);
  function rec(area, unit, ok, extra) { const st = S(); st.attempts.push(Object.assign({ t: Date.now(), skill: area, unit, level: 1, ok, mode: 'journal', ms: 0, conf: null, tag: ok ? null : area, assisted: false }, extra || {})); }
  function acctMiss(id, wrong) { const st = S(); st.jeAcct = st.jeAcct || {}; const a = st.jeAcct[id] = st.jeAcct[id] || { n: 0, w: 0 }; a.n++; if (wrong) a.w++; }
  function mistake(area, unit, tag, ask, yours, right) { S().mistakes.push({ t: Date.now(), skill: area, unit, tag, ask: String(ask).replace(/<[^>]+>/g, ' ').slice(0, 160), yours, right, level: 1, mode: 'journal' }); }
  function areaStats(area) { const a = S().attempts.filter(x => x.skill === area && !x.assisted), rc = a.slice(-8); return { n: a.length, acc: rc.length ? rc.filter(x => x.ok).length / rc.length : null, firstOk: a.find(x => x.ok), last: a.slice(-1)[0] }; }
  function areaStatus(area) { const s = areaStats(area); if (!s.n) return 'na'; if (s.n < 3) return s.acc === 0 ? 'imp' : 'dev'; if (s.acc < 0.5) return 'crit'; if (s.acc < 0.75) return 'imp'; const retained = s.firstOk && S().attempts.some(x => x.skill === area && x.ok && x.t - s.firstOk.t > 30 * 60e3); if (s.n >= 8 && s.acc >= 0.9 && retained) return 'mast'; if (s.n >= 5 && s.acc >= 0.8) return 'strong'; return 'dev'; }
  const MT = E.MISTAKES;
  Object.assign(MT, {
    'je-account': { label: 'Chose the wrong account(s) for the transaction', type: 'concept', fix: 'Ask what actually changed: which asset, liability, equity, revenue or expense? Use the course\'s account names (chart of accounts list).' },
    'je-reversed': { label: 'Right accounts, debit and credit reversed', type: 'sign', fix: 'Assets, expenses, treasury stock and dividends increase with debits; liabilities, equity, revenues and contra assets increase with credits.' },
    'je-amount': { label: 'Right accounts and sides, wrong amount', type: 'arithmetic', fix: 'Recompute the amount (discount, percentage, share of ownership, carrying value) before entering it.' },
    'je-unbalanced': { label: 'Entry does not balance', type: 'arithmetic', fix: 'Total debits must equal total credits in every journal entry.' },
    'acct-type': { label: 'Misclassified an account type', type: 'concept', fix: 'Contra accounts reduce a related account and carry the opposite normal balance (Accumulated Depreciation vs Equipment, Treasury Stock vs Common Stock, Dividends vs Retained Earnings).' },
    'contra-confusion': { label: 'Confused a contra account with its related account', type: 'concept', fix: 'A contra account sits under the related account and is subtracted; its normal balance is the opposite of that account.' },
    'normal-balance': { label: 'Wrong normal balance', type: 'concept', fix: 'Assets, expenses, contra equity (treasury stock, dividends) → debit. Liabilities, equity, revenues, contra assets → credit.' },
    'dc-direction': { label: 'Wrong debit/credit effect on an account', type: 'sign', fix: 'An account increases on its normal-balance side and decreases on the other side — decide increase or decrease first.' },
    'fs-effect': { label: 'Wrong financial statement effect', type: 'concept', fix: 'Only revenues/gains (↑) and expenses/losses (↓) change net income; balance-sheet-only entries have no effect.' },
  });
  const AREA_NAME = Object.assign({}, AREAS); root.JE_SKILL_NAME = (s) => AREA_NAME[s];
  const datalist = () => `<datalist id="coa">${Object.keys(A).filter(k => !['gain', 'loss', 'ugain', 'uloss'].includes(k)).map(k => `<option value="${A[k][0]}">`).join('')}<option value="Gain on Sale of Equipment"><option value="Loss on Sale of Equipment"><option value="Gain on Sale of Building"><option value="Loss on Sale of Building"></datalist>`;
  const tacctMini = (id, side, amt) => `<span style="display:inline-block;margin:6px 12px 6px 0">${root.TACCT.html({ name: name(id), normal: A[id][2], noBeg: true, hideEnd: true, entries: [{ side, label: 'this entry', amt }] }, { note: A[id][2] === 'D' ? 'normal: debit' : 'normal: credit' })}</span>`;
  const RULES = `<div class="note" style="margin-bottom:12px"><b>Debit/credit rules.</b> Debit (left) increases: assets, expenses, treasury stock and dividends (contra equity). Credit (right) increases: liabilities, equity, revenues and gains, contra assets. Every entry: total debits = total credits.</div>`;

  /* Journal entry worksheet. opts: {hints, onDone(result), onNext, retry:true, exam:bool, label} */
  function worksheet(host, ex, opts) {
    opts = opts || {}; let tries = 0, hintN = 0, recorded = false; root.__je = ex; // __je: lets the self-test read the current entry
    const nRows = Math.max(ex.lines.length + 1, 3);
    host.innerHTML = `<div class="card">${opts.label === false ? '' : `<div class="row small muted" style="margin-bottom:6px"><span class="pill ${ex.unit}">${UN[ex.unit]}</span><span>Level ${ex.level}: ${ex.level === 3 ? 'simple entry' : ex.level === 4 ? 'multi-account entry' : 'calculation / exam application'}</span></div>`}
      <div class="q"><b>Transaction:</b> ${ex.text}</div><div class="ask">Complete the journal entry:</div>${datalist()}
      <table class="je" style="margin-top:10px"><thead><tr><th style="width:52%">Account name</th><th style="text-align:right">Debit ($) <span class="small">◀ left</span></th><th style="text-align:right">Credit ($) <span class="small">right ▶</span></th><th></th></tr></thead><tbody id="rows"></tbody>
      <tfoot><tr><td><button class="btn sm sec" id="addRow">+ Add row</button></td><td id="tdr" style="text-align:right;font-family:var(--mono)"></td><td id="tcr" style="text-align:right;font-family:var(--mono)"></td><td id="bal" class="small"></td></tr></tfoot></table>
      <div class="row" style="margin-top:12px"><button class="btn" id="chk">Check entry</button>${opts.hints ? '<button class="btn sec" id="hint">Hint</button>' : ''}${opts.exam ? '' : '<button class="btn sec" id="sol" style="display:none">Show full solution</button>'}${root.FT.needs(ex) ? root.FT.btn() : ''}</div><div id="hints"></div><div id="out"></div></div>`;
    const body = $('#rows', host);
    const addRow = (v) => { const tr = document.createElement('tr'); tr.innerHTML = `<td><input class="acct" list="coa" placeholder="Enter account" autocomplete="off" value="${v ? esc(v.acct) : ''}"></td><td><input class="dr num" inputmode="decimal" placeholder="—" value="${v ? esc(v.dr) : ''}"></td><td><input class="cr num" inputmode="decimal" placeholder="—" value="${v ? esc(v.cr) : ''}"></td><td><button class="ghost rm" title="Remove row">✕</button></td>`; body.appendChild(tr); tr.querySelector('.rm').onclick = () => { if (body.children.length > 1) { tr.remove(); totals(); } }; tr.querySelectorAll('input').forEach(i => i.oninput = totals); };
    const rows = () => [...body.children].map((tr, i) => ({ i, acct: tr.querySelector('.acct').value, dr: tr.querySelector('.dr').value, cr: tr.querySelector('.cr').value }));
    const totals = () => { let d = 0, c = 0; rows().forEach(r => { const a = parseAmt(r.dr), b = parseAmt(r.cr); if (!isNaN(a)) d += a; if (!isNaN(b)) c += b; }); $('#tdr', host).textContent = 'Total ' + money(d); $('#tcr', host).textContent = 'Total ' + money(c); $('#bal', host).innerHTML = d || c ? (Math.abs(d - c) < 0.005 ? '<span style="color:var(--good)">balanced</span>' : `<span style="color:var(--warn)">off by ${money(Math.abs(d - c))}</span>`) : ''; };
    for (let i = 0; i < nRows; i++) addRow(); totals();
    $('#addRow', host).onclick = () => addRow();
    const hb = $('#hint', host); if (hb) hb.onclick = () => { const H = [ex.hint, `This entry has ${ex.lines.length} lines: ${ex.lines.filter(l => l.side === 'D').length} debit(s) and ${ex.lines.filter(l => l.side === 'C').length} credit(s).`, 'Accounts involved (sides hidden): ' + [...new Set(ex.lines.map(l => name(l.a)))].sort().join(', ') + '.']; if (hintN < H.length) { $('#hints', host).insertAdjacentHTML('beforeend', `<div class="hint"><b>Hint ${hintN + 1}:</b> ${esc(H[hintN])}</div>`); hintN++; if (hintN >= H.length) hb.disabled = true; } };
    const showSol = () => { $('#out', host).insertAdjacentHTML('beforeend', solutionHTML(ex)); const sb = $('#sol', host); if (sb) sb.style.display = 'none'; $('#chk', host).disabled = true; if (opts.onNext && !$('#nx', host)) $('#out', host).insertAdjacentHTML('beforeend', '<div class="row" style="margin-top:10px"><button class="btn" id="nx">Next</button></div>'); const n = $('#nx', host); if (n) n.onclick = opts.onNext; };
    const sb = $('#sol', host); if (sb) sb.onclick = showSol;
    $('#chk', host).onclick = () => {
      const g = gradeEntry(ex, rows()); if (g.empty) { $('#out', host).innerHTML = '<div class="fb no">Enter at least one line first.</div>'; return; }
      tries++;
      [...body.children].forEach((tr, i) => { const st = g.rowStatus[i]; tr.style.background = st === 'ok' ? 'var(--good-soft)' : st === 'amt' ? 'var(--warn-soft)' : st === 'extra' || st === 'bad' ? 'var(--bad-soft)' : st === 'warn' ? 'var(--warn-soft)' : ''; });
      if (!recorded) { recorded = true; recordEntry(ex, g, hintN > 0); }
      if (opts.exam) { if (opts.onDone) opts.onDone(g, rows()); return; }
      const chk = (b, t) => `<li style="color:${b ? 'var(--good)' : 'var(--bad)'}">${b ? '✓' : '✕'} ${t}</li>`;
      $('#out', host).innerHTML = `<div class="fb ${g.correct ? 'ok' : 'no'}"><b>${g.correct ? 'Correct entry.' : tries === 1 ? 'Not yet — fix the highlighted rows and check again.' : 'Still not right.'}</b>
        <ul style="margin:8px 0 0;padding-left:18px;list-style:none">${chk(g.res.accounts, 'Correct accounts selected')}${chk(g.res.debits, 'Correct accounts debited')}${chk(g.res.credits, 'Correct accounts credited')}${chk(g.res.amounts && g.res.complete, 'Correct amounts')}${chk(g.res.balanced, 'Total debits equal total credits')}${chk(g.res.complete, 'All required accounts included')}${chk(g.res.noExtra, 'No unnecessary accounts')}</ul>
        ${g.correct ? '' : `<ul class="small" style="margin-top:8px">${g.issues.filter(x => x.k !== 'missing' || tries > 1).map(x => `<li>${esc(x.msg)}${x.k === 'missing' && tries > 1 ? ` (${esc(name(x.a))})` : ''}</li>`).join('')}${g.issues.some(x => x.k === 'missing') && tries === 1 ? `<li>${g.issues.filter(x => x.k === 'missing').length} required account(s) are missing.</li>` : ''}</ul>${g.res.balanced && !g.correct ? '<div class="small" style="margin-top:6px"><b>Note:</b> your entry balances, but balancing alone doesn\'t make it correct.</div>' : ''}`}${hintN ? `<div class="small" style="margin-top:6px">Hints used: ${hintN} (logged as assisted).</div>` : ''}</div>`;
      if (g.correct) { $('#out', host).insertAdjacentHTML('beforeend', solutionHTML(ex, true)); $('#chk', host).disabled = true; if (opts.onNext) { $('#out', host).insertAdjacentHTML('beforeend', '<div class="row" style="margin-top:10px"><button class="btn" id="nx">Next</button></div>'); $('#nx', host).onclick = opts.onNext; } }
      else if (sb) sb.style.display = '';
      if (opts.onDone) opts.onDone(g);
    };
  }
  function solutionHTML(ex, brief) {
    return `<div class="sol"><b>${brief ? 'Why it works' : 'Correct entry'}</b><table style="margin:8px 0"><thead><tr><th>Account</th><th style="text-align:right">Debit</th><th style="text-align:right">Credit</th></tr></thead><tbody>${ex.lines.slice().sort((a, b) => a.side === b.side ? 0 : a.side === 'D' ? -1 : 1).map(l => `<tr><td style="${l.side === 'C' ? 'padding-left:28px' : ''}">${esc(name(l.a))}${['gain', 'loss'].includes(l.a) ? '' : ''}</td><td style="text-align:right;font-family:var(--mono)">${l.side === 'D' ? money(l.amt) : ''}</td><td style="text-align:right;font-family:var(--mono)">${l.side === 'C' ? money(l.amt) : ''}</td></tr>`).join('')}</tbody></table>
      <ol>${ex.lines.map(l => `<li><b>${l.side === 'D' ? 'Debit' : 'Credit'} ${esc(name(l.a))} ${money(l.amt)}</b> — ${A[l.a][1].toLowerCase()} (normal ${A[l.a][2] === 'D' ? 'debit' : 'credit'}) ${effect(l.a, l.side)}. ${l.why}</li>`).join('')}</ol>
      <div>${ex.lines.map(l => tacctMini(l.a, l.side, l.amt)).join('')}</div></div>`;
  }
  function recordEntry(ex, g, assisted) {
    const st = S(), u = ex.unit, base = { assisted, seed: ex.seed, level: ex.level, demand: ex.calc ? 'multistep' : 'calc' };
    const wrongAcct = g.issues.some(x => ['extra', 'missing', 'unknown'].includes(x.k)), reversed = g.issues.some(x => x.k === 'side'), amt = g.issues.some(x => x.k === 'amount');
    rec('je_names', u, !wrongAcct, base); if (!wrongAcct) rec('je_dc', u, !reversed, base); if (!wrongAcct && !reversed) rec('je_amount', u, !amt && g.res.balanced, base);
    if (ex.lines.length >= 3) rec('je_multi', u, g.correct, base); rec('je_interp', u, g.correct, base);
    ex.lines.forEach(l => acctMiss(l.a, g.issues.some(x => x.a === l.a)));
    if (!g.correct) { const tag = wrongAcct ? 'je-account' : reversed ? 'je-reversed' : amt ? 'je-amount' : !g.res.balanced ? 'je-unbalanced' : 'je-account'; mistake(wrongAcct ? 'je_names' : reversed ? 'je_dc' : 'je_amount', u, tag, ex.text, '(your entry)', ex.lines.map(l => (l.side === 'D' ? 'Dr ' : 'Cr ') + name(l.a) + ' ' + money(l.amt)).join('; ')); }
    APP.save();
  }

  /* Account classification card. focus: 'both' | 'type' | 'normal' | 'compare' */
  function classCard(host, focus, onNext, seed) {
    const r = E.rng(seed || newSeed()), ids = Object.keys(A);
    let id = R.pick(r, ids);
    const weakAcct = Object.entries(S().jeAcct || {}).filter(([k, v]) => A[k] && v.w / v.n > 0.34).map(x => x[0]); if (weakAcct.length && r() < 0.4) id = R.pick(r, weakAcct);
    if (focus === 'compare') { const c = R.pick(r, Object.keys(CONTRA_PAIR)); id = r() < 0.5 ? c : CONTRA_PAIR[c]; }
    const [nm, type, nb, unit] = A[id], pair = Object.keys(CONTRA_PAIR).find(k => k === id || CONTRA_PAIR[k] === id);
    let selT = null, selN = null;
    host.innerHTML = `<div class="card">${focus === 'compare' && pair ? `<div class="note" style="margin-bottom:10px">Compare: <b>${esc(name(pair))}</b> is a contra account of <b>${esc(name(CONTRA_PAIR[pair]))}</b>. Contra accounts are subtracted from the related account and carry the opposite normal balance.</div>` : ''}<div class="small muted">${UN[unit]}</div><h2 style="margin:6px 0 12px">Account: ${esc(nm)}</h2>
      ${focus !== 'normal' ? `<div class="ask">Question 1 — What type of account is this?</div><div class="row" style="margin-top:8px" id="types">${TYPES.map(t => `<button class="btn sec" data-t="${t}">${t}</button>`).join('')}</div>` : ''}
      ${focus !== 'type' ? `<div class="ask" style="margin-top:14px">${focus === 'normal' ? 'What is its normal balance?' : 'Question 2 — What is its normal balance?'}</div><div class="grid g2" style="margin-top:8px;max-width:420px" id="nbs"><button class="btn sec" data-n="D" style="padding:16px;font-size:17px">Debit</button><button class="btn sec" data-n="C" style="padding:16px;font-size:17px">Credit</button></div>` : ''}
      <div class="row" style="margin-top:14px"><button class="btn" id="ck">Check answer</button></div><div id="o"></div></div>`;
    host.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { selT = b.dataset.t; host.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('good', x === b)); });
    host.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { selN = b.dataset.n; host.querySelectorAll('[data-n]').forEach(x => x.classList.toggle('good', x === b)); });
    $('#ck', host).onclick = () => {
      if ((focus !== 'normal' && !selT) || (focus !== 'type' && !selN)) return;
      const okT = focus === 'normal' || selT === type, okN = focus === 'type' || selN === nb;
      if (focus !== 'normal') rec('je_class', unit, okT, { acct: id }); if (focus !== 'type') rec('je_normal', unit, okN, { acct: id });
      acctMiss(id, !(okT && okN));
      const contraMix = !okT && ((type === 'Contra Asset' && selT === 'Asset') || (type === 'Asset' && selT === 'Contra Asset') || (type === 'Contra Revenue' && selT === 'Revenue') || (type === 'Revenue' && selT === 'Contra Revenue') || (type === 'Contra Equity' && selT === 'Equity') || (type === 'Equity' && selT === 'Contra Equity'));
      if (contraMix) { S().jeContraMix = (S().jeContraMix || 0) + 1; }
      if (!okT) mistake('je_class', unit, contraMix ? 'contra-confusion' : 'acct-type', 'Account type: ' + nm, selT, type);
      if (!okN) mistake('je_normal', unit, 'normal-balance', 'Normal balance: ' + nm, selN === 'D' ? 'Debit' : 'Credit', nb === 'D' ? 'Debit' : 'Credit');
      APP.save();
      host.querySelectorAll('#ck,[data-t],[data-n]').forEach(b => b.disabled = true);
      $('#o', host).innerHTML = `<div class="fb ${okT && okN ? 'ok' : 'no'}"><b>${okT && okN ? 'Correct.' : 'Not quite.'}</b> ${esc(nm)} is ${/^[aeiou]/i.test(type) ? 'an' : 'a'} <b>${type}</b> with a normal <b>${nb === 'D' ? 'debit' : 'credit'}</b> balance. ${NOTES[id] ? esc(NOTES[id]) : `${type}s increase with ${nb === 'D' ? 'debits' : 'credits'}.`}</div><div>${tacctMini(id, nb, 0).replace('this entry', 'increases').replace('$0', '+')}</div>${onNext ? '<div class="row" style="margin-top:10px"><button class="btn" id="nx">Next account</button></div>' : ''}`;
      const n = $('#nx', host); if (n) n.onclick = onNext;
    };
  }

  /* Debit or Credit? — several accounts from one transaction, then a net income effect question */
  function dcCard(host, onNext, seed, levels) {
    const ex = pickEntry({ levels: levels || [3, 4] }, seed || newSeed()), r = E.rng(ex.seed + 3);
    const asks = R.shuffle(r, ex.lines).slice(0, Math.min(2, ex.lines.length)).map(l => ({ a: l.a, side: l.side, amt: l.amt }));
    const decoy = (ex.decoys || []).find(d => !ex.lines.some(l => l.a === d)); if (decoy) asks.splice(Math.floor(r() * (asks.length + 1)), 0, { a: decoy, side: null, amt: ex.lines[0].amt });
    let k = 0;
    const step = () => {
      if (k >= asks.length) return niStep();
      const q = asks[k], amtS = money(q.amt), choices = [`Debit ${amtS}`, `Credit ${amtS}`, 'No entry to this account'], correct = q.side === 'D' ? 0 : q.side === 'C' ? 1 : 2;
      host.innerHTML = `<div class="card">${RULES}<div class="small muted"><span class="pill ${ex.unit}">${UN[ex.unit]}</span></div><div class="q" style="margin-top:8px"><b>Transaction:</b> ${ex.text}</div><div class="ask">What happens to <b>${esc(name(q.a))}</b>?</div><div class="choices">${choices.map((c, i) => `<button class="choice" data-i="${i}"><span class="k">${'ABC'[i]}</span><span>${c}</span></button>`).join('')}</div><div id="o"></div></div>`;
      host.querySelectorAll('.choice').forEach(b => b.onclick = () => {
        const i = +b.dataset.i, ok = i === correct; host.querySelectorAll('.choice').forEach((x, j) => { x.disabled = true; if (j === correct) x.classList.add('ok'); else if (j === i) x.classList.add('no'); });
        rec('je_dc', ex.unit, ok, { acct: q.a }); acctMiss(q.a, !ok); if (!ok) mistake('je_dc', ex.unit, 'dc-direction', ex.text + ' — ' + name(q.a), choices[i], choices[correct]); APP.save();
        const [nm, type, nb] = A[q.a];
        $('#o', host).innerHTML = `<div class="fb ${ok ? 'ok' : 'no'}"><b>${ok ? 'Correct.' : 'Not quite.'}</b> ${q.side ? `${esc(nm)} is ${/^[aeiou]/i.test(type) ? 'an' : 'a'} ${type.toLowerCase()} (normal ${nb === 'D' ? 'debit' : 'credit'} balance). This transaction <b>${effect(q.a, q.side)}</b> it, so it is <b>${q.side === 'D' ? 'debited' : 'credited'}</b>. Normal balance tells you which side INCREASES the account; a decrease goes on the other side.` : `${esc(nm)} is not affected by this transaction. ${q.a === 'bde' ? 'Bad debt expense is recorded only by the year-end estimate, never at write-off or recovery.' : q.a === 'ar' && ex.key === 'recovery' ? 'The professor\'s recovery entry skips Accounts Receivable.' : ''}`}</div><div>${q.side ? tacctMini(q.a, q.side, q.amt) : ''}</div><div class="row" style="margin-top:10px"><button class="btn" id="nx">Next</button></div>`;
        $('#nx', host).onclick = () => { k++; step(); };
      });
    };
    const niStep = () => {
      const ans = niEffect(ex), ch = ['Increase', 'Decrease', 'No effect'], correct = ch.indexOf(ans);
      host.innerHTML = `<div class="card"><div class="q"><b>Transaction:</b> ${ex.text}</div><div class="ask">Effect on <b>net income</b>?</div><div class="choices">${ch.map((c, i) => `<button class="choice" data-i="${i}"><span class="k">${'ABC'[i]}</span><span>${c}</span></button>`).join('')}</div><div id="o"></div></div>`;
      host.querySelectorAll('.choice').forEach(b => b.onclick = () => {
        const i = +b.dataset.i, ok = i === correct; host.querySelectorAll('.choice').forEach((x, j) => { x.disabled = true; if (j === correct) x.classList.add('ok'); else if (j === i) x.classList.add('no'); });
        rec('je_effects', ex.unit, ok); if (!ok) mistake('je_effects', ex.unit, 'fs-effect', ex.text + ' — effect on net income', ch[i], ans); APP.save();
        $('#o', host).innerHTML = `<div class="fb ${ok ? 'ok' : 'no'}"><b>${ok ? 'Correct.' : 'Not quite.'}</b> ${ans === 'No effect' ? 'No revenue, gain, expense or loss is in the entry — only balance-sheet accounts change.' : 'The entry includes ' + ex.lines.filter(l => ['Revenue', 'Expense', 'Contra Revenue'].includes(A[l.a][1])).map(l => name(l.a)).join(' and ') + `, so net income ${ans === 'Increase' ? 'rises' : 'falls'}.`}</div>${solutionHTML(ex)}${onNext ? '<div class="row" style="margin-top:10px"><button class="btn" id="nx">Next transaction</button></div>' : ''}`;
        const n = $('#nx', host); if (n) n.onclick = onNext;
      });
    };
    step();
  }

  // ---------------- adaptive progression ----------------
  const LEVELS = [['Level 1 — Account identification', ['je_class', 'je_normal']], ['Level 2 — Debit/credit logic', ['je_dc', 'je_effects']], ['Level 3 — Simple journal entries', ['je_names', 'je_interp']], ['Level 4 — Multi-account entries', ['je_multi']], ['Level 5 — Advanced exam applications', ['je_amount']], ['Level 6 — Mixed mastery', []]];
  const solid = (a) => ['strong', 'mast'].includes(areaStatus(a)), weak = (a) => ['crit', 'imp'].includes(areaStatus(a));
  function currentLevel() { for (let i = 0; i < 5; i++) if (!LEVELS[i][1].every(solid)) return i; return 5; }
  function nextAdaptive() {
    const lvl = currentLevel(), st = (a) => areaStats(a);
    // targeted remediation from the error pattern
    if (weak('je_class') && (S().jeContraMix || 0) >= 2) return { kind: 'class', focus: 'compare', why: 'You have mixed up contra accounts with their related accounts — comparison drill.' };
    if (weak('je_normal') && !weak('je_class')) return { kind: 'class', focus: 'normal', why: 'Account types are fine; normal balances need work — normal-balance drill.' };
    if (weak('je_class') && weak('je_normal')) return { kind: 'class', focus: 'both', why: 'Both account types and normal balances need work — starting with the basics (see the T-account after each answer).' };
    if (st('je_names').n >= 3 && solid('je_names') && weak('je_dc')) return { kind: 'dc', why: 'You pick the right accounts but reverse debits and credits — debit/credit reasoning drill.' };
    if (st('je_dc').n >= 3 && solid('je_dc') && weak('je_amount')) return { kind: 'entry', levels: [5], why: 'Accounts and sides are right but amounts are off — calculation entries.' };
    if (weak('je_names') || weak('je_interp')) return lvl <= 1 ? { kind: lvl === 0 ? 'class' : 'dc', focus: 'both', why: 'Building account recognition first.' } : { kind: 'entry', levels: [3], hints: true, why: 'Choosing the accounts is the weak spot — simple entries with hints available.' };
    if (lvl === 0) return { kind: 'class', focus: 'both', why: LEVELS[0][0] };
    if (lvl === 1) return { kind: 'dc', why: LEVELS[1][0] };
    if (lvl === 2) return { kind: 'entry', levels: [3], why: LEVELS[2][0] };
    if (lvl === 3) return { kind: 'entry', levels: [4], why: LEVELS[3][0] };
    if (lvl === 4) return { kind: 'entry', levels: [5], why: LEVELS[4][0] };
    const pool = ['entry', 'entry', 'entry', 'dc', 'class']; return { kind: pool[Math.floor(Math.random() * pool.length)], levels: [3, 4, 5], mixed: true, focus: 'both', why: LEVELS[5][0] + ' — random units, no labels.' };
  }

  // ---------------- challenge ----------------
  const DIFF = { beginner: { n: 8, min: 12, levels: [3], label: 'Beginner' }, intermediate: { n: 10, min: 18, levels: [3, 4], label: 'Intermediate' }, exam: { n: 10, min: 20, levels: [3, 4, 5], label: 'Exam level' }, advanced: { n: 10, min: 25, levels: [4, 5], label: 'Advanced mastery' } };
  let chTimer = null;
  function challenge(view) {
    const st = S(); const C = st.jeChallenge;
    if (!C || C.done) {
      view.innerHTML = `<h1>Journal Entry Challenge</h1><p class="lead">Timed set of journal entries from all four units. No hints, no labels, no answers until you submit. New entries every attempt.</p>
        <div class="grid g2">${Object.entries(DIFF).map(([k, d]) => `<div class="card"><b>${d.label}</b><p class="small muted">${d.n} entries · ${d.min} minutes · ${d.levels.includes(5) ? 'includes calculation entries' : d.levels.includes(4) ? 'two- and multi-account entries' : 'two-account entries'}</p><button class="btn" data-d="${k}">Start</button></div>`).join('')}</div>
        ${C && C.done ? `<div class="note">Last challenge: ${C.score}/${C.items.length} (${DIFF[C.diff].label}). <a href="#/journal/challenge-review">Review it</a></div>` : ''}`;
      view.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const d = DIFF[b.dataset.d], seen = new Set(), items = []; let s = newSeed(); while (items.length < d.n) { const x = pickEntry({ levels: d.levels }, s++); if (!seen.has(x.key) || seen.size >= Object.keys(GEN).length - 2) { seen.add(x.key); items.push({ key: x.key, seed: x.seed, rows: null }); } } st.jeChallenge = { diff: b.dataset.d, items, start: Date.now(), cur: 0, done: false }; APP.save(); challenge(view); });
      return;
    }
    const D = DIFF[C.diff], LIM = D.min * 60e3;
    const draw = () => {
      const it = C.items[C.cur], ex = makeEntry(it.key, it.seed);
      view.innerHTML = `<div class="row" style="justify-content:space-between"><h1>Journal Entry Challenge · ${C.cur + 1}/${C.items.length}</h1><div class="timer" id="jt"></div></div><div id="ws"></div><div class="row" style="margin-top:6px"><button class="btn sec" id="pv" ${C.cur ? '' : 'disabled'}>← Prev</button><button class="btn sec" id="sv">Save & next →</button><button class="btn" id="sub">Submit challenge</button><button class="ghost" id="ab">Abandon</button></div>`;
      worksheet($('#ws', view), ex, { exam: true, label: false });
      $('#chk', view).style.display = 'none';
      if (it.rows) { const body = $('#rows', view); body.innerHTML = ''; it.rows.forEach(rw => { const tr = document.createElement('tr'); tr.innerHTML = `<td><input class="acct" list="coa" value="${esc(rw.acct)}"></td><td><input class="dr num" value="${esc(rw.dr)}"></td><td><input class="cr num" value="${esc(rw.cr)}"></td><td></td>`; body.appendChild(tr); }); }
      const grab = () => { it.rows = [...$('#rows', view).children].map(tr => ({ acct: tr.querySelector('.acct').value, dr: tr.querySelector('.dr').value, cr: tr.querySelector('.cr').value })); APP.save(); };
      $('#sv', view).onclick = () => { grab(); if (C.cur < C.items.length - 1) { C.cur++; draw(); } };
      $('#pv', view).onclick = () => { grab(); C.cur--; draw(); };
      $('#sub', view).onclick = () => { grab(); APP.ask('Submit the challenge?', submit); };
      $('#ab', view).onclick = () => APP.ask('Abandon? Nothing will be scored.', () => { st.jeChallenge = null; APP.save(); clearInterval(chTimer); challenge(view); });
    };
    const submit = () => {
      clearInterval(chTimer); let score = 0; const byArea = {}, byUnit = {};
      C.items.forEach(it => { const ex = makeEntry(it.key, it.seed), g = gradeEntry(ex, (it.rows || []).map((r, i) => ({ ...r, i }))); it.g = { correct: g.correct, res: g.res, issues: g.issues.map(x => x.msg) }; if (g.correct) score++; byUnit[ex.unit] = byUnit[ex.unit] || [0, 0]; byUnit[ex.unit][1]++; if (g.correct) byUnit[ex.unit][0]++; recordEntry(ex, g, false); ['accounts', 'debits', 'credits', 'amounts', 'balanced'].forEach(k => { byArea[k] = byArea[k] || [0, 0]; byArea[k][1]++; if (g.res[k]) byArea[k][0]++; }); });
      C.done = true; C.score = score; C.byUnit = byUnit; C.byArea = byArea; C.secs = Math.round((Date.now() - C.start) / 1000); APP.save(); location.hash = '#/journal/challenge-review';
    };
    const tick = () => { if (!location.hash.startsWith('#/journal/challenge')) { clearInterval(chTimer); return; } const left = Math.max(0, LIM - (Date.now() - C.start)), el = $('#jt'); if (el) { el.textContent = Math.floor(left / 60000) + ':' + String(Math.floor(left / 1000) % 60).padStart(2, '0'); el.classList.toggle('low', left < 120000); } if (left <= 0) { const ws = $('#rows', view); if (ws) { C.items[C.cur].rows = [...ws.children].map(tr => ({ acct: tr.querySelector('.acct').value, dr: tr.querySelector('.dr').value, cr: tr.querySelector('.cr').value })); } submit(); } };
    draw(); clearInterval(chTimer); chTimer = setInterval(tick, 1000); tick();
  }
  function challengeReview(view) {
    const C = S().jeChallenge; if (!C || !C.done) { location.hash = '#/journal/challenge'; return; }
    const lab = { accounts: 'Correct accounts', debits: 'Correct debits', credits: 'Correct credits', amounts: 'Correct amounts', balanced: 'Balanced entries' };
    view.innerHTML = `<h1>Challenge results — ${C.score}/${C.items.length}</h1><p class="lead">${DIFF[C.diff].label} · ${Math.round(C.secs / 60)} min used.</p>
      <div class="grid g4">${root.ENGINE.UNIT_ORDER.filter(u => UN[u]).map(u => `<div class="card"><div class="small muted">${UN[u]}</div><div class="stat">${C.byUnit[u] ? C.byUnit[u][0] + '/' + C.byUnit[u][1] : '—'}</div></div>`).join('')}</div>
      <div class="card"><b>By skill</b><table><tbody>${Object.entries(C.byArea).map(([k, v]) => `<tr><td>${lab[k]}</td><td>${v[0]}/${v[1]}</td></tr>`).join('')}</tbody></table></div>
      <div class="row" style="margin-bottom:10px"><button class="btn" id="again">New challenge</button><a class="btn sec" href="#/journal/adaptive">Adaptive drill</a></div>
      ${C.items.map((it, i) => { const ex = makeEntry(it.key, it.seed); return `<div class="card"><div class="row small"><b>${i + 1}.</b><span class="pill ${ex.unit}">${UN[ex.unit]}</span><span class="status ${it.g.correct ? 'st-strong' : 'st-crit'}">${it.g.correct ? 'Correct' : 'Incorrect'}</span></div><p>${ex.text}</p><p class="small"><b>Your entry:</b> ${(it.rows || []).filter(r => r.acct || r.dr || r.cr).map(r => `${esc(r.acct || '?')} ${r.dr ? 'Dr ' + esc(r.dr) : ''}${r.cr ? 'Cr ' + esc(r.cr) : ''}`).join(' · ') || '(blank)'}</p>${it.g.correct ? '' : `<ul class="small">${it.g.issues.map(m => `<li>${esc(m)}</li>`).join('')}</ul>`}<details><summary class="small">Correct entry and explanation</summary>${solutionHTML(ex)}</details></div>`; }).join('')}`;
    $('#again', view).onclick = () => { S().jeChallenge = null; APP.save(); location.hash = '#/journal/challenge'; challenge(view); };
  }

  // ---------------- routes ----------------
  function hub(view) {
    const lvl = currentLevel();
    view.innerHTML = `<h1>Journal Entries & Account Mastery</h1><p class="lead">Accounts and entries exactly as Prof. Smith teaches them for Exam 3: capitalized costs and lump-sum purchases, depreciation, capital vs revenue expenditures, sales of PP&E, notes, mortgages and leases, stock issues, treasury stock and dividends.</p>
      <div class="grid g2">
        <a class="card" href="#/journal/builder" style="text-decoration:none;color:inherit"><b>1. Journal Entry Builder</b><p class="small muted">Write complete entries from scratch; each part graded separately.</p></a>
        <a class="card" href="#/journal/accounts" style="text-decoration:none;color:inherit"><b>2. Account Classification & Normal Balance</b><p class="small muted">Account type + normal balance for every course account.</p></a>
        <a class="card" href="#/journal/dc" style="text-decoration:none;color:inherit"><b>3. Debit or Credit?</b><p class="small muted">How does this transaction affect this account?</p></a>
        <a class="card" href="#/journal/adaptive" style="text-decoration:none;color:inherit"><b>4. Adaptive Journal Entry Mastery</b><p class="small muted">Six levels; drills whatever your mistakes show. You're at ${LEVELS[lvl][0]}.</p></a>
        <a class="card" href="#/journal/challenge" style="text-decoration:none;color:inherit"><b>5. Journal Entry Challenge</b><p class="small muted">Timed mixed entries, 4 difficulty settings.</p></a>
        <a class="card" href="#/journal/tacct" style="text-decoration:none;color:inherit"><b>6. T-Account Mastery Lab</b><p class="small muted">Four levels: fundamentals, posting, missing-balance reconciliation, multi-account posting.</p></a>
      </div>
      <h2>Your journal-entry skills</h2><div class="card"><table><thead><tr><th>Skill</th><th>Answered</th><th>Recent accuracy</th><th>Status</th></tr></thead><tbody>${Object.keys(AREAS).map(a => { const s = areaStats(a); return `<tr><td>${AREAS[a]}</td><td>${s.n}</td><td>${APP.pct(s.acc)}</td><td>${APP.stTag(areaStatus(a))}</td></tr>`; }).join('')}</tbody></table></div>
      <div class="note">Course scope notes: the TVM unit has no journal entries. Stock dividends, stock splits and bonds are not in this course's Exam 3 materials, so they are not drilled here.</div>`;
  }
  function builder(view) {
    const st = (root.__jb = root.__jb || { unit: '', level: '3' });
    view.innerHTML = `<h1>Journal Entry Builder</h1><p class="lead">Type the account names yourself (the list is the course's whole chart of accounts — it never shows which ones are correct). Enter each amount in the debit or credit column.</p><div class="card row"><label>Unit <select id="u"><option value="">All units</option>${root.ENGINE.UNIT_ORDER.filter(u => UN[u]).map(u => `<option value="${u}" ${st.unit === u ? 'selected' : ''}>${UN[u]}</option>`).join('')}</select></label><label>Difficulty <select id="lv"><option value="3">Simple (two accounts)</option><option value="4">Multi-account</option><option value="5">Calculations / exam level</option><option value="any">Any</option></select></label><label class="small"><input type="checkbox" id="hn" checked> allow hints</label></div><div id="ws"></div>`;
    $('#lv').value = st.level;
    const go = () => { st.unit = $('#u').value; st.level = $('#lv').value; const ex = pickEntry({ unit: st.unit || null, levels: st.level === 'any' ? null : [+st.level] }, newSeed()); worksheet($('#ws'), ex, { hints: $('#hn').checked, onNext: go }); };
    $('#u').onchange = go; $('#lv').onchange = go; go();
  }
  function accounts(view) {
    view.innerHTML = `<h1>Account Classification & Normal Balance</h1><p class="lead">${Object.keys(A).length} accounts from the Exam 3 units. Pick the type and the normal balance, then check.</p><div class="tabs" id="fx">${[['both', 'Type + normal balance'], ['type', 'Type only'], ['normal', 'Normal balance only'], ['compare', 'Contra accounts vs related']].map(([k, t]) => `<button data-f="${k}" class="${k === (root.__jf || 'both') ? 'on' : ''}">${t}</button>`).join('')}</div><div id="cc"></div>`;
    view.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { root.__jf = b.dataset.f; accounts(view); });
    const go = () => classCard($('#cc'), root.__jf || 'both', go); go();
  }
  function dc(view) { view.innerHTML = `<h1>Debit or Credit?</h1><p class="lead">For each account: does this transaction debit it, credit it, or not touch it? Normal balance tells you which side increases an account — decide increase vs decrease first.</p><div id="dh"></div>`; const go = () => dcCard($('#dh'), go); go(); }
  function adaptive(view) {
    const plan = nextAdaptive(), lvl = currentLevel();
    view.innerHTML = `<h1>Adaptive Journal Entry Mastery</h1><div class="stage">${LEVELS.map((l, i) => `<span class="${i === lvl ? 'on' : i < lvl ? 'done' : ''}">${l[0].replace(/ — .*/, '')}</span>`).join('')}</div><div class="note" style="margin-bottom:12px"><b>${LEVELS[lvl][0]}.</b> ${esc(plan.why)}</div><div id="ah"></div>`;
    const go = () => adaptive(view), host = $('#ah');
    if (plan.kind === 'class') classCard(host, plan.focus || 'both', go);
    else if (plan.kind === 'dc') dcCard(host, go, newSeed(), plan.levels);
    else worksheet(host, pickEntry({ levels: plan.levels }, newSeed()), { hints: !!plan.hints, onNext: go, label: !plan.mixed });
  }

  // ---------------- T-Account Mastery Lab (UI) ----------------
  Object.assign(MT, {
    'ta-normal-balance': { label: 'Put the beginning/ending balance on the wrong side', type: 'concept', fix: 'Beginning and ending balances sit on the account\'s NORMAL-balance side (AR M4 [10:05]; SCF M5 [01:41]).' },
    'ta-side': { label: 'Posted an amount to the wrong side of a T-account', type: 'sign', fix: 'Increases go on the normal-balance side; decreases on the opposite side.' },
    'ta-amount': { label: 'Posted the wrong amount', type: 'arithmetic', fix: 'Copy each journal-entry amount exactly into the T-account.' },
    'ta-ending-amount': { label: 'Wrong ending balance', type: 'arithmetic', fix: 'Ending = beginning + increases − decreases (all on the normal side).' },
    'ta-ending-side': { label: 'Ending balance on the wrong side', type: 'concept', fix: 'A positive ending balance sits on the normal-balance side, like the beginning balance.' },
    'ta-balancing': { label: 'Solved the missing T-account amount wrong', type: 'formula', fix: 'Write Beginning + increases − decreases = Ending with the unknown as X, then solve.' },
    'ta-direction': { label: 'Treated an increase as a decrease (or the reverse) when solving for X', type: 'sign', fix: 'Check which side X sits on: same side as the balance = increase, opposite side = decrease.' },
    'ta-account': { label: 'Posted a line to the wrong T-account', type: 'concept', fix: 'Each journal-entry line goes to the account named on that line — use the course\'s account names.' },
    'ta-classification': { label: 'Misclassified an account', type: 'concept', fix: 'Asset, contra asset, liability, equity, contra equity, revenue or expense — contra accounts carry the opposite normal balance.' },
    'ta-fs-effect': { label: 'Wrong effect on net income', type: 'concept', fix: 'Only revenues/gains and expenses/losses change net income; balance-sheet-only entries have no effect.' },
  });
  AREAS.je_tacct = 'T-account posting and balances'; AREA_NAME.je_tacct = AREAS.je_tacct;
  const sideSel = (k) => `<select data-k="${k}"><option value="">side…</option><option value="D">Debit</option><option value="C">Credit</option></select>`;
  // adaptive: weakest level (recent accuracy) and the account most often missed in T-account work
  function tAdaptive() {
    const at = S().attempts.filter(a => a.skill === 'je_tacct'), acc = [1, 2, 3, 4].map(l => { const x = at.filter(a => a.level === l).slice(-6); return x.length ? x.filter(a => a.ok).length / x.length : (l === 1 ? 0.5 : 0.6 + l * 0.05); });
    let level = 1; for (let l = 1; l <= 4; l++) { if (acc[l - 1] < 0.8) { level = l; break; } level = l; }
    const miss = {}; S().mistakes.filter(m => m.skill === 'je_tacct' && m.acct).slice(-30).forEach(m => miss[m.acct] = (miss[m.acct] || 0) + 1);
    const acct = Object.keys(miss).sort((a, b) => miss[b] - miss[a])[0];
    return { level, acct, why: acct ? `Targeting ${name(acct)} (missed ${miss[acct]}× recently) at level ${level}.` : `Level ${level} is your current weakest level.` };
  }
  function tacctLab(view, lvlArg) {
    const st = (root.__ta = root.__ta || { level: 1 }); if (lvlArg) st.level = lvlArg === 'adaptive' ? 'adaptive' : +lvlArg;
    const ad = st.level === 'adaptive' ? tAdaptive() : null, p = tGen(ad ? ad.level : st.level, newSeed(), ad ? { acct: ad.acct } : null); root.__ta.p = p; // __ta: lets the browser test read the problem
    const ac0 = p.accounts[0];
    let body = '';
    const typeSel = `<select data-k="type"><option value="">type…</option>${TYPES.filter(t => t !== 'Contra Revenue').map(t => `<option>${t}</option>`).join('')}</select>`, effSel = (k) => `<select data-k="${k}"><option value="">effect…</option><option>Increase</option><option>Decrease</option><option>No effect</option></select>`;
    if (p.level === 1) body = `<p><b>Account:</b> ${esc(ac0.name)}</p><table><tbody><tr><td>${esc(p.fields[0].label)}</td><td>${typeSel}</td></tr><tr><td>${esc(p.fields[1].label)}</td><td>${sideSel('normal')}</td></tr>${p.events.map((e, i) => `<tr><td>${esc(e.text)} — this account is…</td><td>${sideSel('ev' + i)}</td></tr>`).join('')}</tbody></table>`;
    else if (p.level === 2) body = `<p>Post each event to <b>${esc(ac0.name)}</b> (beginning balance ${money(ac0.beg)}), then compute the ending balance. The T-account fills in as you post.</p><div id="tlive">${root.TACCT.html({ name: ac0.name, normal: ac0.normal, beg: ac0.beg, entries: [], hideEnd: true })}</div><table><thead><tr><th>Event</th><th>Side</th><th>Amount</th></tr></thead><tbody>${p.events.map((e, i) => `<tr><td>${esc(e.text)}: ${money(e.amt)}</td><td>${sideSel('ev' + i + 's')}</td><td><input data-k="ev${i}a" inputmode="decimal"></td></tr>`).join('')}<tr><td><b>Ending balance</b></td><td>${sideSel('endside')}</td><td><input data-k="end" inputmode="decimal"></td></tr></tbody></table>`;
    else if (p.level === 3) body = `<p>Solve for <b>X</b> so the account balances (Beginning + increases − decreases = Ending).</p>${root.TACCT.html(tSpec(p, ac0, { unknown: p.unknown, end: p.end }))}<div class="answer-in"><input data-k="x" inputmode="decimal" placeholder="X ="></div>`;
    else body = `<p>Write each journal-entry line (type the account name), post it, give each entry's effect on net income, then each account's ending balance. The T-accounts fill in as you post.</p>${p.entries.map((e, k) => `<div class="q"><b>Entry ${k + 1}:</b> ${e.text} — effect on net income: ${effSel('ni' + (k + 1))}</div>`).join('')}<div id="tlive">${p.accounts.map(ac => root.TACCT.html({ name: ac.name, normal: ac.normal, beg: ac.beg, entries: [], hideEnd: true })).join('')}</div>${datalist()}
      <table><thead><tr><th>Line</th><th>Account</th><th>Side</th><th>Amount</th></tr></thead><tbody>${p.events.map((e, i) => `<tr><td>Entry ${e.entry}</td><td><input data-k="ev${i}acct" list="coa" placeholder="account name" autocomplete="off"></td><td>${sideSel('ev' + i + 's')}</td><td><input data-k="ev${i}a" inputmode="decimal"></td></tr>`).join('')}</tbody></table>
      <table><thead><tr><th>Account</th><th>Ending side</th><th>Ending balance</th></tr></thead><tbody>${p.accounts.map(ac => `<tr><td>${esc(ac.name)}</td><td>${sideSel('endside_' + ac.id)}</td><td><input data-k="end_${ac.id}" inputmode="decimal"></td></tr>`).join('')}</tbody></table>`;
    view.innerHTML = `<h1>T-Account Mastery Lab</h1><p class="lead">The professor's layout: beginning and ending balances on the normal-balance side; increases on that side, decreases on the other; an unknown is solved as X from Beginning + Increases − Decreases = Ending.</p>
      <div class="tabs">${T_LEVELS.map((t, i) => `<button onclick="location.hash='#/journal/tacct/${i + 1}'" class="${!ad && i + 1 === p.level ? 'on' : ''}">${i + 1} · ${t}</button>`).join('')}<button onclick="location.hash='#/journal/tacct/adaptive'" class="${ad ? 'on' : ''}">Adaptive (targets your mistakes)</button></div>${ad ? `<div class="note">${esc(ad.why)}</div>` : ''}
      <div class="card" id="tab">${body}<div class="row" style="margin-top:12px"><button class="btn" id="tchk">Check</button><button class="btn sec" id="tnew">New problem</button></div><div id="tfb"></div></div>`;
    const host = $('#tab', view);
    const live = () => { const lv = $('#tlive', host); if (!lv) return; const val = (k) => { const el = host.querySelector(`[data-k="${k}"]`); return el ? el.value : ''; };
      lv.innerHTML = p.accounts.map(ac => root.TACCT.html({ name: ac.name, normal: ac.normal, beg: ac.beg, hideEnd: true, entries: p.events.map((e, i) => ({ acct: p.level === 4 ? matchAccount(val('ev' + i + 'acct')) : ac.id, side: val('ev' + i + 's'), amt: parseAmt(val('ev' + i + 'a')), label: p.level === 4 ? 'Entry ' + e.entry : e.text })).filter(x => x.acct === ac.id && (x.side === 'D' || x.side === 'C') && x.amt > 0) })).join(''); };
    host.querySelectorAll('[data-k]').forEach(el => { el.oninput = live; el.onchange = live; });
    $('#tnew', view).onclick = () => tacctLab(view);
    $('#tchk', view).onclick = () => {
      const resp = {}; host.querySelectorAll('[data-k]').forEach(el => resp[el.dataset.k] = el.value);
      const g = tGrade(p, resp), unit = A[ac0.id][3];
      rec('je_tacct', unit, g.correct, { level: p.level, obj: p.obj, tag: g.correct ? null : (Object.values(g.fields).find(f => !f.ok) || {}).tag });
      p.fields.forEach(f => { const r2 = g.fields[f.key]; const el = host.querySelector(`[data-k="${f.key}"]`); if (el) el.style.outline = r2.ok ? '2px solid var(--good)' : '2px solid var(--bad)'; if (!r2.ok) { mistake('je_tacct', unit, r2.tag, `T-account L${p.level}: ${f.label}`, String(resp[f.key] || '(blank)'), f.kind === 'side' ? (f.answer === 'D' ? 'Debit' : 'Credit') : f.kind === 'acct' ? name(f.answer) : f.kind === 'amount' ? money(f.answer) : f.answer); const m = S().mistakes[S().mistakes.length - 1]; m.acct = f.acct || (p.level === 4 ? null : ac0.id); m.level = p.level; } });
      APP.save();
      const wrong = p.fields.filter(f => !g.fields[f.key].ok), tags = [...new Set(wrong.map(f => g.fields[f.key].tag))];
      const solved = p.level === 4 ? p.accounts.map(ac => root.TACCT.html(tSpec(p, ac))).join('') : root.TACCT.html(tSpec(p, ac0));
      $('#tfb', view).innerHTML = `<div class="fb ${g.correct ? 'ok' : 'no'}"><b>${g.right}/${g.total} parts right.</b>${tags.map(t => `<div style="margin-top:6px"><b>${esc(MT[t].label)}.</b> ${esc(MT[t].fix)}</div>`).join('')}</div>${wrong.length ? `<div class="sol"><b>Corrections</b><ul>${wrong.map(f => `<li>${esc(f.label)}: <b>${f.kind === 'side' ? (f.answer === 'D' ? 'Debit' : 'Credit') : f.kind === 'acct' ? esc(name(f.answer)) : f.kind === 'amount' ? money(f.answer) : esc(f.answer)}</b>${f.why ? ` — ${esc(f.why)}` : ''}</li>`).join('')}</ul></div>` : ''}<details${wrong.length ? '' : ' open'}><summary class="small">Why each debit or credit is correct</summary><ul class="small">${p.fields.filter(f => f.why).map(f => `<li>${esc(f.label)}: ${esc(f.why)}</li>`).join('')}</ul></details><div class="sol"><b>Solved T-account${p.level === 4 ? 's' : ''}</b><div class="grid g2">${solved}</div></div>`;
      $('#tchk', view).disabled = true;
    };
  }
  APP.ROUTES.journal = function (sub) {
    const view = $('#view'); APP.setCrumb('Journal Entries & Account Mastery');
    if (sub === 'tacct') return tacctLab(view, (location.hash.split('/')[3] || ''));
    ({ builder, accounts, dc, adaptive, challenge, 'challenge-review': challengeReview }[sub] || hub)(view);
  };
  // dashboard panel + skill names for other views
  root.JE_DASH = function () {
    const rows = Object.keys(AREAS).map(a => ({ a, s: areaStats(a), st: areaStatus(a) })).filter(x => x.s.n).sort((x, y) => (x.s.acc || 0) - (y.s.acc || 0)).slice(0, 4);
    const ac = Object.entries(S().jeAcct || {}).filter(([k, v]) => A[k] && v.w).sort((x, y) => y[1].w / y[1].n - x[1].w / x[1].n).slice(0, 5);
    if (!rows.length && !ac.length) return '';
    return `<h2>Journal entries & accounts</h2><div class="grid g2"><div class="card"><h3 style="margin-top:0">Weakest journal-entry skills</h3><table><tbody>${rows.map(x => `<tr><td>${AREAS[x.a]}</td><td>${APP.pct(x.s.acc)}</td><td>${APP.stTag(x.st)}</td></tr>`).join('')}</tbody></table><a class="btn sm sec" href="#/journal/adaptive">Adaptive drill</a></div><div class="card"><h3 style="margin-top:0">Accounts you miss most</h3>${ac.length ? `<table><tbody>${ac.map(([k, v]) => `<tr><td>${esc(name(k))}</td><td>${v.w}/${v.n} missed</td></tr>`).join('')}</tbody></table>` : '<p class="muted">None yet.</p>'}</div></div>`;
  };
  if (location.hash.startsWith('#/journal')) APP.route();
})(typeof window !== 'undefined' ? window : globalThis);
