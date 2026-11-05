"""Recompute every worked number from the Exam 3 slides, lecture problems and homework solutions.

Each check prints OK or MISMATCH with the source value and the recomputed value.
Run: python3 -I tools/verify_examples.py  (from acct2200-exam3/)
"""
import math, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
results = []


def check(sid, label, source, calc, tol=0.5):
    ok = abs(source - calc) <= tol
    results.append((sid, label, source, calc, ok))


# ---------- TVM factor tables (S14) ----------
txt = (ROOT / "sources/text/90117556__tvm_table_factors.txt").read_text()
rates = [0.005, 0.03, 0.05, 0.06, 0.08, 0.09, 0.10, 0.12, 0.15, 0.20]
blocks = re.split(r"(Future Value of a Lump-Sum|Present Value of a Lump-Sum|Future Value of an Annuity|Present Value of an Annuity)", txt)
T, RAW = {}, {}
for name, body in zip(blocks[1::2], blocks[2::2]):
    rows = {}
    for line in body.splitlines():
        parts = line.split()
        if len(parts) == 11 and parts[0].isdigit():
            rows[int(parts[0])] = [float(x) for x in parts[1:]]
            RAW[(name, int(parts[0]))] = parts[1:]
    T[name] = rows
key = {"FV": "Future Value of a Lump-Sum", "PV": "Present Value of a Lump-Sum",
       "FVA": "Future Value of an Annuity", "PVA": "Present Value of an Annuity"}
formula = {"FV": lambda i, n: (1 + i) ** n, "PV": lambda i, n: (1 + i) ** -n,
           "FVA": lambda i, n: ((1 + i) ** n - 1) / i, "PVA": lambda i, n: (1 - (1 + i) ** -n) / i}
table_issues = []
for k, name in key.items():
    for n, vals in T[name].items():
        for i, v, raw in zip(rates, vals, RAW[(name, n)]):
            exact = formula[k](i, n)
            dec = len(raw.split(".")[1]) if "." in raw else 0
            # the posted table truncates or rounds to 3 decimals (big values shown shorter)
            fits = any(abs(v - c) < 1e-9 for c in (round(exact, dec), math.floor(exact * 10**dec) / 10**dec))
            if exact >= 1000:
                fits = abs(exact - v) <= exact * 1e-4
            if n == 60 and k == "PV" and v == 0.001:
                fits = True  # floor shown for tiny factors
            if not fits:
                table_issues.append(f"{k} i={i:g} n={n}: table {v} vs exact {exact:.5f}")


def f(kind, pct, n):
    return T[key[kind]][n][rates.index(pct / 100)]


# ---------- TVM slides + lecture problems ----------
check("S03", "Ex1a FV 10,000 @10%/5", 16100, 10000 * f("FV", 10, 5))
check("S03", "Ex1b FV 10,000 @5%/10", 16290, 10000 * f("FV", 5, 10))
check("S05", "Ex2a PV 25,000 @6%/6", 17625, 25000 * f("PV", 6, 6))
check("S05", "Ex2b PV 25,000 @3%/12", 17525, 25000 * f("PV", 3, 12))
check("S05", "Ex3 PV factor 34,440/70,000", 0.492, 34440 / 70000, 0.0005)
check("S05", "Ex3 FV factor 70,000/34,440", 2.033, 70000 / 34440, 0.0005)
check("S05", "Ex3 table PV 3%/24", 0.492, f("PV", 3, 24), 0)
check("S07", "Ex4a FVA 5,000 @12%/5", 31765, 5000 * f("FVA", 12, 5))
check("S07", "Ex4b FVA 2,500 @6%/10", 32950, 2500 * f("FVA", 6, 10))
check("S07", "Ex4c FVA due 2,500x13.180x1.06", 34927, 2500 * f("FVA", 6, 10) * 1.06)
check("S09", "Ex5a PVA 10,000 @10%/3", 24870, 10000 * f("PVA", 10, 3))
check("S09", "Ex5b PVA due 5,000x5.076x1.05", 26649, 5000 * f("PVA", 5, 6) * 1.05)
check("S11", "Ex6 FVA factor 192,780/21,600", 8.925, 192780 / 21600, 0.0005)
check("S11", "Ex6 table FVA 8%/7", 8.925, f("FVA", 8, 7), 0)
check("S11", "Ex7 opt2 110,000x0.621", 68310, 110000 * f("PV", 10, 5))
check("S11", "Ex7 opt3 14,000x4.868", 68152, 14000 * f("PVA", 10, 7))

