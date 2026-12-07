/* Exam 3 Study Lab — worksheet-style generators (added Dec 2026).
   Modeled on the in-class worksheets (TVM 1–2, PP&E 1–2, Equity 1–2), Quiz 5, Quiz 6 and the Exam 3 practice exam.
   Every TVM number comes from the posted table (ENGINE.factor). Course methods used here:
   - annuity due = ordinary factor × (1 + i)                                   (TVM M3; Quiz 5 Q3, Q4; practice exam Q17)
   - required deposit with an opening deposit: target = deposit × FV + payment × FVA  (practice exam Q40; worksheet TVM-1 Q3)
   - change in estimate: (book value − new residual) spread over REMAINING life       (Quiz 5 Q6; practice exam Q41)
   - SYD after a change: fraction uses the remaining life's digits                     (PP&E M9 ex. 5; worksheet PP&E-1 Q4)
   - DDB after a change: rate = 2 ÷ remaining life; never below residual               (worksheet PP&E-1 Q3; PP&E M6)
   - switch to straight-line: (book value − residual) ÷ remaining life                 (worksheet PP&E-1 Q3)
   - treasury reissue below cost: Paid-in capital – treasury down to zero, rest to retained earnings (Equity M4; Quiz 6 Q5)
   - lease current portion = next year's principal reduction; financing outflow = this year's principal reduction (practice exam Q44–45; Quiz 6 Q3) */
