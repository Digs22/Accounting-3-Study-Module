// Run: node tests/verify.js — the engine's solvers must reproduce every lecture-problem and homework answer
// listed in research/problems-review.md (S01/S15/S40/S53 lecture problems; S13/S39/S52/S71 homework keys).
require('../app/js/engine.js');
const E = globalThis.ENGINE, S = E.S;
let fail = 0, pass = 0;
const eq = (name, got, want, tol = 0.5) => { if (Math.abs(got - want) <= tol) pass++; else { fail++; console.log('FAIL', name, 'got', got, 'want', want); } };
const rd = (x) => Math.round(x);

// ---------- embedded table = printed table (spot cells the course uses) ----------
[['FV', 10, 5, 1.610], ['FV', 5, 10, 1.629], ['PV', 6, 6, 0.705], ['PV', 3, 12, 0.701], ['PV', 3, 24, 0.492], ['FV', 3, 24, 2.033], ['FVA', 12, 5, 6.353], ['FVA', 6, 10, 13.180], ['PVA', 10, 3, 2.487], ['PVA', 5, 6, 5.076], ['FVA', 8, 7, 8.925], ['PV', 10, 5, 0.621], ['PVA', 10, 7, 4.868], ['FVA', 5, 18, 28.150], ['PVA', 0.5, 25, 23.445], ['PVA', 12, 25, 7.843], ['PVA', 20, 12, 4.400]].forEach(([k, i, n, v]) => eq(`table ${k} ${i}%/${n}`, S.factor(k, i, n), v, 0));

// ---------- TVM lecture problems (S01) ----------
eq('TVM Ex1a', rd(S.tvmLump(10000, 'FV', 10, 5)), 16100); eq('TVM Ex1b', rd(S.tvmLump(10000, 'FV', 5, 10)), 16290);
eq('TVM Ex2a', rd(S.tvmLump(25000, 'PV', 6, 6)), 17625); eq('TVM Ex2b', rd(S.tvmLump(25000, 'PV', 3, 12)), 17525);
eq('TVM Ex3 (PV route) n=24 → 6 yrs', S.findN('PV', 3, 34440 / 70000) / 4, 6, 0); eq('TVM Ex3 (FV route)', S.findN('FV', 3, 70000 / 34440) / 4, 6, 0);
eq('TVM Ex4a', rd(S.tvmAnnuity(5000, 'FVA', 12, 5)), 31765); eq('TVM Ex4b', rd(S.tvmAnnuity(2500, 'FVA', 6, 10)), 32950); eq('TVM Ex4c', rd(S.tvmAnnuity(2500, 'FVA', 6, 10, true)), 34927);
eq('TVM Ex5a', rd(S.tvmAnnuity(10000, 'PVA', 10, 3)), 24870); eq('TVM Ex5b', rd(S.tvmAnnuity(5000, 'PVA', 5, 6, true)), 26649);
eq('TVM Ex6 n', S.findN('FVA', 8, 192780 / (20000 * 1.08)), 7, 0);
eq('TVM Ex7 opt2', rd(S.tvmLump(110000, 'PV', 10, 5)), 68310); eq('TVM Ex7 opt3', rd(S.tvmAnnuity(14000, 'PVA', 10, 7)), 68152);
// ---------- TVM homework (S13) ----------
eq('HW1a', rd(S.tvmLump(15000, 'PV', 8, 5)), 10200); eq('HW1b', rd(S.tvmLump(25000, 'PV', 5, 17)), 10900); eq('HW1c', rd(S.tvmLump(9000, 'PV', 3, 16)), 5607);
eq('HW2a', rd(S.tvmLump(12000, 'FV', 8, 5)), 17628); eq('HW2b', rd(S.tvmLump(8000, 'FV', 5, 18)), 19248); eq('HW2c', rd(S.tvmLump(17000, 'FV', 3, 16)), 27268);
eq('HW3a', rd(S.annuityPayment(214135, 'PVA', 10, 5)), 56500); eq('HW3b', rd(S.annuityPayment(214135, 'PVA', 12, 10)), 37900);
eq('HW4a', rd(S.tvmAnnuity(2000, 'FVA', 12, 4)), 9558); eq('HW4b', rd(S.tvmAnnuity(2000, 'FVA', 12, 4, true)), 10705);
eq('HW5a', rd(S.tvmLump(30000, 'PV', 10, 5)), 18630); eq('HW5b', rd(S.tvmAnnuity(6000, 'PVA', 10, 5, true)), 25014);
eq('HW6b', 420000 + rd(S.tvmAnnuity(80000, 'PVA', 8, 10)), 956800); eq('HW6c', rd(S.tvmAnnuity(135000, 'PVA', 8, 10, true)), 978318); eq('HW6d', rd(S.tvmLump(1500000, 'PV', 8, 5)), 1020000);
eq('HW7a', S.findN('FV', 8, 59970 / 30000), 9, 0); eq('HW7b', S.findRate('PVA', 5, 20930 / 7000), 20, 0); eq('HW7c', rd(S.annuityPayment(10000, 'PVA', 9, 7, true)), 1823);
eq('HW8', S.findN('FVA', 5, 59115 / 2100), 18, 0); eq('HW9', rd(S.annuityPayment(33500 - 5366, 'PVA', 0.5, 25)), 1200);
eq('HW10b', rd(10000 + S.tvmAnnuity(1250, 'PVA', 5, 8)), 18079); eq('HW10c', rd(S.tvmAnnuity(1600, 'PVA', 5, 8) + S.tvmLump(10000, 'PV', 5, 8)), 17101);
eq('HW11 B', rd(S.tvmAnnuity(79000, 'PVA', 12, 25)), 619597); eq('HW11 C', 650000 - rd(S.tvmAnnuity(6000, 'PVA', 12, 25)), 602942);