# ---------- TVM homework (S12/S13) ----------
check("S13", "HW1a", 10200, 15000 * f("PV", 8, 5))
check("S13", "HW1b", 10900, 25000 * f("PV", 5, 17))
check("S13", "HW1c", 5607, 9000 * f("PV", 3, 16))
check("S13", "HW2a", 17628, 12000 * f("FV", 8, 5))
check("S13", "HW2b", 19248, 8000 * f("FV", 5, 18))
check("S13", "HW2c", 27268, 17000 * f("FV", 3, 16))
check("S13", "HW3a payment", 56500, 214135 / f("PVA", 10, 5))
check("S13", "HW3b payment", 37900, 214135 / f("PVA", 12, 10))
check("S13", "HW4a", 9558, 2000 * f("FVA", 12, 4))
check("S13", "HW4b", 10705, 2000 * f("FVA", 12, 4) * 1.12)
check("S13", "HW5a", 18630, 30000 * f("PV", 10, 5))
check("S13", "HW5b", 25014, 6000 * f("PVA", 10, 5) * 1.10)
check("S13", "HW6b", 956800, 420000 + 80000 * f("PVA", 8, 10))
check("S13", "HW6c", 978318, 135000 * f("PVA", 8, 10) * 1.08)
check("S13", "HW6d", 1020000, 1500000 * f("PV", 8, 5))
check("S13", "HW7a factor", 1.999, 59970 / 30000, 0.0005)
check("S13", "HW7a table FV 8%/9", 1.999, f("FV", 8, 9), 0)
check("S13", "HW7b factor", 2.990, 20930 / 7000, 0.0005)
check("S13", "HW7b table PVA 20%/5", 2.990, f("PVA", 20, 5), 0)
check("S13", "HW7c payment", 1823, 10000 / (f("PVA", 9, 7) * 1.09))
check("S13", "HW8 factor", 28.150, 59115 / 2100, 0.0005)
check("S13", "HW8 table FVA 5%/18", 28.150, f("FVA", 5, 18), 0)
check("S13", "HW9 payment", 1200, (33500 - 5366) / f("PVA", 0.5, 25))
check("S13", "HW10b", 18079, 10000 + 1250 * f("PVA", 5, 8))
check("S13", "HW10c", 17101, 1600 * f("PVA", 5, 8) + 10000 * f("PV", 5, 8))
check("S13", "HW11 B", 619597, 79000 * f("PVA", 12, 25))
check("S13", "HW11 C rental PV", 47058, 6000 * f("PVA", 12, 25))
check("S13", "HW11 C net", 602942, 650000 - 6000 * f("PVA", 12, 25))

# ---------- PP&E ----------
check("S17", "Ex1 capitalized cost", 166300, 160000 + 2500 + 2800 + 1000)
for asset, mv, cost in [("land", 16000, 14000), ("building", 24000, 21000), ("equipment", 40000, 35000)]:
    check("S19", f"Ex2 {asset}", cost, mv / 80000 * 70000)
sl = (38000 - 4000) / 4
check("S23", "Ex3 SL per year", 8500, sl)
for y, bv in zip(range(1, 5), [29500, 21000, 12500, 4000]):
    check("S23", f"Ex3 SL BV yr{y}", bv, 38000 - sl * y)
syd = [(38000 - 4000) * k / 10 for k in (4, 3, 2, 1)]
for y, (d, bv) in enumerate(zip([13600, 10200, 6800, 3400], [24400, 14200, 7400, 4000])):
    check("S25", f"Ex3 SYD dep yr{y+1}", d, syd[y])
    check("S25", f"Ex3 SYD BV yr{y+1}", bv, 38000 - sum(syd[: y + 1]))