(function (root) {
  'use strict';
  const E = root.ENGINE, R = E.R, Q = E.Q, D = E.D, money = E.money, num = E.num, tbl = E.tbl, rd = E.rd, round2 = E.round2;
  const f = E.factor, fx = E.fx, pctS = E.pctS, MONTHS = E.MONTHS, co = E.co;
  const COMP = { 1: 'annually', 2: 'semi-annually', 4: 'quarterly' }, PER = { 1: 'year', 2: 'six months', 4: 'quarter' }, PERS = { 1: 'years', 2: 'six-month periods', 4: 'quarters' };
  const RATE_BY_K = { 1: [5, 6, 8, 9, 10, 12], 2: [3, 5, 6], 4: [3, 5] }; // periodic rates whose annual rate is realistic
  const has = (kind, i, n) => f(kind, i, n) !== null;
  const fac = (kind, i, n) => `${kind === 'PV' ? 'PVF' : kind === 'FV' ? 'FVF' : kind === 'PVA' ? 'PVAF' : 'FVAF'} ${pctS(i)} | ${n} = ${fx(f(kind, i, n))}`;
  const G = E.G;

  // ====================================================================================================
  // TVM — multi-cash-flow problems (worksheets TVM-1, TVM-2; Quiz 5 Q1, Q4; practice exam Q9, Q17, Q40)
  // ====================================================================================================
  const TVM_SRC = ['Worksheet TVM-1 Q1–Q4', 'Worksheet TVM-2 Q1–Q3', 'Quiz 5 Q1, Q4', 'Practice exam Q9, Q17, Q40', 'S01 Ex5–7'];
  function pvmix(r, level) {
    const c = co(r), unequal = level === 3 && R.chance(r, 0.3);
    if (unequal) { // worksheet TVM-1 Q1: equal payments, then different amounts in the final years
      const i = R.pick(r, RATE_BY_K[1]), m = R.int(r, 3, 6), pmt = R.step(r, 2000, 20000, 500), A = R.step(r, pmt * 1.3, pmt * 2.5, 500), B = R.step(r, A * 1.2, A * 2.2, 500);
      const p1 = rd(pmt * f('PVA', i, m)), p2 = rd(A * f('PV', i, m + 1)), p3 = rd(B * f('PV', i, m + 2)), answer = p1 + p2 + p3;
      const stem = `${c} purchased an annuity contract that will pay it ${money(pmt)} at the end of each of years 1 through ${m}, ${money(A)} at the end of year ${m + 1}, and ${money(B)} at the end of year ${m + 2}. Assume an interest rate of ${pctS(i)} compounded annually.`;
      const sol = ['Unequal cash flows: value the equal run as an annuity and each different amount as its own lump sum, all at today.',
        `Years 1–${m}: ordinary annuity → ${money(pmt)} × ${fac('PVA', i, m)} = ${money(p1)}.`, `Year ${m + 1}: lump sum → ${money(A)} × ${fac('PV', i, m + 1)} = ${money(p2)}.`, `Year ${m + 2}: lump sum → ${money(B)} × ${fac('PV', i, m + 2)} = ${money(p3)}.`,
        `Total present value = ${money(p1)} + ${money(p2)} + ${money(p3)} = ${money(answer)}.`, `<b>Answer: ${money(answer)}</b>`];
      const dist = [D(pmt * m + A + B, 'tvm-undiscounted', `This adds the payments with no discounting. Each amount must be brought back to today with the ${pctS(i)} factors.`), D(rd(pmt * f('PVA', i, m)) + rd(A * f('PV', i, m)) + rd(B * f('PV', i, m)), 'concept', `This discounts the year-${m + 1} and year-${m + 2} amounts for only ${m} years. Discount each lump sum for its own year: n = ${m + 1} and n = ${m + 2}.`), D(rd((pmt * m + A + B) / (m + 2) * f('PVA', i, m + 2)), 'tvm-summed-payments', `This averages the unequal payments into one annuity. Only the equal run (years 1–${m}) is an annuity; value the other amounts as separate lump sums.`), D(rd(pmt * f('PVA', i, m + 2)) + p2 + p3, 'multistep-chain', `This runs the ${money(pmt)} annuity for ${m + 2} years. It is paid only in years 1–${m}; years ${m + 1} and ${m + 2} are the separate amounts.`)];
      return Q({ skill: 'tvm_multi', obj: ['E3-TVM-OBJ03', 'E3-TVM-OBJ06', 'E3-TVM-OBJ08'], src: TVM_SRC, method: 'Unequal cash flows: annuity for the equal run + lump sums for the rest.', stem, ask: 'Calculate the total present value of the payments.', answer, solution: sol, distractors: dist, demand: 'multistep',
        hints: ['Split the stream into an equal run (annuity) and odd amounts (lump sums).', 'Every piece goes back to TODAY.'], data: { kind: 'unequal', i, m, pmt, A, B } });
    }
    const k = level === 1 ? 1 : level === 2 ? R.pick(r, [2, 4]) : R.pick(r, [1, 2, 4]), i = R.pick(r, RATE_BY_K[k]), Ra = i * k;
    const yaPool = [2, 3, 4, 5, 6, 8].filter(y => y * k >= 3 && has('PVA', i, y * k)), ya = R.pick(r, yaPool), na = ya * k, due = level >= 2 && R.chance(r, 0.65);
    const lyPool = [3, 4, 5, 6, 7, 8, 9, 10].filter(y => y > ya - 1 && has('PV', i, y * k)), nl = level === 1 ? 1 : 2;
    const lys = R.shuffle(r, lyPool).slice(0, nl).sort((a, b) => a - b); if (lys.length < nl) return pvmix(r, level);
    const down = level === 1 && R.chance(r, 0.4) ? 0 : R.step(r, 5000, 40000, 1000), pmt = R.step(r, 2000, 30000, 500);
    const lumps = lys.map(y => [R.step(r, pmt * 0.4, pmt * 1.6, 500), y]);
    const adj = due ? 1 + i / 100 : 1, pA = rd(pmt * f('PVA', i, na) * adj), pL = lumps.map(([a, y]) => rd(a * f('PV', i, y * k))), answer = down + pA + pL.reduce((s, x) => s + x, 0);
    const when = due ? 'at the beginning of each' : 'at the end of each';
    const lines = [down ? `a ${money(down)} down payment at the date of purchase` : null, `payments of ${money(pmt)} ${when} ${PER[k]} for ${ya} years`].concat(lumps.map(([a, y]) => `a lump sum payment of ${money(a)} ${y} years from the date of purchase`)).filter(Boolean);
    const stem = `${c} purchased a building. To pay for it, ${c} made the following payments:<ul>${lines.map(x => '<li>' + x + '</li>').join('')}</ul>Assume an interest rate of ${pctS(Ra)} compounded ${COMP[k]}.`;
    const sol = [k === 1 ? `Annual compounding: i = ${pctS(i)}.` : `Compounded ${COMP[k]}: i = ${pctS(Ra)} ÷ ${k} = ${pctS(i)}; n = years × ${k}.`,
      down ? `Down payment: already at present value → ${money(down)}.` : 'No down payment.',
      `Annuity (${due ? 'beginning of each period → annuity due: multiply the ordinary factor by (1 + i)' : 'end of each period → ordinary annuity'}): ${money(pmt)} × ${fac('PVA', i, na)}${due ? ` × ${(1 + i / 100).toFixed(2)}` : ''} = ${money(pA)}.`]
      .concat(lumps.map(([a, y], j) => `Lump sum in ${y} years (n = ${y * k}): ${money(a)} × ${fac('PV', i, y * k)} = ${money(pL[j])}.`))
      .concat([`Total = ${[down ? money(down) : null, money(pA)].concat(pL.map(money)).filter(Boolean).join(' + ')} = ${money(answer)}.`, `<b>Answer: ${money(answer)}</b>`]);
    const noAdj = k > 1 && has('PVA', Ra, ya) && lys.every(y => has('PV', Ra, y)) ? down + rd(pmt * k * f('PVA', Ra, ya) * (due ? 1 + Ra / 100 : 1)) + lumps.reduce((s, [a, y]) => s + rd(a * f('PV', Ra, y)), 0) : null;
    const dist = [D(answer - down, 'tvm-forgot-down', `This leaves out the ${money(down)} down payment. It is paid today, so add it at full value.`), D(due ? down + rd(pmt * f('PVA', i, na)) + pL.reduce((s, x) => s + x, 0) : down + rd(pmt * f('PVA', i, na) * (1 + i / 100)) + pL.reduce((s, x) => s + x, 0), due ? 'tvm-forgot-due' : 'tvm-due-on-ordinary', due ? `This values the payments as an ordinary annuity. They are at the BEGINNING of each ${PER[k]}: multiply the factor by ${(1 + i / 100).toFixed(2)}.` : `This multiplies by ${(1 + i / 100).toFixed(2)}, but the payments are at the END of each ${PER[k]} (ordinary annuity).`),
      D(down + pmt * na + lumps.reduce((s, [a]) => s + a, 0), 'tvm-undiscounted', `This adds every payment at face value. Bring each one back to today with the ${pctS(i)} factors.`), D(noAdj, 'tvm-no-period-adjust', `This uses ${pctS(Ra)} and years. Compounded ${COMP[k]}: i = ${pctS(i)} and n = years × ${k}, with one ${money(pmt)} payment per period.`)];
    return Q({ skill: 'tvm_multi', obj: ['E3-TVM-OBJ03', 'E3-TVM-OBJ06', 'E3-TVM-OBJ09'], src: TVM_SRC, method: 'Down payment + PV of the annuity (× (1 + i) if due) + PV of each lump sum, all at the periodic rate.', stem, ask: `Calculate the total present value of the payments made by ${c}.`, answer, solution: sol, distractors: dist, demand: 'multistep',
      hints: ['Convert the rate and periods for the compounding first.', 'Beginning-of-period payments are an annuity due.', 'The down payment is already in today\'s dollars.'], data: { kind: 'pvmix', k, i, down, pmt, na, due, lumps: lumps.map(([a, y]) => [a, y * k]) } });
  }
  function deposit(r, level) { // practice exam Q40, worksheet TVM-1 Q3
    const c = co(r), k = level === 1 ? 1 : level === 2 ? R.pick(r, [2, 4]) : R.pick(r, [1, 2, 4]), i = R.pick(r, RATE_BY_K[k]), Ra = i * k;
    const yPool = [2, 3, 4, 5, 6, 8, 10].filter(y => y * k >= 3 && has('FVA', i, y * k)), y = R.pick(r, yPool), n = y * k, due = level === 3 && R.chance(r, 0.35);
    const D0 = R.step(r, 20000, 200000, 5000), P = R.step(r, 4000, 60000, 1000) / (k === 4 ? 2 : 1) - (k === 4 ? (R.chance(r, 0.5) ? 500 : 0) : 0);
    const adj = due ? 1 + i / 100 : 1, fvD = rd(D0 * f('FV', i, n)), fvP = rd(P * f('FVA', i, n) * adj), T = fvD + fvP, answer = rd((T - fvD) / (f('FVA', i, n) * adj));
    const purpose = R.pick(r, ['a major plant expansion', 'a new warehouse', 'replacing its delivery fleet', 'a new headquarters building']);
    const stem = `The board of directors of ${c} authorized ${purpose}. The work is to begin in ${y} years and is estimated to cost ${money(T)}. The treasurer opened an account with a deposit of ${money(D0)} today. The funding will be completed by making equal deposits at the ${due ? 'beginning' : 'end'} of every ${PER[k]} for the next ${y} years. ${c} will earn ${pctS(Ra)} interest compounded ${COMP[k]} on all deposits.`;
    const sol = [`i = ${pctS(i)}, n = ${n} (${y} years × ${k}).`, `Target = (opening deposit × FVF) + (deposit × FVAF${due ? ' × (1 + i)' : ''}).`,
      `Opening deposit grows to ${money(D0)} × ${fac('FV', i, n)} = ${money(fvD)}.`, `Still needed from the equal deposits: ${money(T)} − ${money(fvD)} = ${money(T - fvD)}.`,
      `Deposit = ${money(T - fvD)} ÷ ${fx(f('FVA', i, n))}${due ? ` ÷ ${(1 + i / 100).toFixed(2)}` : ''} = ${money(answer)}.`, `<b>Answer: ${money(answer)}</b>`];
    const dist = [D(rd(T / (f('FVA', i, n) * adj)), 'multistep-chain', `This ignores the ${money(D0)} opening deposit. It grows to ${money(fvD)}, so the equal deposits only need to supply ${money(T)} − ${money(fvD)}.`), D(rd((T - D0) / (f('FVA', i, n) * adj)), 'multistep-chain', `This subtracts the opening deposit at face value. It earns interest for ${n} periods: ${money(D0)} × ${fx(f('FV', i, n))} = ${money(fvD)}.`), D(rd((T - fvD) / (f('FVA', i, n) * (due ? 1 : 1 + i / 100))), due ? 'tvm-forgot-due' : 'tvm-due-on-ordinary', due ? `This treats the deposits as an ordinary annuity. Beginning-of-period deposits are an annuity due: also divide by ${(1 + i / 100).toFixed(2)}.` : `This also divides by ${(1 + i / 100).toFixed(2)}, but end-of-period deposits are an ordinary annuity.`), D(rd((T - fvD) / n), 'tvm-undiscounted', `This divides the amount still needed by ${n} with no interest. The deposits earn interest: divide by the FVA factor ${fx(f('FVA', i, n))}.`), D(has('PVA', i, n) ? rd((T - fvD) / f('PVA', i, n)) : null, 'tvm-wrong-table', `This uses the present value of an annuity factor. The deposits must GROW to a future amount: future value of an annuity.`)];
    return Q({ skill: 'tvm_multi', obj: ['E3-TVM-OBJ07', 'E3-TVM-OBJ02', 'E3-TVM-OBJ09'], src: TVM_SRC, method: 'Target − FV of the opening deposit = deposits × FVA factor; solve for the deposit.', stem, ask: `Calculate the amount of the ${PER[k] === 'year' ? 'annual' : PER[k] === 'quarter' ? 'quarterly' : 'semi-annual'} deposits ${c} must make.`, answer, solution: sol, distractors: dist, demand: 'rearrange',
      hints: ['The opening deposit earns interest too: take its future value first.', 'What is left must come from the annuity of deposits.'], data: { kind: 'deposit', k, i, n, D0, T, due } });
  }
  function fund(r, level) { // worksheet TVM-2 Q3 (Sandy Beach)
    const who = R.pick(r, ['Sandy Beach', 'Betty DeRose', 'Max Taylor', 'Brutus Buckeye']), i = R.pick(r, [5, 6, 8, 9, 10, 12]), m = R.int(r, 3, 8), cN = R.pick(r, [4, 5, 6, 7, 8, 10, 12]), W = R.step(r, 20000, 120000, 1000), y0 = R.int(r, 2025, 2029);
    const need = rd(W * f('PVA', i, m)), answer = rd(need / f('FVA', i, cN));
    const stem = `${who} wants a fund that will allow withdrawals of ${money(W)} per year on December 31, beginning in ${y0 + cN} and continuing through ${y0 + cN + m - 1}. To build the fund, ${who} will make equal contributions on December 31 of each year from ${y0} through ${y0 + cN - 1}. The fund earns ${pctS(i)} compounded annually for all years.`;
    const sol = [`Step 1 — how much must be in the fund on December 31, ${y0 + cN - 1} (one year before the first withdrawal)? The ${m} withdrawals are an ordinary annuity from that date: ${money(W)} × ${fac('PVA', i, m)} = ${money(need)}.`,
      `Step 2 — the ${cN} end-of-year contributions (${y0}–${y0 + cN - 1}) must grow to that amount: contribution × ${fac('FVA', i, cN)} = ${money(need)}.`, `Contribution = ${money(need)} ÷ ${fx(f('FVA', i, cN))} = ${money(answer)}.`, `<b>Answer: ${money(answer)}</b>`];
    const dist = [D(rd(W * m / f('FVA', i, cN)), 'tvm-undiscounted', `This uses the plain total of the withdrawals (${money(W)} × ${m}). The fund keeps earning while it pays out, so it needs only their present value: ${money(W)} × ${fx(f('PVA', i, m))} = ${money(need)}.`), D(has('PVA', i, cN) ? rd(need / f('PVA', i, cN)) : null, 'tvm-wrong-table', `This uses the present value of an annuity factor for the contributions. They must GROW to ${money(need)}: future value of an annuity.`), D(rd(W * m / cN), 'tvm-undiscounted', `This ignores interest in both phases. Use the PVA factor for the withdrawals and the FVA factor for the contributions.`), D(rd(need / (f('FVA', i, cN) * (1 + i / 100))), 'tvm-due-on-ordinary', `This divides by ${(1 + i / 100).toFixed(2)} too, but December 31 contributions are at the END of each year (ordinary annuity).`), D(rd(W * f('PVA', i, m) * f('PV', i, Math.max(3, cN)) / f('FVA', i, cN)), 'multistep-chain', `This discounts the fund balance back to today before solving. The contributions' future value must equal the balance needed on December 31, ${y0 + cN - 1}; no extra discounting.`)];
    return Q({ skill: 'tvm_multi', obj: ['E3-TVM-OBJ07', 'E3-TVM-OBJ06', 'E3-TVM-OBJ08'], src: TVM_SRC, method: 'PV of the withdrawals at the last contribution date, then solve the FVA for the contribution.', stem, ask: `Calculate the amount of ${who}'s equal contributions to the fund.`, answer, solution: sol, distractors: dist, demand: 'multistep',
      hints: ['First find how much the fund must hold right before withdrawals start (a present value).', 'Then find the contribution that grows to that amount (a future value of an annuity).'], data: { kind: 'fund', i, m, cN, W } });
  }
  function gap(r, level) { // worksheet TVM-2 Q2 (deposits, a gap, then semi-annual deposits, with a rate change)
    const who = R.pick(r, ['Mack Aroni', 'Max Taylor', 'Sandy Beach']), y0 = R.int(r, 2024, 2028);
    const a = R.int(r, 3, 6), i1 = R.pick(r, [5, 6, 8, 10, 12]), k2 = R.pick(r, [1, 2]), i2 = R.chance(r, 0.6) ? R.pick(r, k2 === 1 ? [5, 6, 8, 9, 10, 12] : [3, 5, 6]) : (k2 === 1 ? i1 : (i1 % 2 === 0 && [3, 5, 6].indexOf(i1 / 2) >= 0 ? i1 / 2 : 5));
    const Tpool = [3, 4, 5, 6, 7, 8, 9, 10].filter(T => has('FV', i2, T * k2)), T = R.pick(r, Tpool), g = R.int(r, 1, Math.max(1, T - 2)), b = T - g, nb = b * k2;
    if (nb < 3 || !has('FVA', i2, nb) || !has('FVA', i1, a)) return gap(r, level);
    const D1 = R.step(r, 5000, 50000, 500), P = R.step(r, 5000, 60000, 1000);
    const v1 = rd(D1 * f('FVA', i1, a) * (1 + i1 / 100)), v1r = rd(v1 * f('FV', i2, T * k2)), v2 = rd(P * f('FVA', i2, nb) * (1 + i2 / 100)), answer = v1r + v2;
    const retire = y0 + a - 1 + T;
    const stem = `${who} deposits ${money(D1)} into a savings account each January 1 for ${a} years, beginning January 1, ${y0}. After the ${ord(a)} deposit, ${who} makes no deposits until January 1, ${y0 + a + g}, when ${who} begins ${k2 === 2 ? 'semi-annual' : 'annual'} deposits of ${money(P)} (each made on ${k2 === 2 ? 'January 1 and July 1' : 'January 1'}) and continues them through ${retire}. The account earns ${pctS(i1)} compounded annually from January 1, ${y0} through January 1, ${y0 + a} and ${pctS(i2 * k2)} compounded ${COMP[k2]} thereafter. ${who} retires on December 31, ${retire}.`;
    const sol = [`Phase 1 — ${a} deposits at the BEGINNING of each year = annuity due. Value on January 1, ${y0 + a} (= Dec 31, ${y0 + a - 1}): ${money(D1)} × ${fac('FVA', i1, a)} × ${(1 + i1 / 100).toFixed(2)} = ${money(v1)}.`,
      `That balance then grows from January 1, ${y0 + a} to December 31, ${retire}: ${T} years → n = ${T * k2} at ${pctS(i2)}: ${money(v1)} × ${fac('FV', i2, T * k2)} = ${money(v1r)}.`,
      `Phase 2 — deposits at the beginning of each ${PER[k2]} from January 1, ${y0 + a + g} through ${retire} = ${nb} periods, annuity due: ${money(P)} × ${fac('FVA', i2, nb)} × ${(1 + i2 / 100).toFixed(2)} = ${money(v2)}.`,
      `Balance on December 31, ${retire} = ${money(v1r)} + ${money(v2)} = ${money(answer)}.`, `<b>Answer: ${money(answer)}</b>`];
    const dist = [D(rd(rd(D1 * f('FVA', i1, a)) * f('FV', i2, T * k2)) + rd(P * f('FVA', i2, nb)), 'tvm-forgot-due', `This treats both deposit phases as ordinary annuities. January 1${k2 === 2 ? ' and July 1' : ''} deposits are at the BEGINNING of each period: multiply each FVA factor by (1 + that phase's periodic rate).`), D(v1 + v2, 'multistep-chain', `This adds phase 1's balance (${money(v1)}) without growing it. It earns interest from January 1, ${y0 + a} to December 31, ${retire}: × ${fx(f('FV', i2, T * k2))}.`), D(D1 * a + P * nb, 'tvm-undiscounted', `This adds the deposits with no interest. Use the future value factors for each phase.`), D(rd(rd(D1 * f('FVA', i1, a)) * f('FV', i2, T * k2)) + v2, 'tvm-forgot-due', `This treats phase 1 as an ordinary annuity. Its January 1 deposits are an annuity due: × ${(1 + i1 / 100).toFixed(2)}.`)];
    return Q({ skill: 'tvm_multi', obj: ['E3-TVM-OBJ05', 'E3-TVM-OBJ06', 'E3-TVM-OBJ02', 'E3-TVM-OBJ09'], src: TVM_SRC, method: 'FV of each deposit phase (annuity due), carry phase 1 forward as a lump sum, add at the retirement date.', stem, ask: `Calculate the balance in ${who}'s savings account at December 31, ${retire}.`, answer, solution: sol, distractors: dist, demand: 'multistep',
      hints: ['January 1 deposits are at the beginning of each period: annuity due.', 'Carry the first phase forward to the retirement date as a lump sum.', 'Use the rate that applies to each stretch of time.'], data: { kind: 'gap', a, i1, D1, i2, k2, T, nb, P } });
  }
  const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  function vendor(r, level) { // worksheet TVM-2 Q1 (Ellison punch press)
    const c = co(r), i = R.pick(r, [6, 10, 12]), ih = i / 2, life = R.pick(r, [10, 17, 18, 19, 20, 21, 22]);
    const n1 = R.pick(r, [5, 6, 8, 10].filter(n => n < life)), y2 = R.pick(r, [5, 6, 8, 9, 10, 11, 12].filter(y => y < life && has('PVA', ih, 2 * y))), m = life - 2;
    if (!has('PVA', i, m) || !has('PV', i, life - 1) || !has('PV', i, life)) return vendor(r, level);
    const M = R.step(r, 1000, 5000, 500), M2 = R.step(r, M * 1.3, M * 2, 500), M3 = R.step(r, M2 * 1.2, M2 * 2, 500);
    const cash3 = R.step(r, 60000, 250000, 1000), maint = rd(M * f('PVA', i, m)) + rd(M2 * f('PV', i, life - 1)) + rd(M3 * f('PV', i, life));
    const pv3 = cash3 + maint, down1 = R.step(r, cash3 * 0.15, cash3 * 0.35, 1000), fee1 = R.step(r, maint * 0.45, maint * 0.8, 500), pmt1 = R.step(r, (pv3 * R.pick(r, [0.92, 0.96, 1.04, 1.08]) - down1 - fee1) / f('PVA', i, n1), (pv3 * 1.06 - down1 - fee1) / f('PVA', i, n1) + 1, 500);
    const pv1 = down1 + rd(pmt1 * f('PVA', i, n1)) + fee1, pmt2 = R.step(r, pv3 * R.pick(r, [0.9, 0.95, 1.05, 1.1]) / (f('PVA', ih, 2 * y2) * (1 + ih / 100)), pv3 * 1.08 / (f('PVA', ih, 2 * y2) * (1 + ih / 100)) + 1, 500), pv2 = rd(pmt2 * f('PVA', ih, 2 * y2) * (1 + ih / 100));
    const pvs = [pv1, pv2, pv3], s = pvs.slice().sort((x, y) => x - y); if (s[1] - s[0] < s[2] * 0.015 || s[2] - s[1] < s[2] * 0.015) return vendor(r, level);
    const best = pvs.indexOf(s[0]), worst = pvs.indexOf(s[2]), raw = [down1 + pmt1 * n1 + fee1, pmt2 * 2 * y2, cash3 + M * m + M2 + M3], rawBest = raw.indexOf(Math.min(...raw));
    const stem = `${c} plans to buy a machine with a ${life}-year useful life. Year-end maintenance will cost ${money(M)} per year for the first ${m} years, ${money(M2)} in year ${life - 1}, and ${money(M3)} in year ${life}. Three vendors offer:` +
      tbl(['Option', 'Terms'], [['1', `${money(down1)} cash at delivery and ${n1} year-end payments of ${money(pmt1)}. ${c} also buys a ${life}-year maintenance contract (the vendor does all maintenance) for a one-time ${money(fee1)} at delivery.`], ['2', `${2 * y2} semi-annual payments of ${money(pmt2)}, the first due at delivery and each additional payment at the beginning of each six-month period. Maintenance is included at no extra charge.`], ['3', `Full cash price of ${money(cash3)} at delivery; ${c} pays all maintenance.`]]) +
      `Use ${pctS(i)} compounded annually for Options 1 and 3 and ${pctS(i)} compounded semi-annually for Option 2.`;
    const sol = ['Compare the total cost of each option in present value; the buyer picks the LOWEST present value.',
      `Option 1: ${money(down1)} + ${money(pmt1)} × ${fac('PVA', i, n1)} + ${money(fee1)} contract = ${money(pv1)} (maintenance is covered by the contract).`,
      `Option 2 (annuity due, i = ${pctS(ih)}, n = ${2 * y2}): ${money(pmt2)} × ${fac('PVA', ih, 2 * y2)} × ${(1 + ih / 100).toFixed(2)} = ${money(pv2)} (maintenance included).`,
      `Option 3: ${money(cash3)} + maintenance [${money(M)} × ${fac('PVA', i, m)} + ${money(M2)} × ${fac('PV', i, life - 1)} + ${money(M3)} × ${fac('PV', i, life)}] = ${money(cash3)} + ${money(maint)} = ${money(pv3)}.`,
      `Lowest present value cost: <b>Option ${best + 1}</b>.`];
    const ask = level === 3 ? R.pick(r, ['which', 'which', 'pv3', 'pv2']) : 'which';
    if (ask !== 'which') {
      const answer = ask === 'pv3' ? pv3 : pv2, dist = ask === 'pv3' ? [D(cash3, 'concept', `This is the cash price only. Option 3's buyer also pays all maintenance; add its present value (${money(maint)}).`), D(cash3 + M * m + M2 + M3, 'tvm-undiscounted', `This adds maintenance at face value. Discount it: the ${m}-year annuity plus the year-${life - 1} and year-${life} lump sums.`), D(cash3 + rd(M * f('PVA', i, life)), 'multistep-chain', `This uses ${money(M)} for all ${life} years. The last two years cost ${money(M2)} and ${money(M3)}: value those as separate lump sums.`)] : [D(rd(pmt2 * f('PVA', ih, 2 * y2)), 'tvm-forgot-due', `This treats Option 2 as an ordinary annuity. The first payment is at delivery: multiply by ${(1 + ih / 100).toFixed(2)}.`), D(pmt2 * 2 * y2, 'tvm-undiscounted', `This adds the ${2 * y2} payments at face value. Use the PVA factor at ${pctS(ih)} per six months.`), D(has('PVA', i, y2) ? rd(pmt2 * 2 * f('PVA', i, y2)) : null, 'tvm-no-period-adjust', `This uses ${pctS(i)} for ${y2} annual periods. Semi-annual: i = ${pctS(ih)}, n = ${2 * y2}, one ${money(pmt2)} payment per period.`)];
      return Q({ skill: 'tvm_multi', obj: ['E3-TVM-OBJ08', 'E3-TVM-OBJ06'], src: TVM_SRC, method: 'Present value of one purchase plan including maintenance.', stem, ask: `What is the present value of the total cost of Option ${ask === 'pv3' ? 3 : 2}?`, answer, solution: sol.concat([`<b>Answer: ${money(answer)}</b>`]), distractors: dist, demand: 'multistep', hints: ['Maintenance is a cost too: discount it.', 'Payments at the beginning of each period = annuity due.'], data: { kind: 'vendor', ask, i, ih, n1, y2, m, life, M, M2, M3, cash3, down1, fee1, pmt1, pmt2 } });
    }
    const choices = ['Option 1', 'Option 2', 'Option 3', 'All three cost the same in present value', 'Cannot be decided without future values'];
    const tags = choices.map((_, j) => j === best ? null : j === worst ? 'tvm-compare-direction' : j === rawBest ? 'tvm-undiscounted' : j >= 3 ? 'concept' : 'other');
    const whys = choices.map((_, j) => j === best ? null : j === worst ? `Option ${j + 1} has the HIGHEST present value cost. A buyer picks the lowest: Option ${best + 1} (${money(pvs[best])}).` : j === rawBest ? `Option ${j + 1} is cheapest only in undiscounted dollars. In present value, Option ${best + 1} costs least (${money(pvs[best])}).` : j === 3 ? `The present values differ (${pvs.map(v => money(v)).join(', ')}).` : j === 4 ? 'Future values are not needed: compare every option in present value.' : null);
    return Q({ skill: 'tvm_multi', obj: ['E3-TVM-OBJ08', 'E3-TVM-OBJ06', 'E3-TVM-OBJ03'], src: TVM_SRC, method: 'PV of each plan including maintenance; buy the lowest PV.', type: 'mc', stem, ask: `From which vendor should ${c} buy the machine?`, choices, correct: best, choiceTags: tags, choiceWhy: whys, answer: best, solution: sol, demand: 'multistep', hints: ['Put every plan in today\'s dollars, maintenance included.', 'Paying → lowest present value wins.'], data: { kind: 'vendor', ask: 'which', i, ih, n1, y2, m, life, M, M2, M3, cash3, down1, fee1, pmt1, pmt2 } });
  }
  G.tvm_multi = function (r, level) {
    const kind = R.pick(r, level === 1 ? ['pvmix', 'deposit', 'fund'] : level === 2 ? ['pvmix', 'deposit', 'fund', 'vendor'] : ['pvmix', 'deposit', 'gap', 'vendor', 'fund']);
    return { pvmix, deposit, fund, gap, vendor }[kind](r, level);
  };

  // ====================================================================================================
  // PP&E — several events over an asset's life (worksheets PP&E-1 Q1–Q4, PP&E-2; Quiz 5 Q2, Q5, Q6; practice exam Q41)
  // ====================================================================================================
  const PPE_SRC = ['Worksheet PP&E-1 Q1–Q4', 'Worksheet PP&E-2 (a)–(d)', 'Quiz 5 Q2, Q5, Q6', 'Practice exam Q41', 'S28 ex. 4–6'];
  const MN = { SL: 'straight-line', SYD: "sum-of-the-years'-digits", DDB: 'double-declining balance' };
  // run one phase; returns {rows, bv, acc}
  function phase(m, bv, res, rem, years, startYear, label) {
    const rows = [], sum = rem * (rem + 1) / 2, slAmt = (bv - res) / rem; let b = bv;
    for (let j = 0; j < years; j++) {
      let d, how;
      if (m === 'SL') { d = round2(slAmt); how = `(${money(bv)} − ${money(res)}) ÷ ${rem}`; }
      else if (m === 'SYD') { d = round2((bv - res) * (rem - j) / sum); how = `(${money(bv)} − ${money(res)}) × ${rem - j}/${sum}`; }
      else { d = round2(b * 2 / rem); how = `${money(b)} × 2/${rem}`; if (b - d < res) { d = round2(Math.max(0, b - res)); how += ' → limited so book value stays at residual'; } }
      b = round2(b - d); rows.push({ y: startYear + j, d, bv: b, how, label });
    }
    return { rows, bv: b };
  }
  const sched = (rows) => tbl(['Year', 'Phase', 'Depreciation', 'Calculation', 'Ending book value'], rows.map(x => [String(x.y), x.label, money(x.d), x.how, money(x.bv)]));
  function chain(r, level) {
    const c = co(r), a = R.pick(r, [['machine', 'machine'], ['piece of equipment', 'equipment'], ['gravel washing machine', 'equipment'], ['truck', 'truck']]), y0 = R.int(r, 2024, 2030);
    const m0 = level === 1 ? 'SL' : R.pick(r, level === 2 ? ['SYD', 'DDB', 'SL'] : ['DDB', 'DDB', 'SYD']);
    const L0 = R.int(r, 4, level === 1 ? 20 : 10), u = R.int(r, level === 3 ? 1 : 2, Math.min(L0 - 2, level === 1 ? 6 : 4));
    let cost, res0, alloc = null;
    if (level < 3 && R.chance(r, 0.4)) { const ratio = R.pick(r, [0.8, 0.9, 0.96, 1.05, 1.2, 1.25]), mv = [R.step(r, 50000, 200000, 1000), R.step(r, 100000, 400000, 1000), R.step(r, 40000, 250000, 1000)]; cost = mv[2] * ratio; alloc = { ratio, mv, price: (mv[0] + mv[1] + mv[2]) * ratio }; }
    else cost = R.step(r, 30000, 300000, 1000);
    res0 = R.step(r, 0, cost * 0.15, 500);
    const unit0 = m0 === 'SYD' ? L0 * (L0 + 1) / 2 : L0; // keep the original depreciable base divisible, as the worksheets do
    if (m0 !== 'DDB') { res0 = res0 - ((cost - res0) % unit0); if (res0 < 0) return chain(r, level); }
    const A = phase(m0, cost, res0, L0, u, y0, `original ${MN[m0]}`);
    const L1 = R.int(r, u + 3, L0 + 10), remB = L1 - u, unitB = m0 === 'SYD' ? remB * (remB + 1) / 2 : m0 === 'SL' ? remB : 1;
    let res1 = R.chance(r, 0.5) ? res0 : R.step(r, 0, cost * 0.12, 500), capB = 0;
    if (level === 2 && R.chance(r, 0.6)) { capB = R.step(r, cost * 0.1, cost * 0.4, 5); if (unitB > 1) capB += unitB - ((A.bv + capB - res1) % unitB); capB = round2(capB); } // the professor picks upgrade amounts that make the new base divide evenly
    else if (unitB > 1) { const adj = (A.bv - res1) % unitB; if (adj) { res1 = round2(res1 + adj); } }
    const v = R.int(r, 1, Math.min(remB - (level === 3 ? 2 : 1), level === 3 ? 3 : 5));
    if (A.bv + capB <= res1 + 500 || res1 < 0) return chain(r, level);
    const B = phase(m0, A.bv + capB, res1, remB, v, y0 + u, capB ? 'after upgrade / revision' : 'revised estimate');
    const rows = A.rows.concat(B.rows); let ev = [];
    ev.push(`On January 1, ${y0 + u}, ${capB ? `${c} spent ${money(capB)} on an upgrade that is a capital expenditure. With the upgrade, ` : ''}${c} revised the total useful life from ${L0} to ${L1} years${res1 !== res0 ? ` and the residual value to ${money(res1)}` : ''}.`);
    let C = null, capC = 0, L2 = 0, res2 = 0, w = 0, mo = 0, cash = 0, saleBV = 0, partial = 0;
    if (level === 3) {
      const used = u + v; L2 = R.int(r, used + 4, used + 15); res2 = R.step(r, 0, cost * 0.1, 500);
      const remC = L2 - used, annualC = 12 * R.int(r, Math.ceil((B.bv + cost * 0.1 - res2) / remC / 12), Math.floor((B.bv + cost * 0.35 - res2) / remC / 12));
      capC = round2(annualC * remC + res2 - B.bv); // like worksheet PP&E-1 Q3 ($21,965 upgrade → $41,000 book value)
      if (!(capC > 0) || B.bv + capC <= res2 + 1000) return chain(r, level);
      w = R.int(r, 0, 2); mo = R.int(r, 1, 11);
      C = phase('SL', B.bv + capC, res2, L2 - used, w, y0 + used, 'straight-line after switch');
      const annual = round2((B.bv + capC - res2) / (L2 - used)); partial = round2(annual * mo / 12); saleBV = round2(C.bv - partial);
      rows.push(...C.rows, { y: y0 + used + w, d: partial, bv: saleBV, how: `${money(annual)} × ${mo}/12`, label: `partial year to ${MONTHS[mo - 1]} ${[31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1]}` });
      cash = R.step(r, saleBV * 0.3, saleBV * 1.2, 500); if (Math.abs(cash - saleBV) < 200) return chain(r, level);
      ev.push(`On January 1, ${y0 + used}, ${c} spent ${money(capC)} on a capital improvement that extended the life to a total of ${L2} years with a ${money(res2)} residual value at the end of the ${L2} years, and switched to the <b>straight-line</b> method beginning January 1, ${y0 + used}.`);
      ev.push(`${c} sold the ${a[0]} for ${money(cash)} cash on ${MONTHS[mo - 1]} ${[31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1]}, ${y0 + used + w}.`);
    }
    const askPool = level === 3 ? ['gl', 'gl', 'saleBV', 'partial'] : ['bv', 'bv', 'dep'];
    const ask = R.pick(r, askPool), lastB = B.rows[B.rows.length - 1];
    let answer, label, fmt = 'money';
    if (ask === 'gl') { answer = round2(cash - saleBV); fmt = 'gl'; label = `Calculate the gain or loss recorded on the sale. (Enter a loss as a negative number.)`; }
    else if (ask === 'saleBV') { answer = saleBV; label = 'Calculate the book value of the asset on the date of sale.'; }
    else if (ask === 'partial') { answer = partial; label = `Calculate the depreciation expense recorded in ${y0 + u + v + w}.`; }
    else if (ask === 'bv') { answer = lastB.bv; label = `Calculate the book value of the ${a[0]} at December 31, ${lastB.y}.`; }
    else { answer = B.rows[0].d; label = `Calculate the depreciation expense recorded in ${B.rows[0].y}.`; }
    const costLine = alloc ? `On January 1, ${y0}, ${c} paid ${money(alloc.price)} cash for land, a building and a ${a[0]}. Appraised fair market values: land ${money(alloc.mv[0])}; building ${money(alloc.mv[1])}; ${a[0]} ${money(alloc.mv[2])}. The ${a[0]}` : `On January 1, ${y0}, ${c} purchased a ${a[0]} for ${money(cost)}. It`;
    const stem = `${costLine} was assigned a ${L0}-year life and a ${money(res0)} residual value and is depreciated using the <b>${MN[m0]}</b> method.<ul>${ev.map(x => '<li>' + x + '</li>').join('')}</ul>`;
    const method = { SL: 'Remaining book value − new residual, ÷ remaining life.', SYD: 'SYD on the remaining life: (book value − residual) × remaining-years fraction.', DDB: 'DDB on the remaining life: book value × 2 ÷ remaining life (never below residual).' }[m0];
    const sol = [alloc ? `Cost by relative market value: ${money(alloc.mv[2])} ÷ ${money(alloc.mv[0] + alloc.mv[1] + alloc.mv[2])} × ${money(alloc.price)} = ${money(cost)}.` : `Cost = ${money(cost)}.`,
      `${y0}–${y0 + u - 1}: ${MN[m0]} on the original estimates (${L0} years, ${money(res0)} residual).`,
      `January 1, ${y0 + u}: change in estimate — never restate the past. Book value ${money(A.bv)}${capB ? ` + upgrade ${money(capB)} = ${money(A.bv + capB)}` : ''}; remaining life = ${L1} − ${u} = ${remB} years; residual ${money(res1)}. ${method}`]
      .concat(level === 3 ? [`January 1, ${y0 + u + v}: add the improvement to book value: ${money(B.bv)} + ${money(capC)} = ${money(B.bv + capC)}. Switch to straight-line over the remaining ${L2} − ${u + v} = ${L2 - u - v} years with the new ${money(res2)} residual.`, `Sale date: record depreciation for the partial year first (${mo}/12 of a year), then compare cash with book value.`] : [])
      .concat([sched(rows)])
      .concat(ask === 'gl' ? [`Gain/loss = cash ${money(cash)} − book value ${money(saleBV)} = ${answer < 0 ? 'loss of ' + money(-answer) : 'gain of ' + money(answer)}.`] : [])
      .concat([`<b>Answer: ${E.fmtVal(answer, fmt)}</b>`]);
    // distractors: common worksheet errors
    const alt = (opts) => { // recompute with an error switch
      const A2 = phase(m0, cost, res0, L0, u, y0, ''); const remWrong = opts.totalLife ? L1 : remB;
      const B2 = phase(m0, A2.bv + (opts.noCap ? 0 : capB), opts.oldRes ? res0 : res1, remWrong, v, 0, ''); if (level < 3) return ask === 'bv' ? B2.bv : B2.rows[0].d;
      const remC = opts.totalLife ? L2 : L2 - u - v, ann = round2((B2.bv + (opts.noCap ? 0 : capC) - (opts.oldRes ? res1 : res2)) / remC), C2 = phase('SL', B2.bv + (opts.noCap ? 0 : capC), opts.oldRes ? res1 : res2, remC, w, 0, '');
      const p2 = opts.noPartial ? 0 : round2(ann * mo / 12), bv2 = round2(C2.bv - p2); return ask === 'gl' ? round2(cash - bv2) : ask === 'saleBV' ? bv2 : p2;
    };
    const L3 = level === 3, saleY = y0 + u + v + w;
    const wTot = `This uses the new TOTAL life (${L1}${L3 ? ` and later ${L2}` : ''} years). Use the REMAINING life: ${L1} − ${u} = ${remB} years${L3 ? `, then ${L2} − ${u + v} = ${L2 - u - v} years` : ''}.`;
    const wCap = `This leaves out the capital expenditure (${[capB ? money(capB) + ` in ${y0 + u}` : '', capC ? money(capC) + ` in ${y0 + u + v}` : ''].filter(Boolean).join(' and ')}). Add it to book value on the date it is made.`;
    const wRes = L3 ? `This keeps an outdated residual value. Use ${money(res1)} from ${y0 + u} and ${money(res2)} from ${y0 + u + v}.` : `This keeps the old ${money(res0)} residual. From January 1, ${y0 + u}, use the revised ${money(res1)}.`;
    const dist = [D(alt({ totalLife: true }), 'ppe-new-total-life', wTot), D(capB || capC ? alt({ noCap: true }) : null, 'ppe-capex-omitted', wCap), D(res1 !== res0 || L3 ? alt({ oldRes: true }) : null, 'ppe-old-residual', wRes)]
      .concat(L3 ? [D(ask === 'partial' ? null : alt({ noPartial: true }), 'ppe-partial-year', `This leaves out the ${mo} month${mo > 1 ? 's' : ''} of ${saleY} depreciation (${money(partial)}). Record depreciation from January 1 to the sale date before computing book value.`)] : [])
      .concat(ask === 'gl' ? [D(-answer, 'gain-loss-reversed', `Right size, wrong sign: cash ${money(cash)} is ${answer >= 0 ? 'above' : 'below'} book value ${money(saleBV)}, so it is a ${answer >= 0 ? 'gain' : 'loss'}.`)] : []).concat(ask === 'bv' ? [D(round2(cost + capB - lastB.bv), 'ppe-bv-vs-accum', `This is accumulated depreciation. Book value = cost${capB ? ' + upgrade' : ''} − accumulated depreciation.`)] : []);
    return Q({ skill: 'ppe_multi', obj: ['E3-PPE-OBJ12', 'E3-PPE-OBJ13'].concat(level === 3 ? ['E3-PPE-OBJ14', 'E3-PPE-OBJ10'] : []).concat(alloc ? ['E3-PPE-OBJ03'] : []), src: PPE_SRC, method, stem, ask: label, answer, fmt, solution: sol, distractors: dist, demand: 'multistep', rounding: 'Exact (cents where needed).',
      hints: ['Build a year-by-year schedule; never go back and restate earlier years.', 'After a change: remaining book value, new residual, REMAINING life.', level === 3 ? 'Record the partial year of depreciation before computing the gain or loss.' : 'A capital expenditure is added to book value on the date it is made.'],
      data: { kind: 'chain', cost, m0, L0, res0, u, L1, res1, capB, v, capC, L2, res2, w, mo, cash, ask } });
  }
  function backsolve(r, level) { // worksheet PP&E-1 Q2: unknown appraised value from a depreciation fact
    const c = co(r), y0 = R.int(r, 2025, 2030), ratio = R.pick(r, [[25, 28], [4, 5], [5, 6], [9, 10], [6, 5], [5, 4], [7, 8]]);
    const T = R.step(r, 150000, 600000, ratio[1] * 1000), P = T * ratio[0] / ratio[1];
    const mvTruck = R.step(r, T * 0.1, T * 0.3, ratio[1] * 40), costTruck = mvTruck * ratio[0] / ratio[1];
    const uop = level === 2 || R.chance(r, 0.5), res = R.step(r, 1000, costTruck * 0.15, 1000), totalMiles = R.pick(r, [80000, 100000, 120000, 150000, 200000]), miles = R.step(r, totalMiles * 0.08, totalMiles * 0.3, 1000), life = R.int(r, 4, 10), mo = R.int(r, 3, 9);
    if (uop ? ((costTruck - res) * miles) % totalMiles !== 0 : !Number.isInteger((costTruck - res) * mo * 100 / (life * 12))) return backsolve(r, level);
    const dep = uop ? (costTruck - res) * miles / totalMiles : round2((costTruck - res) / life * mo / 12);
    const others = [R.step(r, T * 0.08, T * 0.25, 40), R.step(r, T * 0.1, T * 0.3, 40)], extra = T - mvTruck - others[0] - others[1]; // unknown = extra
    if (extra < T * 0.08) return backsolve(r, level);
    const ask = level === 3 ? R.pick(r, ['unknown', 'unknown', 'costOther']) : 'unknown', kOther = R.int(r, 0, 1);
    const answer = ask === 'unknown' ? extra : others[kOther] * ratio[0] / ratio[1];
    if (!Number.isInteger(answer)) return backsolve(r, level);
    const names = ['Forklift', 'Bulldozer', 'Gravel washing equipment'];
    const stem = `On ${MONTHS[12 - mo]} 1, ${y0}, ${c} acquired a gravel extraction company for ${money(P)}. The assets acquired and their appraised values were:` +
      tbl(['Asset', 'Appraised value'], [['Truck', money(mvTruck)], [names[0], '?'], [names[1], money(others[0])], [names[2], money(others[1])], ['Total', '?']]) +
      `The truck was assigned a ${money(res)} residual value and ${uop ? `was expected to be driven a total of ${num(totalMiles)} miles over its useful life. The truck is depreciated using the <b>units-of-production</b> method. During ${y0}, the truck was driven ${num(miles)} miles` : `a ${life}-year useful life and is depreciated using the <b>straight-line</b> method`}, and the depreciation expense recorded on the truck in ${y0} totaled ${money(dep)}.`;
    const sol = [uop ? `Units of production (no partial-year adjustment — miles already measure the year): ${money(dep)} = (cost − ${money(res)}) × ${num(miles)}/${num(totalMiles)} → cost − ${money(res)} = ${money(round2(dep * totalMiles / miles))} → truck cost = ${money(costTruck)}.`
      : `Straight-line, partial year (${mo} months): ${money(dep)} = (cost − ${money(res)}) ÷ ${life} × ${mo}/12 → cost − ${money(res)} = ${money(round2(dep * 12 / mo * life))} → truck cost = ${money(costTruck)}.`,
      `Allocation: truck cost = (truck appraised ÷ total appraised) × price → ${money(costTruck)} = (${money(mvTruck)} ÷ total) × ${money(P)} → total appraised = ${money(mvTruck)} × ${money(P)} ÷ ${money(costTruck)} = ${money(T)}.`,
      ask === 'unknown' ? `${names[0]} = ${money(T)} − ${money(mvTruck)} − ${money(others[0])} − ${money(others[1])} = ${money(extra)}.` : `${names[kOther + 1]} cost = (${money(others[kOther])} ÷ ${money(T)}) × ${money(P)} = ${money(answer)}.`, `<b>Answer: ${money(answer)}</b>`];
    const dist = ask === 'unknown' ? [D(P - mvTruck - others[0] - others[1], 'concept', `This treats the ${money(P)} price as the total appraised value. Total appraised value comes from the truck: ${money(mvTruck)} × ${money(P)} ÷ ${money(costTruck)} = ${money(T)}.`), D(P - costTruck - others[0] - others[1], 'other'), D(uop ? null : P - (rd((costTruck - res) / life + res)) - others[0] - others[1], 'other')] : [D(others[kOther], 'ppe-market-not-cost', `This is the appraised value. Record its share of the price: (${money(others[kOther])} ÷ ${money(T)}) × ${money(P)}.`), D(rd(P / 4), 'ppe-equal-split', `This splits ${money(P)} equally four ways. Allocate by relative appraised value.`)];
    return Q({ skill: 'ppe_multi', obj: ['E3-PPE-OBJ03'].concat(uop ? ['E3-PPE-OBJ09'] : ['E3-PPE-OBJ06', 'E3-PPE-OBJ10']), src: PPE_SRC, method: 'Work backward: depreciation → cost of one asset → total appraised value → the unknown appraised value.', stem, ask: ask === 'unknown' ? `Calculate the appraised value of the ${names[0].toLowerCase()} on ${MONTHS[12 - mo]} 1, ${y0}.` : `Calculate the cost assigned to the ${names[kOther + 1].toLowerCase()}.`, answer, solution: sol, distractors: dist, demand: 'rearrange',
      hints: ['Undo the depreciation formula to get the truck\'s cost.', 'Cost ÷ price = appraised ÷ total appraised.'], data: { kind: 'backsolve', ask, mvTruck, others, P, res, uop, miles, totalMiles, life, mo, dep, kOther } });
  }
  G.ppe_multi = function (r, level) { return level >= 2 && R.chance(r, 0.25) ? backsolve(r, level) : chain(r, level); };

  // ====================================================================================================
  // EQUITY — a year of transactions with running balances (worksheets Equity-1 ZZ, Equity-2 ABC; Quiz 6 Q4–Q6)
  // ====================================================================================================
  const EQ_SRC = ['Worksheet Equity-1 (ZZ, Inc.)', 'Worksheet Equity-2 (ABC Company)', 'Quiz 6 Q4–Q6', 'Practice exam Q18–20', 'S53'];
  function eqYear(r, level) {
    const c = co(r), y = R.int(r, 2026, 2031);
    const pp = R.pick(r, [10, 20, 25, 50, 100]), pr = R.pick(r, [5, 6, 8, 9, 10]), cp = R.pick(r, [1, 2, 5, 10, 12, 15]);
    const zz = level === 3 ? R.chance(r, 0.6) : R.chance(r, 0.4); // ZZ: beginning treasury stock; ABC: treasury bought during the year
    const S0 = { psh: R.step(r, 2000, 30000, 500), cis: R.step(r, 16000, 120000, 1000) };
    S0.ps = S0.psh * pp; S0.picp = S0.psh * R.pick(r, [1, 2, 3, 5, 8]); S0.cs = S0.cis * cp; S0.picc = S0.cis * R.pick(r, [3, 5, 7, 10, 13]);
    const cost = cp + R.pick(r, [4, 6, 9, 12, 14, 19]);
    S0.tsh = zz ? R.step(r, 3000, Math.min(20000, S0.cis * 0.25), 500) : 0; S0.ts = S0.tsh * cost; S0.pict = zz ? R.step(r, 0, 20000, 500) : 0; S0.re = R.step(r, 150000, 900000, 1000);
    const S = Object.assign({}, S0), tx = [], je = []; let gains = 0, shortRE = 0, shortPIC = 0; const specs = [];
    const step = (d, desc, f2) => { tx.push([d, desc]); je.push([d, f2()]); };
    const issueP = () => { const n = R.step(r, 1000, 8000, 500), p = pp + R.pick(r, [1, 3, 5, 6, 10]); specs.push({ t: 'P', n, p }); step('', `Issued ${num(n)} shares of preferred stock for ${money(p)} per share.`, () => { S.psh += n; S.ps += n * pp; S.picp += n * (p - pp); return [['Cash', n * p, ''], ['Preferred stock', '', n * pp], ['Paid-in capital – preferred', '', n * (p - pp)]]; }); };
    const issueC = () => { const n = R.step(r, 1000, 8000, 500), p = cp + R.pick(r, [5, 9, 11, 15, 17]); specs.push({ t: 'C', n, p }); step('', `Issued ${num(n)} shares of common stock for ${money(p)} per share. (These shares were un-issued shares, not treasury shares.)`, () => { S.cis += n; S.cs += n * cp; S.picc += n * (p - cp); return [['Cash', n * p, ''], ['Common stock', '', n * cp], ['Paid-in capital – common', '', n * (p - cp)]]; }); };
    const buyTS = (n) => specs.push({ t: 'buy', n }) && step('', `Re-acquired ${num(n)} shares of its outstanding common stock for ${money(cost)} per share.`, () => { S.tsh += n; S.ts += n * cost; return [['Treasury stock', n * cost, ''], ['Cash', '', n * cost]]; });
    const reissue = (n, p) => specs.push({ t: 're', n, p }) && step('', `Re-issued ${num(n)} treasury shares for ${money(p)} per share.`, () => {
      S.tsh -= n; S.ts -= n * cost; const cash = n * p, out = n * cost;
      if (p >= cost) { S.pict += cash - out; gains += cash - out; return [['Cash', cash, ''], ['Treasury stock', '', out]].concat(cash > out ? [['Paid-in capital – treasury', '', cash - out]] : []); }
      const short = out - cash, fromPic = Math.min(short, S.pict), fromRE = short - fromPic; S.pict -= fromPic; S.re -= fromRE; shortRE += fromRE; shortPIC += fromPic;
      return [['Cash', cash, '']].concat(fromPic ? [['Paid-in capital – treasury', fromPic, '']] : []).concat(fromRE ? [['Retained earnings', fromRE, '']] : []).concat([['Treasury stock', '', out]]); });
    let divInfo = null;
    const divs = () => { const dps = R.pick(r, [0.5, 0.8, 1, 1.2, 1.5, 1.8, 2, 2.5, 3]); specs.push({ t: 'div', dps }); step('', `Declared and paid the annual preferred stock dividend and a ${money(dps, { cents: true })} per share dividend on the outstanding common stock.`, () => { const pd = S.psh * pp * pr / 100, out = S.cis - S.tsh, cd = round2(out * dps); divInfo = { pd, out, dps, cd }; S.re -= pd + cd; return [['Dividends (retained earnings)', pd + cd, ''], ['Cash', '', pd + cd]]; }); };
    // build the year
    const plan = [];
    if (zz) {
      if (level >= 2) plan.push(issueP, issueC);
      const avail = S0.tsh; let left = avail; const nre = level === 1 ? 2 : 3;
      for (let k = 0; k < nre && left >= 1000; k++) { const n = R.step(r, 500, Math.max(500, left * (k === nre - 1 ? 0.6 : 0.4)), 500); const p = k === 0 ? cost + R.pick(r, [2, 3, 4, 5]) : cost - R.pick(r, [1, 2, 3, 4, 6, 8]); left -= n; plan.push(((n2, p2) => () => reissue(n2, p2))(n, p)); }
      if (level >= 2) plan.push(() => buyTS(R.step(r, 1000, 9000, 500)));
    } else {
      const N = R.step(r, 3000, Math.min(12000, S0.cis * 0.3), 500); plan.push(() => buyTS(N)); let left = N;
      const seq = level === 1 ? [-1, 1] : [-1, 1, 0, -1]; // below with no PIC-T, above, (preferred issue), below with some PIC-T
      seq.forEach(sgn => { if (sgn === 0) { plan.push(issueP); return; } const n = R.step(r, 500, Math.max(500, left * 0.35), 100); left -= n; const p = sgn > 0 ? cost + R.pick(r, [1, 2, 3, 4]) : cost - R.pick(r, [1, 2, 3, 5]); plan.push(((n2, p2) => () => reissue(n2, p2))(n, p)); });
    }
    if (level >= 2) plan.push(divs);
    plan.forEach(fn => fn());
    if (S.tsh < 0 || S.pict < 0) return eqYear(r, level);
    const NI = level === 3 ? R.step(r, 80000, 400000, 1000) : 0; if (NI) { S.re += NI; tx.push(['', `${c} reported net income of ${money(NI)} for ${y}.`]); }
    const dates = ['January 20', 'March 19', 'May 18', 'June 4', 'July 21', 'August 7', 'September 3', 'October 17', 'November 4', 'December 1', 'December 31'];
    const dd = R.shuffle(r, dates.slice(0, -1).map((d, k) => k)).slice(0, tx.length - (NI ? 1 : 0)).sort((a, b) => a - b).map(k => dates[k]).concat(NI ? ['December 31'] : []);
    tx.forEach((t, k) => t[0] = dd[k]); je.forEach((t, k) => t[0] = dd[k]);
    const total = S.ps + S.picp + S.cs + S.picc - S.ts + S.pict + S.re;
    const askPool = level === 1 ? ['pict', 'ts', 'out', 're'] : level === 2 ? ['pict', 'ts', 'cdiv', 'divtot', 'out'] : ['re', 'total', 'ts', 'pict', 'picc', 'cdiv'];
    const ask = R.pick(r, askPool.filter(a => !(a === 'cdiv' || a === 'divtot') || divInfo));
    const out = S.cis - S.tsh;
    const A = { pict: [S.pict, 'Paid-in capital – treasury stock at December 31'], ts: [S.ts, 'Treasury stock (at cost) at December 31'], out: [out, 'Common shares outstanding at December 31', 'shares'], re: [S.re, 'Retained earnings at December 31'], cdiv: [divInfo && divInfo.cd, 'Total dividend paid to common stockholders'], divtot: [divInfo && divInfo.cd + divInfo.pd, 'Total dividends declared and paid'], total: [total, "Total stockholders' equity at December 31"], picc: [S.picc, 'Paid-in capital – common stock at December 31'] }[ask];
    const answer = A[0], fmt = A[2] || 'money';
    const begRows = [[`Preferred stock, ${pr}%, ${money(pp)} par, ${num(S0.psh)} shares issued & outstanding`, money(S0.ps)], ['Paid-in capital – preferred stock', money(S0.picp)], [`Common stock, ${money(cp)} par, ${num(S0.cis)} shares issued, ${num(S0.cis - S0.tsh)} outstanding`, money(S0.cs)], ['Paid-in capital – common stock', money(S0.picc)]]
      .concat(zz ? [[`Treasury stock, ${num(S0.tsh)} common shares re-acquired at ${money(cost)} per share`, '(' + money(S0.ts) + ')'], ['Paid-in capital – treasury stock', money(S0.pict)]] : []).concat([['Retained earnings', money(S0.re)], ["Total stockholders' equity", money(S0.ps + S0.picp + S0.cs + S0.picc - S0.ts + S0.pict + S0.re)]]);
    const stem = `${c}'s stockholders' equity on January 1, ${y}:` + tbl(['Account', 'Amount'], begRows) + `During ${y}, ${c} entered into these transactions:` + tbl(['Date', 'Transaction'], tx);
    const jeHTML = je.map(([d, lines]) => `<div class="small"><b>${d}</b>${tbl(['Account', 'Debit', 'Credit'], lines.map(l => [l[2] !== '' && l[1] === '' ? '&nbsp;&nbsp;&nbsp;&nbsp;' + l[0] : l[0], l[1] === '' ? '' : money(l[1]), l[2] === '' ? '' : money(l[2])]))}</div>`).join('');
    const endRows = [['Preferred stock', money(S.ps)], ['Paid-in capital – preferred stock', money(S.picp)], ['Common stock', money(S.cs)], ['Paid-in capital – common stock', money(S.picc)], ['(Treasury stock)', '(' + money(S.ts) + ')'], ['Paid-in capital – treasury stock', money(S.pict)], ['Retained earnings', money(S.re)], ["Total stockholders' equity", money(total)]];
    const sol = ['Journal entries, keeping running balances (treasury stock is always removed at its COST; a shortfall on reissue reduces Paid-in capital – treasury first, then retained earnings):', jeHTML]
      .concat(divInfo ? [`Dividends: preferred = ${num(S.psh)} shares × ${money(pp)} par × ${pr}% = ${money(divInfo.pd)}; common = ${num(divInfo.out)} OUTSTANDING shares (issued − treasury at that date) × ${money(divInfo.dps, { cents: true })} = ${money(divInfo.cd)}.`] : [])
      .concat([`Shares: issued ${num(S.cis)} − treasury ${num(S.tsh)} = ${num(out)} outstanding.`, `December 31, ${y} stockholders' equity:` + tbl(['Account', 'Amount'], endRows), `<b>Answer: ${E.fmtVal(answer, fmt)}</b>`]);
    const W = {
      pictIgn: `This adds the above-cost reissue credits (${money(gains)}) but skips the debits from below-cost reissues (${money(shortPIC)}). A below-cost reissue debits Paid-in capital – treasury first.`,
      pictNeg: `This debits every shortfall (${money(shortPIC + shortRE)}) to Paid-in capital – treasury. It can only go down to zero; the rest goes to retained earnings.`,
      pictBeg: `This leaves out the January 1 balance of ${money(S0.pict)}. Start from it, then apply each reissue in order.`,
      tsPar: `This values the ${num(S.tsh)} treasury shares at par. Treasury stock is carried at cost: ${num(S.tsh)} × ${money(cost)}.`,
      tsBeg: `This is the January 1 balance. Add purchases and subtract reissues, each at cost ${money(cost)}.`,
      outIss: `${num(S.cis)} is shares ISSUED. Outstanding = issued − ${num(S.tsh)} treasury shares.`,
      outAdd: `This ADDS the treasury shares. Treasury shares are not outstanding: subtract them.` };
    const dist = ask === 'pict' ? [D(S0.pict + gains, 'eq-ignored-pict', W.pictIgn), D(S0.pict + gains - shortPIC - shortRE, 'eq-pict-negative', W.pictNeg), D(gains, 'multistep-chain', W.pictBeg), D(shortRE + shortPIC, 'other')]
      : ask === 'ts' ? [D(S.tsh * cp, 'eq-ts-at-par', W.tsPar), D(S0.ts, 'concept', W.tsBeg)] : ask === 'out' ? [D(S.cis, 'eq-treasury-outstanding', W.outIss), D(S.cis + S.tsh, 'eq-treasury-outstanding', W.outAdd)]
      : ask === 'cdiv' ? [D(round2(S.cis * divInfo.dps), 'eq-div-on-treasury', `This pays the dividend on all ${num(S.cis)} issued shares. Use the ${num(divInfo.out)} OUTSTANDING on the declaration date.`), D(round2((S.cis - S0.tsh) * divInfo.dps), 'multistep-chain', `This uses the January 1 treasury count (${num(S0.tsh)}). Count treasury shares held on the dividend date: ${num(S.cis - divInfo.out)}.`)] : ask === 'divtot' ? [D(round2(S.cis * divInfo.dps) + divInfo.pd, 'eq-div-on-treasury', `This pays the common dividend on all ${num(S.cis)} issued shares. Use the ${num(divInfo.out)} OUTSTANDING.`), D(divInfo.cd + S0.psh * pp * pr / 100, 'multistep-chain', `This uses the January 1 preferred shares (${num(S0.psh)}). Include the preferred shares issued during the year: ${num(S.psh)}.`), D(divInfo.cd + pr / 100 * S.psh, 'eq-pref-div-formula', `This leaves par out of the preferred dividend. Preferred = ${num(S.psh)} × ${money(pp)} × ${pr}%.`)]
      : ask === 'total' ? [D(total + 2 * S.ts, 'eq-treasury-sign', `This ADDS treasury stock (${money(S.ts)}). It is contra equity: subtract it.`), D(total - S.pict, 'other')] : ask === 're' ? [D(S.re + shortRE, 'concept', `This leaves out the ${money(shortRE)} of reissue shortfalls charged to retained earnings after Paid-in capital – treasury ran out.`), D(S.re - shortPIC, 'eq-ignored-pict', `This charges the whole shortfall to retained earnings. Paid-in capital – treasury absorbs ${money(shortPIC)} of it first.`), D(S0.re + NI, 'eq-re-rollforward', NI ? `This only adds net income. Also subtract dividends and any reissue shortfalls charged to retained earnings.` : `This is the January 1 balance. Subtract dividends and any reissue shortfalls charged to retained earnings.`), D(S.re - NI, 'eq-re-rollforward', `This leaves out net income (${money(NI)}). Retained earnings = beginning + net income − dividends − shortfalls charged to it.`)] : [D(S0.picc, 'concept', `This is the January 1 balance. Add the premium on the new common shares issued during the year.`)];
    return Q({ skill: 'eq_year', obj: ['E3-EQ-OBJ05', 'E3-EQ-OBJ06', 'E3-EQ-OBJ07', 'E3-EQ-OBJ08'].concat(divInfo ? ['E3-EQ-OBJ09'] : []).concat(ask === 'total' || ask === 're' ? ['E3-EQ-OBJ11'] : []), src: EQ_SRC, method: 'Journalize each transaction in order with running balances; treasury out at cost; dividends on outstanding shares at the declaration date.', stem, ask: A[1] + '?', answer, fmt, solution: sol, distractors: dist, demand: 'multistep', rounding: 'Exact.',
      hints: ['Keep a running count of treasury shares and a running Paid-in capital – treasury balance.', 'New (un-issued) shares never touch treasury stock.', 'Dividends go only to shares outstanding on that date.'], data: { kind: 'year', S0, cost, pp, pr, cp, specs, NI, ask } });
  }
  function eqReverse(r, level) { // Quiz 6 Q4–Q6 (Zinc): reconstruct from beginning and ending balances
    const c = co(r), y = R.int(r, 2026, 2031), cp = R.pick(r, [2, 5, 10, 12, 15]), cost = cp + R.pick(r, [2, 4, 6, 9]), sh0 = R.step(r, 30000, 90000, 1000), tsh = R.step(r, 5000, 15000, 500);
    const cs0 = (sh0 + tsh) * cp, picc0 = (sh0 + tsh) * R.pick(r, [6, 8, 10, 12]), pict0 = R.step(r, 0, 12000, 500), re0 = R.step(r, 200000, 700000, 1000), ts0 = tsh * cost;
    const n1 = R.step(r, 1000, tsh * 0.4, 100), p1 = cost - R.pick(r, [1, 2, 3, 4]), n2 = R.step(r, 1000, tsh * 0.3, 100), p2 = cost + R.pick(r, [3, 5, 6]), n3 = R.step(r, 500, Math.max(500, (tsh - n1 - n2) * 0.6), 100), p3 = cost - R.pick(r, [1, 2]);
    const nNew = R.step(r, 2000, 9000, 500), pNew = cp + R.pick(r, [5, 7, 9, 11]), NI = R.step(r, 100000, 400000, 1000), DV = R.step(r, 60000, NI * 0.9, 1000);
    if (n1 + n2 + n3 > tsh) return eqReverse(r, level);
    let pict = pict0, re = re0; const steps = [];
    const re1 = (n, p, tag) => { const out = n * cost, cash = n * p; if (p >= cost) { pict += cash - out; steps.push(`(${tag}) Dr Cash ${money(cash)}; Cr Treasury stock ${money(out)}; Cr Paid-in capital – treasury ${money(cash - out)}.`); } else { const s = out - cash, a = Math.min(s, pict); pict -= a; re -= s - a; steps.push(`(${tag}) Dr Cash ${money(cash)}${a ? `; Dr Paid-in capital – treasury ${money(a)}` : ''}${s - a ? `; Dr Retained earnings ${money(s - a)}` : ''}; Cr Treasury stock ${money(out)}.`); } };
    re1(n1, p1, 'a'); re1(n2, p2, 'b'); re1(n3, p3, 'd'); re += NI - DV;
    const cs1 = cs0 + nNew * cp, picc1 = picc0 + nNew * (pNew - cp), ts1 = ts0 - (n1 + n2 + n3) * cost;
    const ask = R.pick(r, level === 2 ? ['price', 'pict'] : ['price', 'pict', 're']);
    const answer = ask === 'price' ? pNew : ask === 'pict' ? pict : re, fmt = ask === 'price' ? 'pershare' : 'money';
    const stem = `The stockholders' equity account balances of ${c} for ${y}:` + tbl(['Account', 'Jan. 1', 'Dec. 31'], [['Common stock', money(cs0), money(cs1)], ['Paid-in capital – common stock', money(picc0), money(picc1)], ['Treasury stock', money(ts0), money(ts1)], ['Paid-in capital – treasury stock', money(pict0), '?'], ['Retained earnings', money(re0), '?']]) +
      `Additional information: (1) common stock has a ${money(cp)} par value per share; (2) the January 1 treasury stock consisted of ${num(tsh)} shares re-acquired at ${money(cost)} per share. During ${y}, ${c}: (a) re-issued ${num(n1)} treasury shares for ${money(p1)} per share; (b) re-issued ${num(n2)} treasury shares for ${money(p2)} per share; (c) issued ${num(nNew)} shares of previously un-issued common stock; (d) re-issued ${num(n3)} treasury shares for ${money(p3)} per share. Net income was ${money(NI)} and dividends declared and paid totaled ${money(DV)}.`;
    const label = ask === 'price' ? 'Calculate the dollar amount per share received from the issue of common stock in transaction (c).' : ask === 'pict' ? `Calculate the balance in paid-in capital – treasury stock at December 31, ${y}.` : `Calculate the balance in retained earnings at December 31, ${y}.`;
    const sol = (ask === 'price' ? [`(c) Common stock rose ${money(cs1 - cs0)} = ${num(nNew)} shares × ${money(cp)} par; Paid-in capital – common rose ${money(picc1 - picc0)}.`, `Cash received = ${money(cs1 - cs0)} + ${money(picc1 - picc0)} = ${money(nNew * pNew)}; per share = ${money(nNew * pNew)} ÷ ${num(nNew)} = ${money(pNew, { cents: true })}.`]
      : steps.concat([ask === 'pict' ? `Paid-in capital – treasury: ${money(pict0)} beginning, adjusted by (a), (b), (d) → ${money(pict)}.` : `Retained earnings: ${money(re0)} − reissue shortfalls + net income ${money(NI)} − dividends ${money(DV)} = ${money(re)}.`])).concat([`<b>Answer: ${E.fmtVal(answer, fmt)}</b>`]);
    const shortTot = n1 * (cost - p1) + n3 * (cost - p3), reDebits = re0 + NI - DV - re;
    const dist = ask === 'price' ? [D((picc1 - picc0) / nNew, 'concept', `This is only the premium per share. Price received = par ${money(cp)} + premium: (${money(cs1 - cs0)} + ${money(picc1 - picc0)}) ÷ ${num(nNew)}.`), D(cp, 'eq-avg-par-only', `This is par value only. Add the paid-in capital per share: (${money(cs1 - cs0)} + ${money(picc1 - picc0)}) ÷ ${num(nNew)}.`), D((cs1 + picc1) / ((cs1) / cp), 'concept', `This is the average issue price of ALL common shares at December 31. Transaction (c) uses only the change in the accounts.`)] : ask === 'pict' ? [D(pict0 + Math.max(0, n2 * (p2 - cost)), 'eq-ignored-pict', `This ignores the below-cost reissues (a) and (d). Each one debits Paid-in capital – treasury first, down to zero.`), D(pict0 + n2 * (p2 - cost) - shortTot, 'eq-pict-negative', `This debits every shortfall (${money(shortTot)}) to Paid-in capital – treasury. It stops at zero; retained earnings takes the rest.`)] : [D(re0 + NI - DV, 'concept', `This leaves out the ${money(reDebits)} of reissue shortfalls charged to retained earnings after Paid-in capital – treasury ran out.`), D(re0 + NI, 'eq-re-rollforward', `This leaves out dividends (${money(DV)})${reDebits ? ` and the ${money(reDebits)} of reissue shortfalls` : ''}.`)];
    return Q({ skill: 'eq_year', obj: ['E3-EQ-OBJ02', 'E3-EQ-OBJ06', 'E3-EQ-OBJ07', 'E3-EQ-OBJ11'], src: EQ_SRC, method: 'Reconstruct each entry from the balance changes; PIC–treasury absorbs reissue shortfalls first, then retained earnings.', stem, ask: label, answer, fmt, solution: sol, distractors: dist.filter(d => d.v > 0), demand: 'rearrange', rounding: 'Exact.',
      hints: ['Change in common stock ÷ par = new shares; change in PIC–common = premium.', 'Walk the treasury reissues in order with a running PIC–treasury balance.'], data: { kind: 'reverse', ask, cp, cost, pict0, re0, n: [n1, n2, n3], p: [p1, p2, p3], nNew, pNew, NI, DV } });
  }
  G.eq_year = function (r, level) { return level >= 2 && R.chance(r, 0.3) ? eqReverse(r, level) : eqYear(r, level); };

  // ====================================================================================================
  // DEBT — a lease followed over several years (Quiz 6 Q1–Q3; practice exam Q42–45; Debt lecture ex. 3)
  // ====================================================================================================
  G.debt_lease_multi = function (r, level) {
    const c = co(r), lessor = R.pick(r, ['Young Leasing Company', 'First Lease Corp', 'Buckeye Leasing']), y0 = R.int(r, 2026, 2030);
    const rate = R.pick(r, [5, 6, 8, 9, 10, 12]), n = R.pick(r, [5, 6, 7, 8, 9, 10, 12, 15, 20]), econ = n + R.int(r, 1, 8), transfer = R.chance(r, 0.3), m = R.chance(r, 0.6) ? 'DDB' : 'SL';
    const cents = level === 3 && R.chance(r, 0.5), rnd = cents ? round2 : rd, pmt = R.step(r, 4000, 60000, 500), life = transfer ? econ : n;
    const pv = rnd(pmt * f('PVA', rate, n)); const rows = []; let bal = pv;
    for (let k = 1; k <= n; k++) { const int = rnd(bal * rate / 100), prin = rnd(pmt - int); bal = rnd(bal - prin); rows.push({ int, prin, bal }); }
    const am = []; let bv = pv; for (let k = 1; k <= n; k++) { const d = m === 'SL' ? rnd(pv / life) : rnd(bv * 2 / life); bv = rnd(bv - d); am.push(d); }
    const kmax = level === 1 ? 2 : level === 2 ? 3 : 4, k = R.int(r, level === 1 ? 1 : 2, Math.min(kmax, n - 2));
    const ask = R.pick(r, level === 1 ? ['bal', 'amort', 'int'] : ['cur', 'fin', 'exp', 'bal', 'amort']), yr = y0 + k - 1;
    const answer = { bal: rows[k - 1].bal, amort: am[k - 1], int: rows[k - 1].int, cur: rows[k].prin, fin: rows[k - 1].prin, exp: rnd(rows[k - 1].int + am[k - 1]) }[ask];
    const label = { bal: `Calculate the lease liability balance at December 31, ${yr} after the ${ord(k)} lease payment is made.`, amort: `Calculate the amortization expense on the leased equipment reported in ${c}'s ${yr} income statement.`, int: `Calculate the interest expense on the lease for ${yr}.`, cur: `Calculate the amount of the lease liability balance at December 31, ${yr} that would be classified as a current liability.`, fin: `Calculate the cash outflow related to the lease reported in the financing activities section of ${c}'s ${yr} statement of cash flows.`, exp: `Calculate the total amount of expense related to the lease reported on ${c}'s ${yr} income statement.` }[ask];
    const stem = `On January 1, ${y0}, ${c} leased equipment from ${lessor}. The lease terms require annual payments of ${money(pmt)} for ${n} years with the first payment due on December 31, ${y0}. The interest rate on the lease is ${pctS(rate)}, and ${c} will amortize the leased asset using the <b>${m === 'SL' ? 'straight-line' : 'double-declining balance'}</b> method. The equipment had a ${econ}-year remaining useful life at January 1, ${y0}, and the lease contract ${transfer ? `transfers ownership of the equipment to ${c} at the end of the lease` : `requires the equipment to be returned to ${lessor} at the end of the lease`}.${cents ? ' Round all calculations to two places after the decimal point.' : ' Round all calculations to the nearest whole dollar.'}`;
    const show = Math.min(n, k + 1), tblRows = rows.slice(0, show);
    const amLines = am.slice(0, k).map((d, j) => `${y0 + j}: ${m === 'SL' ? `${money(pv)} ÷ ${life}` : `${money(j === 0 ? pv : rnd(pv - am.slice(0, j).reduce((s, x) => s + x, 0)))} × 2/${life}`} = ${money(d)}`).join('; ');
    const sol = [`Leased asset and lease liability = PV of the payments: ${money(pmt)} × ${fac('PVA', rate, n)} = ${money(pv)}.`,
      `Life for amortization: ${transfer ? `ownership transfers → remaining useful life, ${econ} years` : `returned to the lessor → lease term, ${n} years`}; no residual. Amortization: ${amLines}.`,
      `Lease table (interest = balance × ${pctS(rate)} × 12/12):` + E.amortTable(tblRows, `1/1/${y0}`, pv),
      { bal: `Balance after payment ${k}: ${money(rows[k - 1].bal)}.`, amort: `${yr} amortization = ${money(am[k - 1])}.`, int: `${yr} interest = ${money(rows[k - 1].int)}.`, cur: `Current portion = the principal that will be paid within the next year = the NEXT payment's principal reduction (December 31, ${yr + 1}): ${money(rows[k].prin)}.`, fin: `Financing outflow = the principal portion of this year's payment only (the interest part is operating): ${money(rows[k - 1].prin)}.`, exp: `Total lease expense = interest ${money(rows[k - 1].int)} + amortization ${money(am[k - 1])} = ${money(answer)}.` }[ask],
      `<b>Answer: ${money(answer)}</b>`];
    const wrongLife = m === 'SL' ? rnd(pv / (transfer ? n : econ)) : null;
    const amTxt = m === 'SL' ? `${money(pv)} ÷ ${life}` : `beginning book value × 2/${life}`, lifeW = `This uses a ${transfer ? n : econ}-year life. The equipment ${transfer ? `becomes ${c}'s property, so use its ${econ}-year useful life` : `is returned, so use the ${n}-year lease term`}.`;
    const dist = { bal: [D(k >= 2 ? rows[k - 2].bal : pv, 'debt-off-by-one', k >= 2 ? `This is the balance after payment ${k - 1} (December 31, ${yr - 1}). Go one more row.` : `This is the balance before the first payment.`), D(rows[k].bal, 'debt-off-by-one', `This is the balance after payment ${k + 1} (December 31, ${yr + 1}). Stop at December 31, ${yr}.`), D(rnd(pv - k * pmt), 'debt-int-principal-swap', `This subtracts the full ${money(pmt)} payments. Only the principal part of each payment reduces the liability.`)], amort: [D(wrongLife, 'debt-lease-life', lifeW), D(m === 'DDB' ? rnd(pv * 2 / life) : rnd(pv / life * 2), m === 'DDB' ? 'ppe-ddb-on-cost' : 'other', m === 'DDB' ? `This applies 2/${life} to the original ${money(pv)} every year. DDB uses the beginning-of-year book value.` : null), D(rows[k - 1].int, 'concept', `This is the ${yr} interest expense on the liability. Amortization is the leased ASSET's expense: ${amTxt}.`)],
      int: [D(rows[k - 1].prin, 'debt-int-principal-swap', `This is the principal part of the ${yr} payment. Interest = beginning balance × ${pctS(rate)}.`), D(rnd(pv * rate / 100), 'debt-interest-on-original', `This is interest on the original ${money(pv)}. Use the balance at the start of ${yr}${k >= 2 ? ': ' + money(rows[k - 2].bal) : ''}.`)], cur: [D(rows[k - 1].prin, 'debt-current-portion', `This is the principal paid in ${yr}. The current portion is NEXT year's principal reduction (December 31, ${yr + 1}).`), D(pmt, 'debt-current-portion', `This is the whole next payment. Only its principal part (${money(rows[k].prin)}) is a current liability; future interest is not owed yet.`), D(rows[k].int, 'debt-int-principal-swap', `This is next year's interest. The current portion is next year's PRINCIPAL reduction.`), D(rows[k].bal, 'debt-current-portion', `This is the long-term part (balance after next year's payment). Current = next year's principal reduction.`)],
      fin: [D(pmt, 'debt-total-cash-as-financing', `This is the whole ${money(pmt)} payment. The interest part (${money(rows[k - 1].int)}) is an operating outflow; only principal is financing.`), D(rows[k - 1].int, 'debt-int-principal-swap', `This is the interest part, an operating outflow. Financing = principal repaid in ${yr}.`), D(rows[k].prin, 'debt-off-by-one', `This is NEXT year's principal (the current portion). Use the principal paid in ${yr}.`)], exp: [D(rows[k - 1].int, 'debt-lease-forgot-amort', `This is interest only. Add amortization of the leased asset (${money(am[k - 1])}).`), D(am[k - 1], 'debt-lease-forgot-interest', `This is amortization only. Add interest on the liability (${money(rows[k - 1].int)}).`), D(pmt, 'concept', `This is the cash payment. Expense = interest ${money(rows[k - 1].int)} + amortization ${money(am[k - 1])}.`), D(rnd(rows[k - 1].prin + am[k - 1]), 'debt-int-principal-swap', `This adds the principal part, which is not an expense. Use the interest part (${money(rows[k - 1].int)}).`)] }[ask];
    return Q({ skill: 'debt_lease_multi', obj: ['E3-DEBT-OBJ07', 'E3-DEBT-OBJ09'].concat(ask === 'amort' || ask === 'exp' ? ['E3-DEBT-OBJ08'] : []).concat(ask === 'cur' || ask === 'fin' ? ['E3-DEBT-OBJ04', 'E3-DEBT-OBJ06'] : []), src: ['Quiz 6 Q1–Q3', 'Practice exam Q42–45', 'S40 Ex3', 'S51'], method: 'PV of payments → amortization over lease term/useful life → lease table → read the needed cell (current = next principal; financing = this principal).', stem, ask: label, answer, solution: sol, distractors: dist, demand: 'multistep', rounding: cents ? 'Two decimals, as the stem says.' : 'Whole dollars.',
      hints: ['Start with the present value of the lease payments.', 'Current portion = next year\'s principal reduction.', 'Financing outflow = principal paid this year (not the whole payment).'], data: { rate, n, econ, transfer, m, cents, pmt, k, ask } });
  };

  Object.assign(E.SKILLS, {
    tvm_multi: { unit: 'TVM', name: 'Multi-cash-flow problems (worksheet style)', gen: true, obj: ['E3-TVM-OBJ06', 'E3-TVM-OBJ07', 'E3-TVM-OBJ08'] },
    ppe_multi: { unit: 'PPE', name: 'Several events over an asset\'s life (worksheet style)', gen: true, obj: ['E3-PPE-OBJ12', 'E3-PPE-OBJ13', 'E3-PPE-OBJ14', 'E3-PPE-OBJ03'] },
    debt_lease_multi: { unit: 'DEBT', name: 'Leases over several years: current portion, cash flow, total expense', gen: true, obj: ['E3-DEBT-OBJ07', 'E3-DEBT-OBJ08', 'E3-DEBT-OBJ09'] },
    eq_year: { unit: 'EQ', name: 'A year of equity transactions (worksheet style)', gen: true, obj: ['E3-EQ-OBJ05', 'E3-EQ-OBJ06', 'E3-EQ-OBJ07', 'E3-EQ-OBJ08', 'E3-EQ-OBJ11'] },
  });
})(typeof window !== 'undefined' ? window : globalThis);