// ---------- PP&E lecture problems (S15) ----------
eq('PPE Ex1', 160000 + 2500 + 2800 + 1000, 166300);
[[16000, 14000], [24000, 21000], [40000, 35000]].forEach(([mv, c], i) => eq('PPE Ex2 asset ' + i, mv / 80000 * 70000, c));
eq('PPE Ex3 SL', S.sl(38000, 4000, 4), 8500);
[13600, 10200, 6800, 3400].forEach((v, k) => eq('PPE Ex3 SYD y' + (k + 1), S.syd(38000, 4000, 4, k + 1), v));
const ddb = S.ddbSchedule(38000, 4000, 4, 4); [19000, 9500, 4750, 750].forEach((v, k) => eq('PPE Ex3 DDB y' + (k + 1), ddb[k].exp, v)); eq('PPE Ex3 DDB final BV = residual', ddb[3].bv, 4000);
const u = S.uopRate(38000, 4000, 85000); eq('PPE Ex3 UOP rate', u, 0.4, 1e-9); eq('PPE Ex3 UOP 2031', u * 22000, 8800); eq('PPE Ex3 UOP 2032', u * 26500, 10600);
eq('PPE Ex3 Aug 1 SL', rd(8500 * 5 / 12), 3542); eq('PPE Ex3 Aug 1 DDB', rd(S.ddbSchedule(38000, 4000, 4, 1, 5)[0].exp), 7917);
eq('PPE Ex4', S.revisedSL(80000 - 7500 * 6, 5000, 14 - 6), 3750);
eq('PPE Ex5 2026', S.syd(900000, 20000, 10, 1), 160000); eq('PPE Ex5 2027', S.syd(900000, 20000, 10, 2), 144000);
eq('PPE Ex5 2028', S.syd(900000 - 304000, 45000, 4, 1), 220400);
eq('PPE Ex6 2034', S.revisedSL(60000 + 10000 - 48000, 1000, 4), 5250); eq('PPE Ex6 repairs 2033', 150 + 520, 670);
eq('PPE Ex7 i loss', S.gainLoss(24000, 64000, 36000), -4000); eq('PPE Ex7 ii gain', S.gainLoss(24000, 64000, 36000 + 12000 * 9 / 12), 5000);
// ---------- PP&E homework (S39) ----------
eq('HW1', 75000 + 4000 + 1500 + 2200, 82700);
[[120000, 112500], [280000, 262500], [80000, 75000]].forEach(([mv, c], i) => eq('HW2 asset ' + i, mv / 480000 * 450000, c));
eq('HW3 SL', S.sl(68000, 5000, 5), 12600); eq('HW3 SYD 25', S.syd(68000, 5000, 5, 1), 21000); eq('HW3 SYD 26', S.syd(68000, 5000, 5, 2), 16800);
const d3 = S.ddbSchedule(68000, 5000, 5, 2); eq('HW3 DDB 25', d3[0].exp, 27200); eq('HW3 DDB 26', d3[1].exp, 16320); eq('HW3 DDB BV 26', d3[1].bv, 24480);
eq('HW3 UOP 25', S.uopRate(68000, 5000, 75000) * 20000, 16800); eq('HW3 UOP 26', S.uopRate(68000, 5000, 75000) * 15000, 12600);
eq('HW4a', S.gainLoss(8000, 25000, 20000), 3000);
const d4 = S.ddbSchedule(40000, 2000, 4, 3); eq('HW4b 2025 dep', d4[2].exp * 5 / 12, 2083.33, 0.01); eq('HW4b gain', S.gainLoss(10000, 40000, d4[0].exp + d4[1].exp + d4[2].exp * 5 / 12), 2083.33, 0.01);
eq('HW5 land', 90000 / 400000 * 360000 + 3000 + 2500, 86500); eq('HW5 equip dep', S.sl(49000, 0, 6) * 9 / 12, 6125); eq('HW5 bldg dep', S.sl(249000, 15000, 20) * 9 / 12, 8775); eq('HW5 bldg BV 27', 249000 - 8775 - S.sl(249000, 15000, 20), 228525);
eq('HW6 SL', S.sl(109000, 13000, 5), 19200); eq('HW6 SYD 3 yrs', [1, 2, 3].reduce((t, y) => t + S.syd(109000, 13000, 5, y), 0), 76800);
eq('HW7 2026', S.syd(120000 - 20000 - 18000, 10000, 5, 1), 24000);
eq('HW8 SL 2026', S.sl(6100, 400, 3) * 6 / 12, 950); eq('HW8 UOP 26', S.uopRate(6100, 400, 40000) * 8000, 1140); eq('HW8 UOP 27', S.uopRate(6100, 400, 40000) * 18000, 2565); eq('HW8 loss', S.gainLoss(2600, 6100, 2850), -650);
eq('HW9 2024', S.uopRate(85000, 0, 150000) * 45000, 25500); eq('HW9 2025', (85000 + 22000 - 25500) / (285000 - 45000) * 60000, 20375);
eq('HW10 DDB 26', S.ddbSchedule(48000, 3000, 5, 2)[1].exp, 11520); eq('HW10 gain', S.gainLoss(34000, 48000, 18000), 4000);
eq('HW11 dep 2025', S.revisedSL(322000 + 60000, 8000, 27), 13851.85, 0.01); eq('HW11 gain', S.gainLoss(392000, 424000, 42000 + 13852 + 3463), 27315);