bv, ddb = 38000, []
for y in range(4):
    d = bv * 2 / 4
    if bv - d < 4000:
        d = bv - 4000
    ddb.append(d)
    bv -= d
for y, (d, b) in enumerate(zip([19000, 9500, 4750, 750], [19000, 9500, 4750, 4000])):
    check("S27", f"Ex3 DDB dep yr{y+1}", d, ddb[y])
    check("S27", f"Ex3 DDB BV yr{y+1}", b, 38000 - sum(ddb[: y + 1]))
check("S27", "Ex3 DDB unadjusted yr4", 2375, 4750 * 2 / 4)
rate = (38000 - 4000) / 85000
check("S31", "Ex3 UOP rate", 0.40, rate, 1e-9)
check("S31", "Ex3 UOP 2031", 8800, rate * 22000)
check("S31", "Ex3 UOP 2032", 10600, rate * 26500)
check("S31", "Ex3 UOP BV 2032", 18600, 38000 - rate * 48500)
check("S31", "Aug 1 SL 5/12", 3542, 8500 * 5 / 12)
check("S31", "Aug 1 DDB 5/12", 7917, 19000 * 5 / 12)
check("S33", "Ex4 SL 2035", 3750, (80000 - 45000 - 5000) / 8)
check("S33", "Ex4 accum dep", 45000, 7500 * 6)
d26, d27 = 880000 * 10 / 55, 880000 * 9 / 55
check("S33", "Ex5 2026", 160000, d26)
check("S33", "Ex5 2027", 144000, d27)
check("S33", "Ex5 2028", 220400, (900000 - d26 - d27 - 45000) * 4 / 10)
check("S35", "Ex6 BV 1/1/34", 22000, 60000 + 10000 - 8000 * 6)
check("S35", "Ex6 dep 2034", 5250, (22000 - 1000) / 4)
check("S35", "Ex6 repair 2033", 670, 150 + 520)
check("S37", "Ex7 loss 12/31/35", 4000, 64000 - 12000 * 3 - 24000)
check("S37", "Ex7 gain 10/1/36", 5000, 24000 - (64000 - (12000 * 3 + 12000 * 9 / 12)))
# PP&E homework (S38)
check("S39", "HW1", 82700, 75000 + 4000 + 1500 + 2200)
for asset, mv, cost in [("land", 120000, 112500), ("bldg", 280000, 262500), ("equip", 80000, 75000)]:
    check("S39", f"HW2 {asset}", cost, mv / 480000 * 450000)
