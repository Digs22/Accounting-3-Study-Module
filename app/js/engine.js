/* ACCTMIS 2200 Exam 3 — problem engine (TVM, PP&E, Debt Financing, Equity Financing).
   Pure solvers (checked against the course's worked answers in tests/verify.js) + seeded generators
   (each checked by an independent re-computation in tests/checkers.test.js).
   Prof. Smith's conventions: always use the posted 3-decimal factor table (never the exact formula); annuity due =
   ordinary factor x (1 + periodic rate); DDB ignores residual but stops at it; partial years = months/12 (never UOP);
   change in estimate is prospective over the remaining life; amortization-table interest = balance x annual rate x
   months/12; lease residual = 0, life = lease term if returned / economic life if ownership transfers, last row forced
   to zero; treasury stock at cost, reissue shortfall from PIC-treasury only down to zero, then retained earnings;
   dividends only on outstanding shares. No bonds, stock dividends or splits (not in the course materials). */
(function (root) {
  'use strict';

  // ---------- helpers ----------
  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const R = {
    int: (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1)),
    step: (r, lo, hi, s) => s * (Math.floor(lo / s) + Math.floor(r() * (Math.floor(hi / s) - Math.floor(lo / s) + 1))),
    pick: (r, arr) => arr[Math.floor(r() * arr.length)],
    shuffle: (r, arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
    chance: (r, p) => r() < p,
  };
  const round2 = (x) => Math.round(x * 100) / 100;
  const rd = (x) => Math.round(x + 1e-9); // whole dollars (half up)
  function money(n, opts) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    const neg = n < 0, v = Math.abs(n);
    const cents = !Number.isInteger(Math.round(v * 100) / 100) || (opts && opts.cents);
    const s = v.toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 });
    return (neg ? '−$' : '$') + s;
  }
  const num = (n, d) => Number(n).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d === undefined ? 2 : d });
  const pctS = (p) => (Number.isInteger(p) ? p : num(p, 1)) + '%';
  const fx = (v) => v.toFixed(3); // factors are always shown to 3 decimals, as in the posted table
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const CO = ['Buckeye Supply', 'Olentangy Outfitters', 'Scioto Tools', 'Hilltop Hardware', 'Mirror Lake Media', 'Lane Avenue Lighting', 'Short North Goods', 'Polaris Parts', 'Easton Electric', 'German Village Bakery', 'Clintonville Cycles', 'Grandview Glassworks', 'Worthington Woodworks', 'Gahanna Grain Co.', 'Dublin Dental Supply', 'Hilliard Haulers'];
  const co = (r) => R.pick(r, CO);
  const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

  // Posted factor table (Carmen file 90117556, S14) exactly as printed: rates %, then rows n -> factors.
  const TABLE_RATES = [0.5, 3, 5, 6, 8, 9, 10, 12, 15, 20];
  const TABLE = {
    FV: { 3: [1.015, 1.092, 1.157, 1.191, 1.259, 1.295, 1.331, 1.404, 1.52, 1.728], 4: [1.02, 1.125, 1.215, 1.263, 1.36, 1.411, 1.464, 1.573, 1.749, 2.073], 5: [1.025, 1.159, 1.278, 1.338, 1.469, 1.538, 1.61, 1.762, 2.011, 2.488], 6: [1.03, 1.194, 1.34, 1.418, 1.586, 1.677, 1.771, 1.973, 2.313, 2.986], 7: [1.035, 1.229, 1.407, 1.503, 1.713, 1.828, 1.948, 2.21, 2.66, 3.583], 8: [1.04, 1.266, 1.478, 1.594, 1.851, 1.992, 2.144, 2.476, 3.059, 4.299], 9: [1.045, 1.304, 1.551, 1.689, 1.999, 2.171, 2.357, 2.773, 3.517, 5.159], 10: [1.051, 1.343, 1.629, 1.79, 2.159, 2.367, 2.594, 3.105, 4.045, 6.191], 12: [1.061, 1.425, 1.795, 2.012, 2.518, 2.812, 3.138, 3.896, 5.35, 8.916], 15: [1.077, 1.558, 2.078, 2.396, 3.172, 3.642, 4.177, 5.473, 8.137, 15.407], 16: [1.083, 1.604, 2.182, 2.54, 3.425, 3.97, 4.595, 6.13, 9.357, 18.488], 17: [1.088, 1.652, 2.292, 2.692, 3.7, 4.327, 5.054, 6.866, 10.761, 22.186], 18: [1.093, 1.702, 2.406, 2.854, 3.996, 4.717, 5.559, 7.69, 12.375, 26.623], 19: [1.099, 1.753, 2.527, 3.025, 4.315, 5.141, 6.115, 8.612, 14.231, 31.948], 20: [1.104, 1.806, 2.653, 3.207, 4.661, 5.604, 6.727, 9.646, 16.366, 38.337], 21: [1.11, 1.86, 2.786, 3.399, 5.033, 6.108, 7.4, 10.803, 18.821, 46.005], 22: [1.116, 1.916, 2.925, 3.603, 5.436, 6.658, 8.14, 12.1, 21.644, 55.206], 23: [1.121, 1.974, 3.071, 3.819, 5.871, 7.257, 8.954, 13.552, 24.891, 66.247], 24: [1.127, 2.033, 3.225, 4.048, 6.341, 7.911, 9.849, 15.178, 28.625, 79.496], 25: [1.132, 2.094, 3.386, 4.291, 6.848, 8.623, 10.834, 17.0, 32.919, 95.396], 60: [1.348, 5.891, 18.679, 32.987, 101.257, 176.031, 304.482, 897.597, 4383.99, 56347.5] },
    PV: { 3: [0.985, 0.915, 0.863, 0.84, 0.793, 0.772, 0.751, 0.712, 0.657, 0.578], 4: [0.98, 0.888, 0.822, 0.792, 0.735, 0.708, 0.683, 0.635, 0.571, 0.482], 5: [0.975, 0.862, 0.783, 0.747, 0.68, 0.649, 0.621, 0.567, 0.497, 0.401], 6: [0.97, 0.838, 0.746, 0.705, 0.631, 0.596, 0.564, 0.507, 0.432, 0.334], 7: [0.965, 0.813, 0.71, 0.665, 0.583, 0.547, 0.513, 0.452, 0.375, 0.279], 8: [0.96, 0.789, 0.676, 0.627, 0.54, 0.501, 0.466, 0.403, 0.326, 0.232], 9: [0.956, 0.766, 0.644, 0.592, 0.5, 0.46, 0.424, 0.36, 0.284, 0.193], 10: [0.951, 0.744, 0.613, 0.558, 0.463, 0.422, 0.385, 0.322, 0.247, 0.161], 12: [0.941, 0.701, 0.556, 0.497, 0.397, 0.356, 0.318, 0.257, 0.186, 0.112], 15: [0.927, 0.641, 0.481, 0.417, 0.315, 0.274, 0.239, 0.183, 0.122, 0.064], 16: [0.923, 0.623, 0.458, 0.393, 0.291, 0.251, 0.217, 0.163, 0.106, 0.054], 17: [0.918, 0.605, 0.436, 0.371, 0.27, 0.231, 0.197, 0.145, 0.092, 0.045], 18: [0.914, 0.587, 0.415, 0.35, 0.25, 0.212, 0.179, 0.13, 0.08, 0.037], 19: [0.909, 0.57, 0.395, 0.33, 0.231, 0.194, 0.163, 0.116, 0.07, 0.031], 20: [0.905, 0.553, 0.376, 0.311, 0.214, 0.178, 0.148, 0.103, 0.061, 0.026], 21: [0.9, 0.537, 0.358, 0.294, 0.198, 0.163, 0.135, 0.092, 0.053, 0.021], 22: [0.896, 0.522, 0.341, 0.277, 0.183, 0.15, 0.122, 0.082, 0.046, 0.018], 23: [0.891, 0.507, 0.325, 0.261, 0.17, 0.137, 0.111, 0.073, 0.04, 0.015], 24: [0.887, 0.492, 0.31, 0.247, 0.157, 0.126, 0.101, 0.065, 0.034, 0.012], 25: [0.882, 0.478, 0.295, 0.233, 0.146, 0.116, 0.092, 0.058, 0.03, 0.01], 60: [0.741, 0.169, 0.053, 0.03, 0.009, 0.005, 0.003, 0.001, 0.001, 0.001] },
    FVA: { 3: [3.015, 3.09, 3.152, 3.183, 3.246, 3.278, 3.31, 3.374, 3.472, 3.64], 4: [4.03, 4.183, 4.31, 4.374, 4.506, 4.573, 4.641, 4.779, 4.993, 5.368], 5: [5.05, 5.309, 5.525, 5.637, 5.867, 5.985, 6.105, 6.353, 6.742, 7.441], 6: [6.075, 6.468, 6.801, 6.975, 7.336, 7.523, 7.715, 8.115, 8.753, 9.929], 7: [7.105, 7.662, 8.142, 8.393, 8.925, 9.2, 9.487, 10.089, 11.066, 12.915], 8: [8.14, 8.892, 9.549, 9.897, 10.636, 11.028, 11.435, 12.299, 13.726, 16.499], 9: [9.1821, 10.159, 11.026, 11.491, 12.487, 13.021, 13.579, 14.775, 16.785, 20.798], 10: [10.228, 11.464, 12.58, 13.18, 14.486, 15.193, 15.937, 17.549, 20.303, 25.958], 12: [12.335, 14.192, 15.917, 16.87, 18.977, 20.14, 21.384, 24.133, 29.001, 39.58], 15: [15.536, 18.599, 21.578, 23.276, 27.152, 29.36, 31.772, 37.28, 47.58, 72.035], 16: [16.614, 20.156, 23.657, 25.672, 30.324, 33.003, 35.949, 42.753, 55.717, 87.442], 17: [17.697, 21.761, 25.84, 28.218, 33.75, 36.973, 40.544, 48.883, 65.075, 105.931], 18: [18.785, 23.414, 28.15, 30.905, 37.45, 41.301, 45.599, 55.749, 75.836, 128.117], 19: [19.879, 25.116, 30.539, 33.759, 41.446, 46.018, 51.159, 63.439, 88.211, 154.74], 20: [20.979, 26.87, 33.065, 36.785, 45.762, 51.16, 57.275, 72.052, 102.444, 186.688], 21: [22.084, 28.676, 35.719, 39.992, 50.422, 56.764, 64.002, 81.698, 118.81, 225.026], 22: [23.194, 30.536, 38.505, 43.392, 55.456, 62.873, 71.402, 92.502, 137.632, 271.031], 23: [24.31, 32.452, 41.43, 46.995, 60.893, 69.531, 79.543, 104.603, 159.276, 326.237], 24: [25.432, 34.426, 44.502, 50.815, 66.764, 76.789, 88.497, 118.155, 184.168, 392.484], 25: [26.559, 36.459, 47.727, 54.864, 73.105, 84.7, 98.347, 133.334, 212.793, 471.981], 60: [69.77, 163.053, 353.584, 533.128, 1253.21, 1944.79, 3034.82, 7471.64, 29219.9, 281732.0] },
    PVA: { 3: [2.97, 2.828, 2.723, 2.673, 2.577, 2.531, 2.487, 2.402, 2.283, 2.106], 4: [3.95, 3.717, 3.546, 3.465, 3.312, 3.239, 3.17, 3.037, 2.855, 2.588], 5: [4.925, 4.579, 4.329, 4.212, 3.992, 3.889, 3.79, 3.604, 3.352, 2.99], 6: [5.896, 5.417, 5.076, 4.917, 4.623, 4.485, 4.355, 4.111, 3.784, 3.325], 7: [6.862, 6.23, 5.786, 5.582, 5.206, 5.033, 4.868, 4.563, 4.16, 3.604], 8: [7.823, 7.019, 6.463, 6.209, 5.746, 5.534, 5.334, 4.967, 4.487, 3.837], 9: [8.779, 7.786, 7.108, 6.801, 6.247, 5.995, 5.759, 5.328, 4.771, 4.031], 10: [9.73, 8.53, 7.721, 7.36, 6.71, 6.417, 6.145, 5.65, 5.018, 4.193], 12: [11.618, 9.954, 8.863, 8.383, 7.536, 7.16, 6.813, 6.194, 5.42, 4.4], 15: [14.416, 11.937, 10.379, 9.712, 8.559, 8.06, 7.606, 6.81, 5.847, 4.675], 16: [15.339, 12.561, 10.836, 10.105, 8.851, 8.312, 7.823, 6.974, 5.954, 4.729], 17: [16.258, 13.166, 11.274, 10.477, 9.121, 8.543, 8.021, 7.119, 6.047, 4.774], 18: [17.172, 13.753, 11.689, 10.827, 9.371, 8.755, 8.201, 7.249, 6.128, 4.812], 19: [18.082, 14.323, 12.085, 11.158, 9.603, 8.95, 8.364, 7.365, 6.198, 4.843], 20: [18.987, 14.877, 12.46, 11.469, 9.818, 9.128, 8.5, 7.469, 6.259, 4.869], 21: [19.888, 15.415, 12.821, 11.764, 10.016, 9.292, 8.648, 7.562, 6.312, 4.891], 22: [20.784, 15.936, 13.163, 12.041, 10.2, 9.442, 8.771, 7.644, 6.358, 4.909], 23: [21.675, 16.443, 13.488, 12.303, 10.371, 9.58, 8.883, 7.718, 6.398, 4.924], 24: [22.562, 16.935, 13.798, 12.55, 10.528, 9.706, 8.984, 7.784, 6.433, 4.937], 25: [23.445, 17.413, 14.093, 12.783, 10.674, 9.822, 9.077, 7.843, 6.464, 4.947], 60: [51.725, 27.675, 18.929, 16.161, 12.376, 11.048, 9.967, 8.324, 6.665, 4.999] },
  };
  // factor(kind, ratePct, n) — returns the printed factor, or null if the cell is not in the table
  function factor(kind, rate, n) { const row = TABLE[kind][n], j = TABLE_RATES.indexOf(rate); return row && j >= 0 ? row[j] : null; }
  const TABLE_N = Object.keys(TABLE.FV).map(Number);
  const COMP = { 1: 'annually', 2: 'semi-annually', 4: 'quarterly', 12: 'monthly' };
  const PER = { 1: 'year', 2: 'six months', 4: 'quarter', 12: 'month' };
  // every (annual rate, compounds/yr, years) combination whose periodic rate and periods are in the printed table
  const TERMS = [];
  [1, 2, 4, 12].forEach(k => [3, 5, 6, 8, 9, 10, 12, 15, 16, 18, 20].forEach(Ra => {
    const i = Ra / k; if (TABLE_RATES.indexOf(i) < 0) return;
    for (let y = 1; y <= 25; y++) { const n = y * k; if (TABLE_N.indexOf(n) >= 0 && n !== 60) TERMS.push({ Ra, k, y, i, n }); }
  }));
  function pickTerm(r, ks, filt) { const pool = TERMS.filter(t => ks.indexOf(t.k) >= 0 && (!filt || filt(t))); return R.pick(r, pool); }

  // ---------- mistake taxonomy (diagnosis + mistake notebook) ----------
  const MISTAKES = {
    'tvm-wrong-table': { label: 'Used the wrong factor table', type: 'concept', fix: 'Ask two questions first: lump sum or annuity? Future value (how much later) or present value (how much today)? Then pick that one table.' },
    'tvm-no-period-adjust': { label: 'Did not adjust i and n for compounding', type: 'formula', fix: 'When compounding is not annual: i = annual rate ÷ compounds per year and n = years × compounds per year — in every TVM case (TVM M1 [07:06]).' },
    'tvm-partial-adjust': { label: 'Adjusted only the rate or only the periods', type: 'formula', fix: 'Both change: divide the rate AND multiply the years by the compounds per year.' },
    'tvm-simple-interest': { label: 'Used simple interest instead of compound interest', type: 'concept', fix: 'Time value of money = compound interest: use the table factor, not P × R × T.' },
    'tvm-interest-vs-value': { label: 'Gave the future/present value instead of the interest (or the reverse)', type: 'wording', fix: 'Interest earned = future value − amount invested (lump sum) or total payments − present value (annuity).' },
    'tvm-forgot-due': { label: 'Treated an annuity due as an ordinary annuity', type: 'overlooked', fix: 'Payments at the BEGINNING of each period (or "first payment today") = annuity due: multiply the ordinary factor by (1 + i).' },
    'tvm-due-annual-rate': { label: 'Multiplied by (1 + annual rate) instead of (1 + periodic rate)', type: 'formula', fix: 'The (1 + i) uses the same periodic rate you used to find the factor (annual rate ÷ compounds per year), not the annual rate (TVM M3 [11:32]).' },
    'tvm-due-on-ordinary': { label: 'Multiplied an ordinary annuity by (1 + i)', type: 'concept', fix: 'End-of-period payments are an ordinary annuity — use the table factor as is.' },
    'tvm-summed-payments': { label: 'Added the payments together before using a factor', type: 'formula', fix: '"The payment is the amount of each individual payment — do not add the payments together" (TVM M3 [03:26]).' },
    'tvm-undiscounted': { label: 'Ignored the time value of money (used undiscounted totals)', type: 'concept', fix: 'Dollars at different dates must be brought to the same point — always compare present values (TVM M5 [05:07]).' },
    'tvm-periods-as-years': { label: 'Reported periods as years', type: 'wording', fix: 'The table gives n in compounding periods; divide by the compounds per year to get years.' },
    'tvm-compare-direction': { label: 'Picked the highest present value for a cost (or the lowest for a receipt)', type: 'concept', fix: 'Receiving money: choose the HIGHEST present value. Paying money: choose the LOWEST present value.' },
    'tvm-forgot-down': { label: 'Forgot the down payment', type: 'overlooked', fix: 'Only the amount borrowed (price − down payment) is repaid by the installments.' },
    'tvm-rate-neighbor': { label: 'Picked a neighbouring table cell', type: 'arithmetic', fix: 'Compute the factor to 3 decimals and find the exact match in the row (for the rate) or column (for the periods).' },
    'ppe-capitalized-expense': { label: 'Capitalized a cost incurred after the asset was in use', type: 'concept', fix: 'Only costs to get the asset ready for use are capitalized. Repairs, maintenance and insurance after it is in use are expensed (PPE M1 [04:17]).' },
    'ppe-forgot-get-ready': { label: 'Left a get-ready cost out of the asset', type: 'overlooked', fix: 'Freight, installation, sales tax, assembly, start-up and pre-use repairs are all part of the asset\'s cost.' },
    'ppe-market-not-cost': { label: 'Recorded an asset at market value instead of its share of cost', type: 'concept', fix: 'Lump-sum purchase: cost of asset = (its market value ÷ total market value) × price paid.' },
    'ppe-equal-split': { label: 'Split a lump-sum price equally', type: 'formula', fix: 'Allocate by relative market value, not equally.' },
    'ppe-ignored-residual': { label: 'Ignored the residual value', type: 'formula', fix: 'Straight-line, SYD and units of production all depreciate cost − residual value.' },
    'ppe-syd-fraction': { label: 'Used the wrong SYD fraction', type: 'formula', fix: 'Numerator starts at the life and drops by 1 each year; denominator (sum of the digits) never changes.' },
    'ppe-ddb-residual': { label: 'Subtracted residual value in double-declining balance', type: 'formula', fix: 'DDB = beginning book value × 2/life — residual is NOT subtracted in the calculation (PPE M6 [02:54]).' },
    'ppe-ddb-floor': { label: 'Let DDB book value fall below residual value', type: 'concept', fix: 'Book value must stop at residual: in that year depreciation = beginning book value − residual (PPE M6 [09:53]-[11:59]).' },
    'ppe-ddb-on-cost': { label: 'Applied the DDB rate to cost every year', type: 'formula', fix: 'DDB uses the BEGINNING-of-year BOOK VALUE (cost − accumulated depreciation).' },
    'ppe-uop-partial': { label: 'Applied a partial-year adjustment to units of production', type: 'concept', fix: 'Units of production is based on usage, not time — no months/12 adjustment (PPE M8 [08:21]-[09:48]).' },
    'ppe-partial-year': { label: 'Forgot the partial-year (months/12) adjustment', type: 'overlooked', fix: 'Time-based methods: full-year depreciation × months owned ÷ 12 in the year of purchase or sale.' },
    'ppe-month-count': { label: 'Counted the months wrong', type: 'arithmetic', fix: 'Purchase year: count from the purchase month through December. Sale year: count from January through the month BEFORE the sale month.' },
    'ppe-uop-cumulative': { label: 'Used total units to date instead of this year\'s units', type: 'formula', fix: 'Units-of-production expense = rate × units used THIS year.' },
    'ppe-year-count': { label: 'Counted one year too many or too few', type: 'arithmetic', fix: 'List the years from the purchase date to the date asked and count them.' },
    'debt-no-time-factor': { label: 'Left out the months/12 time factor', type: 'formula', fix: 'Interest for a period = balance × annual rate × months between payments ÷ 12.' },
    'debt-lease-amort-as-liability': { label: 'Reduced the lease liability by the asset amortization', type: 'concept', fix: 'Amortization reduces the LEASED ASSET; the lease LIABILITY falls only by the principal part of each payment.' },
    'debt-lease-forgot-amort': { label: 'Left out amortization of the leased asset', type: 'overlooked', fix: 'A lease adds two expenses each year: interest on the liability and amortization of the asset.' },
    'debt-lease-forgot-interest': { label: 'Left out lease interest expense', type: 'overlooked', fix: 'A lease adds two expenses each year: interest on the liability and amortization of the asset.' },
    'eq-ts-at-par': { label: 'Recorded treasury stock at par value', type: 'concept', fix: 'Treasury stock is recorded at its reacquisition COST, not par (Equity M3 [01:31]).' },
    'ppe-bv-vs-accum': { label: 'Mixed up book value and accumulated depreciation', type: 'concept', fix: 'Book value = cost − accumulated depreciation.' },
    'ppe-exp-vs-bv': { label: 'Gave depreciation expense instead of book value (or the reverse)', type: 'wording', fix: 'Expense is one year; book value is what is left of cost.' },
    'ppe-new-total-life': { label: 'Divided by the new total life instead of the remaining life', type: 'formula', fix: 'Remaining years = new total life − years already depreciated (PPE M9 [05:40]).' },
    'ppe-old-residual': { label: 'Used the old residual value after a change', type: 'overlooked', fix: 'Use the revised residual value from the date of the change.' },
    'ppe-retroactive': { label: 'Kept the old depreciation (or restated the past)', type: 'concept', fix: 'Changes in estimate are prospective: depreciate the remaining book value − new residual over the remaining years.' },
    'ppe-capex-omitted': { label: 'Left the capital expenditure out of book value', type: 'overlooked', fix: 'A capital expenditure is added to the asset\'s cost before revising depreciation (PPE M10 [06:57]).' },
    'ppe-gain-vs-cost': { label: 'Compared the cash received with cost instead of book value', type: 'concept', fix: 'Gain (loss) = cash received − BOOK VALUE (cost − accumulated depreciation to the sale date).' },
    'gain-loss-reversed': { label: 'Reversed a gain and a loss', type: 'sign', fix: 'Cash received above book value = gain; below = loss.' },
    'debt-interest-on-original': { label: 'Computed interest on the original balance every period', type: 'concept', fix: 'Interest = CURRENT balance × rate × months/12; the balance drops after every payment.' },
    'debt-rate-halved-twice': { label: 'Halved the rate twice', type: 'formula', fix: 'Use the stated ANNUAL rate × months/12. Halving the rate and then also multiplying by 6/12 cuts the interest in half twice (Debt M1 [07:47]).' },
    'debt-int-principal-swap': { label: 'Swapped interest and principal', type: 'concept', fix: 'Interest = balance × rate × time; principal reduction = payment − interest.' },
    'debt-off-by-one': { label: 'Stopped one payment early or late', type: 'arithmetic', fix: 'Count the payments made up to the date asked; each row of the table is one payment.' },
    'debt-total-cash-as-financing': { label: 'Classified the whole payment as financing', type: 'concept', fix: 'Only principal repaid is financing; interest paid is operating (Debt M2 [13:26]).' },
    'debt-current-portion': { label: 'Misidentified the current portion', type: 'concept', fix: 'Current portion = the principal reductions due within the next year (the next rows of the amortization table).' },
    'debt-lease-undiscounted': { label: 'Recorded the lease at the undiscounted payments', type: 'concept', fix: 'Leased asset and lease liability = PRESENT VALUE of the lease payments (Debt M3 [02:10]).' },
    'debt-lease-life': { label: 'Used the wrong life for the leased asset', type: 'concept', fix: 'Returned to the lessor → lease term. Ownership transfers → economic life. Residual is always 0.' },
    'debt-lease-last-row': { label: 'Left a rounding balance in the lease table', type: 'formula', fix: 'Last year: principal = remaining balance; interest = payment − principal (forced) (Debt M4 [09:50]).' },
    'debt-de-longterm': { label: 'Used long-term liabilities only in debt-to-equity', type: 'formula', fix: 'Debt-to-equity = TOTAL liabilities ÷ total stockholders\' equity.' },
    'debt-tie-numerator': { label: 'Used the wrong numerator in times interest earned', type: 'formula', fix: 'TIE = (net income + income tax expense + interest expense) ÷ interest expense.' },
    'ratio-inverted': { label: 'Inverted a ratio', type: 'formula', fix: 'Check which number goes on top in the definition.' },
    'used-ending-not-average': { label: 'Used one year-end balance instead of the average', type: 'formula', fix: 'Average equity = (beginning-of-year equity + end-of-year equity) ÷ 2.' },
    'eq-stock-at-proceeds': { label: 'Recorded the stock account at the full proceeds', type: 'concept', fix: 'Stock account = shares × PAR; the excess goes to Paid-in Capital (Equity M1 [05:44]).' },
    'eq-avg-outstanding': { label: 'Used outstanding shares for an average issue price', type: 'formula', fix: 'Average issue price = (stock + paid-in capital of that class) ÷ shares ISSUED.' },
    'eq-avg-par-only': { label: 'Left paid-in capital out of the issue price', type: 'formula', fix: 'Issue price = par (stock account) + excess (paid-in capital).' },
    'eq-ignored-pict': { label: 'Ignored the Paid-in Capital – Treasury balance', type: 'overlooked', fix: 'Below-cost reissue: debit PIC–Treasury first (up to its balance), then Retained Earnings for the rest.' },
    'eq-pict-negative': { label: 'Took Paid-in Capital – Treasury below zero', type: 'concept', fix: 'PIC–Treasury can only be reduced to zero; any remaining shortfall reduces Retained Earnings (Equity M4 [07:13]).' },
    'eq-ts-at-reissue': { label: 'Removed treasury stock at the reissue price', type: 'concept', fix: 'Treasury stock always leaves the books at its reacquisition COST (Equity M4 [02:54]).' },
    'eq-treasury-outstanding': { label: 'Counted treasury shares as outstanding', type: 'concept', fix: 'Treasury shares are issued but NOT outstanding: outstanding = issued − treasury.' },
    'eq-div-on-treasury': { label: 'Paid dividends on (or counted) treasury shares', type: 'concept', fix: 'Dividends and EPS use OUTSTANDING shares only (Equity M5 [07:49]).' },
    'eq-pref-div-formula': { label: 'Computed the preferred dividend wrong', type: 'formula', fix: 'Preferred dividend = par per share × dividend rate × preferred shares outstanding.' },
    'eq-arrears-ignored': { label: 'Ignored dividends in arrears on cumulative preferred', type: 'concept', fix: 'Cumulative preferred gets arrears + this year\'s dividend before common gets anything.' },
    'eq-arrears-noncum': { label: 'Applied arrears to non-cumulative preferred', type: 'concept', fix: 'Non-cumulative preferred only gets this year\'s dividend; unpaid years are lost.' },
    'eq-re-rollforward': { label: 'Used the retained-earnings roll-forward wrong', type: 'formula', fix: 'Ending RE = beginning RE + net income − dividends.' },
    'eq-eps-pref': { label: 'Forgot to subtract preferred dividends in EPS', type: 'formula', fix: 'EPS = (net income − preferred dividends) ÷ common shares outstanding.' },
    'eq-treasury-sign': { label: 'Added treasury stock to equity', type: 'sign', fix: 'Treasury stock is contra equity — subtract it.' },
    'arithmetic': { label: 'Close to the answer — possibly an arithmetic or rounding slip', type: 'arithmetic', fix: 'Your answer is near the correct amount, which usually means the method is close. Re-do the computation step by step and check each product and the rounding instruction.' },
    'rearrangement': { label: 'Could not rearrange the formula', type: 'formula', fix: 'Write the formula with the unknown as a letter, plug in everything else, then solve.' },
    'multistep-chain': { label: 'Lost the chain in a multi-step problem', type: 'process', fix: 'List the intermediate amounts you need, compute them in order, and check each against the facts.' },
    'concept': { label: 'Concept confusion', type: 'concept', fix: 'Re-read the rule in the Study Guide section for this topic, then try a fresh variation.' },
    'other': { label: 'Other / unclassified', type: 'other', fix: 'Compare your work with the solution steps one line at a time.' },
  };

  // ---------- pure solvers (reused by generators, checked in tests/verify.js) ----------
  const S = {
    factor,
    tvmLump: (amount, kind, i, n) => amount * factor(kind, i, n),
    tvmAnnuity: (pmt, kind, i, n, due) => pmt * factor(kind, i, n) * (due ? 1 + i / 100 : 1),
    annuityPayment: (pv, kind, i, n, due) => pv / (factor(kind, i, n) * (due ? 1 + i / 100 : 1)),
    findN: (kind, i, target) => { const hits = TABLE_N.filter(n => Math.abs(factor(kind, i, n) - target) < 0.0006); return hits.length === 1 ? hits[0] : null; },
    findRate: (kind, n, target) => { const hits = TABLE_RATES.filter(i => Math.abs(factor(kind, i, n) - target) < 0.0006); return hits.length === 1 ? hits[0] : null; },
    sl: (cost, res, life) => (cost - res) / life,
    syd: (cost, res, life, year) => (cost - res) * (life - year + 1) / (life * (life + 1) / 2),
    ddbSchedule: (cost, res, life, years, firstMonths) => { // [{exp, bv}] for years 1..years; first year may be partial
      const out = []; let bv = cost;
      for (let y = 1; y <= years; y++) { let d = bv * 2 / life * (y === 1 && firstMonths ? firstMonths / 12 : 1); if (bv - d < res) d = Math.max(0, bv - res); bv -= d; out.push({ exp: d, bv }); }
      return out;
    },
    uopRate: (cost, res, units) => (cost - res) / units,
    revisedSL: (bv, newRes, remaining) => (bv - newRes) / remaining,
    gainLoss: (cash, cost, accum) => cash - (cost - accum),
    amortize: (bal, pmt, rate, months, payments, roundTo) => { // rows {int, prin, bal}; roundTo: 0 (dollars) or 2 (cents)
      const rows = [], f = Math.pow(10, roundTo);
      for (let k = 0; k < payments; k++) { const int = Math.round(bal * rate / 100 * months / 12 * f + 1e-9) / f, prin = Math.round((pmt - int) * f) / f; bal = Math.round((bal - prin) * f) / f; rows.push({ int, prin, bal }); }
      return rows;
    },
    leaseTable: (pv, pmt, rate, n) => { // annual, whole dollars, last row forced to zero
      const rows = []; let bal = pv;
      for (let k = 1; k <= n; k++) { let int = rd(bal * rate / 100), prin = pmt - int; if (k === n) { prin = bal; int = pmt - bal; } bal = bal - prin; rows.push({ int, prin, bal }); }
      return rows;
    },
    prefDividend: (par, ratePct, shares) => par * ratePct / 100 * shares,
    cumulative: (annual, avail, arrears, cumulative) => { // [{pref, common, arrears}]
      let arr = arrears || 0; return avail.map(a => { const owed = annual + (cumulative === false ? 0 : arr), p = Math.min(a, owed); arr = cumulative === false ? 0 : owed - p; return { pref: p, common: a - p, arrears: arr }; });
    },
    reissueBelow: (shortfall, picT) => { const fromPic = Math.min(shortfall, Math.max(0, picT)); return { pic: fromPic, re: shortfall - fromPic }; },
    roe: (ni, beg, end) => ni / ((beg + end) / 2),
    eps: (ni, prefDiv, shares) => (ni - prefDiv) / shares,
    tie: (ni, tax, int) => (ni + tax + int) / int,
  };

  // ---------- question builder ----------
  function Q(o) { // normalize + metadata
    o.type = o.type || 'num'; o.fmt = o.fmt || 'money';
    if (o.type === 'num' && o.tol === undefined) o.tol = (o.fmt === 'money' || o.fmt === 'gl') ? Math.max(1, Math.abs(o.answer) * 0.0005) : o.fmt === 'pershare' ? 0.011 : o.fmt === 'pct' ? 0.06 : o.fmt === 'ratio' ? 0.011 : o.fmt === 'years' ? 0.01 : 0.5;
    o.distractors = (o.distractors || []).filter(d => d && typeof d.v === 'number' && isFinite(d.v) && Math.abs(d.v - o.answer) > Math.max(o.tol || 0.5, gapFor(o)) && !((o.fmt === 'money' || o.fmt === 'pershare') && o.answer >= 0 && d.v < 0) && !((o.fmt === 'money' || o.fmt === 'pershare') && o.answer > 0 && d.v === 0 && !d.zeroOk));
    o.method = o.method || ''; o.assumptions = o.assumptions || []; o.rounding = o.rounding || 'Whole dollars.';
    o.validation = 'Solver matches the course examples (tests/verify.js); every generated version re-computed by an independent checker (tests/checkers.test.js).';
    return o;
  }
  function gapFor(q) { const a = Math.abs(q.answer || 0); return q.fmt === 'money' || q.fmt === 'gl' ? Math.max(2, 2 * (q.tol || 1), a * 0.004) : q.fmt === 'pershare' ? Math.max(0.05, a * 0.004) : q.fmt === 'pct' ? 0.25 : q.fmt === 'ratio' ? 0.05 : q.fmt === 'years' ? 0.5 : q.fmt === 'shares' ? 1 : 0.1; }
  const fmtVal = (v, fmt) => fmt === 'money' ? money(Math.round(v * 100) / 100) : fmt === 'gl' ? (Math.abs(v) < 0.005 ? 'No gain or loss' : (v > 0 ? 'Gain of ' : 'Loss of ') + money(Math.abs(Math.round(v * 100) / 100))) : fmt === 'pershare' ? money(round2(v), { cents: true }) + ' per share' : fmt === 'pct' ? num(v, 2) + '%' : fmt === 'ratio' ? num(v, 2) : fmt === 'years' ? num(v, 2).replace(/\.00$/, '') + (Math.abs(v - 1) < 1e-9 ? ' year' : ' years') : fmt === 'shares' ? num(v, 0) + ' shares' : fmt === 'periods' ? num(v, 0) : num(v, 2);
  const tbl = (head, rows) => '<table class="qt"><thead><tr>' + head.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map(c => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
  const tacct = (name, left, right) => root.TACCT ? root.TACCT.fromRows(name, left, right) : ''; // shared component (js/taccount.js)
  // D(value, tag, why): a distractor. `why` (optional) explains, with THIS question's numbers, how a student reaches that value.
  // The tag's MISTAKES[tag].fix is generic and never contains example numbers; question-specific text belongs in `why`.
  const D = (v, tag, why) => why ? { v, tag, why } : { v, tag };
  const TABLE_RULE = 'Use the posted table factor (3 decimals), as the professor requires on quizzes and exams (TVM M1 [11:00]).';

  const G = {}; // generators: G[skill] = function(r, level) → question

  // =================== TIME VALUE OF MONEY ===================
  const termText = (t) => `${pctS(t.Ra)} interest compounded ${COMP[t.k]}`;
  const adjText = (t) => t.k === 1 ? `Annual compounding: i = ${pctS(t.i)}, n = ${t.n}.` : `Compounded ${COMP[t.k]}: i = ${pctS(t.Ra)} ÷ ${t.k} = ${pctS(t.i)}; n = ${t.y} × ${t.k} = ${t.n} periods.`;

  G.tvm_lump = function (r, level) {
    const c = co(r), t = pickTerm(r, level === 1 ? [1] : level === 2 ? [2, 4] : [2, 4, 12], x => x.y >= 2 && x.y <= 12);
    const dir = R.pick(r, ['FV', 'PV']), ask = level === 1 ? 'value' : R.pick(r, level === 2 ? ['value', 'value', 'interest'] : ['value', 'interest']);
    const amt = dir === 'FV' ? R.step(r, 5000, 80000, 1000) : R.step(r, 10000, 150000, 1000);
    const fac = factor(dir, t.i, t.n), val = rd(amt * fac), answer = ask === 'value' ? val : (dir === 'FV' ? val - amt : amt - val);
    const y0 = R.int(r, 2026, 2031), dated = level === 3 && t.k !== 12;
    const period = dated ? `on January 1, ${y0}; it matures on December 31, ${y0 + t.y - 1}` : `for ${t.y} year${t.y > 1 ? 's' : ''}`;
    const stem = dir === 'FV' ? `${c} invests ${money(amt)} ${dated ? 'in a certificate of deposit ' + period : 'today ' + period} at ${termText(t)}.` : `${c} must pay a ${money(amt)} obligation in ${t.y} year${t.y > 1 ? 's' : ''}. The amount set aside today will earn ${termText(t)}.`;
    const label = ask === 'value' ? (dir === 'FV' ? `How much will the investment be worth at the end of the ${t.y} years?` : `How much must ${c} invest today?`) : (dir === 'FV' ? `How much interest will ${c} earn over the ${t.y} years?` : `How much interest will the amount invested today earn before the obligation is paid?`);
    const other = dir === 'FV' ? 'PV' : 'FV', dist = [];
    const alt = (kind, i, n) => { const f = factor(kind, i, n); return f ? rd(amt * f) : null; };
    const conv = (v) => v === null ? null : ask === 'value' ? v : (dir === 'FV' ? v - amt : amt - v);
    const TN = { FV: 'future value of $1', PV: 'present value of $1' };
    dist.push(D(conv(alt(other, t.i, t.n)), 'tvm-wrong-table', `This matches the ${TN[other]} table. ${dir === 'FV' ? 'You know the amount today and want its value later' : 'You know a future amount and want its value today'} → ${TN[dir]} table (i = ${pctS(t.i)}, n = ${t.n}).`));
    if (t.k > 1) { dist.push(D(conv(alt(dir, t.Ra, t.y)), 'tvm-no-period-adjust', `This matches using ${pctS(t.Ra)} for ${t.y} periods. Compounded ${COMP[t.k]}: i = ${pctS(t.Ra)} ÷ ${t.k} = ${pctS(t.i)} and n = ${t.y} × ${t.k} = ${t.n}.`)); dist.push(D(conv(alt(dir, t.i, t.y)), 'tvm-partial-adjust', `This matches i = ${pctS(t.i)} with n = ${t.y}. You adjusted the rate but not the periods: n = ${t.y} × ${t.k} = ${t.n}.`)); dist.push(D(conv(alt(dir, t.Ra, t.n)), 'tvm-partial-adjust', `This matches n = ${t.n} with i = ${pctS(t.Ra)}. You adjusted the periods but not the rate: i = ${pctS(t.Ra)} ÷ ${t.k} = ${pctS(t.i)}.`)); }
    dist.push(D(conv(rd(dir === 'FV' ? amt * (1 + t.Ra / 100 * t.y) : amt / (1 + t.Ra / 100 * t.y))), 'tvm-simple-interest', `This matches simple interest (${money(amt)} and ${pctS(t.Ra)} × ${t.y} years, no compounding). Use the table factor ${fx(fac)} instead.`));
    if (ask === 'interest') dist.push(D(val, 'tvm-interest-vs-value', `${money(val)} is the ${dir === 'FV' ? 'future' : 'present'} value itself. The question asks for the interest: ${dir === 'FV' ? money(val) + ' − ' + money(amt) : money(amt) + ' − ' + money(val)}.`));
    const sol = [`${dir === 'FV' ? 'We know today\'s amount and want its value in the future → future value of a lump sum.' : 'We know a future amount and want its value today ("today" = present value) → present value of a lump sum.'}`,
      dated ? `Periods: January 1, ${y0} to December 31, ${y0 + t.y - 1} = ${t.y} years. ` + adjText(t) : adjText(t),
      `${dir} factor (i = ${pctS(t.i)}, n = ${t.n}) = ${fx(fac)}. ${TABLE_RULE}`,
      `${dir === 'FV' ? 'Future value' : 'Present value'} = ${money(amt)} × ${fx(fac)} = ${money(val)}.`]
      .concat(ask === 'interest' ? [`Interest earned = ${dir === 'FV' ? money(val) + ' − ' + money(amt) : money(amt) + ' − ' + money(val)} = ${money(answer)}.`] : [])
      .concat([`<b>Answer: ${money(answer)}</b>`]);
    return Q({ skill: 'tvm_lump', obj: ['E3-TVM-OBJ0' + (dir === 'FV' ? 2 : 3)].concat(ask === 'interest' ? ['E3-TVM-OBJ09'] : []), src: dir === 'FV' ? ['S01 Ex1', 'S02', 'S03', 'S12 HW2'] : ['S01 Ex2', 'S04', 'S05', 'S12 HW1'],
      method: `${dir} of a lump sum with the posted table factor${t.k > 1 ? ' after adjusting i and n' : ''}.`, stem, ask: label, answer, solution: sol, distractors: dist,
      hints: ['Lump sum or annuity? Future value or present value?', t.k > 1 ? `Compounded ${COMP[t.k]}: divide the rate and multiply the years by ${t.k}.` : 'Annual compounding: use the rate and years as given.', 'Multiply the amount by the table factor.'],
      assumptions: ['Factors from the posted table (3 decimals).'], rounding: 'Answer rounded to the nearest dollar.', data: { dir, amt, Ra: t.Ra, k: t.k, y: t.y, ask } });
  };

  G.tvm_solve = function (r, level) {
    const c = co(r), mode = level === 1 ? 'n' : R.pick(r, level === 2 ? ['n', 'n', 'rate'] : ['n', 'rate']);
    if (mode === 'n') {
      const t = pickTerm(r, level === 1 ? [1] : [1, 2, 4], x => x.y >= 2 && x.y <= 12), route = R.pick(r, ['PV', 'FV']);
      let pv, fv;
      if (route === 'PV') { fv = R.step(r, 20000, 200000, 1000); pv = fv * factor('PV', t.i, t.n); } else { pv = R.step(r, 10000, 90000, 1000); fv = pv * factor('FV', t.i, t.n); }
      pv = round2(pv); fv = round2(fv);
      const ratio = route === 'PV' ? pv / fv : fv / pv, n = S.findN(route, t.i, ratio);
      if (n !== t.n) return G.tvm_solve(r, level);
      const stem = `${c} deposits ${money(pv)} today in a fund that earns ${termText(t)}. It wants the fund to grow to ${money(fv)}.`;
      const dist = [D(t.n, t.k > 1 ? 'tvm-periods-as-years' : 'other', t.k > 1 ? `${t.n} is the number of ${PER[t.k]} periods from the table. Compounded ${COMP[t.k]}: ${t.n} ÷ ${t.k} = ${t.y} years.` : null), ].concat([t.y + 1, Math.max(1, t.y - 1)].map(y => t.k === 1 ? D(y, 'tvm-rate-neighbor', `The factor ${fx(ratio)} is exactly at n = ${t.n} in the ${pctS(t.i)} column, not n = ${y}.`) : D(y, 'other')));
      if (t.k > 1) { const nWrong = S.findN(route, t.Ra, ratio); if (nWrong) dist.push(D(nWrong, 'tvm-no-period-adjust', `This matches searching the ${pctS(t.Ra)} column. Compounded ${COMP[t.k]}, search the ${pctS(t.i)} column (${pctS(t.Ra)} ÷ ${t.k}) and divide the n you find by ${t.k}.`)); }
      const sol = [`Lump sum; either table works because the lump-sum factors are reciprocals (TVM M2 [09:04]). Use the ${route === 'PV' ? 'present value' : 'future value'} table.`,
        route === 'PV' ? `Present value = Future value × PV factor → PV factor = ${money(pv)} ÷ ${money(fv)} = ${fx(ratio)}.` : `Future value = Present value × FV factor → FV factor = ${money(fv)} ÷ ${money(pv)} = ${fx(ratio)}.`,
        `${t.k > 1 ? `The rate per period is ${pctS(t.Ra)} ÷ ${t.k} = ${pctS(t.i)}. ` : ''}In the ${pctS(t.i)} column, ${fx(ratio)} is at n = ${t.n}.`,
        t.k > 1 ? `n is in ${PER[t.k]} periods: ${t.n} ÷ ${t.k} = ${t.y} years.` : `Annual compounding, so n = ${t.n} years.`, `<b>Answer: ${t.y} years</b>`];
      return Q({ skill: 'tvm_solve', obj: ['E3-TVM-OBJ04'], src: ['S01 Ex3', 'S04 [09:45]-[13:21]', 'S05 p4', 'S12 HW7a'], method: 'Solve the lump-sum formula for the factor, search the rate column for n, convert periods to years.', stem, ask: 'How many years will it take?', answer: t.y, fmt: 'years', solution: sol, distractors: dist, hints: ['Write PV = FV × factor and solve for the factor.', 'Look down the column for the periodic rate.', 'Convert periods back to years.'], data: { mode, route, pv, fv, Ra: t.Ra, k: t.k, y: t.y } });
    }
    const n = R.pick(r, [3, 4, 5, 6, 7, 8, 10]), i = R.pick(r, [3, 5, 6, 8, 9, 10, 12, 15, 20]), fv = R.step(r, 20000, 200000, 1000), pv = round2(fv * factor('PV', i, n));
    if (S.findRate('PV', n, pv / fv) !== i) return G.tvm_solve(r, level);
    const j = TABLE_RATES.indexOf(i), dist = [TABLE_RATES[j - 1], TABLE_RATES[j + 1], i / 2, i * 2].filter(x => x && x > 0.5 && x !== i).map(x => x === i / 2 || x === i * 2 ? D(x, 'other') : D(x, 'tvm-rate-neighbor', `PV factor = ${fx(pv / fv)}; in the n = ${n} row that exact value is in the ${pctS(i)} column, not ${pctS(x)}.`));
    const stem = `${c} invests ${money(pv)} today. With annual compounding the investment will be worth ${money(fv)} in ${n} years.`;
    const sol = ['Lump sum, solve for the rate: PV = FV × PV factor.', `PV factor = ${money(pv)} ÷ ${money(fv)} = ${fx(pv / fv)}.`, `Look across the n = ${n} row of the present value table: ${fx(pv / fv)} is in the ${pctS(i)} column.`, `<b>Answer: ${fmtVal(i, 'pct')}</b>`];
    return Q({ skill: 'tvm_solve', obj: ['E3-TVM-OBJ04'], src: ['S04 [09:45]', 'S13 HW7b (same row-search method)'], method: 'Solve for the factor, search the n row for the rate.', stem, ask: 'What annual interest rate does the investment earn?', answer: i, fmt: 'pct', solution: sol, distractors: dist, hints: ['Solve PV = FV × factor for the factor.', 'Search the row for the number of years.'], data: { mode, pv, fv, n } });
  };

  G.tvm_annuity = function (r, level) {
    const c = co(r), kind = R.pick(r, ['FVA', 'PVA']);
    let t, due;
    if (level === 1) { t = pickTerm(r, [1], x => x.y >= 3 && x.y <= 20); due = false; }
    else if (level === 2) { if (R.chance(r, 0.5)) { t = pickTerm(r, [1], x => x.y >= 3 && x.y <= 20); due = true; } else { t = pickTerm(r, [2, 4], x => x.y >= 2 && x.y <= 10); due = false; } }
    else { t = pickTerm(r, [2, 4], x => x.y >= 2 && x.y <= 10); due = true; }
    const ask = level === 3 && R.chance(r, 0.35) ? 'interest' : 'value';
    const pmt = R.step(r, 500, kind === 'FVA' ? 12000 : 25000, 250), fac = factor(kind, t.i, t.n), val = rd(pmt * fac * (due ? 1 + t.i / 100 : 1));
    const total = pmt * t.n, answer = ask === 'value' ? val : (kind === 'FVA' ? val - total : total - val);
    const when = due ? 'at the beginning of every' : 'at the end of every', per = PER[t.k];
    const stem = kind === 'FVA' ? `${c} will deposit ${money(pmt)} ${when} ${per} for ${t.y} years into an account that earns ${termText(t)}.` : `${c} must make payments of ${money(pmt)} ${when} ${per} for the next ${t.y} years. It wants to invest enough today, at ${termText(t)}, to cover every payment.`;
    const label = ask === 'value' ? (kind === 'FVA' ? `How much will be in the account at the end of the ${t.y} years?` : `How much must ${c} invest today?`) : (kind === 'FVA' ? `How much interest will the account earn over the ${t.y} years?` : 'How much interest will the investment earn while the payments are made?');
    const conv = (v) => v === null ? null : ask === 'value' ? v : (kind === 'FVA' ? v - total : total - v);
    const ff = (k2, i2, n2, d2) => { const f = factor(k2, i2, n2); return f ? rd(pmt * f * (d2 ? 1 + i2 / 100 : 1)) : null; };
    const AN = { FVA: 'future value of an annuity', PVA: 'present value of an annuity' }, oth = kind === 'FVA' ? 'PVA' : 'FVA', dueF = (1 + t.i / 100).toFixed(t.i % 1 ? 3 : 2);
    const dist = [D(conv(ff(oth, t.i, t.n, due)), 'tvm-wrong-table', `This matches the ${AN[oth]} table. ${kind === 'FVA' ? 'The question wants the amount at the END' : 'The question wants the amount TODAY'} → ${AN[kind]} table.`), D(conv(rd(total * factor(kind === 'FVA' ? 'FV' : 'PV', t.i, t.n))), 'tvm-summed-payments', `This matches adding the ${t.n} payments (${money(total)}) and using a lump-sum factor. Use ONE payment, ${money(pmt)}, × the annuity factor ${fx(fac)}.`), D(conv(total), 'tvm-undiscounted', `This uses the plain total of the payments, ${money(pmt)} × ${t.n} = ${money(total)}, with no interest. Use the annuity factor.`)];
    if (due) { dist.push(D(conv(ff(kind, t.i, t.n, false)), 'tvm-forgot-due', `This matches ${money(pmt)} × ${fx(fac)} with no × ${dueF}. Payments at the BEGINNING of each ${per} make this an annuity due.`)); if (t.k > 1) dist.push(D(conv(rd(pmt * fac * (1 + t.Ra / 100))), 'tvm-due-annual-rate', `This matches multiplying by ${(1 + t.Ra / 100).toFixed(2)} (1 + the ${pctS(t.Ra)} annual rate). Use 1 + the periodic rate: ${dueF}.`)); }
    else dist.push(D(conv(ff(kind, t.i, t.n, true)), 'tvm-due-on-ordinary', `This matches multiplying by ${dueF}. Payments at the END of each ${per} are an ordinary annuity, so use the factor ${fx(fac)} as is.`));
    if (t.k > 1) { const f2 = factor(kind, t.Ra, t.y); if (f2) dist.push(D(conv(rd(pmt * t.k * f2 * (due ? 1 + t.Ra / 100 : 1))), 'tvm-no-period-adjust', `This matches treating it as ${t.y} annual payments of ${money(pmt * t.k)} at ${pctS(t.Ra)}. Compounded ${COMP[t.k]}: use ${money(pmt)}, i = ${pctS(t.i)}, n = ${t.n}.`)); }
    if (ask === 'interest') dist.push(D(val, 'tvm-interest-vs-value', `${money(val)} is the ${kind === 'FVA' ? 'future' : 'present'} value itself. Interest = ${kind === 'FVA' ? money(val) + ' − ' + money(total) : money(total) + ' − ' + money(val)}.`));
    const sol = [`A series of equal payments every ${per} = an annuity. Payments ${due ? 'at the beginning of each period → <b>annuity due</b>' : 'at the end of each period → <b>ordinary annuity</b>'}. ${kind === 'FVA' ? 'We want the amount at the end → future value.' : 'We want the amount today → present value.'}`,
      adjText(t), `${kind === 'FVA' ? 'Future value of an annuity' : 'Present value of an annuity'} factor (i = ${pctS(t.i)}, n = ${t.n}) = ${fx(fac)}. ${TABLE_RULE}`,
      due ? `Annuity due: ${money(pmt)} × ${fx(fac)} × ${(1 + t.i / 100).toFixed(t.i % 1 ? 3 : 2)} = ${money(val)} (the (1 + i) uses the same ${pctS(t.i)} periodic rate).` : `${money(pmt)} × ${fx(fac)} = ${money(val)}. (Use ONE payment — never the total of the payments.)`]
      .concat(ask === 'interest' ? [`Total payments = ${money(pmt)} × ${t.n} = ${money(total)}. Interest = ${kind === 'FVA' ? money(val) + ' − ' + money(total) : money(total) + ' − ' + money(val)} = ${money(answer)}.`] : [])
      .concat([`<b>Answer: ${money(answer)}</b>`]);
    return Q({ skill: 'tvm_annuity', obj: [kind === 'FVA' ? 'E3-TVM-OBJ05' : 'E3-TVM-OBJ06'].concat(ask === 'interest' ? ['E3-TVM-OBJ09'] : []), src: kind === 'FVA' ? ['S01 Ex4', 'S06', 'S07', 'S12 HW4'] : ['S01 Ex5', 'S08', 'S09', 'S12 HW5b'],
      method: `${kind === 'FVA' ? 'FV' : 'PV'} of an ${due ? 'annuity due (ordinary factor × (1 + i))' : 'ordinary annuity'}.`, stem, ask: label, answer, solution: sol, distractors: dist,
      hints: ['Payments at the start or end of each period?', t.k > 1 ? 'Adjust i and n for the compounding.' : 'Find the factor for i and n.', due ? 'Annuity due: multiply the factor by (1 + periodic rate).' : 'Multiply ONE payment by the factor.'],
      rounding: 'Answer rounded to the nearest dollar.', data: { kind, pmt, Ra: t.Ra, k: t.k, y: t.y, due, ask } });
  };

  G.tvm_payment = function (r, level) {
    const c = co(r), mode = level === 1 ? 'pmt' : R.pick(r, level === 2 ? ['pmt', 'pmt', 'n', 'rate'] : ['pmt', 'n', 'rate', 'pmt']);
    if (mode === 'pmt') {
      const monthly = level === 3 && R.chance(r, 0.4);
      const t = monthly ? { Ra: 6, k: 12, i: 0.5, n: R.pick(r, [12, 18, 20, 24, 25]) } : pickTerm(r, level === 1 ? [1] : [1, 2], x => x.y >= 3 && x.y <= 12);
      const due = !monthly && level >= 2 && R.chance(r, 0.5), target = monthly ? 'PVA' : R.pick(r, ['PVA', 'PVA', 'FVA']);
      const pay0 = R.step(r, 1000, 30000, 100), down = monthly ? R.step(r, 1000, 8000, 1) : 0;
      const amt = rd(pay0 * factor(target, t.i, t.n) * (due ? 1 + t.i / 100 : 1)), price = amt + down;
      const answer = rd(S.annuityPayment(amt, target, t.i, t.n, due));
      const when = due ? 'at the beginning of each' : 'at the end of each', per = PER[t.k];
      const stem = monthly ? `${c} buys a delivery van for ${money(price)}, pays ${money(down)} down and signs a note for the rest at 6% compounded monthly. The note is repaid in ${t.n} equal monthly payments at the end of each month.` : target === 'PVA' ? `${c} borrows ${money(amt)} at ${termText(t)}. The loan is repaid in equal payments made ${when} ${per} for ${t.y} years.` : `${c} wants to accumulate ${money(amt)} by making equal deposits ${when} ${per} for ${t.y} years into an account that earns ${termText(t)}.`;
      const f = factor(target, t.i, t.n), adj = due ? 1 + t.i / 100 : 1;
      const AN = { FVA: 'future value of an annuity', PVA: 'present value of an annuity' }, oth = target === 'PVA' ? 'FVA' : 'PVA', dueF = (1 + t.i / 100).toFixed(2);
      const dist = [D(rd(amt / f), due ? 'tvm-forgot-due' : 'other', due ? `This matches ${money(amt)} ÷ ${fx(f)} without the × ${dueF}. Payments at the BEGINNING of each ${per} make this an annuity due.` : null), D(rd(amt / t.n), 'tvm-undiscounted', `This is ${money(amt)} ÷ ${t.n} with no interest. Divide by the annuity factor instead.`), D(rd(amt / factor(oth, t.i, t.n) / adj), 'tvm-wrong-table', `This matches the ${AN[oth]} factor. ${target === 'PVA' ? 'A loan amount is a present value' : 'A target amount is a future value'} → ${AN[target]} table.`)];
      if (monthly) dist.push(D(rd(price / f), 'tvm-forgot-down', `This divides the full price ${money(price)}. Only the amount borrowed, ${money(price)} − ${money(down)} down = ${money(amt)}, is repaid by the payments.`));
      if (!due) dist.push(D(rd(amt / (f * (1 + t.i / 100))), 'tvm-due-on-ordinary', `This matches also dividing by ${dueF}. Payments at the END of each ${per} are an ordinary annuity.`));
      if (t.k > 1 && !monthly) { const f2 = factor(target, t.Ra, t.y); if (f2) dist.push(D(rd(amt / f2 / t.k), 'tvm-no-period-adjust', `This matches using ${pctS(t.Ra)} and ${t.y} periods. Compounded ${COMP[t.k]}: i = ${pctS(t.i)}, n = ${t.n}.`)); }
      const sol = [monthly ? `Amount borrowed = ${money(price)} − ${money(down)} = ${money(amt)}.` : `${target === 'PVA' ? 'The loan amount is the present value' : 'The target amount is the future value'} of the ${due ? 'annuity due' : 'ordinary annuity'}.`,
        monthly ? '6% compounded monthly: i = 6% ÷ 12 = 0.5%; n = ' + t.n + ' payments.' : adjText(t),
        `${target === 'PVA' ? 'PV' : 'FV'} of an annuity factor (i = ${pctS(t.i)}, n = ${t.n}) = ${fx(f)}${due ? ` × ${adj.toFixed(2)} for the annuity due` : ''}.`,
        `${money(amt)} = Payment × ${fx(f)}${due ? ' × ' + adj.toFixed(2) : ''} → Payment = ${money(amt)} ÷ ${due ? (f * adj).toFixed(5) : fx(f)} = ${money(answer)}.`, `<b>Answer: ${money(answer)}</b>`];
      return Q({ skill: 'tvm_payment', obj: ['E3-TVM-OBJ07'], src: ['S13 HW3', 'S13 HW7c', 'S13 HW9', 'S10'], method: 'Rearrange the annuity formula: payment = PV (or FV) ÷ factor [÷ (1 + i) if due].', stem, ask: `What is the amount of each ${monthly ? 'monthly payment' : due ? 'payment' : 'payment'}?`, answer, solution: sol, distractors: dist,
        hints: [monthly ? 'Subtract the down payment first.' : 'Is the known amount a present value (loan) or a future value (target)?', 'Find the annuity factor; adjust for an annuity due.', 'Divide the amount by the factor.'], rounding: 'Rounded to the nearest dollar.', data: { mode, amt, Ra: t.Ra, k: t.k, i: t.i, n: t.n, due, target } });
    }
    if (mode === 'n') {
      const due = level === 3 || R.chance(r, 0.5), i = R.pick(r, [5, 6, 8, 9, 10, 12]), n = R.pick(r, [5, 6, 7, 8, 9, 10, 12, 15, 16, 18, 20]), pmt = R.step(r, 1000, 25000, 500);
      const fv = round2(pmt * (due ? 1 + i / 100 : 1) * factor('FVA', i, n)), ratio = fv / (pmt * (due ? 1 + i / 100 : 1));
      if (S.findN('FVA', i, ratio) !== n) return G.tvm_payment(r, level);
      const dist = [n + 1, n - 1].map(x => D(x, 'tvm-rate-neighbor', `The factor ${fx(ratio)} is exactly at n = ${n} in the ${pctS(i)} column, not n = ${x}.`)); if (due) { const nn = S.findN('FVA', i, fv / pmt); if (nn && nn !== n) dist.push(D(nn, 'tvm-forgot-due', `This matches dividing ${money(fv)} by ${money(pmt)} only. Beginning-of-year deposits are an annuity due: divide by ${money(pmt)} × ${(1 + i / 100).toFixed(2)}.`)); }
      const stem = `${c} wants to accumulate ${money(fv)} by making annual deposits of ${money(pmt)} at the ${due ? 'beginning' : 'end'} of each year. Each deposit earns ${pctS(i)} interest compounded annually.`;
      const sol = ['Equal annual deposits and a target amount → future value of an annuity' + (due ? ' due.' : '.'), `${money(fv)} = ${money(pmt)} × FVA factor${due ? ' × ' + (1 + i / 100).toFixed(2) : ''}.`, `FVA factor = ${money(fv)} ÷ ${money(pmt * (due ? 1 + i / 100 : 1))} = ${fx(ratio)}.`, `In the ${pctS(i)} column of the future value of an annuity table, ${fx(ratio)} is at n = ${n}. Annual compounding → ${n} deposits.`, `<b>Answer: ${n} years</b>`];
      return Q({ skill: 'tvm_payment', obj: ['E3-TVM-OBJ07'], src: ['S01 Ex6', 'S10 [00:05]-[04:26]', 'S11 p1', 'S13 HW8'], method: 'Solve the FV-of-an-annuity formula for the factor (divide by payment × (1 + i) if due), then find n.', stem, ask: 'How many annual deposits must be made?', answer: n, fmt: 'years', solution: sol, distractors: dist, hints: ['Lump sum or annuity? FV or PV?', due ? 'Annuity due: multiply the payment by (1 + i) before dividing.' : 'Divide the target by the payment.', 'Search the rate column.'], data: { mode, fv, pmt, i, due } });
    }
    const n = R.pick(r, [4, 5, 6, 7, 8, 10]), i = R.pick(r, [5, 6, 8, 9, 10, 12, 15, 20]), pmt = R.step(r, 1000, 20000, 500), pv = round2(pmt * factor('PVA', i, n));
    if (S.findRate('PVA', n, pv / pmt) !== i) return G.tvm_payment(r, level);
    const j = TABLE_RATES.indexOf(i), dist = [TABLE_RATES[j - 1], TABLE_RATES[j + 1], i + 2].filter(x => x && x > 0.5 && x !== i).map(x => D(x, 'tvm-rate-neighbor', `PVA factor = ${fx(pv / pmt)}; in the n = ${n} row that exact value is in the ${pctS(i)} column, not ${pctS(x)}.`));
    const stem = `${c} buys equipment by agreeing to pay ${money(pmt)} at the end of each year for ${n} years. The cash price of the equipment (its present value) is ${money(pv)}.`;
    const sol = ['Equal end-of-year payments and a value today → present value of an ordinary annuity.', `PVA factor = ${money(pv)} ÷ ${money(pmt)} = ${fx(pv / pmt)}.`, `Look across the n = ${n} row: ${fx(pv / pmt)} is in the ${pctS(i)} column.`, `<b>Answer: ${fmtVal(i, 'pct')}</b>`];
    return Q({ skill: 'tvm_payment', obj: ['E3-TVM-OBJ07'], src: ['S13 HW7b'], method: 'Solve for the PVA factor, then search the n row for the rate.', stem, ask: 'What annual interest rate is built into the payments?', answer: i, fmt: 'pct', solution: sol, distractors: dist, hints: ['PV = payment × factor.', 'Search the row for the number of payments.'], data: { mode, pv, pmt, n } });
  };

  G.tvm_compare = function (r, level) {
    const c = co(r), pay = R.chance(r, level === 1 ? 0 : 0.45), t = level === 3 ? { Ra: R.pick(r, [10, 12, 16]), k: 2 } : { Ra: R.pick(r, [5, 6, 8, 9, 10, 12]), k: 1 }; t.i = t.Ra / t.k;
    const yrs = R.pick(r, [3, 4, 5]), base = R.step(r, 40000, 400000, 10000);
    const lumpN = yrs * t.k, annN = R.pick(r, [3, 4, 5, 6, 7, 8, 10].filter(n => factor('PVA', t.i, n * t.k))) * t.k, due = level >= 2 && R.chance(r, 0.5);
    const now = base, lump = R.step(r, base * 1.15, base * 1.6, 1000), pmt = R.step(r, base / (annN * 0.85), base / (annN * 0.6), 100);
    const opts = [{ d: `${pay ? 'Pay' : 'Receive'} ${money(now)} immediately`, pv: now, raw: now },
      { d: `${pay ? 'Pay' : 'Receive'} ${money(lump)} in ${yrs} years`, pv: rd(lump * factor('PV', t.i, lumpN)), raw: lump },
      { d: `${pay ? 'Pay' : 'Receive'} ${money(pmt)} at the ${due ? 'beginning' : 'end'} of every ${PER[t.k]} for ${annN / t.k} years`, pv: rd(pmt * factor('PVA', t.i, annN) * (due ? 1 + t.i / 100 : 1)), raw: pmt * annN }];
    const pvs = opts.map(o => o.pv), best = pay ? pvs.indexOf(Math.min(...pvs)) : pvs.indexOf(Math.max(...pvs)), sorted = pvs.slice().sort((a, b) => a - b);
    if (sorted[1] - sorted[0] < sorted[2] * 0.015 || sorted[2] - sorted[1] < sorted[2] * 0.015) return G.tvm_compare(r, level);
    const raws = opts.map(o => o.raw), rawBest = pay ? raws.indexOf(Math.min(...raws)) : raws.indexOf(Math.max(...raws)), revBest = pay ? pvs.indexOf(Math.max(...pvs)) : pvs.indexOf(Math.min(...pvs));
    const stem = `${c} ${pay ? 'must pay for new equipment and' : 'is owed a settlement and'} may choose one of three options. Money can earn ${termText(t)}.` + tbl(['Option', 'Terms'], opts.map((o, k) => [String(k + 1), o.d]));
    const sol = ['Compare every option at the same point in time: today. "It is ALWAYS easiest to compare the different alternatives using present values" (TVM M5 slide).',
      `Option 1 is already today's dollars: ${money(opts[0].pv)}.`, `Option 2 (lump sum): ${money(lump)} × PV factor (${pctS(t.i)}, ${lumpN}) ${fx(factor('PV', t.i, lumpN))} = ${money(opts[1].pv)}.`,
      `Option 3 (${due ? 'annuity due' : 'ordinary annuity'}): ${money(pmt)} × PVA factor (${pctS(t.i)}, ${annN}) ${fx(factor('PVA', t.i, annN))}${due ? ' × ' + (1 + t.i / 100).toFixed(2) : ''} = ${money(opts[2].pv)}.`,
      `${pay ? 'Paying' : 'Receiving'} → choose the ${pay ? 'LOWEST' : 'HIGHEST'} present value: <b>Option ${best + 1}</b>.`];
    const which = level >= 2 || R.chance(r, 0.4);
    if (!which) {
      const k = R.pick(r, [1, 2]), o = opts[k], f = k === 1 ? factor('PV', t.i, lumpN) : factor('PVA', t.i, annN);
      const dueF = (1 + t.i / 100).toFixed(2);
      const dist = [D(o.raw, 'tvm-undiscounted', `This is the undiscounted total (${money(o.raw)}). Option ${k + 1} must be brought back to today with the present value table.`), D(k === 2 ? rd(pmt * f * (due ? 1 : 1 + t.i / 100)) : rd(lump * factor('FV', t.i, lumpN)), k === 2 ? (due ? 'tvm-forgot-due' : 'tvm-due-on-ordinary') : 'tvm-wrong-table', k === 2 ? (due ? `This leaves out the × ${dueF}: payments at the BEGINNING of each ${PER[t.k]} make Option 3 an annuity due.` : `This multiplies by ${dueF}, but Option 3's payments are at the END of each ${PER[t.k]} (ordinary annuity).`) : `This matches the future value table. A payment ${yrs} years from now is brought to today with the present value of $1 table.`)];
      return Q({ skill: 'tvm_compare', obj: ['E3-TVM-OBJ08'], src: ['S01 Ex7', 'S10 [04:26]-[09:54]', 'S13 HW6, HW10, HW11'], method: 'Present value of one option.', stem, ask: `What is the present value of Option ${k + 1}?`, answer: o.pv, solution: sol.concat([`<b>Answer: ${money(o.pv)}</b>`]), distractors: dist, hints: ['Lump sum or annuity?', 'Use the present value tables.'], data: { now, lump, pmt, i: t.i, lumpN, annN, due, pay, which: false, opt: k } });
    }
    const choices = ['Option 1', 'Option 2', 'Option 3', 'They are equal once the time value of money is considered', 'Cannot be decided without each option\'s future value'];
    const tags = choices.map((_, k) => k === best ? null : k === rawBest ? 'tvm-undiscounted' : k === revBest ? 'tvm-compare-direction' : k === 3 || k === 4 ? 'concept' : 'other');
    const whys = choices.map((_, k) => k === best ? null : k === rawBest ? `Option ${k + 1} is best only in undiscounted dollars. In present value terms Option ${best + 1} is best (${money(opts[best].pv)}).` : k === revBest ? `Option ${k + 1} has the ${pay ? 'HIGHEST' : 'LOWEST'} present value. When ${pay ? 'paying' : 'receiving'}, choose the ${pay ? 'lowest' : 'highest'}: Option ${best + 1}.` : k === 3 ? `The present values differ (${pvs.map(v => money(v)).join(', ')}), so the options are not equal.` : k === 4 ? 'Future values are not needed: compare every option in present value (today\'s dollars).' : null);
    return Q({ skill: 'tvm_compare', obj: ['E3-TVM-OBJ08'], src: ['S01 Ex7', 'S10 [04:26]-[09:54]', 'S13 HW6, HW10, HW11'], method: 'Present value of each option; highest PV to receive, lowest PV to pay.', type: 'mc', stem, ask: `Which option should ${c} choose?`, choices, correct: best, choiceTags: tags, choiceWhy: whys, answer: best, solution: sol, hints: ['Bring every option to today.', pay ? 'You are paying: the cheaper option in today\'s dollars wins.' : 'You are receiving: the larger option in today\'s dollars wins.'], data: { now, lump, pmt, i: t.i, lumpN, annN, due, pay, which: true } });
  };

  // =================== PROPERTY-PLANT-EQUIPMENT ===================
  const ASSETS = [['machine', 'Machine'], ['delivery truck', 'Truck'], ['printing press', 'Equipment'], ['bulldozer', 'Equipment'], ['packaging line', 'Machinery'], ['computer system', 'Equipment'], ['forklift', 'Equipment']];
  const CAP_POOL = [['Sales tax', 'tax'], ['Freight to deliver it', 'freight'], ['Installation', 'install'], ['Assembly', 'assembly'], ['Testing and start-up costs to get it ready for regular production', 'startup'], ['Repair of damage found before it was first used', 'prerepair']];
  const EXP_POOL = [['Repair made two months after it went into use', 'repair'], ['Routine maintenance during the first year of use', 'maint'], ['First-year insurance on it', 'ins'], ['Painting it to match the office décor', 'paint']];

  G.ppe_capitalize = function (r, level) {
    const c = co(r), a = R.pick(r, ASSETS), price = R.step(r, 20000, 250000, 1000);
    const caps = R.shuffle(r, CAP_POOL).slice(0, level === 1 ? 2 : level === 2 ? 3 : 4).map(x => [x[0], x[1], R.step(r, 200, Math.max(400, price * 0.06), 50)]);
    const exps = R.shuffle(r, EXP_POOL).slice(0, level === 1 ? 1 : 2).map(x => [x[0], x[1], R.step(r, 150, Math.max(300, price * 0.03), 50)]);
    const capTot = price + caps.reduce((s, x) => s + x[2], 0), expTot = exps.reduce((s, x) => s + x[2], 0);
    const ask = level === 3 ? R.pick(r, ['cap', 'cash', 'exp']) : 'cap';
    const answer = ask === 'cap' ? capTot : ask === 'exp' ? expTot : capTot + expTot;
    const rows = R.shuffle(r, caps.concat(exps)).map(x => [x[0], money(x[2])]);
    const stem = `${c} bought a new ${a[0]} for ${money(price)} cash. It also paid these costs in cash:` + tbl(['Cost', 'Amount'], rows);
    const labels = { cap: `What is the capitalized cost of the ${a[0]}?`, exp: 'What total amount is expensed (not capitalized)?', cash: 'What total amount is credited to Cash for all of these items?' };
    const lc = (x) => x[0].charAt(0).toLowerCase() + x[0].slice(1), whyExp = (x) => `${lc(x)} (${money(x[2])}) is expensed because ${x[1] === 'paint' ? 'it is not needed to get the asset ready for use' : 'it happens after the asset is in use'}`;
    const capList = caps.map(x => `${lc(x)} ${money(x[2])}`).join(', '), expList = exps.map(whyExp).join('; ');
    const dist = ask === 'cap' ? [D(capTot + expTot, 'ppe-capitalized-expense', `This includes every cost. Not capitalized: ${expList}.`), D(price, 'ppe-forgot-get-ready', `This is only the price. Add the costs to get it ready for use: ${capList}.`), D(capTot - caps[0][2], 'ppe-forgot-get-ready', `This leaves out ${lc(caps[0])} (${money(caps[0][2])}), a cost to get the asset ready for use, so it is capitalized.`), D(capTot + exps[0][2], 'ppe-capitalized-expense', `This adds ${lc(exps[0])} (${money(exps[0][2])}), but ${whyExp(exps[0])}.`)]
      : ask === 'exp' ? [D(expTot + caps[0][2], 'ppe-forgot-get-ready', `This also expenses ${lc(caps[0])} (${money(caps[0][2])}), but it is needed to get the asset ready for use, so it is capitalized.`), D(exps[0][2], 'other'), D(capTot - price + expTot, 'ppe-forgot-get-ready', `This expenses every cost besides the price. The get-ready costs (${capList}) are capitalized; only these are expensed: ${expList}.`)]
      : [D(capTot, 'concept', `This leaves out the expensed items (${money(expTot)}). They were paid in cash too, so Cash is credited for every cost: ${money(capTot)} + ${money(expTot)}.`), D(price + expTot, 'concept', `This leaves out the get-ready costs (${capList}). They were paid in cash too, so Cash is credited for every cost.`)];
    const sol = ['Cost = purchase price + every cost to get the asset ready for use (historical cost; PPE M1 [02:11]).', `Capitalized: price ${money(price)}` + caps.map(x => ` + ${x[0].toLowerCase()} ${money(x[2])}`).join('') + ` = ${money(capTot)}.`,
      'Expensed: ' + exps.map(x => `${x[0].toLowerCase()} ${money(x[2])}`).join('; ') + ` = ${money(expTot)} (${exps.some(x => x[1] === 'paint') ? 'décor painting is not needed to get the asset ready; ' : ''}costs after the asset is in use are expensed as incurred).`,
      `Entry: Dr ${a[1]} ${money(capTot)}; Dr Repair/Maintenance/Insurance Expense ${money(expTot)}; Cr Cash ${money(capTot + expTot)}.`, `<b>Answer: ${money(answer)}</b>`];
    return Q({ skill: 'ppe_capitalize', obj: ['E3-PPE-OBJ02'], src: ['S15 Ex1', 'S16 [02:11]-[08:27]', 'S17', 'S38 HW1'], method: 'Capitalize price + get-ready costs; expense post-use costs.', stem, ask: labels[ask], answer, solution: sol, distractors: dist, hints: ['Was the cost needed to get the asset ready for use?', 'Costs after the asset is in use (repairs, maintenance, insurance) are expensed.'], data: { price, caps, exps, ask } });
  };

  G.ppe_lumpsum = function (r, level) {
    const c = co(r), ratio = R.pick(r, [0.75, 0.8, 0.85, 0.9, 0.95, 1.05, 1.1, 1.2, 1.25]);
    const mv = [R.step(r, 40000, 300000, 10000), R.step(r, 100000, 700000, 10000), R.step(r, 20000, 200000, 10000)], tot = mv[0] + mv[1] + mv[2], price = tot * ratio;
    const names = ['Land', 'Building', 'Equipment'], k = R.int(r, 0, 2), cost = mv.map(m => m * ratio);
    const extra = level === 3 ? [['Land', 'legal fees for clear title', R.step(r, 1000, 6000, 500)], ['Building', 'renovation before use', R.step(r, 5000, 40000, 1000)], ['Equipment', 'setup to put it in working order', R.step(r, 1000, 8000, 500)]][k] : null;
    const answer = cost[k] + (extra ? extra[2] : 0);
    const stem = `${c} paid ${money(price)} for land, a building and equipment in a lump-sum purchase. Appraised market values:` + tbl(['Asset', 'Market value'], names.map((n, i) => [n, money(mv[i])]).concat([['Total', money(tot)]])) + (extra ? ` Before use, ${c} also paid ${money(extra[2])} for ${extra[1]}.` : '');
    const shareTxt = `${money(mv[k])} ÷ ${money(tot)} × ${money(price)} = ${money(cost[k])}`;
    const dist = [D(mv[k] + (extra ? extra[2] : 0), 'ppe-market-not-cost', `This uses the ${names[k].toLowerCase()}'s appraised value ${money(mv[k])}. Record its share of the price paid: ${shareTxt}.`), D(rd(price / 3) + (extra ? extra[2] : 0), 'ppe-equal-split', `This splits ${money(price)} equally three ways. Allocate by relative market value: ${shareTxt}.`), D(rd(mv[k] / price * tot), 'other')].concat(extra ? [D(cost[k], 'ppe-forgot-get-ready', `This leaves out the ${money(extra[2])} for ${extra[1]}, a cost to get the ${names[k].toLowerCase()} ready for use: add it.`)] : []);
    const sol = ['Assets are recorded at cost, not market value; allocate the lump-sum price by relative market value (PPE M2 [00:45]).', `${names[k]}: ${money(mv[k])} ÷ ${money(tot)} = ${num(mv[k] / tot * 100, 2)}% × ${money(price)} = ${money(cost[k])}.`]
      .concat(extra ? [`Add the get-ready cost: ${money(cost[k])} + ${money(extra[2])} = ${money(answer)}.`] : [])
      .concat([`Entry: Dr Land ${money(cost[0] + (extra && k === 0 ? extra[2] : 0))}, Dr Building ${money(cost[1] + (extra && k === 1 ? extra[2] : 0))}, Dr Equipment ${money(cost[2] + (extra && k === 2 ? extra[2] : 0))} / Cr Cash. Each asset is recorded separately because they depreciate differently.`, `<b>Answer: ${money(answer)}</b>`]);
    return Q({ skill: 'ppe_lumpsum', obj: ['E3-PPE-OBJ03'].concat(extra ? ['E3-PPE-OBJ02'] : []), src: ['S15 Ex2', 'S18 [00:05]-[04:15]', 'S19', 'S38 HW2, HW5'], method: 'Cost of asset = (its market value ÷ total market value) × lump-sum price' + (extra ? ' + its get-ready cost.' : '.'), stem, ask: `At what amount should the ${names[k].toLowerCase()} be recorded?`, answer, solution: sol, distractors: dist, hints: ['Assets go on the books at cost, not market value.', 'Each asset gets its share of total market value.'], data: { mv, price, k, extra: extra ? extra[2] : 0 } });
  };

  function deprAmounts(m, cost, res, life, years, first) { // [{exp, bv, acc}] for SL/SYD/DDB; first = months in year 1 (12 = full year)
    const out = []; let acc = 0;
    if (m === 'DDB') return S.ddbSchedule(cost, res, life, years, first === 12 ? 0 : first).map(x => ({ exp: x.exp, bv: x.bv, acc: cost - x.bv }));
    for (let y = 1; y <= years; y++) { let d = m === 'SL' ? S.sl(cost, res, life) : S.syd(cost, res, life, y); if (y === 1 && first !== 12) d = d * first / 12; if (acc + d > cost - res) d = cost - res - acc; acc += d; out.push({ exp: d, bv: cost - acc, acc }); }
    return out;
  }
  const labelsOf = (ask, yr) => ({ exp: `depreciation expense for ${yr}`, bv: `book value at December 31, ${yr}`, acc: `accumulated depreciation at December 31, ${yr}` }[ask]);
  const METHOD_NAME = { SL: 'straight-line', SYD: "sum-of-the-years'-digits", DDB: 'double-declining-balance', UOP: 'units-of-production' };

  G.ppe_methods = function (r, level) {
    const c = co(r), a = R.pick(r, ASSETS), m = level === 1 ? R.pick(r, ['SL', 'UOP']) : level === 2 ? R.pick(r, ['SYD', 'DDB', 'SYD', 'DDB', 'SL', 'UOP']) : R.pick(r, ['SL', 'DDB', 'DDB', 'SYD']);
    const life = R.int(r, 3, 8), syd = life * (life + 1) / 2, lcm = { 3: 6, 4: 20, 5: 15, 6: 42, 7: 28, 8: 72 }[life];
    let dep = lcm * R.step(r, Math.ceil(10000 / lcm / 10) * 10, Math.ceil(300000 / lcm / 10) * 10, 10), res = R.step(r, 0, Math.max(1000, dep * 0.25), 500), cost = dep + res;
    const startM = R.int(r, 1, 12), y0 = R.int(r, 2025, 2031), partial = level === 3 && m !== 'SYD' && R.chance(r, 0.7);
    const first = partial ? R.pick(r, [2, 3, 4, 5, 6, 7, 8, 9, 10]) : 12, buyMonth = 12 - first;
    let ask, year, answer, dist = [], sol, units, use, rate;
    if (m === 'UOP') {
      units = R.pick(r, [50000, 60000, 75000, 80000, 100000, 120000, 150000, 200000]); rate = R.pick(r, [0.1, 0.2, 0.25, 0.4, 0.5, 0.6, 0.75, 0.8, 1, 1.2, 1.25, 1.5, 2]); dep = round2(units * rate); cost = dep + res; use = [R.step(r, units * 0.15, units * 0.35, 500), R.step(r, units * 0.15, units * 0.35, 500), R.step(r, units * 0.1, units * 0.3, 500)];
      year = R.int(r, 1, level === 1 ? 2 : 3); ask = R.pick(r, ['exp', 'bv']);
      const accY = use.slice(0, year).reduce((s, u) => s + u, 0) * rate;
      answer = ask === 'exp' ? use[year - 1] * rate : cost - accY;
      const yr = y0 + year - 1, wRes = `This matches a rate of ${money(cost)} ÷ ${num(units)} (residual ignored). The rate uses cost − residual: (${money(cost)} − ${money(res)}) ÷ ${num(units)} = ${money(rate, { cents: true })} per unit.`;
      dist = ask === 'exp' ? [D(cost / units * use[year - 1], 'ppe-ignored-residual', wRes), D(accY, 'ppe-uop-cumulative', `This is total depreciation for ${y0}–${yr}. ${yr}'s expense uses only ${yr}'s ${num(use[year - 1])} units.`), D(dep / life, 'other')] : [D(accY, 'ppe-bv-vs-accum', `This is accumulated depreciation (${money(accY)}). Book value = ${money(cost)} − ${money(accY)}.`), D(use[year - 1] * rate, 'ppe-exp-vs-bv', `This is ${yr}'s depreciation expense only. Book value = cost − ALL depreciation to date.`), D(cost - accY * cost / dep, 'ppe-ignored-residual', wRes)];
      sol = ['Units of production is based on usage, not time — the life in years is not used (PPE M8 [02:49]).', `Usage rate = (${money(cost)} − ${money(res)}) ÷ ${num(units)} units = ${money(rate, { cents: true })} per unit.`,
        use.slice(0, year).map((u, k) => `Year ${k + 1}: ${num(u)} × ${money(rate, { cents: true })} = ${money(u * rate)}`).join('; ') + '.'].concat(ask === 'bv' ? [`Book value = ${money(cost)} − ${money(accY)} = ${money(answer)}.`] : []).concat([`<b>Answer: ${money(answer)}</b>`]);
    } else {
      year = partial ? R.int(r, 1, 2) : m === 'DDB' && level >= 2 && R.chance(r, 0.4) ? life : R.int(r, 1, Math.min(life, level === 1 ? 2 : life));
      ask = R.pick(r, year === life && m === 'DDB' ? ['exp', 'bv', 'exp'] : ['exp', 'exp', 'bv', 'acc']);
      const sch = deprAmounts(m, cost, res, life, year, first), row = sch[year - 1];
      answer = ask === 'exp' ? row.exp : ask === 'bv' ? row.bv : row.acc;
      const pick = (s2) => s2 && s2[year - 1] ? (ask === 'exp' ? s2[year - 1].exp : ask === 'bv' ? s2[year - 1].bv : s2[year - 1].acc) : null;
      const yr = y0 + year - 1, wRes = `This matches depreciating the full cost ${money(cost)} (residual ignored). ${METHOD_NAME[m].charAt(0).toUpperCase() + METHOD_NAME[m].slice(1)} depreciates cost − residual: ${money(cost)} − ${money(res)}.`;
      if (ask !== 'exp') dist.push(D(ask === 'bv' ? row.acc : row.bv, 'ppe-bv-vs-accum', ask === 'bv' ? `This is accumulated depreciation (${money(round2(row.acc))}). Book value = ${money(cost)} − ${money(round2(row.acc))}.` : `This is book value (${money(round2(row.bv))}). Accumulated depreciation = total depreciation recorded through ${yr}.`), D(row.exp, 'ppe-exp-vs-bv', `This is ${yr}'s depreciation expense only. The question asks for the ${labelsOf(ask, yr)}, which includes every year through ${yr}.`));
      if (m === 'SL') { dist.push(D(pick(deprAmounts('SL', cost, 0, life, year, first).map(x => ({ exp: x.exp, bv: x.bv, acc: x.acc }))), 'ppe-ignored-residual', wRes)); }
      if (m === 'SYD') { const up = []; let ac = 0; for (let y = 1; y <= year; y++) { const d = dep * y / syd; ac += d; up.push({ exp: d, bv: cost - ac, acc: ac }); } dist.push(D(pick(up), 'ppe-syd-fraction', `This matches fractions that count UP (1/${syd}, 2/${syd}, ...). The first year uses ${life}/${syd}, then the numerator drops by 1 each year.`)); const dn = []; ac = 0; for (let y = 1; y <= year; y++) { const d = dep * (life - y + 1) / life; ac += d; dn.push({ exp: d, bv: cost - ac, acc: ac }); } dist.push(D(pick(dn), 'ppe-syd-fraction', `This matches a denominator of ${life}. The denominator is the sum of the digits, ${life}(${life + 1})/2 = ${syd}.`)); dist.push(D(pick(deprAmounts('SYD', cost, 0, life, year, 12)), 'ppe-ignored-residual', wRes)); }
      if (m === 'DDB') {
        const onDep = []; let bv = dep; for (let y = 1; y <= year; y++) { const d = bv * 2 / life * (y === 1 && first !== 12 ? first / 12 : 1); bv -= d; onDep.push({ exp: d, bv: bv + res, acc: cost - bv - res }); } dist.push(D(pick(onDep), 'ppe-ddb-residual', `This matches applying 2/${life} to cost − residual (${money(cost)} − ${money(res)}). DDB applies 2/${life} to the beginning book value, starting from the full cost ${money(cost)}.`));
        const noFloor = []; bv = cost; for (let y = 1; y <= year; y++) { const d = bv * 2 / life * (y === 1 && first !== 12 ? first / 12 : 1); bv -= d; noFloor.push({ exp: d, bv, acc: cost - bv }); } dist.push(D(pick(noFloor), 'ppe-ddb-floor', `This lets book value drop below the ${money(res)} residual value. In the year it would cross, depreciation is limited to beginning book value − ${money(res)}.`));
        const onCost = []; let ac2 = 0; for (let y = 1; y <= year; y++) { const d = cost * 2 / life; ac2 += d; onCost.push({ exp: d, bv: cost - ac2, acc: ac2 }); } if (year > 1) dist.push(D(pick(onCost), 'ppe-ddb-on-cost', `This applies 2/${life} to the original cost ${money(cost)} every year. DDB uses each year's BEGINNING book value.`));
      }
      if (partial) {
        dist.push(D(pick(deprAmounts(m, cost, res, life, year, 12)), 'ppe-partial-year', `This matches a full 12 months of depreciation in ${y0}. The ${a[0]} was bought on ${MONTHS[buyMonth]} 1, ${y0}, so ${y0} gets only ${first}/12 of a full year (${MONTHS[buyMonth]}–December = ${first} months).`));
        dist.push(D(pick(deprAmounts(m, cost, res, life, year, Math.min(12, first + 1))), 'ppe-month-count', `This matches ${first + 1} months in ${y0}. Bought ${MONTHS[buyMonth]} 1 → count ${MONTHS[buyMonth]} through December = ${first} months, so use ${first}/12.`));
      }
      const how = m === 'SL' ? `Straight-line: (${money(cost)} − ${money(res)}) ÷ ${life} = ${money(S.sl(cost, res, life))} per full year.` : m === 'SYD' ? `SYD = ${life}(${life + 1})/2 = ${syd}. Year k: (${money(cost)} − ${money(res)}) × (${life} − k + 1)/${syd}.` : `DDB: beginning book value × 2/${life}; residual ignored in the calculation but book value may not go below ${money(res)}.`;
      sol = [how].concat(partial ? [`Bought ${MONTHS[buyMonth]} 1 → ${first} months in the first year: year-1 depreciation × ${first}/12${m === 'DDB' ? '; year 2 is beginning book value × 2/' + life : '; later years are full years'}.`] : [])
        .concat([tbl(['Year', 'Depreciation', 'Accumulated', 'Book value'], sch.map((x, k) => [String(y0 + k), money(round2(x.exp)), money(round2(x.acc)), money(round2(x.bv))]))])
        .concat(m === 'DDB' && sch.some((x, k) => Math.abs(x.bv - res) < 0.01 && k === year - 1 && Math.abs(x.exp - (k === 0 ? cost : sch[k - 1].bv) * 2 / life) > 0.01) ? ['That year\'s DDB amount was cut so book value stops exactly at residual value (PPE M6 [10:35]).'] : [])
        .concat([`<b>Answer: ${money(round2(answer))}</b>`]);
      answer = round2(answer);
    }
    const labels = { exp: `depreciation expense for ${y0 + year - 1}`, bv: `book value at December 31, ${y0 + year - 1}`, acc: `accumulated depreciation at December 31, ${y0 + year - 1}` };
    const stem = `On ${MONTHS[buyMonth]} 1, ${y0}, ${c} bought a ${a[0]} for ${money(cost)}. Estimated useful life ${life} years${m === 'UOP' ? ` or ${num(units)} units` : ''}; residual value ${money(res)}. ${c} uses the <b>${METHOD_NAME[m]}</b> method${m === 'UOP' ? `. Units produced: ${use.map((u, k) => `${y0 + k}: ${num(u)}`).join('; ')}` : ''}.`;
    return Q({ skill: 'ppe_methods', obj: [{ SL: 'E3-PPE-OBJ06', SYD: 'E3-PPE-OBJ07', DDB: 'E3-PPE-OBJ08', UOP: 'E3-PPE-OBJ09' }[m]].concat(partial ? ['E3-PPE-OBJ10'] : []).concat(ask !== 'exp' ? ['E3-PPE-OBJ05'] : []),
      src: ['S15 Ex3', { SL: 'S22, S23', SYD: 'S24, S25', DDB: 'S26, S27', UOP: 'S30, S31' }[m], 'S38 HW3'].concat(partial ? ['S31 p3 (partial year)'] : []), method: METHOD_NAME[m] + ' depreciation' + (partial ? ' with a partial first year' : '') + '.',
      stem, ask: `What is the ${labels[ask]}?`, answer: round2(answer), solution: sol, distractors: dist,
      hints: [{ SL: 'Cost minus residual, divided by life.', SYD: 'Numerator counts down from the life; the denominator stays the same.', DDB: 'Beginning book value × 2/life; never below residual.', UOP: 'Rate per unit × units this year — no time adjustment.' }[m], partial ? 'Count the months owned in the first year.' : 'Book value = cost − accumulated depreciation.'],
      rounding: 'Exact; answers within $1 accepted.', data: { m, cost, res, life, year, first, ask, units, use } });
  };

  G.ppe_change = function (r, level) {
    const c = co(r), a = R.pick(r, ASSETS), kind = level === 1 ? 'sl' : level === 2 ? R.pick(r, ['sl', 'capex']) : R.pick(r, ['syd', 'capex', 'uop']);
    const y0 = R.int(r, 2024, 2030);
    if (kind === 'uop') {
      const cost = R.step(r, 60000, 200000, 1000), units = R.pick(r, [100000, 150000, 200000, 250000]), used = R.step(r, units * 0.2, units * 0.4, 1000), capex = R.step(r, 8000, 40000, 1000), addU = R.step(r, units * 0.3, units * 0.8, 5000), repair = R.step(r, 1000, 6000, 500), use2 = R.step(r, units * 0.15, units * 0.35, 1000);
      const acc = cost / units * used, bv = cost + capex - acc, remaining = units + addU - used, answer = round2(bv / remaining * use2);
      const stem = `${c} bought a truck on January 1, ${y0} for ${money(cost)}: estimated life ${num(units)} miles, no residual value, units-of-production depreciation. It was driven ${num(used)} miles in ${y0}. On January 1, ${y0 + 1} ${c} spent ${money(capex)} to overhaul the engine, raising the total expected life to ${num(units + addU)} miles, and ${money(repair)} on tires and oil changes. The truck was driven ${num(use2)} miles in ${y0 + 1}.`;
      const dist = [D(round2((cost - acc) / remaining * use2), 'ppe-capex-omitted', `This leaves the ${money(capex)} overhaul out of book value. The overhaul extends the life, so it is added: ${money(cost)} + ${money(capex)} − ${money(acc)} = ${money(bv)}.`), D(round2(bv / (units + addU) * use2), 'ppe-new-total-life', `This divides by the new total of ${num(units + addU)} miles. Use the miles REMAINING: ${num(units + addU)} − ${num(used)} = ${num(remaining)}.`), D(round2((bv + repair) / remaining * use2), 'ppe-capitalized-expense', `This adds the ${money(repair)} for tires and oil changes. That is routine maintenance, expensed when incurred.`), D(round2(cost / units * use2), 'ppe-retroactive', `This keeps the original rate (${money(cost)} ÷ ${num(units)} miles). After the overhaul the rate is revised: ${money(bv)} ÷ ${num(remaining)} remaining miles.`)];
      const sol = [`${y0}: ${money(cost)} ÷ ${num(units)} × ${num(used)} = ${money(acc)}.`, `Overhaul = capital expenditure (extends life) → added to the truck; tires/oil = repair expense.`, `Book value after overhaul = ${money(cost)} + ${money(capex)} − ${money(acc)} = ${money(bv)}.`, `Miles remaining = ${num(units + addU)} − ${num(used)} = ${num(remaining)}.`, `${y0 + 1}: ${money(bv)} ÷ ${num(remaining)} × ${num(use2)} = ${money(answer)}.`, `<b>Answer: ${money(answer)}</b>`];
      return Q({ skill: 'ppe_change', obj: ['E3-PPE-OBJ13', 'E3-PPE-OBJ09', 'E3-PPE-OBJ04'], src: ['S39 HW9', 'S34', 'S35'], method: 'Revised UOP: (book value + capital expenditure) ÷ remaining units × units this year.', stem, ask: `What is depreciation expense for ${y0 + 1}?`, answer, solution: sol, distractors: dist, hints: ['Is the overhaul a capital or revenue expenditure?', 'Use the miles remaining, not the new total.'], rounding: 'Exact; within $1.', data: { kind, cost, units, used, capex, addU, use2 } });
    }
    const life = R.int(r, kind === 'syd' ? 5 : 5, 10), syd = life * (life + 1) / 2, used = R.int(r, 2, Math.min(life - 1, 6));
    const dep = (kind === 'syd' ? syd * 100 : life * 100) * R.int(r, 10, 200), res = R.step(r, 0, dep * 0.15, 500), cost = dep + res;
    let newLife = R.int(r, used + 2, life + 6); if (newLife === life) newLife = life + 2;
    const newRes = R.chance(r, 0.5) ? res : R.step(r, 0, dep * 0.2, 500), capex = kind === 'capex' ? R.step(r, 2000, cost * 0.3, 500) : 0, repair = kind === 'capex' ? R.step(r, 100, 2000, 50) : 0;
    let acc = 0; const old = [];
    for (let y = 1; y <= used; y++) { const d = kind === 'syd' ? S.syd(cost, res, life, y) : S.sl(cost, res, life); old.push(d); acc += d; }
    const bv = cost + capex - acc, rem = newLife - used, yr = level === 3 && kind === 'syd' && rem >= 3 && R.chance(r, 0.4) ? 2 : 1;
    const remSyd = rem * (rem + 1) / 2, answer = round2(kind === 'syd' ? (bv - newRes) * (rem - yr + 1) / remSyd : (bv - newRes) / rem);
    if (bv - newRes < cost * 0.08 || answer <= 0) return G.ppe_change(r, level);
    const changeYear = y0 + used, askYear = changeYear + yr - 1;
    const stem = `On January 1, ${y0}, ${c} bought a ${a[0]} for ${money(cost)} with a ${life}-year life and ${money(res)} residual value, depreciated by the <b>${kind === 'syd' ? "sum-of-the-years'-digits" : 'straight-line'}</b> method. ` +
      (kind === 'capex' ? `On January 1, ${changeYear}, ${c} paid ${money(repair)} for routine repairs and ${money(capex)} for a major overhaul that extended the total useful life to ${newLife} years with a ${money(newRes)} residual value.` : `On January 1, ${changeYear}, ${c} revised the total useful life to ${newLife} years${newRes !== res ? ` and the residual value to ${money(newRes)}` : ''}.`);
    const dist = [D(round2(kind === 'syd' ? (bv - newRes) * (newLife - yr + 1) / (newLife * (newLife + 1) / 2) : (bv - newRes) / newLife), 'ppe-new-total-life', `This spreads the book value over the new total life of ${newLife} years. ${used} years are already used, so ${newLife} − ${used} = ${rem} years remain.`), D(round2(kind === 'syd' ? S.syd(cost, res, life, used + yr) : old[0]), 'ppe-retroactive', `This keeps the original depreciation schedule. From January 1, ${changeYear}, depreciate (book value − ${newRes !== res ? 'new ' : ''}residual) over the ${rem} remaining years.`)];
    if (newRes !== res) dist.push(D(round2(kind === 'syd' ? (bv - res) * (rem - yr + 1) / remSyd : (bv - res) / rem), 'ppe-old-residual', `This uses the old ${money(res)} residual value. From the change on, use the revised ${money(newRes)}.`));
    if (kind === 'capex') { dist.push(D(round2((bv - capex - newRes) / rem), 'ppe-capex-omitted', `This leaves the ${money(capex)} overhaul out. It extends the life, so add it to book value before revising depreciation.`)); dist.push(D(round2((bv + repair - newRes) / rem), 'ppe-capitalized-expense', `This adds the ${money(repair)} routine repair. Routine repairs are expensed, not added to the asset.`)); }
    if (kind === 'syd') dist.push(D(round2((bv - newRes) * (newLife - used - yr + 1) / syd), 'ppe-syd-fraction', `This keeps the original SYD denominator ${syd}. After the change, use the remaining ${rem} years: SYD = ${remSyd}, first fraction ${rem}/${remSyd}.`));
    const sol = [`Depreciation before the change (${y0}–${changeYear - 1}): ` + old.map(d => money(round2(d))).join(' + ') + ` = ${money(round2(acc))} accumulated.`]
      .concat(kind === 'capex' ? [`The ${money(capex)} overhaul extends the life → capital expenditure, added to cost. The ${money(repair)} repair is a revenue expenditure → repair expense; it does not affect depreciation.`] : [])
      .concat([`Book value at January 1, ${changeYear} = ${money(cost)}${capex ? ' + ' + money(capex) : ''} − ${money(round2(acc))} = ${money(round2(bv))}.`, `Remaining life = ${newLife} − ${used} = ${rem} years. Change in estimate is prospective: past depreciation is not changed (PPE M9 [00:45]).`,
        kind === 'syd' ? `Revised SYD uses the remaining years: SYD of ${rem} = ${remSyd}. ${askYear}: (${money(round2(bv))} − ${money(newRes)}) × ${rem - yr + 1}/${remSyd} = ${money(answer)}.` : `${askYear}: (${money(round2(bv))} − ${money(newRes)}) ÷ ${rem} = ${money(answer)}.`, `<b>Answer: ${money(answer)}</b>`]);
    return Q({ skill: 'ppe_change', obj: kind === 'capex' ? ['E3-PPE-OBJ13', 'E3-PPE-OBJ04'] : ['E3-PPE-OBJ12'].concat(kind === 'syd' ? ['E3-PPE-OBJ07'] : []), src: kind === 'capex' ? ['S15 Ex6', 'S34', 'S35', 'S38 HW11'] : ['S15 Ex4-5', 'S32', 'S33', 'S38 HW7'],
      method: 'Depreciate (book value at the change − new residual) over the remaining life' + (kind === 'syd' ? ' with the remaining-years SYD fraction.' : '.'), stem, ask: `What is depreciation expense for ${askYear}?`, answer, solution: sol, distractors: dist,
      hints: ['Find accumulated depreciation up to the date of the change.', kind === 'capex' ? 'Which cost is a capital expenditure?' : 'Use the new residual value.', 'Divide by the years REMAINING, not the new total life.'], rounding: 'Exact; within $1.', data: { kind, cost, res, life, used, newLife, newRes, capex, yr } });
  };

  G.ppe_disposal = function (r, level) {
    const c = co(r), a = R.pick(r, ASSETS), m = level === 3 && R.chance(r, 0.5) ? 'DDB' : 'SL', life = R.int(r, 3, 8), y0 = R.int(r, 2024, 2031);
    const dep = life * 1000 * R.int(r, 3, 60), res = R.step(r, 0, dep * 0.2, 500), cost = dep + res;
    const full = R.int(r, 1, Math.max(1, life - 1)), mid = level >= 2 && R.chance(r, level === 2 ? 0.6 : 0.75), months = mid ? R.int(r, 2, 11) : 0;
    const sch = deprAmounts(m, cost, res, life, full + (mid ? 1 : 0), 12);
    let acc = sch.slice(0, full).reduce((s, x) => s + x.exp, 0); if (mid) acc += sch[full].exp * months / 12; acc = round2(acc);
    const bv = cost - acc, cash = Math.max(500, R.step(r, bv * 0.6, bv * 1.4, 500)); if (Math.abs(cash - bv) < 100) return G.ppe_disposal(r, level);
    const gl = round2(cash - bv), ask = level === 1 ? R.pick(r, ['gl', 'gl', 'bv']) : R.pick(r, ['gl', 'gl', 'acc', 'bv']);
    const saleDate = mid ? `${MONTHS[months]} 1, ${y0 + full}` : `December 31, ${y0 + full - 1}`;
    const accNoPartial = round2(sch.slice(0, full).reduce((s, x) => s + x.exp, 0)), accMonthOff = mid ? round2(accNoPartial + sch[full].exp * (months + 1) / 12) : null;
    const answer = ask === 'gl' ? gl : ask === 'bv' ? bv : acc;
    const sy = y0 + full, why = mid ? {
      part: `This matches leaving out the ${months} month${months > 1 ? 's' : ''} of ${sy} depreciation. Before recording the sale, update depreciation from January 1, ${sy} to ${saleDate}: ${money(round2(sch[full].exp))} × ${months}/12 = ${money(round2(sch[full].exp * months / 12))}.`,
      month: `This matches ${months + 1} months of ${sy} depreciation. Sold ${MONTHS[months]} 1 → count January through ${MONTHS[months - 1]} = ${months} month${months > 1 ? 's' : ''}, so use ${months}/12.` } : {
      year: `This matches ${full - 1} year${full - 1 === 1 ? '' : 's'} of depreciation. January 1, ${y0} through December 31, ${y0 + full - 1} is ${full} full year${full > 1 ? 's' : ''}.` };
    const yearOff = mid ? null : round2(acc - sch[full - 1].exp);
    const dist = ask === 'gl' ? [D(-gl, 'gain-loss-reversed', `This has the right size but the wrong sign: cash ${money(cash)} is ${gl >= 0 ? 'above' : 'below'} book value ${money(bv)}, so it is a ${gl >= 0 ? 'gain' : 'loss'}.`), D(round2(cash - cost), 'ppe-gain-vs-cost', `This matches cash ${money(cash)} − cost ${money(cost)}. Compare cash with book value (${money(cost)} − ${money(acc)} accumulated depreciation = ${money(bv)}).`)].concat(mid ? [D(round2(cash - (cost - accNoPartial)), 'ppe-partial-year', why.part), D(round2(cash - (cost - accMonthOff)), 'ppe-month-count', why.month)] : [D(round2(cash - (cost - yearOff)), 'ppe-year-count', why.year)])
      : ask === 'bv' ? [D(acc, 'ppe-bv-vs-accum', `This is accumulated depreciation (${money(acc)}). Book value = cost ${money(cost)} − accumulated depreciation ${money(acc)}.`), D(round2(cash - bv), 'other')].concat(mid ? [D(cost - accNoPartial, 'ppe-partial-year', why.part)] : []) : [D(bv, 'ppe-bv-vs-accum', `This is book value (${money(bv)}). Accumulated depreciation is the total depreciation recorded to the sale date.`)].concat(mid ? [D(accNoPartial, 'ppe-partial-year', why.part), D(accMonthOff, 'ppe-month-count', why.month)] : [D(yearOff, 'ppe-year-count', why.year)]);
    const stem = `${c} bought a ${a[0]} on January 1, ${y0} for ${money(cost)}: ${life}-year life, ${money(res)} residual value, <b>${METHOD_NAME[m]}</b> depreciation. On ${saleDate}, ${c} sold it for ${money(cash)} cash.`;
    const labels = { gl: 'What gain or loss is recorded on the sale? (Enter a loss as a negative number.)', bv: 'What is the book value of the asset on the date of sale?', acc: 'What is the balance in accumulated depreciation on the date of sale (after updating depreciation)?' };
    const sol = [m === 'SL' ? `Depreciation = (${money(cost)} − ${money(res)}) ÷ ${life} = ${money(S.sl(cost, res, life))} per year.` : `DDB rate = 2/${life}; ` + sch.map((x, k) => `${y0 + k}: ${money(round2(x.exp))}`).join('; ') + '.',
      `Accumulated depreciation to the sale date: ${full} full year${full > 1 ? 's' : ''} = ${money(accNoPartial)}` + (mid ? ` + ${months} months of ${y0 + full} (${money(round2(sch[full].exp))} × ${months}/12 = ${money(round2(sch[full].exp * months / 12))}) = ${money(acc)}` : '') + '.',
      `Book value = ${money(cost)} − ${money(acc)} = ${money(bv)}.`, `Cash ${money(cash)} − book value ${money(bv)} = ${gl >= 0 ? 'gain' : 'loss'} of ${money(Math.abs(gl))}.`,
      `Entry: Dr Cash ${money(cash)}; Dr Accumulated Depreciation ${money(acc)}; ${gl >= 0 ? 'Cr Gain on Sale ' + money(gl) : 'Dr Loss on Sale ' + money(-gl)}; Cr ${a[1]} ${money(cost)} (removed at cost).`, `<b>Answer: ${fmtVal(answer, ask === 'gl' ? 'gl' : 'money')}</b>`];
    return Q({ skill: 'ppe_disposal', obj: ['E3-PPE-OBJ14'].concat(mid ? ['E3-PPE-OBJ10'] : []).concat(m === 'DDB' ? ['E3-PPE-OBJ08'] : ['E3-PPE-OBJ06']), src: ['S15 Ex7', 'S36', 'S37', 'S38 HW4, HW8, HW10, HW11'], method: 'Update depreciation to the sale date, book value = cost − accumulated, gain/loss = cash − book value.', stem, ask: labels[ask], answer, fmt: ask === 'gl' ? 'gl' : 'money', solution: sol, distractors: dist,
      hints: ['How many months of depreciation in the year of sale?', 'Book value = cost − accumulated depreciation.', 'Compare the cash with the BOOK VALUE.'], rounding: 'Exact; within $1.', data: { m, cost, res, life, full, months, cash, ask } });
  };

  // =================== DEBT FINANCING ===================
  const FREQ = { 1: ['annual', 12, 'every December 31'], 2: ['semi-annual', 6, 'every June 30 and December 31'], 12: ['monthly', 1, 'at the end of every month'] };
  const amortTable = (rows, startLabel, P) => tbl(['Payment', 'Interest', 'Principal reduction', 'Balance'], [[startLabel, '', '', money(P)]].concat(rows.map((x, k) => [String(k + 1), money(x.int), money(x.prin), money(x.bal)])));

  G.debt_amort = function (r, level) {
    const c = co(r), k = level === 1 ? R.pick(r, [1, 2]) : level === 2 ? R.pick(r, [2, 12, 1]) : R.pick(r, [12, 2, 12]), months = FREQ[k][1];
    const rate = k === 12 ? R.pick(r, [6, 9, 12]) : R.pick(r, [6, 8, 9, 10, 12]), P = k === 12 ? R.step(r, 50000, 400000, 10000) : R.step(r, 20000, 300000, 5000);
    const nPay = k === 12 ? R.pick(r, [36, 48, 60]) : k === 2 ? R.pick(r, [8, 10, 20]) : R.pick(r, [5, 8, 10]);
    const per = rate / 100 * months / 12, exactPmt = P * per / (1 - Math.pow(1 + per, -nPay)), pmt = Math.ceil(exactPmt / 10) * 10;
    const ask = level === 1 ? R.pick(r, ['int1', 'prin1', 'bal']) : level === 2 ? R.pick(r, ['bal', 'intk', 'bal']) : R.pick(r, k === 12 ? ['fin', 'op', 'bal'] : ['cur', 'bal', 'intk']);
    const m = ask === 'int1' || ask === 'prin1' ? 1 : ask === 'fin' || ask === 'op' ? R.int(r, 3, 6) : ask === 'cur' ? R.int(r, 1, 3) : level === 1 ? 1 : R.int(r, 2, k === 12 ? 4 : 4);
    const rows = S.amortize(P, pmt, rate, months, m + (ask === 'cur' ? 12 / months : 0), 0), y0 = R.int(r, 2025, 2030);
    let answer, label, dist;
    const naive = (j) => P - j * (pmt - rd(P * per)); // interest on original balance every period
    const half = S.amortize(P, pmt, rate / 2, months, m, 0);
    const tf = `${pctS(rate)} × ${months}/12`, HV = (v) => k === 2 ? D(v, 'debt-rate-halved-twice', `This matches using ${pctS(rate / 2)} × 6/12. ${pctS(rate)} is the ANNUAL rate, so each semi-annual payment's interest is balance × ${tf}.`) : D(v, 'other');
    const swap = (what) => D(what === 'int' ? rows[m - 1].prin : rows[m - 1].int, 'debt-int-principal-swap', `This is the ${what === 'int' ? 'principal' : 'interest'} part of payment ${m}. Interest = balance × ${tf}; principal reduction = ${money(pmt)} − interest.`);
    const OB = (v, msg) => D(v, 'debt-off-by-one', msg);
    if (ask === 'int1') { answer = rows[0].int; label = 'How much of the first payment is interest?'; dist = [swap('int'), HV(half[0].int), D(rd(P * rate / 100), 'debt-no-time-factor', `This is a full year of interest (${money(P)} × ${pctS(rate)}). Payments are ${months === 12 ? 'annual' : 'every ' + months + ' month' + (months > 1 ? 's' : '')}, so multiply by ${months}/12.`)]; }
    else if (ask === 'prin1') { answer = rows[0].prin; label = 'By how much does the first payment reduce the loan balance?'; dist = [swap('prin'), HV(half[0].prin), D(pmt, 'debt-int-principal-swap', `This treats the whole ${money(pmt)} payment as principal. First subtract the interest (${money(P)} × ${tf} = ${money(rows[0].int)}).`)]; }
    else if (ask === 'intk') { answer = rows[m - 1].int; label = `How much interest is included in payment number ${m}?`; dist = [D(rows[0].int, 'debt-interest-on-original', `This is the interest on the original ${money(P)} (payment 1). Payment ${m}'s interest uses the balance after payment ${m - 1}: ${money(rows[m - 2].bal)} × ${tf}.`), swap('int'), HV(half[m - 1].int), OB(m > 1 ? rows[m - 2].int : null, `This is the interest in payment ${m - 1}. Payment ${m} uses the balance after payment ${m - 1}.`)]; }
    else if (ask === 'bal') { answer = rows[m - 1].bal; label = `What is the loan balance immediately after payment number ${m}?`; dist = [D(naive(m), 'debt-interest-on-original', `This matches computing interest on the original ${money(P)} every period. Recompute interest on the new, lower balance in each row.`), HV(half[m - 1].bal), OB(m > 1 ? rows[m - 2].bal : P, m > 1 ? `This is the balance after payment ${m - 1}. Go one more row in the table.` : `This is the balance before any payment. Payment 1 reduces it by ${money(rows[0].prin)}.`), D(P - m * pmt, 'debt-int-principal-swap', `This subtracts the full ${money(pmt)} payments. Only the principal part of each payment reduces the balance.`)]; }
    else if (ask === 'fin' || ask === 'op') { const ti = rows.reduce((s, x) => s + x.int, 0), tp = rows.reduce((s, x) => s + x.prin, 0); answer = ask === 'fin' ? tp : ti; label = ask === 'fin' ? `${c} made ${m} payments by December 31, ${y0}. What cash outflow appears in the ${y0} statement of cash flows as a FINANCING activity?` : `${c} made ${m} payments by December 31, ${y0}. What interest paid appears as an OPERATING cash outflow in ${y0}?`; dist = [D(m * pmt, ask === 'fin' ? 'debt-total-cash-as-financing' : 'concept', `This is all ${m} payments (${m} × ${money(pmt)}). Interest paid (${money(ti)}) is operating; principal repaid (${money(tp)}) is financing.`), D(ask === 'fin' ? ti : tp, 'debt-int-principal-swap', ask === 'fin' ? `This is the interest paid (${money(ti)}), an operating outflow. Financing = principal repaid.` : `This is the principal repaid (${money(tp)}), a financing outflow. Operating = interest paid.`), D(ask === 'fin' ? rows[m - 1].prin * m : rows[0].int * m, ask === 'fin' ? 'other' : 'debt-interest-on-original', ask === 'fin' ? null : `This is the first month's interest × ${m}. Interest falls each month as the balance drops; add each row's interest.`)]; }
    else { const nxt = rows.slice(m, m + 12 / months), cur = nxt.reduce((s, x) => s + x.prin, 0); answer = cur; label = `After payment number ${m}, how much of the loan balance (${money(rows[m - 1].bal)}) is a CURRENT liability?`; dist = [D(nxt.length * pmt, 'debt-current-portion', `This is the next 12 months of payments in full. Only the principal part (${money(cur)}) is a current liability; future interest is not a liability yet.`), D(rows[m - 1].bal - cur, 'debt-current-portion', `This is the long-term portion. Current = principal due in the next 12 months.`), D(nxt[0].prin, 'debt-current-portion', `This is only the next payment's principal. The next 12 months hold ${nxt.length} payments: add the principal of each.`), D(nxt.reduce((s, x) => s + x.int, 0), 'debt-int-principal-swap', `This is the interest in the next 12 months. The current liability is the PRINCIPAL due in the next 12 months.`)]; }
    const startM = k === 12 ? 12 - (ask === 'fin' || ask === 'op' ? m : R.int(r, 1, 6)) : k === 2 ? R.pick(r, [6, 0]) : 0;
    const stem = `On ${MONTHS[startM]} 1, ${y0}, ${c} borrowed ${money(P)} ${k === 12 ? 'on a mortgage to buy a building' : 'from its bank on a note payable'} at ${pctS(rate)} annual interest${k === 1 ? '' : ' compounded ' + (k === 2 ? 'semi-annually' : 'monthly')}. ${FREQ[k][0][0].toUpperCase() + FREQ[k][0].slice(1)} payments of ${money(pmt)} are made ${k === 12 ? 'at the end of every month, starting one month after the loan' : 'at the end of every ' + (k === 2 ? 'six months' : 'year') + ', starting ' + months + ' months after the loan'}. Round each calculation to the nearest whole dollar.`;
    const shown = rows.slice(0, ask === 'cur' ? m + 12 / months : m);
    const sol = [`Interest each payment = current balance × ${pctS(rate)} × ${months}/12 (use the annual rate times the fraction of a year — don't halve the rate twice; Debt M1 [07:47]).`, `Principal reduction = ${money(pmt)} − interest; new balance = old balance − principal reduction.`, amortTable(shown, 'Start', P)]
      .concat(ask === 'fin' || ask === 'op' ? [`Interest paid is an operating outflow; principal repaid is a financing outflow (Debt M2 [13:26]).`] : ask === 'cur' ? ['Current portion = principal reductions in the next 12 months (the next rows of the table); the rest is long-term (S52 HW2b, HW7c).'] : [])
      .concat([`<b>Answer: ${money(answer)}</b>`]);
    return Q({ skill: 'debt_amort', obj: ['E3-DEBT-OBJ01'].concat(k === 12 ? ['E3-DEBT-OBJ03'] : []).concat(ask === 'fin' || ask === 'op' ? ['E3-DEBT-OBJ04'] : []).concat(ask === 'cur' ? ['E3-DEBT-OBJ05'] : []),
      src: k === 12 ? ['S40 Ex2', 'S43', 'S44', 'S51 HW1, HW5'] : ['S40 Ex1', 'S41', 'S42', 'S51 HW7'], method: 'Amortization table: interest = balance × annual rate × months/12; principal = payment − interest.', stem, ask: label, answer, solution: sol, distractors: dist,
      hints: ['Interest = balance × rate × months between payments ÷ 12.', 'Principal reduction = payment − interest.', 'Carry the new balance to the next row.'], rounding: 'Each row rounded to the nearest dollar, as the problem states.', data: { P, pmt, rate, months, m, ask } });
  };

  G.debt_lease = function (r, level) {
    const c = co(r), n = R.pick(r, [3, 4, 5, 6, 7, 8, 10]), rate = R.pick(r, [5, 6, 8, 9, 10, 12, 15]), pmt = R.step(r, 2000, 80000, 500), econ = n + R.int(r, 1, 5);
    const transfer = R.chance(r, 0.5), method = level === 3 && R.chance(r, 0.35) ? 'DDB' : 'SL', life = transfer ? econ : n;
    const pv = rd(pmt * factor('PVA', rate, n)), rows = S.leaseTable(pv, pmt, rate, n), amort = method === 'SL' ? rd(pv / life) : rd(pv * 2 / life);
    const ask = level === 1 ? R.pick(r, ['pv', 'amort', 'int1']) : level === 2 ? R.pick(r, ['amort', 'bal', 'intk', 'pv']) : R.pick(r, ['exp1', 'last', 'bal', 'amort']);
    const yk = ask === 'intk' || ask === 'bal' ? R.int(r, 2, n - 1) : 1, y0 = R.int(r, 2025, 2030);
    let answer, label, dist;
    const wrongLife = method === 'SL' ? rd(pv / (transfer ? n : econ)) : rd(pv * 2 / (transfer ? n : econ));
    const amTxt = method === 'SL' ? `${money(pv)} ÷ ${life}` : `${money(pv)} × 2/${life}`, lifeWhy = `This uses a ${transfer ? n : econ}-year life. The equipment ${transfer ? `becomes ${c}'s property, so use its ${econ}-year economic life` : `goes back to the lessor, so use the ${n}-year lease term`}: ${amTxt} = ${money(amort)}.`;
    const undisc = `This uses the undiscounted payments (${num(n)} × ${money(pmt)} = ${money(pmt * n)}). The leased asset and liability are recorded at the PRESENT VALUE: ${money(pmt)} × PVA factor ${fx(factor('PVA', rate, n))} = ${money(pv)}.`;
    if (ask === 'pv') { answer = pv; label = `At what amount should ${c} record the leased asset and lease liability on January 1, ${y0}?`; dist = [D(pmt * n, 'debt-lease-undiscounted', undisc), D(rd(pmt * factor('PVA', rate, n) * (1 + rate / 100)), 'tvm-due-on-ordinary', `This multiplies by ${(1 + rate / 100).toFixed(2)}. The first payment is December 31, ${y0}, at the END of the first year, so it is an ordinary annuity.`), D(rd(pmt * factor('FVA', rate, n)), 'tvm-wrong-table', `This uses the future value of an annuity table. The lease is recorded at its value TODAY (present value of an annuity).`)]; }
    else if (ask === 'amort') { answer = amort; label = `What is the annual amortization expense on the leased asset${method === 'DDB' ? ' for ' + y0 : ''}?`; dist = [D(wrongLife, 'debt-lease-life', lifeWhy), D(rd(pmt * n / life), 'debt-lease-undiscounted', `This amortizes the undiscounted payments (${money(pmt * n)}). Amortize the recorded present value, ${money(pv)}.`), D(rows[0].int, 'concept', `This is the first year's interest expense on the liability (${money(pv)} × ${pctS(rate)}). Amortization is the asset's expense: ${amTxt}.`)]; }
    else if (ask === 'int1') { answer = rows[0].int; label = `How much interest expense is recorded with the first lease payment on December 31, ${y0}?`; dist = [D(rows[0].prin, 'debt-int-principal-swap', `This is the principal part (${money(pmt)} − ${money(rows[0].int)}). Interest = ${money(pv)} × ${pctS(rate)}.`), D(rd(pmt * n * rate / 100), 'debt-lease-undiscounted', `This applies ${pctS(rate)} to the undiscounted ${money(pmt * n)}. Interest is on the liability's present value, ${money(pv)}.`), D(rd(pmt * rate / 100), 'other')]; }
    else if (ask === 'intk') { answer = rows[yk - 1].int; label = `How much interest expense is recorded on December 31, ${y0 + yk - 1}?`; dist = [D(rows[0].int, 'debt-interest-on-original', `This is the first year's interest on ${money(pv)}. In ${y0 + yk - 1}, interest uses the balance after the ${y0 + yk - 2} payment: ${money(rows[yk - 2].bal)} × ${pctS(rate)}.`), D(rows[yk - 1].prin, 'debt-int-principal-swap', `This is the principal part of the ${y0 + yk - 1} payment. Interest = beginning balance × ${pctS(rate)}.`), D(rows[yk - 2].int, 'debt-off-by-one', `This is the ${y0 + yk - 2} interest. Go one more row in the lease table.`)]; }
    else if (ask === 'bal') { answer = rows[yk - 1].bal; label = `What is the lease liability balance on December 31, ${y0 + yk - 1}, after that day's payment?`; dist = [D(pv - yk * pmt, 'debt-int-principal-swap', `This subtracts the full ${money(pmt)} payments. Only the principal part of each payment reduces the liability.`), D(pv - yk * amort, 'debt-lease-amort-as-liability', `This subtracts amortization (${money(amort)} a year). Amortization reduces the leased ASSET; the liability falls by each payment's principal.`), D(rows[yk - 2].bal, 'debt-off-by-one', `This is the balance at December 31, ${y0 + yk - 2}. Go one more row in the lease table.`), D(pv - yk * (pmt - rows[0].int), 'debt-interest-on-original', `This uses the first year's principal reduction every year. Interest falls as the balance drops, so the principal part grows each year.`)]; }
    else if (ask === 'exp1') { answer = rows[0].int + amort; label = `What total expense does the lease add to ${c}'s ${y0} income statement?`; dist = [D(pmt, 'concept', `This is the cash payment. The income statement shows interest expense (${money(rows[0].int)}) plus amortization expense (${money(amort)}), not the payment.`), D(rows[0].int + wrongLife, 'debt-lease-life', lifeWhy), D(rows[0].int, 'debt-lease-forgot-amort', `This is interest only. Add amortization of the leased asset: ${amTxt} = ${money(amort)}.`), D(amort, 'debt-lease-forgot-interest', `This is amortization only. Add interest on the liability: ${money(pv)} × ${pctS(rate)} = ${money(rows[0].int)}.`)]; }
    else { const unforced = rd(rows[n - 2].bal * rate / 100); answer = rows[n - 1].int; label = `How much interest expense is recorded with the final payment on December 31, ${y0 + n - 1}?`; dist = [D(unforced, 'debt-lease-last-row', `This is ${money(rows[n - 2].bal)} × ${pctS(rate)}. In the last row, principal = the remaining balance ${money(rows[n - 2].bal)} and interest = ${money(pmt)} − ${money(rows[n - 2].bal)} (forced to clear rounding).`), D(rows[n - 1].prin, 'debt-int-principal-swap', `This is the principal part of the last payment. Interest is the payment minus the remaining balance.`), D(rows[0].int, 'debt-interest-on-original', `This is the first year's interest on ${money(pv)}. The final interest uses the last remaining balance.`)]; if (Math.abs(unforced - answer) < 0.5) return G.debt_lease(r, level); }
    const stem = `On January 1, ${y0}, ${c} leased equipment. The lease requires ${n} annual payments of ${money(pmt)}, the first on December 31, ${y0}. The interest rate on the lease is ${pctS(rate)}. The equipment's remaining economic life is ${econ} years, and the contract says the equipment ${transfer ? `becomes ${c}'s property at the end of the lease` : 'must be returned to the lessor at the end of the lease'}. ${c} amortizes the leased asset by the <b>${method === 'SL' ? 'straight-line' : 'double-declining-balance'}</b> method. Round all calculations to the nearest whole dollar.`;
    const sol = [`First compute the present value of the lease payments (Debt M3 [02:10]): ${money(pmt)} × PVA factor (${pctS(rate)}, ${n}) ${fx(factor('PVA', rate, n))} = ${money(pv)}. Entry: Dr Leased Asset / Cr Lease Liability ${money(pv)}.`,
      `Life for amortization: ${transfer ? `ownership transfers → economic life, ${econ} years` : `returned to the lessor → lease term, ${n} years`}; residual value is always 0. ${method === 'SL' ? `${money(pv)} ÷ ${life} = ${money(amort)} per year` : `DDB year 1: ${money(pv)} × 2/${life} = ${money(amort)}`} (Dr Amortization Expense / Cr Leased Asset).`,
      `Lease table: interest = balance × ${pctS(rate)}; the last row is forced so the balance ends at exactly zero.` + amortTable(rows.slice(0, ask === 'last' || ask === 'exp1' ? n : Math.max(yk, 1)), 'Jan 1', pv),
      `Each December 31: Dr Interest Expense, Dr Lease Liability / Cr Cash ${money(pmt)}.`, `<b>Answer: ${money(answer)}</b>`];
    return Q({ skill: 'debt_lease', obj: ['E3-DEBT-OBJ07'].concat(ask === 'amort' || ask === 'exp1' ? ['E3-DEBT-OBJ08', 'E3-DEBT-OBJ06'] : []).concat(['int1', 'intk', 'bal', 'last', 'exp1'].indexOf(ask) >= 0 ? ['E3-DEBT-OBJ09'] : []),
      src: ['S40 Ex3', 'S45', 'S47', 'S48', 'S51 HW2, HW4, HW6'], method: 'Lease PV with the PVA table; amortize over lease term (returned) or economic life (transfer); table with forced last row.', stem, ask: label, answer, solution: sol, distractors: dist,
      hints: ['Start with the present value of the lease payments.', 'Returned → lease term; ownership transfers → economic life.', 'Interest = lease liability balance × rate.'], rounding: 'Whole dollars, last row forced to zero.', data: { n, rate, pmt, econ, transfer, method, ask, yk } });
  };

  G.debt_ratios = function (r, level) {
    const c = co(r), TL = R.step(r, 100000, 900000, 5000), LT = R.step(r, TL * 0.4, TL * 0.8, 5000), TE = R.step(r, 100000, 900000, 5000), INT = R.step(r, 5000, 60000, 500), TAX = R.step(r, 2000, 40000, 500), NI = R.step(r, 10000, 200000, 500);
    const de = TL / TE, tie = (NI + TAX + INT) / INT, ask = level === 1 ? R.pick(r, ['de', 'tie']) : level === 2 ? R.pick(r, ['de', 'tie', 'ni']) : R.pick(r, ['ni', 'tl', 'tie']);
    let answer, label, fmt = 'ratio', dist, sol, stem;
    const facts = [['Long-term liabilities', money(LT)], ['Total liabilities', money(TL)], ["Total stockholders' equity", money(TE)], ['Net income', money(NI)], ['Interest expense', money(INT)], ['Income tax expense', money(TAX)]];
    if (ask === 'de') { answer = round2(de); label = 'What is the debt-to-equity ratio?'; dist = [D(round2(LT / TE), 'debt-de-longterm', `This uses long-term liabilities only (${money(LT)}). Debt-to-equity uses TOTAL liabilities, ${money(TL)}.`), D(round2(TE / TL), 'ratio-inverted', `This is equity ÷ liabilities. Debt-to-equity = ${money(TL)} ÷ ${money(TE)}.`), D(round2(TL / (TL + TE)), 'other')]; sol = [`Debt-to-equity = total liabilities ÷ total stockholders' equity = ${money(TL)} ÷ ${money(TE)} = ${num(de, 2)}.`, de > 1 ? `Liabilities are ${num((de - 1) * 100, 0)}% larger than equity.` : `Equity is larger than liabilities.`]; stem = `Selected data for ${c}:` + tbl(['Item', 'Amount'], facts); }
    else if (ask === 'tie') { answer = round2(tie); label = 'What is the times interest earned ratio?'; const tieW = (miss) => `This leaves ${miss} out of the numerator. TIE = (net income ${money(NI)} + tax ${money(TAX)} + interest ${money(INT)}) ÷ interest ${money(INT)}.`; dist = [D(round2(NI / INT), 'debt-tie-numerator', tieW('income tax and interest expense')), D(round2((NI + INT) / INT), 'debt-tie-numerator', tieW('income tax expense')), D(round2(INT / (NI + TAX + INT)), 'ratio-inverted', `This is interest ÷ EBIT, the ratio upside down.`), D(round2((NI + TAX) / INT), 'debt-tie-numerator', tieW('interest expense'))]; sol = [`TIE = (net income + income tax expense + interest expense) ÷ interest expense = (${money(NI)} + ${money(TAX)} + ${money(INT)}) ÷ ${money(INT)} = ${num(tie, 2)} times.`, 'The numerator is EBIT (earnings before interest and taxes). Higher is better.']; stem = `Selected data for ${c}:` + tbl(['Item', 'Amount'], facts); }
    else if (ask === 'ni') { const t2 = R.pick(r, [2, 2.5, 3, 4, 5, 6, 8]); answer = t2 * INT - TAX - INT; if (answer <= 0) return G.debt_ratios(r, level); fmt = 'money'; label = 'What was net income?'; stem = `${c}'s times interest earned ratio was ${num(t2, 2)}. Interest expense was ${money(INT)} and income tax expense was ${money(TAX)}.`; const niW = (miss) => `This stops at EBIT minus ${miss}. TIE × interest = EBIT ${money(t2 * INT)}; net income = EBIT − tax ${money(TAX)} − interest ${money(INT)}.`; dist = [D(t2 * INT, 'debt-tie-numerator', `This is EBIT (${num(t2, 2)} × ${money(INT)}). Net income = EBIT − tax ${money(TAX)} − interest ${money(INT)}.`), D(t2 * INT - INT, 'debt-tie-numerator', niW('interest only; subtract tax too')), D(t2 * INT - TAX, 'debt-tie-numerator', niW('tax only; subtract interest too'))]; sol = [`EBIT = TIE × interest = ${num(t2, 2)} × ${money(INT)} = ${money(t2 * INT)}.`, `Net income = EBIT − tax − interest = ${money(t2 * INT)} − ${money(TAX)} − ${money(INT)} = ${money(answer)}.`]; }
    else { const d2 = R.pick(r, [0.6, 0.75, 0.8, 1.2, 1.25, 1.3, 1.5, 2]); answer = d2 * TE; fmt = 'money'; label = 'What are total liabilities?'; stem = `${c} has total stockholders' equity of ${money(TE)} and a debt-to-equity ratio of ${num(d2, 2)}.`; dist = [D(TE / d2, 'ratio-inverted', `This divides equity by the ratio. Debt-to-equity = liabilities ÷ equity, so liabilities = ${num(d2, 2)} × ${money(TE)}.`), D(TE * (1 + d2), 'other'), D(TE * (d2 - 1), 'other')]; sol = [`Debt-to-equity = liabilities ÷ equity → liabilities = ${num(d2, 2)} × ${money(TE)} = ${money(answer)}.`]; }
    return Q({ skill: 'debt_ratios', obj: ['E3-DEBT-OBJ10'], src: ['S49', 'S50', 'S51 HW3'], method: 'Debt-to-equity and times interest earned (and their rearrangements).', stem, ask: label, answer, fmt, solution: sol.concat([`<b>Answer: ${fmtVal(answer, fmt)}</b>`]), distractors: dist, hints: ['Which numbers go on top and bottom of the ratio?', 'TIE numerator = net income + tax + interest.'], rounding: 'Ratios to 2 decimals.', data: { TL, LT, TE, INT, TAX, NI, ask } });
  };

  // =================== EQUITY FINANCING ===================
  G.eq_issue = function (r, level) {
    const c = co(r), cls = level === 1 ? 'common' : R.pick(r, ['common', 'preferred']), par = cls === 'preferred' ? R.pick(r, [20, 25, 50, 60, 100]) : R.pick(r, [1, 2, 5, 10, 12, 20]);
    const sh = R.step(r, 1000, 80000, 500), price = par + R.pick(r, [1, 2, 3, 4, 5, 6, 8, 10, 12, 15]);
    const ask = level === 1 ? R.pick(r, ['pic', 'stock']) : level === 2 ? R.pick(r, ['pic', 'avg']) : 'avg2';
    let answer, label, fmt = 'money', dist, sol, stem, sh2 = 0, price2 = 0;
    if (ask === 'pic' || ask === 'stock') { answer = ask === 'pic' ? sh * (price - par) : sh * par; stem = `${c} issues ${num(sh)} shares of its ${money(par)} par value ${cls} stock for ${money(price)} per share.`; label = ask === 'pic' ? `What amount is credited to Paid-in Capital – ${cls === 'common' ? 'Common' : 'Preferred'}?` : `What amount is credited to ${cls === 'common' ? 'Common' : 'Preferred'} Stock?`; const SA = cls === 'common' ? 'Common Stock' : 'Preferred Stock', PA = `Paid-in Capital – ${cls === 'common' ? 'Common' : 'Preferred'}`; dist = ask === 'pic' ? [D(sh * price, 'eq-stock-at-proceeds', `This is the full cash received (${num(sh)} × ${money(price)}). ${SA} gets the par part (${money(sh * par)}); ${PA} gets only the excess over par.`), D(sh * par, 'concept', `This is the par amount, which is credited to ${SA}. ${PA} gets the excess: ${num(sh)} × (${money(price)} − ${money(par)}).`), D(price - par, 'other')] : [D(sh * price, 'eq-stock-at-proceeds', `This is the full cash received. ${SA} is credited only for par: ${num(sh)} × ${money(par)}.`), D(sh * (price - par), 'concept', `This is the excess over par, which goes to ${PA}. ${SA} gets shares × par: ${num(sh)} × ${money(par)}.`)]; sol = [`Cash = ${num(sh)} × ${money(price)} = ${money(sh * price)}.`, `Stock account = shares × PAR = ${num(sh)} × ${money(par)} = ${money(sh * par)}.`, `Excess over par → Paid-in Capital: ${num(sh)} × (${money(price)} − ${money(par)}) = ${money(sh * (price - par))}.`, `Entry: Dr Cash ${money(sh * price)}; Cr ${cls === 'common' ? 'Common' : 'Preferred'} Stock ${money(sh * par)}; Cr Paid-in Capital – ${cls === 'common' ? 'Common' : 'Preferred'} ${money(sh * (price - par))}. No effect on net income.`]; }
    else if (ask === 'avg') { const tre = R.step(r, 100, sh * 0.2, 100); answer = price; fmt = 'pershare'; stem = `${c}'s balance sheet shows: ${cls === 'common' ? 'Common' : 'Preferred'} stock (${money(par)} par, ${num(sh)} shares issued, ${num(sh - tre)} shares outstanding) ${money(sh * par)}; Paid-in capital – ${cls} ${money(sh * (price - par))}.`; label = `What was the average price per share at which the ${cls} stock was issued?`; dist = [D(round2(sh * price / (sh - tre)), 'eq-avg-outstanding', `This divides by the ${num(sh - tre)} OUTSTANDING shares. Divide by the ${num(sh)} shares ISSUED.`), D(par, 'eq-avg-par-only', `This is par value only. Issue price = (stock ${money(sh * par)} + paid-in capital ${money(sh * (price - par))}) ÷ ${num(sh)} issued shares.`), D(price - par, 'concept', `This is only the paid-in capital (excess over par) per share. Add par: (stock + paid-in capital) ÷ issued shares.`)]; sol = ['When stock is issued, the issue price is split between the stock account (par) and paid-in capital (excess) (Equity M7 [01:31]).', `Average issue price = (${money(sh * par)} + ${money(sh * (price - par))}) ÷ ${num(sh)} ISSUED shares = ${money(price, { cents: true })}.`]; }
    else { sh2 = R.step(r, 1000, 50000, 500); price2 = par + R.pick(r, [2, 4, 5, 7, 9, 11, 14]); if (price2 === price) return G.eq_issue(r, level); const tot = sh * price + sh2 * price2; answer = round2(tot / (sh + sh2)); fmt = 'pershare'; stem = `${c} issued ${num(sh)} shares of ${money(par)} par ${cls} stock for ${money(price)} per share in March and ${num(sh2)} more shares for ${money(price2)} per share in October.`; label = 'What is the average issue price per share, and so what total paid-in capital does this class carry? Enter the average issue price.'; dist = [D(round2((price + price2) / 2), 'concept', `This is a simple average of ${money(price)} and ${money(price2)}. Weight by shares: total proceeds ${money(tot)} ÷ ${num(sh + sh2)} shares.`), D(round2((sh * (price - par) + sh2 * (price2 - par)) / (sh + sh2)), 'concept', `This is only the excess over par per share. The issue price includes par: ${money(tot)} ÷ ${num(sh + sh2)}.`)]; sol = [`Total proceeds = ${num(sh)} × ${money(price)} + ${num(sh2)} × ${money(price2)} = ${money(tot)}.`, `Average = ${money(tot)} ÷ ${num(sh + sh2)} shares = ${money(answer, { cents: true })} (weighted by shares, not a simple average of the two prices).`, `Paid-in capital = ${money(tot)} − ${num(sh + sh2)} × ${money(par)} = ${money(tot - (sh + sh2) * par)}.`]; }
    return Q({ skill: 'eq_issue', obj: ['E3-EQ-OBJ02'].concat(ask === 'avg' || ask === 'avg2' ? ['E3-EQ-OBJ11'] : ['E3-EQ-OBJ03']), src: ['S53 Ex1', 'S54', 'S56', 'S57', 'S70 HW3, HW5'], method: 'Stock at par; excess to paid-in capital; average price = (stock + PIC) ÷ issued shares.', stem, ask: label, answer, fmt, solution: sol.concat([`<b>Answer: ${fmtVal(answer, fmt)}</b>`]), distractors: dist, hints: ['The stock account only ever holds par value.', 'Issue price = par + paid-in capital per share.'], rounding: 'Exact (per-share to cents).', data: { sh, par, price, ask, cls, sh2, price2 } });
  };

  G.eq_treasury = function (r, level) {
    const c = co(r), par = R.pick(r, [1, 2, 5, 10, 12]), p0 = par + R.pick(r, [3, 5, 6, 8, 10]), N = R.step(r, 10000, 100000, 1000), T = R.step(r, N * 0.1, N * 0.5, 100), cost = p0 + R.pick(r, [-2, -1, 1, 2, 3, 4, 5]);
    const noPrior = level === 3 && R.chance(r, 0.3), r1 = noPrior ? 0 : R.step(r, T * 0.2, T * 0.45, 100), p1 = cost + R.pick(r, [1, 2, 3, 4]), r2 = R.step(r, T * 0.15, Math.max(T * 0.15, (T - r1) * 0.9), 100), p2 = cost - R.pick(r, [1, 2, 3, 4, 5, 6]);
    if (p2 <= 0 || r1 + r2 > T) return G.eq_treasury(r, level);
    const picT = r1 * (p1 - cost), short = r2 * (cost - p2), split = S.reissueBelow(short, picT);
    const ask = level === 1 ? R.pick(r, ['pict1', 'ts', 'out1']) : level === 2 ? R.pick(r, ['re', 'picdebit', 're']) : R.pick(r, ['re', 'out', 'tsbal', 'pictbal']);
    let answer, label, fmt = 'money', dist;
    if (ask === 'pict1') { answer = picT; label = `How much is credited to Paid-in Capital – Treasury on the first reissue?`; dist = [D(r1 * (p1 - par), 'concept', `This measures the excess over par. For treasury shares the excess is over the reacquisition COST: ${num(r1)} × (${money(p1)} − ${money(cost)}).`), D(r1 * p1, 'eq-ts-at-reissue', `This is the total cash received. Treasury Stock is credited at cost (${money(r1 * cost)}); only the excess over cost goes to Paid-in Capital – Treasury.`), D(r1 * (p1 - p0), 'concept', `This measures the excess over the ORIGINAL issue price ${money(p0)}. Use the treasury COST ${money(cost)}: ${num(r1)} × (${money(p1)} − ${money(cost)}).`)]; }
    else if (ask === 'ts') { answer = T * cost; label = 'At what amount is the treasury stock purchase recorded?'; dist = [D(T * par, 'eq-ts-at-par', `This is ${num(T)} × par ${money(par)}. Treasury stock is recorded at what was paid: ${num(T)} × ${money(cost)}.`), D(T * p0, 'concept', `This uses the original issue price ${money(p0)}. Treasury stock is recorded at the reacquisition cost ${money(cost)} per share.`)]; }
    else if (ask === 'out1') { answer = N - T + r1; fmt = 'shares'; label = 'How many shares are outstanding after the first reissue?'; dist = [D(N, 'eq-treasury-outstanding', `${num(N)} is shares ISSUED. Outstanding = issued − treasury shares still held (${num(T)} − ${num(r1)}).`), D(N - T, 'concept', `This is outstanding right after the buyback. The ${num(r1)} reissued shares are outstanding again.`), D(N - r1, 'other')]; }
    else if (ask === 're') { answer = split.re; label = 'How much is debited to Retained Earnings on the second (below-cost) reissue? (Enter 0 if none.)'; dist = [D(short, 'eq-ignored-pict', `This puts the whole ${money(short)} shortfall in Retained Earnings. First use Paid-in Capital – Treasury (${money(picT)} available), then Retained Earnings for the rest.`), D(Math.abs(short - picT), short > picT ? 'other' : 'concept', short > picT ? null : `This is what is left in Paid-in Capital – Treasury. Its ${money(picT)} balance covers the whole ${money(short)} shortfall, so Retained Earnings is not debited (enter 0).`)]; }
    else if (ask === 'picdebit') { answer = split.pic; label = 'How much is debited to Paid-in Capital – Treasury on the second (below-cost) reissue?'; dist = [D(short, 'eq-pict-negative', `This debits the whole ${money(short)} shortfall to Paid-in Capital – Treasury, but it only has ${money(picT)}. It can go down to zero; the rest goes to Retained Earnings.`), D(0, 'eq-ignored-pict', `Paid-in Capital – Treasury has a ${money(picT)} balance from the first reissue; use it before Retained Earnings.`), D(r2 * (p0 - p2), 'concept', `This compares the reissue price with the ORIGINAL issue price ${money(p0)}. The shortfall is measured against the treasury cost ${money(cost)}.`)]; }
    else if (ask === 'out') { answer = N - T + r1 + r2; fmt = 'shares'; label = 'How many shares are outstanding after both reissues?'; dist = [D(N, 'eq-treasury-outstanding', `${num(N)} is shares ISSUED. Outstanding = issued − treasury shares still held (${num(T - r1 - r2)}).`), D(N - T, 'concept', `This is outstanding right after the buyback. The ${num(r1 + r2)} reissued shares are outstanding again.`), D(T - r1 - r2, 'eq-treasury-outstanding', `${num(T - r1 - r2)} is the number of shares still held in treasury. Outstanding = ${num(N)} − ${num(T - r1 - r2)}.`)]; }
    else if (ask === 'tsbal') { answer = (T - r1 - r2) * cost; label = 'What is the balance in Treasury Stock after both reissues?'; dist = [D(T * cost - r1 * p1 - r2 * p2, 'eq-ts-at-reissue', `This removes treasury stock at the reissue prices. It always leaves at cost: (${num(T)} − ${num(r1 + r2)}) × ${money(cost)}.`), D((T - r1 - r2) * par, 'eq-ts-at-par', `This uses par. Treasury Stock is carried at cost: ${num(T - r1 - r2)} × ${money(cost)}.`), D(T * cost, 'concept', `This is the original purchase. Each reissue credits Treasury Stock at cost, so ${num(r1 + r2)} × ${money(cost)} has been removed.`)]; }
    else { answer = picT - split.pic; label = 'What is the balance in Paid-in Capital – Treasury after both reissues?'; dist = [D(picT - short, 'eq-pict-negative', `This takes Paid-in Capital – Treasury below zero. It stops at zero and Retained Earnings absorbs the rest.`), D(picT, 'eq-ignored-pict', `This ignores the below-cost reissue, which debits Paid-in Capital – Treasury first (${money(split.pic)}).`)]; }
    const stem = `${c} issued ${num(N)} shares of ${money(par)} par common stock for ${money(p0)} per share. Later it reacquired ${num(T)} of those shares for ${money(cost)} per share.` + (r1 ? ` It then reissued ${num(r1)} treasury shares for ${money(p1)} per share` : '') + (ask === 'pict1' || ask === 'ts' || ask === 'out1' ? '.' : `${r1 ? ', and later' : ' It then'} reissued ${num(r2)} treasury shares for ${money(p2)} per share.`) + (noPrior ? ' No treasury shares had been reissued before.' : '');
    const sol = [`Treasury stock is recorded at reacquisition cost (contra equity, debit): ${num(T)} × ${money(cost)} = ${money(T * cost)} (Equity M3 [01:31]).`]
      .concat(r1 ? [`Reissue above cost: Dr Cash ${money(r1 * p1)}; Cr Treasury Stock ${money(r1 * cost)} (at cost); Cr Paid-in Capital – Treasury ${money(picT)}. Not a gain.`] : [])
      .concat(ask === 'pict1' || ask === 'ts' || ask === 'out1' ? [] : [`Reissue below cost: shortfall = ${num(r2)} × (${money(cost)} − ${money(p2)}) = ${money(short)}. Take it from PIC–Treasury only down to zero (${money(Math.max(0, picT))} available) → debit ${money(split.pic)}; the rest, ${money(split.re)}, is debited to Retained Earnings (Equity M4 [07:13]-[09:25]).`, `Entry: Dr Cash ${money(r2 * p2)}${split.pic ? '; Dr PIC–Treasury ' + money(split.pic) : ''}${split.re ? '; Dr Retained Earnings ' + money(split.re) : ''}; Cr Treasury Stock ${money(r2 * cost)}.`])
      .concat([`Shares: issued ${num(N)} (never changes); outstanding = issued − treasury still held.`, `<b>Answer: ${fmtVal(answer, fmt)}</b>`]);
    return Q({ skill: 'eq_treasury', obj: ['E3-EQ-OBJ05'].concat(r1 ? ['E3-EQ-OBJ06'] : []).concat(ask === 'pict1' || ask === 'ts' || ask === 'out1' ? [] : ['E3-EQ-OBJ07']).concat(ask === 'out' || ask === 'out1' ? ['E3-EQ-OBJ04'] : []), src: ['S53 Ex2', 'S58', 'S60', 'S61', 'S70 HW3, HW4, HW8'], method: 'Treasury at cost; above-cost excess to PIC–Treasury; below-cost shortfall from PIC–Treasury down to zero, then RE.', stem, ask: label, answer, fmt, solution: sol, distractors: dist,
      hints: ['Treasury shares always leave the books at their COST.', 'How much is in PIC–Treasury from earlier reissues?', 'Any shortfall left after PIC–Treasury hits zero goes to Retained Earnings.'], rounding: 'Exact.', data: { par, p0, N, T, cost, r1, p1, r2, p2, ask } });
  };

  G.eq_dividends = function (r, level) {
    const c = co(r), ppar = R.pick(r, [10, 20, 25, 50, 60, 100]), prate = R.pick(r, [5, 6, 7, 8, 9, 10]), psh = R.step(r, 1000, 20000, 500), annual = S.prefDividend(ppar, prate, psh);
    if (level === 1) {
      const cpar = R.pick(r, [1, 2, 5, 10]), iss = R.step(r, 20000, 300000, 1000), tre = R.step(r, 500, iss * 0.1, 500), dps = R.pick(r, [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5]);
      const common = (iss - tre) * dps, ask = R.pick(r, ['total', 'common', 'pref']), answer = ask === 'total' ? annual + common : ask === 'common' ? common : annual;
      const stem = `${c}'s capital structure: Preferred stock, ${prate}%, ${money(ppar)} par, ${num(psh)} shares issued and outstanding; Common stock, ${money(cpar)} par, ${num(iss)} shares issued; Treasury stock, ${num(tre)} common shares. The board declares the annual preferred dividend and a ${money(dps, { cents: true })} per share common dividend.`;
      const label = { total: 'What total dividend is declared?', common: 'What is the total common dividend?', pref: 'What is the total preferred dividend?' }[ask];
      const pf = `${money(ppar)} par × ${prate}% × ${num(psh)} shares`, onIss = `This pays the common dividend on all ${num(iss)} ISSUED shares. Treasury shares get no dividend: use ${num(iss)} − ${num(tre)} = ${num(iss - tre)} outstanding.`;
      const dist = ask === 'pref' ? [D(prate / 100 * psh, 'eq-pref-div-formula', `This leaves out par value. Preferred dividend = ${pf}.`), D(ppar * psh, 'eq-pref-div-formula', `This is total preferred par, with no dividend rate. Preferred dividend = ${pf}.`), D(annual * 2, 'other')] : [D(ask === 'total' ? annual + iss * dps : iss * dps, 'eq-div-on-treasury', onIss), D(ask === 'total' ? common : common + annual, ask === 'total' ? 'concept' : 'concept', ask === 'total' ? `This is the common dividend only. The total also includes the preferred dividend, ${money(annual)}.` : `This includes the ${money(annual)} preferred dividend. The question asks for the common dividend only.`), D(ask === 'total' ? annual + tre * dps : tre * dps, 'eq-treasury-outstanding', `This pays the dividend on the ${num(tre)} TREASURY shares. Common dividends go to the ${num(iss - tre)} OUTSTANDING shares.`)];
      const sol = [`Preferred dividend = par × rate × shares = ${money(ppar)} × ${prate}% × ${num(psh)} = ${money(annual)}.`, `Common: dividends are paid only on OUTSTANDING shares (none on treasury stock): (${num(iss)} − ${num(tre)}) × ${money(dps, { cents: true })} = ${money(common)}.`, `Declaration date: Dr Dividends / Cr Dividends Payable ${money(annual + common)}; record date: no entry; payment date: Dr Dividends Payable / Cr Cash.`, `<b>Answer: ${money(answer)}</b>`];
      return Q({ skill: 'eq_dividends', obj: ['E3-EQ-OBJ09'], src: ['S53 Ex3', 'S62', 'S63', 'S70 HW3f'], method: 'Preferred = par × rate × shares; common on outstanding shares only.', stem, ask: label, answer, solution: sol, distractors: dist, hints: ['Preferred dividend = par × rate × shares.', 'Do treasury shares get dividends?'], data: { lvl: 1, ppar, prate, psh, iss, tre, dps, ask } });
    }
    const cum = level === 2 ? true : R.chance(r, 0.75), years = level === 2 ? 1 : R.int(r, 3, 5), arrears0 = level === 2 ? annual * R.int(r, 1, 3) : 0;
    const avail = []; for (let y = 0; y < years; y++) avail.push(level === 2 ? R.step(r, annual * 0.5, annual * 5, 500) : R.pick(r, [0, R.step(r, annual * 0.3, annual * 0.9, 500), R.step(r, annual, annual * 3, 500), R.step(r, annual * 1.5, annual * 4, 500)]));
    const res = S.cumulative(annual, avail, arrears0, cum), y0 = R.int(r, 2024, 2029), ask = level === 2 ? R.pick(r, ['common', 'pref']) : R.pick(r, ['common', 'pref', 'arrears']);
    const okYears = res.map((x, k) => k + 1).filter(k => res[k - 1][ask === 'arrears' ? 'arrears' : ask] > 0); if (!okYears.length) return G.eq_dividends(r, level);
    const yk = R.pick(r, okYears);
    const answer = res[yk - 1][ask === 'arrears' ? 'arrears' : ask];
    const alt = S.cumulative(annual, avail, arrears0, !cum)[yk - 1][ask === 'arrears' ? 'arrears' : ask];
    const yName = level === 2 ? 'this year' : String(y0 + yk - 1), arrBefore = yk === 1 ? arrears0 : res[yk - 2].arrears;
    const dist = [D(alt, cum ? 'eq-arrears-ignored' : 'eq-arrears-noncum', cum ? `This treats the preferred as non-cumulative. It is CUMULATIVE: unpaid preferred dividends carry forward as arrears and are paid before common gets anything.` : `This carries unpaid preferred dividends forward as arrears. The stock is NON-cumulative, so unpaid years are lost.`), D(ask === 'common' ? Math.max(0, avail[yk - 1] - annual) : ask === 'pref' ? Math.min(avail[yk - 1], annual) : 0, cum && arrBefore > 0 ? 'eq-arrears-ignored' : 'other', cum && arrBefore > 0 ? `This gives preferred only ${yName}'s ${money(annual)}. Cumulative preferred first gets the ${money(arrBefore)} in arrears as well.` : null), D(ask === 'common' ? avail[yk - 1] : ask === 'pref' ? avail[yk - 1] : annual, 'other')];
    const stem = level === 2 ? `${c} has ${num(psh)} shares of ${prate}%, ${money(ppar)} par cumulative preferred stock outstanding. Preferred dividends are ${num(arrears0 / annual)} year${arrears0 / annual > 1 ? 's' : ''} in arrears. This year the board declares total dividends of ${money(avail[0])}.`
      : `${c} has ${num(psh)} shares of ${prate}%, ${money(ppar)} par <b>${cum ? 'cumulative' : 'non-cumulative'}</b> preferred stock and common stock outstanding. No dividends were in arrears at the start of ${y0}. Total dividends declared:` + tbl(['Year', 'Total dividends'], avail.map((a, k) => [String(y0 + k), money(a)]));
    const label = ask === 'arrears' ? `What are the preferred dividends in arrears at the end of ${y0 + yk - 1}?` : `How much of the ${level === 2 ? 'dividend' : y0 + yk - 1 + ' dividend'} goes to the ${ask === 'common' ? 'common' : 'preferred'} stockholders?`;
    const sol = [`Annual preferred dividend = ${money(ppar)} × ${prate}% × ${num(psh)} = ${money(annual)}.`, cum ? 'Cumulative: preferred must receive all arrears plus this year\'s dividend before common gets anything. Arrears are disclosed in the notes, not recorded as a liability (Equity M6 [01:28]).' : 'Non-cumulative: preferred gets at most this year\'s dividend; unpaid years are lost.',
      tbl(['Year', 'Available', 'Preferred', 'Common', 'Arrears after'], res.map((x, k) => [level === 2 ? 'This year' : String(y0 + k), money(avail[k]), money(x.pref), money(x.common), money(x.arrears)])), `<b>Answer: ${money(answer)}</b>`];
    return Q({ skill: 'eq_dividends', obj: ['E3-EQ-OBJ10', 'E3-EQ-OBJ09'], src: ['S53 Ex4', 'S64', 'S65', 'S70 HW2, HW7'], method: 'Preferred first: arrears (if cumulative) + current year; common gets the rest.', stem, ask: label, answer, solution: sol, distractors: dist, hints: ['Compute the annual preferred dividend first.', cum ? 'Cumulative: unpaid years pile up as arrears.' : 'Non-cumulative: no arrears.', 'Common only gets what is left.'], data: { lvl: level, annual, avail, arrears0, cum, yk, ask, ppar, prate, psh } });
  };

  G.eq_se = function (r, level) {
    const c = co(r), ppar = R.pick(r, [20, 25, 50, 60, 100]), prate = R.pick(r, [5, 6, 7, 8]), psh = R.step(r, 1000, 15000, 500), pprice = ppar + R.pick(r, [2, 5, 8, 10, 12]);
    const cpar = R.pick(r, [1, 2, 5, 9, 10]), ciss = R.step(r, 10000, 100000, 250), cprice = cpar + R.pick(r, [3, 7, 10, 13, 15, 20]), tsh = R.step(r, 250, ciss * 0.1, 250), tcost = cprice + R.pick(r, [-3, -1, 2, 4, 6]);
    const begRE = R.step(r, 50000, 400000, 1000), ni = R.step(r, 40000, 300000, 1000), divs = R.step(r, S.prefDividend(ppar, prate, psh) + 1000, S.prefDividend(ppar, prate, psh) + ni * 0.6, 100), endRE = begRE + ni - divs, pref = psh * ppar;
    const total = pref + ciss * cpar + psh * (pprice - ppar) + ciss * (cprice - cpar) + endRE - tsh * tcost;
    const ask = level === 1 ? R.pick(r, ['pref', 'tcost', 'out']) : level === 2 ? R.pick(r, ['avgc', 'picp', 'tcost', 'total']) : R.pick(r, ['cdiv', 'total', 'avgc']);
    const rows = [[`Preferred stock (${prate}%, ${money(ppar)} par, ${num(psh)} shares issued & outstanding)`, ask === 'pref' ? '?' : money(pref)], [`Common stock (${money(cpar)} par, ${num(ciss)} shares issued, ${ask === 'out' ? '?' : num(ciss - tsh)} outstanding)`, money(ciss * cpar)], ['Paid-in capital – preferred', ask === 'picp' ? '?' : money(psh * (pprice - ppar))], ['Paid-in capital – common', money(ciss * (cprice - cpar))], ['Retained earnings', money(endRE)], [`Less: Treasury stock (${num(tsh)} shares at cost)`, '(' + money(tsh * tcost) + ')'], ["Total stockholders' equity", ask === 'total' ? '?' : money(total)]];
    let answer, label, fmt = 'money', dist, sol;
    if (ask === 'pref') { answer = pref; label = 'What is the balance in preferred stock?'; dist = [D(psh * pprice, 'eq-stock-at-proceeds', `This is the full issue proceeds. Preferred Stock is carried at par: ${num(psh)} × ${money(ppar)}; the excess is in Paid-in capital – preferred.`), D(psh * ppar * prate / 100, 'concept', `This is the annual preferred dividend (par × ${prate}%). The account balance is shares × par.`)]; sol = [`Stock accounts are carried at par: ${num(psh)} × ${money(ppar)} = ${money(pref)}.`]; }
    else if (ask === 'out') { answer = ciss - tsh; fmt = 'shares'; label = 'How many common shares are outstanding?'; dist = [D(ciss, 'eq-treasury-outstanding', `${num(ciss)} is shares ISSUED. Outstanding = issued − ${num(tsh)} treasury shares.`), D(ciss + tsh, 'eq-treasury-outstanding', `This ADDS the ${num(tsh)} treasury shares. Treasury shares are issued but not outstanding: subtract them.`)]; sol = [`Outstanding = issued − treasury = ${num(ciss)} − ${num(tsh)} = ${num(answer)}.`]; }
    else if (ask === 'tcost') { answer = tcost; fmt = 'pershare'; label = 'What was the average cost per share of the treasury stock?'; dist = [D(cpar, 'eq-ts-at-par', `This is par value. Treasury stock is carried at cost: ${money(tsh * tcost)} ÷ ${num(tsh)} shares.`), D(cprice, 'concept', `This is the common stock's average ISSUE price. Treasury stock's cost per share = ${money(tsh * tcost)} ÷ ${num(tsh)} treasury shares.`), D(round2(tsh * tcost / ciss), 'other')]; sol = [`Treasury stock is carried at cost: ${money(tsh * tcost)} ÷ ${num(tsh)} shares = ${money(tcost, { cents: true })}.`]; }
    else if (ask === 'avgc') { answer = cprice; fmt = 'pershare'; label = 'What was the average issue price per share of the common stock?'; dist = [D(round2((ciss * cprice) / (ciss - tsh)), 'eq-avg-outstanding', `This divides by the ${num(ciss - tsh)} OUTSTANDING shares. Divide by the ${num(ciss)} shares ISSUED.`), D(cpar, 'eq-avg-par-only', `This is par value only. Issue price = (common stock + paid-in capital – common) ÷ ${num(ciss)} issued shares.`), D(cprice - cpar, 'concept', `This is only paid-in capital – common per share. Add par: (common stock + paid-in capital – common) ÷ issued shares.`)]; sol = [`(Common stock + PIC–common) ÷ shares ISSUED = (${money(ciss * cpar)} + ${money(ciss * (cprice - cpar))}) ÷ ${num(ciss)} = ${money(cprice, { cents: true })} (Equity M7 [01:31]).`]; }
    else if (ask === 'picp') { answer = psh * (pprice - ppar); label = `If the preferred stock was issued for an average of ${money(pprice)} per share, what is the balance in Paid-in capital – preferred?`; dist = [D(psh * pprice, 'eq-stock-at-proceeds', `This is the full proceeds. Paid-in capital – preferred is only the excess over par: ${num(psh)} × (${money(pprice)} − ${money(ppar)}).`), D(pprice - ppar, 'other')]; sol = [`Proceeds ${num(psh)} × ${money(pprice)} = ${money(psh * pprice)}; par portion ${money(pref)}; PIC = ${money(answer)} (or ${money(pprice - ppar)} × ${num(psh)}).`]; }
    else if (ask === 'total') { answer = total; label = "What is total stockholders' equity?"; dist = [D(total + 2 * tsh * tcost, 'eq-treasury-sign', `This ADDS treasury stock (${money(tsh * tcost)}). It is contra equity: subtract it.`), D(total - endRE, 'concept', `This leaves out retained earnings (${money(endRE)}), which is part of stockholders' equity.`), D(total + tsh * tcost, 'eq-treasury-sign', `This leaves treasury stock out. It is contra equity: subtract ${money(tsh * tcost)}.`)]; sol = [`Add the stock and paid-in capital accounts and retained earnings, then SUBTRACT treasury stock (contra equity): = ${money(total)}.`]; }
    else { const pd = S.prefDividend(ppar, prate, psh); answer = divs - pd; label = `Net income for the year was ${money(ni)} and retained earnings at the beginning of the year were ${money(begRE)}. There were no preferred dividends in arrears. What dividends were paid to common stockholders?`; dist = [D(divs, 'concept', `This is TOTAL dividends (${money(divs)}). Subtract the preferred dividend (${money(pd)}) to get the common dividend.`), D(endRE - begRE, 'eq-re-rollforward', `This is the change in retained earnings (net income − dividends). Dividends = beginning RE + net income − ending RE = ${money(divs)}.`), D(divs - pd * 2, 'other')]; sol = [`Retained earnings roll-forward: ${money(begRE)} + ${money(ni)} − dividends = ${money(endRE)} → dividends = ${money(divs)}.`, `Preferred first: ${money(ppar)} × ${prate}% × ${num(psh)} = ${money(pd)}.`, `Common = ${money(divs)} − ${money(pd)} = ${money(answer)}.`]; }
    const stem = `The stockholders' equity section of ${c} at year-end:` + tbl(['Account', 'Amount'], rows);
    return Q({ skill: 'eq_se', obj: ['E3-EQ-OBJ11', 'E3-EQ-OBJ08'].concat(ask === 'out' ? ['E3-EQ-OBJ04'] : []).concat(ask === 'avgc' || ask === 'picp' || ask === 'pref' ? ['E3-EQ-OBJ02'] : []), src: ['S53 Ex5', 'S66', 'S67', 'S70 HW1, HW5, HW9'], method: 'Back out balances from the equity section (par, average price, treasury cost, RE roll-forward).', stem, ask: label, answer, fmt, solution: sol.concat([`<b>Answer: ${fmtVal(answer, fmt)}</b>`]), distractors: dist, hints: ['Stock accounts are at par; treasury stock is at cost.', 'Average issue price uses ISSUED shares.'], rounding: 'Exact.', data: { ppar, prate, psh, pprice, cpar, ciss, cprice, tsh, tcost, begRE, ni, divs, ask } });
  };

  G.eq_ratios = function (r, level) {
    const c = co(r), beg = R.step(r, 200000, 900000, 1000), ni = R.step(r, 20000, 250000, 1000), ppar = R.pick(r, [10, 20, 50, 100]), prate = R.pick(r, [5, 6, 7, 8]), psh = R.step(r, 1000, 10000, 500), pd = S.prefDividend(ppar, prate, psh);
    const iss = R.step(r, 10000, 120000, 500), tre = R.step(r, 0, iss * 0.15, 500), out = iss - tre, cdps = R.pick(r, [0.5, 1, 1.5, 2]), cd = out * cdps, end = beg + ni - pd - cd, price = R.step(r, 10, 120, 1);
    if (ni - pd <= 0 || end <= 0) return G.eq_ratios(r, level);
    const eps = (ni - pd) / out, ask = level === 1 ? R.pick(r, ['roe', 'eps']) : level === 2 ? R.pick(r, ['roe', 'eps', 'pe']) : R.pick(r, ['roe_ni', 'eps_ni', 'pe']);
    let answer, label, fmt, dist, sol, stem;
    const niGiven = ask !== 'roe_ni' && ask !== 'eps_ni';
    stem = `${c}: total stockholders' equity was ${money(beg)} on January 1 and ${money(end)} on December 31. ${niGiven ? `Net income was ${money(ni)}. ` : `Retained earnings rose from ${money(beg * 0.4)} to ${money(beg * 0.4 + ni - pd - cd)} during the year; ${c} declared and paid the annual preferred dividend and a ${money(cdps, { cents: true })} per share common dividend. `}Preferred stock: ${prate}%, ${money(ppar)} par, ${num(psh)} shares outstanding. Common: ${num(iss)} shares issued, ${num(tre)} held in treasury. Market price per common share: ${money(price)}.`;
    if (ask === 'roe' || ask === 'roe_ni') { answer = round2(ni / ((beg + end) / 2) * 100); fmt = 'pct'; label = 'What is return on equity (ROE)?'; const avgW = (which, v) => `This divides by ${which} equity (${money(v)}). ROE uses AVERAGE equity: (${money(beg)} + ${money(end)}) ÷ 2 = ${money((beg + end) / 2)}.`; dist = [D(round2(ni / end * 100), 'used-ending-not-average', avgW('ending', end)), D(round2(ni / beg * 100), 'used-ending-not-average', avgW('beginning', beg)), D(round2((ni - pd) / ((beg + end) / 2) * 100), 'concept', `This subtracts preferred dividends. In this course ROE = net income ÷ average total stockholders' equity; preferred dividends are subtracted only in EPS.`)]; sol = [`Average equity = (${money(beg)} + ${money(end)}) ÷ 2 = ${money((beg + end) / 2)}.`, `ROE = ${money(ni)} ÷ ${money((beg + end) / 2)} = ${num(answer, 2)}%.`]; }
    else if (ask === 'eps' || ask === 'eps_ni') { answer = round2(eps); fmt = 'pershare'; label = 'What are earnings per share (EPS)?'; dist = [D(round2(ni / out), 'eq-eps-pref', `This leaves preferred dividends in. EPS = (${money(ni)} − ${money(pd)}) ÷ ${num(out)}.`), D(round2((ni - pd) / iss), 'eq-div-on-treasury', `This divides by ${num(iss)} ISSUED shares. EPS uses ${num(out)} OUTSTANDING shares (treasury shares excluded).`), D(round2((ni - pd - cd) / out), 'concept', `This also subtracts the common dividend. EPS subtracts only preferred dividends.`)]; sol = [`Preferred dividends = ${money(ppar)} × ${prate}% × ${num(psh)} = ${money(pd)}.`, `Common shares outstanding = ${num(iss)} − ${num(tre)} = ${num(out)}.`, `EPS = (${money(ni)} − ${money(pd)}) ÷ ${num(out)} = ${money(answer, { cents: true })}.`]; }
    else { answer = round2(price / eps); fmt = 'ratio'; label = 'What is the price-earnings (P/E) ratio?'; dist = [D(round2(price / (ni / out)), 'eq-eps-pref', `This uses EPS without subtracting preferred dividends. EPS = (${money(ni)} − ${money(pd)}) ÷ ${num(out)}.`), D(round2(eps / price), 'ratio-inverted', `This is EPS ÷ price. P/E = price ÷ EPS.`), D(round2(price / ((ni - pd) / iss)), 'eq-div-on-treasury', `This uses EPS based on ISSUED shares. Use the ${num(out)} OUTSTANDING shares.`)]; sol = [`EPS = (${money(ni)} − ${money(pd)}) ÷ ${num(out)} = ${money(round2(eps), { cents: true })}.`, `P/E = market price ÷ EPS = ${money(price)} ÷ ${money(round2(eps), { cents: true })} = ${num(answer, 2)}.`]; }
    if (!niGiven) sol.unshift(`Net income from the retained-earnings roll-forward: ending − beginning + dividends = ${money(ni - pd - cd)} + ${money(pd)} + ${money(cd)} = ${money(ni)} (dividends: preferred ${money(pd)}; common ${num(out)} × ${money(cdps, { cents: true })} = ${money(cd)}).`);
    return Q({ skill: 'eq_ratios', obj: ['E3-EQ-OBJ12'].concat(niGiven ? [] : ['E3-EQ-OBJ11', 'E3-EQ-OBJ09']), src: ['S68', 'S69', 'S70 HW6'], method: 'ROE = NI ÷ average equity; EPS = (NI − preferred dividends) ÷ common shares outstanding; P/E = price ÷ EPS.', stem, ask: label, answer, fmt, solution: sol.concat([`<b>Answer: ${fmtVal(answer, fmt)}</b>`]), distractors: dist, hints: ['Average equity = (beginning + ending) ÷ 2.', 'EPS subtracts preferred dividends and uses outstanding shares.'], rounding: 'ROE to 2 decimals of a percent; EPS to cents; P/E to 2 decimals.', data: { beg, end, ni, pd, out, iss, price, ask } });
  };

  // ---------- concept questions live in js/content.js (static banks, each tagged with objective IDs) ----------

  // ---------- MC conversion ----------
  function toMC(q, r) {
    if (q.type === 'mc' || q.type === 'steps') return q;
    const opts = [{ v: q.answer, tag: null }], gapMin = gapFor(q);
    const farEnough = (v) => opts.every(o => Math.abs(o.v - v) >= gapMin);
    q.distractors.forEach(d => { if (opts.length < 5 && farEnough(d.v) && !((q.fmt === 'shares' || q.fmt === 'years') && d.v <= 0)) opts.push(d); });
    const mult = [1.1, 0.9, 1.2, 0.8, 1.05, 0.95, 1.15, 0.85, 1.3, 0.7, 1.5, 0.6];
    const a = Math.abs(q.answer) || 100, g = q.fmt === 'money' || q.fmt === 'gl' ? Math.max(1, Math.pow(10, Math.floor(Math.log10(a)) - 2)) : q.fmt === 'shares' ? Math.max(1, Math.pow(10, Math.floor(Math.log10(a)) - 2)) : q.fmt === 'years' ? 1 : 0.01;
    let i = 0; while (opts.length < 5 && i < 200) {
      let v0 = i < mult.length ? q.answer * mult[i] : q.answer + (i % 2 ? 1 : -1) * g * 5 * (i - mult.length + 1);
      if (q.fmt === 'years') v0 = q.answer + [1, -1, 2, -2, 3, 4, -3, 5][i % 8] * (q.answer % 1 ? 0.5 : 1);
      if (q.fmt === 'pct' && q.skill && /tvm/.test(q.skill)) v0 = [3, 5, 6, 8, 9, 10, 12, 15, 20, 4, 7, 11][i % 12];
      const v = q.fmt === 'money' || q.fmt === 'gl' || q.fmt === 'shares' ? Math.round(v0 / g) * g : round2(v0);
      if (v !== 0 && farEnough(v) && !((q.fmt === 'shares' || q.fmt === 'years' || q.fmt === 'pct' || q.fmt === 'pershare' || q.fmt === 'ratio') && v <= 0) && !(q.fmt === 'money' && q.answer >= 0 && v < 0)) opts.push({ v, tag: 'other' }); // filler choice: no specific mistake is claimed
      i++;
    }
    const sh = R.shuffle(r, opts);
    return Object.assign({}, q, { type: 'mc', choices: sh.map(o => fmtVal(o.v, q.fmt)), choiceVals: sh.map(o => o.v), choiceTags: sh.map(o => o.tag), choiceWhy: sh.map(o => o.why || null), correct: sh.findIndex(o => o.tag === null) });
  }

  // ---------- mistake feedback (single source of truth for every "Likely mistake" message) ----------
  const escH = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // every distractor whose value is consistent with v (deduplicated); used to admit ambiguity instead of inventing one diagnosis
  function mistakeMatches(q, v) {
    if (!q || !isFinite(v) || !q.distractors) return [];
    const seen = {};
    return q.distractors.filter(x => x && isFinite(x.v) && Math.abs(x.v - v) <= Math.max(q.tol || 1, Math.abs(x.v) * 0.002) && x.tag && x.tag !== 'other')
      .filter(x => { const k = x.tag + '|' + (x.why || ''); if (seen[k]) return false; seen[k] = 1; return true; });
  }
  // diagnosis for a response: { tag, why, alts:[{tag, why}] }. mc: index; num: parsed value
  function diagnoseResp(q, resp) {
    if (q.type === 'mc') {
      const tag = (q.choiceTags && q.choiceTags[resp]) || 'other', why = (q.choiceWhy && q.choiceWhy[resp]) || null;
      const ms = q.choiceVals ? mistakeMatches(q, q.choiceVals[resp]) : [];
      const alts = ms.filter(x => x.tag !== tag || (x.why || null) !== why);
      return { tag, why, alts: tag === 'other' ? [] : alts };
    }
    const ms = mistakeMatches(q, resp);
    if (ms.length) return { tag: ms[0].tag, why: ms[0].why || null, alts: ms.slice(1) };
    return { tag: null, why: null, alts: [] };
  }
  // HTML for the feedback line. Returns '' when no specific mistake can be identified.
  function mistakeHTML(g, opts) {
    opts = opts || {};
    if (!g || g.ok || !g.tag || g.tag === 'other' || !MISTAKES[g.tag]) return '';
    if ((opts.skip || []).indexOf(g.tag) >= 0 && !g.why) return '';
    const one = (tag, why) => `${escH(MISTAKES[tag].label)}. ${escH(why || MISTAKES[tag].fix)}`;
    const all = [{ tag: g.tag, why: g.why }].concat((g.alts || []).filter(a => MISTAKES[a.tag]));
    const uniq = all.filter((a, k) => all.findIndex(b => b.tag === a.tag && (b.why || '') === (a.why || '')) === k);
    if (uniq.length > 1) return `<b>Possible mistakes:</b> your answer is consistent with more than one error, so it can't be pinned to one: ` + uniq.map((a, k) => `(${k + 1}) ${one(a.tag, a.why)}`).join(' ');
    return `<b>${opts.word || 'Likely mistake'}:</b> ${one(g.tag, g.why)}`;
  }

  const SKILLS = {
    tvm_lump: { unit: 'TVM', name: 'Lump sums: future and present value', gen: true, obj: ['E3-TVM-OBJ02', 'E3-TVM-OBJ03', 'E3-TVM-OBJ09'] },
    tvm_solve: { unit: 'TVM', name: 'Lump sums: solve for years or rate', gen: true, obj: ['E3-TVM-OBJ04'] },
    tvm_annuity: { unit: 'TVM', name: 'Annuities: ordinary and annuity due', gen: true, obj: ['E3-TVM-OBJ05', 'E3-TVM-OBJ06', 'E3-TVM-OBJ09'] },
    tvm_payment: { unit: 'TVM', name: 'Annuities: solve for payment, n or rate', gen: true, obj: ['E3-TVM-OBJ07'] },
    tvm_compare: { unit: 'TVM', name: 'Compare alternatives in present value', gen: true, obj: ['E3-TVM-OBJ08'] },
    tvm_concepts: { unit: 'TVM', name: 'TVM concepts and table rules', gen: false, obj: ['E3-TVM-OBJ01', 'E3-TVM-OBJ02', 'E3-TVM-OBJ03', 'E3-TVM-OBJ05', 'E3-TVM-OBJ09'] },
    ppe_capitalize: { unit: 'PPE', name: 'Capitalized cost at acquisition', gen: true, obj: ['E3-PPE-OBJ02'] },
    ppe_lumpsum: { unit: 'PPE', name: 'Lump-sum purchase allocation', gen: true, obj: ['E3-PPE-OBJ03'] },
    ppe_methods: { unit: 'PPE', name: 'Depreciation methods and book value', gen: true, obj: ['E3-PPE-OBJ05', 'E3-PPE-OBJ06', 'E3-PPE-OBJ07', 'E3-PPE-OBJ08', 'E3-PPE-OBJ09', 'E3-PPE-OBJ10'] },
    ppe_change: { unit: 'PPE', name: 'Change in estimate and overhauls', gen: true, obj: ['E3-PPE-OBJ12', 'E3-PPE-OBJ13'] },
    ppe_disposal: { unit: 'PPE', name: 'Sale of PP&E: gain or loss', gen: true, obj: ['E3-PPE-OBJ14', 'E3-PPE-OBJ10'] },
    ppe_concepts: { unit: 'PPE', name: 'PP&E concepts and method comparison', gen: false, obj: ['E3-PPE-OBJ01', 'E3-PPE-OBJ04', 'E3-PPE-OBJ05', 'E3-PPE-OBJ11'] },
    debt_amort: { unit: 'DEBT', name: 'Notes and mortgages: amortization tables', gen: true, obj: ['E3-DEBT-OBJ01', 'E3-DEBT-OBJ03', 'E3-DEBT-OBJ05'] },
    debt_lease: { unit: 'DEBT', name: 'Leases: PV, amortization, lease table', gen: true, obj: ['E3-DEBT-OBJ07', 'E3-DEBT-OBJ08', 'E3-DEBT-OBJ09'] },
    debt_ratios: { unit: 'DEBT', name: 'Debt-to-equity and times interest earned', gen: true, obj: ['E3-DEBT-OBJ10'] },
    debt_concepts: { unit: 'DEBT', name: 'Debt concepts, entries and statement effects', gen: false, obj: ['E3-DEBT-OBJ02', 'E3-DEBT-OBJ04', 'E3-DEBT-OBJ06'] },
    eq_issue: { unit: 'EQ', name: 'Issuing stock and average issue price', gen: true, obj: ['E3-EQ-OBJ02'] },
    eq_treasury: { unit: 'EQ', name: 'Treasury stock: buy and reissue', gen: true, obj: ['E3-EQ-OBJ05', 'E3-EQ-OBJ06', 'E3-EQ-OBJ07'] },
    eq_dividends: { unit: 'EQ', name: 'Dividends, cumulative preferred and arrears', gen: true, obj: ['E3-EQ-OBJ09', 'E3-EQ-OBJ10'] },
    eq_se: { unit: 'EQ', name: 'Reading and rebuilding the equity section', gen: true, obj: ['E3-EQ-OBJ08', 'E3-EQ-OBJ11'] },
    eq_ratios: { unit: 'EQ', name: 'ROE, EPS and P/E', gen: true, obj: ['E3-EQ-OBJ12'] },
    eq_concepts: { unit: 'EQ', name: 'Equity concepts, dates and effects', gen: false, obj: ['E3-EQ-OBJ01', 'E3-EQ-OBJ03', 'E3-EQ-OBJ04', 'E3-EQ-OBJ09'] },
  };
  const UNITS = { TVM: 'Time Value of Money', PPE: 'Property-Plant-Equipment', DEBT: 'Debt Financing', EQ: 'Equity Financing' };
  // Display order everywhere = Prof. Smith's teaching order (Simple Syllabus weeks 11-14). Stored progress is keyed by these IDs, never by position.
  const UNIT_ORDER = ['TVM', 'PPE', 'DEBT', 'EQ'];

  function generate(skill, level, seed) {
    seed = seed === undefined ? Math.floor(Math.random() * 2 ** 31) : seed;
    const r = rng(seed); const q = G[skill](r, level || 2); q.seed = seed; q.level = level || 2; q.unit = SKILLS[q.skill].unit;
    q.id = `${skill}-L${q.level}-${seed}`; q.difficulty = q.level; q.objective = q.obj[0];
    return q;
  }

  root.ENGINE = { rng, R, S, G, MISTAKES, SKILLS, UNITS, UNIT_ORDER, TABLE, TABLE_RATES, TABLE_N, TERMS, factor, generate, toMC, mistakeMatches, diagnoseResp, mistakeHTML, money, num, fmtVal, round2, rd, tbl, tacct, gapFor, Q, D, co, pctS, fx, MONTHS, ord, pickTerm, amortTable }; // Q..amortTable shared with js/engine-plus.js
})(typeof window !== 'undefined' ? window : globalThis);