// ---------- Debt lecture problems (S40) ----------
let t = S.amortize(40000, 5200, 10, 6, 3, 0); eq('DF Ex1 bal', t[2].bal, 29912);
t = S.amortize(240000, 4640, 6, 1, 4, 0); eq('DF Ex2 int1', t[0].int, 1200); eq('DF Ex2 prin1', t[0].prin, 3440); eq('DF Ex2 bal 12/31', t[3].bal, 226137);
eq('DF Ex2 financing', t.reduce((s, x) => s + x.prin, 0), 13863); eq('DF Ex2 operating', t.reduce((s, x) => s + x.int, 0), 4697);
const pv3 = rd(S.tvmAnnuity(10000, 'PVA', 10, 4)); eq('DF Ex3 PV', pv3, 31700); eq('DF Ex3 amort (returned)', pv3 / 4, 7925); eq('DF Ex3 amort (transfer)', pv3 / 5, 6340);
const L3 = S.leaseTable(pv3, 10000, 10, 4); [[3170, 24870], [2487, 17357], [1736, 9093], [907, 0]].forEach(([i, b], k) => { eq('DF Ex3 int ' + (k + 1), L3[k].int, i); eq('DF Ex3 bal ' + (k + 1), L3[k].bal, b); });
// ---------- Debt homework (S52) ----------
t = S.amortize(50000, 1112, 12, 1, 6, 2); eq('HW1 bal', t[5].bal, 46234.97, 0.011); eq('HW1 int1', t[0].int, 500);
const pv2 = rd(S.tvmAnnuity(60000, 'PVA', 9, 7)); eq('HW2 PV', pv2, 301980); t = S.amortize(pv2, 60000, 9, 12, 3, 2); eq('HW2 bal 27', t[1].bal, 233382.44, 0.011); eq('HW2 current', t[2].prin, 38995.58, 0.011); eq('HW2 amort', pv2 / 7, 43140);
eq('HW3 D/E', 230000 / 150000, 1.533, 0.001); eq('HW3 TIE', S.tie(7700, 3300, 23000), 1.478, 0.001);
const pv4 = rd(S.tvmAnnuity(5000, 'PVA', 15, 5)); eq('HW4 PV', pv4, 16760); eq('HW4 int', pv4 * 0.15, 2514); eq('HW4 DDB amort', pv4 * 2 / 8, 4190);
t = S.amortize(200000, 2200, 12, 1, 2, 2); eq('HW5 Nov int', t[0].int, 2000); eq('HW5 Dec int', t[1].int, 1998);
const pv6 = rd(S.tvmAnnuity(20000, 'PVA', 10, 5)); eq('HW6 PV', pv6, 75800); t = S.amortize(pv6, 20000, 10, 12, 5, 2); eq('HW6 current 12/31/23', t[3].prin, 16531.02, 0.011); eq('HW6 unforced error', t[4].bal, -25.34, 0.011);
t = S.amortize(100000, 16100, 12, 6, 6, 2); eq('HW7 bal 12/31/28', t[3].bal, 55816.38, 0.011); eq('HW7 current', t[4].prin + t[5].prin, 26267.10, 0.011);