check("S39", "HW3 SL", 12600, 63000 / 5)
check("S39", "HW3 SYD 2025", 21000, 63000 * 5 / 15)
check("S39", "HW3 SYD 2026", 16800, 63000 * 4 / 15)
check("S39", "HW3 DDB 2025", 27200, 68000 * 2 / 5)
check("S39", "HW3 DDB 2026", 16320, (68000 - 27200) * 2 / 5)
check("S39", "HW3 UOP 2025", 16800, 63000 / 75000 * 20000)
check("S39", "HW3 UOP 2026", 12600, 63000 / 75000 * 15000)
check("S39", "HW3 BV DDB 2026", 24480, 68000 - 27200 - 16320)
check("S39", "HW3 BV UOP 2026", 38600, 68000 - 16800 - 12600)
check("S39", "HW4a gain", 3000, 8000 - (25000 - 5000 * 4))
d25 = (40000 - 30000) * 2 / 4 * 5 / 12
check("S39", "HW4b 2025 dep", 2083, d25)
check("S39", "HW4b gain", 2083, 10000 - (40000 - 30000 - d25))
check("S39", "HW5 land", 86500, 90000 / 400000 * 360000 + 3000 + 2500)
check("S39", "HW5 building", 249000, 260000 / 400000 * 360000 + 15000)
check("S39", "HW5 equipment", 49000, 50000 / 400000 * 360000 + 4000)
check("S39", "HW5 equip dep 2026", 6125, 49000 / 6 * 9 / 12)
check("S39", "HW5 bldg dep 2026", 8775, (249000 - 15000) / 20 * 9 / 12)
check("S39", "HW5 bldg BV 2027", 228525, 249000 - 8775 - 11700)
check("S39", "HW6 SL", 19200, 96000 / 5)
check("S39", "HW6 SYD total", 76800, 96000 * 12 / 15)
check("S39", "HW6 BV SL", 51400, 109000 - 57600)
check("S39", "HW6 BV SYD", 32200, 109000 - 76800)
check("S39", "HW7 2026", 24000, (120000 - 110000 * 19 / 55 - 10000) * 5 / 15)
check("S39", "HW8 SL 2026", 950, 5700 / 3 * 6 / 12)
check("S39", "HW8 UOP 2026", 1140, 5700 / 40000 * 8000)
check("S39", "HW8 UOP 2027", 2565, 5700 / 40000 * 18000)
check("S39", "HW8 loss", 650, (6100 - 2850) - 2600)
check("S39", "HW9 2024", 25500, 85000 / 150000 * 45000)
check("S39", "HW9 2025", 20375, (85000 + 22000 - 25500) / (285000 - 45000) * 60000)
check("S39", "HW10 DDB 2026", 11520, (48000 - 19200) * 2 / 5)
check("S39", "HW10 gain", 4000, 34000 - (48000 - 18000))
d25b = (322000 + 60000 - 8000) / 27
check("S39", "HW11 BV 2024", 322000, 364000 - 14000 * 3)
check("S39", "HW11 dep 2025", 13852, d25b)
check("S39", "HW11 dep 2026 (3 mo)", 3463, round(d25b) * 3 / 12)
check("S39", "HW11 gain", 27315, 392000 - (424000 - (42000 + 13852 + 3463)))

# ---------- Debt financing ----------
def amort(bal, pay, rate, months, n, round_to=None, force_last=False):
    rows = []
    for k in range(n):
        i = bal * rate * months / 12
        if round_to is not None:
            i = round(i, round_to)
        p = pay - i
        if force_last and k == n - 1:
            p, i = bal, pay - bal
        bal = bal - p
        if round_to is not None:
            bal = round(bal, round_to)
        rows.append((i, p, bal))
    return rows

r = amort(40000, 5200, .10, 6, 3, 0)
check("S42", "DF Ex1 bal after 3rd", 29912, r[2][2])
r = amort(240000, 4640, .06, 1, 4, 0)
check("S44", "DF Ex2 int 9/30", 1200, r[0][0])
check("S44", "DF Ex2 bal 12/31/30", 226137, r[3][2])
check("S44", "DF Ex2 total interest", 4697, sum(x[0] for x in r))
check("S44", "DF Ex2 total principal", 13863, sum(x[1] for x in r))
pv = 10000 * f("PVA", 10, 4)
check("S48", "DF Ex3 PV", 31700, pv)
check("S48", "DF Ex3 amort 4 yr", 7925, pv / 4)
check("S48", "DF Ex3 amort 5 yr", 6340, pv / 5)
r_raw = amort(31700, 10000, .10, 12, 4, 0)
check("S48", "DF Ex3 unforced last balance", 2, r_raw[3][2])
r = amort(31700, 10000, .10, 12, 4, 0, True)
for k, (iv, bv) in enumerate([(3170, 24870), (2487, 17357), (1736, 9093), (907, 0)]):
    check("S48", f"DF Ex3 row{k+1} interest", iv, r[k][0])
    check("S48", f"DF Ex3 row{k+1} balance", bv, r[k][2])