// ---------- Equity lecture problems (S53) ----------
eq('EF Ex1 PIC-C', 5000 * (14 - 10), 20000); eq('EF Ex1 PIC-P', 3000 * (112 - 100), 36000);
eq('EF Ex2 PIC-T', 2500 * (22 - 20), 5000); let sp = S.reissueBelow(3000 * (20 - 16), 5000); eq('EF Ex2 Oct4 PIC', sp.pic, 5000); eq('EF Ex2 Oct4 RE', sp.re, 7000);
sp = S.reissueBelow(3000 * (20 - 19), 5000); eq('EF Ex2 alt PIC', sp.pic, 3000); eq('EF Ex2 alt RE', sp.re, 0);
eq('EF Ex3', S.prefDividend(100, 8, 5000) + (200000 - 2000) * 2.5, 535000);
const ex4 = S.cumulative(S.prefDividend(10, 10, 4000), [12200, 7000, 2000, 0, 4000, 7000, 15000, 3000], 0, true);
[[4000, 8200, 0], [4000, 3000, 0], [2000, 0, 2000], [0, 0, 6000], [4000, 0, 6000], [7000, 0, 3000], [7000, 8000, 0], [3000, 0, 1000]].forEach(([p, c, a], k) => { eq(`EF Ex4 ${2027 + k} pref`, ex4[k].pref, p); eq(`EF Ex4 ${2027 + k} common`, ex4[k].common, c); eq(`EF Ex4 ${2027 + k} arrears`, ex4[k].arrears, a); });
eq('EF Ex5 pref', 8000 * 60, 480000); eq('EF Ex5 avg', (558000 + 806000) / 62000, 22); eq('EF Ex5 PIC-P', 8000 * (72 - 60), 96000); eq('EF Ex5 TS cost', 48750 / 3250, 15);
eq('EF Ex5 common div', (100000 + 82000 - 125000) - S.prefDividend(60, 7, 8000), 23400);
eq('Sci-Leasing arrears', S.cumulative(35000, [1e9], 70000, true)[0].pref, 105000);
// ---------- Equity homework (S71) ----------
eq('HW1 total SE', 50000 + 75000 + 90000 - 3000, 212000);
const h2 = S.cumulative(36000, [60000, 20000, 60000], 0, true); eq('HW2 2025 pref', h2[2].pref, 52000); eq('HW2 2025 common', h2[2].common, 8000);
eq('HW3d RE', S.reissueBelow(2000 * (20 - 18.5), 0).re, 3000); eq('HW3f', S.prefDividend(20, 8, 8000) + (70000 - 5000 + 2000 + 1000) * 2, 148800);
sp = S.reissueBelow(750 * (28 - 21), 3200); eq('HW4 Oct PIC', sp.pic, 3200); eq('HW4 Oct RE', sp.re, 2050);
eq('HW5 avg pref', 126000 / 4000, 31.5, 0.001); eq('HW5 avg common', 630000 / 7000, 90, 0.001); eq('HW5 TS cost', 3200 / 100, 32);
eq('HW6 ROE (key 25.94%; recomputed 25.93%)', S.roe(125000, 432000, 532000) * 100, 25.94, 0.011); eq('HW6 EPS', S.eps(125000, 7000, 9000), 13.11, 0.005);
const h7a = S.cumulative(16000, [10000, 80000], 0, false), h7b = S.cumulative(16000, [10000, 80000], 0, true), h7c = S.cumulative(16000, [10000, 80000], 32000, true);
eq('HW7a 2026 common', h7a[1].common, 64000); eq('HW7b 2026 common', h7b[1].common, 58000); eq('HW7c 2026 pref', h7c[1].pref, 54000); eq('HW7c 2026 common', h7c[1].common, 26000);
let pic = 0; pic += 10 * (130 - 112); sp = S.reissueBelow(10 * (112 - 98), pic); eq('HW8e PIC', sp.pic, 140); pic -= sp.pic; sp = S.reissueBelow(10 * (112 - 105), pic); eq('HW8f PIC', sp.pic, 40); eq('HW8f RE', sp.re, 30);
eq('HW9 total SE', 2000 + 86000 + 750 + 97750 + 9000 + 5250 - 15000, 185750); eq('HW9 NI', 5250 - 4500 + 30000, 30750);

console.log(`${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