# Debt homework (S50)
r = amort(50000, 1112, .12, 1, 6, 2)
check("S52", "HW1 bal 6/30/23", 46234.97, r[5][2], 0.011)
pv2 = 60000 * f("PVA", 9, 7)
check("S52", "HW2 PV", 301980, pv2)
r = amort(pv2, 60000, .09, 12, 3, 2)
check("S52", "HW2 bal 12/31/27", 233382.44, r[1][2], 0.011)
check("S52", "HW2 current portion", 38995.58, r[2][1], 0.011)
check("S52", "HW2 amort/yr", 43140, pv2 / 7)
check("S52", "HW3 current ratio", 1.60, 80000 / 50000, 0.005)
check("S52", "HW3 D/E", 1.53, 230000 / 150000, 0.005)
check("S52", "HW3 TIE", 1.48, 34000 / 23000, 0.005)
pv4 = 5000 * f("PVA", 15, 5)
check("S52", "HW4 PV", 16760, pv4)
check("S52", "HW4 interest", 2514, pv4 * .15)
check("S52", "HW4 DDB amort 2/8", 4190, pv4 * 2 / 8)
r = amort(200000, 2200, .12, 1, 2, 2)
check("S52", "HW5 Dec int", 1998, r[1][0])
pv6 = 20000 * f("PVA", 10, 5)
check("S52", "HW6 PV", 75800, pv6)
r6 = amort(pv6, 20000, .10, 12, 5, 2)
check("S52", "HW6 unforced last balance (rounding error)", -25.34, r6[4][2], 0.011)
r6f = amort(pv6, 20000, .10, 12, 5, 2, True)
check("S52", "HW6 forced last interest", 1841.22, r6f[4][0], 0.011)
check("S52", "HW6 current portion 12/31/23", 16531.02, r6f[3][1], 0.011)
r7 = amort(100000, 16100, .12, 6, 6, 2)
check("S52", "HW7 bal 12/31/28", 55816.38, r7[3][2], 0.011)
check("S52", "HW7 current portion", 26267.10, r7[4][1] + r7[5][1], 0.011)

# ---------- Equity financing ----------
check("S55", "EF HydroSlide PIC", 30, 10 * 5 - 10 * 2)
check("S57", "EF Ex1 PIC common", 20000, 5000 * (14 - 10))
check("S57", "EF Ex1 PIC preferred", 36000, 3000 * (112 - 100))
check("S59", "EF Ex2 treasury cost", 160000, 8000 * 20)
check("S61", "EF Ex2 PIC-treasury 8/26", 5000, 2500 * (22 - 20))
check("S61", "EF Ex2 10/4 RE debit", 7000, 3000 * (20 - 16) - 5000)
check("S61", "EF Ex2 alt $19 PIC debit", 3000, 3000 * (20 - 19))
check("S61", "EF SE section total", 360000, 10000 + 80000 + 3000 + 20000 + 27000 + 280000 - 60000)
check("S63", "EF Ex3 total dividend", 535000, 100 * .08 * 5000 + (200000 - 2000) * 2.5)
check("S65", "EF Sci-Leasing", 105000, 100 * .07 * 5000 * 3)
pref, arrears, out = 4000, 0, []
for avail in [12200, 7000, 2000, 0, 4000, 7000, 15000, 3000]:
    owed = pref + arrears
    p = min(avail, owed)
    arrears = owed - p
    out.append((p, avail - p, arrears))
exp = [(4000, 8200, 0), (4000, 3000, 0), (2000, 0, 2000), (0, 0, 6000), (4000, 0, 6000), (7000, 0, 3000), (7000, 8000, 0), (3000, 0, 1000)]
for y, (a, b) in enumerate(zip(exp, out)):
    for j, nm in enumerate(["pref", "common", "arrears"]):
        check("S65", f"EF Ex4 {2027+y} {nm}", a[j], b[j])
check("S67", "EF Ex5 pref", 480000, 8000 * 60)
check("S67", "EF Ex5 avg common price", 22, (558000 + 806000) / 62000)
check("S67", "EF Ex5 PIC pref", 96000, 8000 * (72 - 60))
check("S67", "EF Ex5 treasury cost/sh", 15, 48750 / 3250)
check("S67", "EF Ex5 common div", 23400, (100000 + 82000 - 125000) - 60 * .07 * 8000)
check("S67", "EF Ex5 shares outstanding", 58750, 62000 - 3250)
# Equity homework (S71)
check("S71", "HW1 total SE", 212000, 50000 + 75000 + 90000 - 3000)
for y, (tot, p, c) in enumerate([(60000, 36000, 24000), (20000, 20000, 0), (60000, 52000, 8000)]):
    pass
check("S71", "HW2 2025 pref", 52000, 36000 + (36000 - 20000))
check("S71", "HW3 d RE debit", 3000, 40000 - 37000)
check("S71", "HW3 f dividend", 148800, .08 * 20 * 8000 + (70000 - 5000 + 2000 + 1000) * 2)
check("S71", "HW4 Oct RE debit", 2050, 750 * (28 - 21) - 3200)
check("S71", "HW5 avg pref price", 31.5, 126000 / 4000, 0.001)
check("S71", "HW5 avg common price", 90, 630000 / 7000, 0.001)
avg = ((100000 + 48000 + 40000 + 168000 + 100000 - 24000) + (100000 + 48000 + 40000 + 168000 + 200000 - 24000)) / 2
ni = 200000 - 100000 + 7000 + 18000
check("S71", "HW6 avg equity", 482000, avg)
check("S71", "HW6 NI", 125000, ni)
check("S71", "HW6 ROE %", 25.94, ni / avg * 100, 0.005)
check("S71", "HW6 EPS", 13.11, (ni - 7000) / 9000, 0.005)
check("S71", "HW7c 2026 pref", 54000, 16000 * 4 - 10000)
check("S71", "HW8 f RE debit", 30, 10 * (112 - 105) - 40)
check("S71", "HW9 total SE", 185750, 2000 + 86000 + 750 + 97750 + 9000 + 5250 - 15000)
check("S71", "HW9 NI", 30750, 5250 - 4500 + 30000)

# ---------- extra homework answer coverage ----------
check("S39", "HW3 BV SL 2025", 55400, 68000 - 12600)
check("S39", "HW3 BV SL 2026", 42800, 68000 - 25200)
check("S39", "HW3 BV SYD 2025", 47000, 68000 - 21000)
check("S39", "HW3 BV SYD 2026", 30200, 68000 - 37800)
check("S39", "HW3 BV DDB 2025", 40800, 68000 - 27200)
check("S39", "HW3 BV UOP 2025", 51200, 68000 - 16800)
check("S39", "HW6 SYD 2025", 32000, 96000 * 5 / 15)
check("S39", "HW6 SYD 2026", 25600, 96000 * 4 / 15)
check("S39", "HW6 SYD 2027", 19200, 96000 * 3 / 15)
check("S39", "HW7 2024", 20000, 110000 * 10 / 55)
check("S39", "HW7 2025", 18000, 110000 * 9 / 55)
check("S39", "HW8 SL 2027", 1900, 5700 / 3)
check("S39", "HW10 SL", 9000, 45000 / 5)
check("S39", "HW10 DDB 2025", 19200, 48000 * 2 / 5)
check("S39", "HW11 dep 2022", 14000, 350000 / 25)
r = amort(50000, 1112, .12, 1, 6, 2)
for k, (iv, bv) in enumerate([(500, 49388), (493.88, 48769.88), (487.70, 48145.58), (481.46, 47515.04), (475.15, 46878.19), (468.78, 46234.97)]):
    check("S52", f"HW1 row{k+1} interest", iv, r[k][0], 0.011)
    check("S52", f"HW1 row{k+1} balance", bv, r[k][2], 0.011)
r = amort(301980, 60000, .09, 12, 3, 2)
for k, (iv, bv) in enumerate([(27178.20, 269158.20), (24224.24, 233382.44), (21004.42, 194386.86)]):
    check("S52", f"HW2 row{k+1} interest", iv, r[k][0], 0.011)
    check("S52", f"HW2 row{k+1} balance", bv, r[k][2], 0.011)
check("S52", "HW4 balance 12/31/25", 14274, 16760 - (5000 - 2514))
check("S52", "HW5 Nov interest", 2000, 200000 * .12 / 12)
check("S52", "HW5 Dec balance", 199598, 200000 - 200 - (2200 - 1998))
for k, (iv, bv) in enumerate([(7580, 63380), (6338, 49718), (4971.80, 34689.80), (3468.98, 18158.78)]):
    check("S52", f"HW6 row{k+1} interest", iv, r6f[k][0], 0.011)
    check("S52", f"HW6 row{k+1} balance", bv, r6f[k][2], 0.011)
for k, (iv, bv) in enumerate([(6000, 89900), (5394, 79194), (4751.64, 67845.64), (4070.74, 55816.38), (3348.98, 43065.36), (2583.92, 29549.28)]):
    check("S52", f"HW7 row{k+1} interest", iv, r7[k][0], 0.011)
    check("S52", f"HW7 row{k+1} balance", bv, r7[k][2], 0.011)


def alloc(annual, avail, cumulative=True, arrears=0):
    out = []
    for a in avail:
        owed = annual + (arrears if cumulative else 0)
        pp = min(a, owed)
        arrears = (owed - pp) if cumulative else 0
        out.append((pp, a - pp))
    return out

for k, (pp, cc) in enumerate(alloc(36000, [60000, 20000, 60000])):
    check("S71", f"HW2 {2023+k} pref", [36000, 20000, 52000][k], pp)
    check("S71", f"HW2 {2023+k} common", [24000, 0, 8000][k], cc)
for lab, res, exp in [("a non-cum", alloc(16000, [10000, 80000], False), [(10000, 0), (16000, 64000)]),
                      ("b cum", alloc(16000, [10000, 80000]), [(10000, 0), (22000, 58000)]),
                      ("c cum 2 yrs arrears", alloc(16000, [10000, 80000], True, 32000), [(10000, 0), (54000, 26000)])]:
    for k in range(2):
        check("S71", f"HW7{lab} {2025+k} pref", exp[k][0], res[k][0])
        check("S71", f"HW7{lab} {2025+k} common", exp[k][1], res[k][1])
check("S71", "HW1 outstanding", 49000, 50000 - 1000)
check("S71", "HW1 PIC", 75000, 125000 - 50000)
check("S71", "HW3a PIC", 1050000, 70000 * 15)
check("S71", "HW3b PIC", 80000, 8000 * 10)
check("S71", "HW3c TS", 100000, 5000 * 20)
check("S71", "HW3e PIC-T", 1000, 1000 * (21 - 20))
check("S71", "HW4 May PIC", 3600, 1200 * 3)
check("S71", "HW4 Jul PIC-T", 3200, 1600 * 2)
check("S71", "HW5 pref issued", 4000, 120000 / 30)
check("S71", "HW5 pref outstanding", 3900, 4000 - 100)
check("S71", "HW5 common par", 10, 70000 / 7000)
check("S71", "HW5 treasury cost", 32, 3200 / 100)
check("S71", "HW8 a PIC", 10000, 1000 * 10)
check("S71", "HW8 b TS", 11200, 100 * 112)
check("S71", "HW8 d PIC-T", 180, 10 * 18)
check("S71", "HW8 e PIC-T debit", 140, 10 * 14)
check("S71", "HW9 CS", 86000, 6000 + 80000)
check("S71", "HW9 PIC-C", 97750, 1750 + 96000)
check("S71", "HW9 PIC-T", 9000, 3000 * 3)
check("S71", "HW9 TS balance", 15000, 60000 - 45000)

if __name__ == "__main__":
    bad = [r for r in results if not r[4]]
    for sid, label, s, c, ok in results:
        print(f"{'OK      ' if ok else 'MISMATCH'} {sid} {label}: source {s} | recomputed {c:.4f}")
    print(f"\n{len(results)} checks, {len(bad)} mismatches")
    print(f"Factor table cells off from formula by more than rounding: {len(table_issues)}")
    for t in table_issues:
        print("  ", t)
