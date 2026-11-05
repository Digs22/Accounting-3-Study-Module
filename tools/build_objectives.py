"""Build research/objectives.json, objectives.md and coverage-matrix.csv from one registry.

Source IDs (S##) are from sources/inventory.md. Timestamps are [mm:ss] in that video's transcript.
Run: python3 -I tools/build_objectives.py  (from acct2200-exam3/)
"""
import json, csv, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "research"
OUT.mkdir(exist_ok=True)


def je(name, *lines):
    return {"entry": name, "lines": [{"side": s, "account": a} for s, a in lines]}


O = []


def obj(id, unit, topic, desc, sources, formulas=(), jes=(), difficulty=2, importance="high",
        why="", prereq=(), conventions=(), mistakes=(), hints=(), practice=(), modes_na=()):
    O.append(dict(id=id, unit=unit, topic=topic, description=desc, sources=list(sources),
                  formulas=list(formulas), journal_entries=list(jes), difficulty=difficulty,
                  exam_importance=importance, importance_reason=why, prerequisites=list(prereq),
                  professor_conventions=list(conventions), common_mistakes=list(mistakes),
                  exam_hints=list(hints), practice=list(practice), modes_na=list(modes_na)))


NOJE = ("journal",)

# ======================= TIME VALUE OF MONEY =======================
U = "Time Value of Money"
obj("E3-TVM-OBJ01", U, "Compound vs simple interest; the four TVM cases; reading the factor tables",
    "Explain why TVM is compound interest, name the four cases (FV/PV of a lump sum, FV/PV of an annuity) and find a factor at the intersection of i (top row) and n (left column).",
    ["S02 [00:46]-[02:52]", "S03 p1-2", "S14 (factor tables)"],
    ["Simple interest = P x R x T", "Factor lookup: row n, column i"],
    difficulty=1, importance="high", why="Every TVM, lease and comparison question starts with picking the right table and factor.",
    conventions=["Always use the posted 3-decimal table factors on quizzes and exams, never the exact formula (S02 [10:30]-[11:20]; S04 [06:17]-[06:35]).",
                 "The table lists only n = 3-10, 12, 15-25 and 60 and i = 0.5%, 3, 5, 6, 8, 9, 10, 12, 15, 20% (S14), so exam numbers will be built to land on those cells."],
    mistakes=["Using a calculator-exact factor (e.g. 8.923) instead of the table factor (8.925) gives an answer that won't match the key."],
    hints=["'In answering quiz and exam questions, always use the table factors provided' (slide S03 p4; S02 [11:00])."],
    practice=["S01 Ex1", "S12 HW1-2"], modes_na=NOJE)
obj("E3-TVM-OBJ02", U, "Future value of a lump sum and compounding frequency",
    "Compute FV = PV x FV factor(i, n); adjust i and n whenever compounding is not annual; explain why FV rises as compounding frequency rises.",
    ["S02 [02:52]-[12:33]", "S03 p2-4", "S01 Ex1"],
    ["FV = PV x FVF(i, n)", "i_period = annual rate / compounds per year", "n_periods = years x compounds per year", "FVF = (1 + i)^n", "Interest earned = FV - PV"],
    difficulty=1, why="Basic building block; tested directly and inside comparison problems.",
    prereq=["E3-TVM-OBJ01"],
    conventions=["Adjust i AND n in every TVM case when compounding is not annual (S02 [07:06]-[07:46]).", "Ex1: 10,000 for 5 years at 10% -> 16,100 annual; 16,290 semi-annual (5%, 10 periods)."],
    mistakes=["Adjusting only i or only n.", "Counting periods wrong from dates (Jan 1, 2027 to Dec 31, 2031 = 5 years)."],
    hints=["Professor asks the direction question: more frequent compounding -> higher FV (S02 [11:10]-[11:51])."],
    practice=["S01 Ex1", "S12 HW2"], modes_na=NOJE)
obj("E3-TVM-OBJ03", U, "Present value of a lump sum; discounting",
    "Compute PV = FV x PV factor(i, n); define discounting; explain why PV falls as compounding frequency rises; use the lump-sum reciprocity of PV and FV.",
    ["S04 [00:05]-[09:45]", "S05 p1-3", "S01 Ex2"],
    ["PV = FV x PVF(i, n)", "PVF = 1 / (1 + i)^n", "PVF and FVF are reciprocals (lump sums only)"],
    difficulty=1, why="Needed for deferred-payment options and every comparison problem.",
    prereq=["E3-TVM-OBJ02"],
    conventions=["'Today' is the buzzword for present value (S04 [00:05]).", "Ex2: 25,000 in 3 years at 12% -> 17,625 semi-annual (6%, 6); 17,525 quarterly (3%, 12)."],
    mistakes=["Thinking more frequent compounding raises PV (it lowers it, S04 [06:17]-[07:40]).", "Using the FV table for a 'how much today' question."],
    hints=["Expect a concept MC on the direction of PV vs compounding frequency."],
    practice=["S01 Ex2", "S12 HW1", "S12 HW5a"], modes_na=NOJE)
obj("E3-TVM-OBJ04", U, "Solving a lump sum for the unknown n (or i)",
    "Rearrange PV = FV x PVF to solve for the factor, find it in the table column, and convert periods back to years when compounding is not annual.",
    ["S04 [09:45]-[13:21]", "S05 p4", "S01 Ex3"],
    ["PVF(i, n) = PV / FV", "FVF(i, n) = FV / PV", "years = periods / compounds per year"],
    difficulty=2, importance="med", why="Appears in lecture and homework (HW7a); a natural fill-in.",
    prereq=["E3-TVM-OBJ03"],
    conventions=["Either the PV or the FV table works for lump sums (S04 [09:04]-[09:45]); Ex3 gives 0.492 or 2.033 -> 24 quarterly periods -> 6 years."],
    mistakes=["Reporting 24 years instead of 24 quarters = 6 years (S04 [11:55])."],
    practice=["S01 Ex3", "S12 HW7a"], modes_na=NOJE)
obj("E3-TVM-OBJ05", U, "Annuities: ordinary annuity vs annuity due; future value of an annuity",
    "Identify an annuity (equal payments, equal intervals) and whether payments are at the end (ordinary) or beginning (due) of each period; compute FV of an ordinary annuity and of an annuity due.",
    ["S06 [00:04]-[13:01]", "S07 p1-4", "S01 Ex4"],
    ["FVA = Payment x FVAF(i, n)", "FVA due = Payment x FVAF(i, n) x (1 + i)", "Interest earned = FVA - (payment x number of payments)"],
    difficulty=2, why="Annuity-due adjustment is a classic trap and appears in lecture, homework and Debt.",
    prereq=["E3-TVM-OBJ02"],
    conventions=["'Payment' is ONE payment; never add the payments together (S06 [03:26]-[04:08]).",
                 "Annuity FV and PV are NOT reciprocals; you must decide FV vs PV (S06 [04:08]).",
                 "Annuity due: multiply the ordinary factor by (1 + i) using the SAME adjusted periodic rate (e.g. 1.06 for 12% semi-annual) (S06 [11:32])."],
    mistakes=["Multiplying by (1 + annual rate) instead of (1 + periodic rate).", "Treating beginning-of-period deposits as an ordinary annuity.", "Summing the payments before multiplying."],
    hints=["Wording cues: 'at the end of every period' = ordinary; 'at the beginning', 'first payment due immediately', 'every January 1' = due (S12 HW4b)."],
    practice=["S01 Ex4", "S12 HW4"], modes_na=NOJE)
obj("E3-TVM-OBJ06", U, "Present value of an ordinary annuity and an annuity due",
    "Compute PVA = Payment x PVAF(i, n), and PV of an annuity due = Payment x PVAF x (1 + i); explain interest earned on a PV annuity.",
    ["S08 [00:05]-[09:17]", "S09 p1-3", "S01 Ex5"],
    ["PVA = Payment x PVAF(i, n)", "PVA due = Payment x PVAF(i, n) x (1 + i)", "Interest earned = total payments - PVA"],
    difficulty=2, why="Most used case: it feeds lease liabilities (Debt) and comparison problems.",
    prereq=["E3-TVM-OBJ05"],
    conventions=["Ex5a: 10,000 x 2.487 = 24,870; interest earned 5,130 (S08 [04:22]-[05:42]).", "Ex5b: 5,000 x 5.076 x 1.05 = 26,649 (5%, 6 periods)."],
    mistakes=["Using the FVA table for a PV question.", "Forgetting the (1 + i) for beginning-of-period payments."],
    practice=["S01 Ex5", "S12 HW5b", "S12 HW6"], modes_na=NOJE)
obj("E3-TVM-OBJ07", U, "Solving annuities for the unknown payment, n or i",
    "Rearrange annuity formulas to find the periodic payment, the number of payments, or the interest rate (search a row or column for the factor).",
    ["S10 [00:05]-[04:26]", "S11 p1", "S01 Ex6", "S13 HW3, HW7b-c, HW8, HW9"],
    ["Payment = PVA / PVAF(i, n)", "Payment (due) = PVA / [PVAF(i, n) x (1 + i)]", "FVAF(i, n) = FVA / [Payment x (1 + i)] (annuity due)", "find i: search the n row for the factor"],
    difficulty=3, why="Homework leans hard on this (5 of 11 problems); good fill-in material.",
    prereq=["E3-TVM-OBJ05", "E3-TVM-OBJ06"],
    conventions=["Ex6: 192,780 / (20,000 x 1.08) = 8.925 -> n = 7 deposits (S10 [02:21]-[04:26]).", "Car loan (HW9): monthly 6% -> i = 0.5%, n = 25: payment = 28,134 / 23.445 = 1,200."],
    mistakes=["Dividing by the factor without first multiplying the payment by (1 + i) for an annuity due.", "Using the loan's purchase price instead of price minus down payment (HW9)."],
    hints=["Ask: lump sum or annuity? FV or PV? (S10 [00:51]-[01:36])."],
    practice=["S01 Ex6", "S12 HW3, HW7, HW8, HW9"], modes_na=NOJE)
obj("E3-TVM-OBJ08", U, "Comparing alternatives using present values",
    "Choose between payment options by computing the PV of each option at the same point in time (today) and picking the highest PV to receive or the lowest PV to pay.",
    ["S10 [04:26]-[09:54]", "S11 p2", "S01 Ex7", "S13 HW6, HW10, HW11"],
    ["PV(option) = immediate cash + Payment x PVAF(i, n) [x (1+i) if due] + Lump x PVF(i, n)"],
    difficulty=3, why="Lecture capstone plus 3 homework problems; multi-step MC or fill-in.",
    prereq=["E3-TVM-OBJ03", "E3-TVM-OBJ06"],
    conventions=["Rule of thumb: always compare in present values ('apples to apples') (S10 [05:07]-[05:49]).", "Cash received/paid now is already a PV (S10 [06:29])."],
    mistakes=["Comparing undiscounted totals.", "Mixing FV and PV for different options.", "For a cost decision, picking the highest PV (should be lowest; HW6, HW11)."],
    hints=["Ex7 answer: $70,000 now (PVs 70,000 vs 68,310 vs 68,152)."],
    practice=["S01 Ex7", "S12 HW6, HW10, HW11"], modes_na=NOJE)
obj("E3-TVM-OBJ09", U, "Interest earned and the effect of compounding frequency",
    "Compute total interest earned in lump-sum and annuity cases and state how compounding frequency changes FV (up) and PV (down).",
    ["S02 [06:22], [11:10]", "S04 [06:58]-[09:04]", "S06 [07:46]-[09:17]", "S08 [04:22]-[05:42]"],
    ["Lump sum: interest = FV - PV", "Annuity FV: interest = FVA - sum of deposits", "Annuity PV: interest = sum of payments - PVA"],
    difficulty=1, importance="med", why="He asks it after almost every example; easy concept MC.",
    prereq=["E3-TVM-OBJ02", "E3-TVM-OBJ05"], modes_na=NOJE)

# ======================= PROPERTY-PLANT-EQUIPMENT =======================
U = "Property-Plant-Equipment"
obj("E3-PPE-OBJ01", U, "What PP&E is and its four accountable events",
    "Define PP&E (long-term tangible: land, buildings, equipment) and list the four accountable events: acquisition, capital expenditures, depreciation, sale/disposal.",
    ["S16 [00:05]-[01:31]", "S17 p1"], difficulty=1, importance="low",
    why="Definitions; at most one concept MC.", modes_na=NOJE + ("formula",))
obj("E3-PPE-OBJ02", U, "Capitalized cost at acquisition (historical cost)",
    "Record PP&E at cost = purchase price + all costs to get it ready for use (sales tax, freight, installation, assembly, pre-use repairs, start-up, closing/recording/legal fees, grading land); expense costs incurred after the asset is in use.",
    ["S16 [02:11]-[08:27]", "S17 p1-2", "S15 Ex1", "S39 HW1, HW5"],
    ["Capitalized cost = price + costs to get ready for use"],
    [je("Purchase with post-use repair (Ex1)", ("Dr", "Equipment (capitalized cost)"), ("Dr", "Repair Expense"), ("Cr", "Cash"))],
    difficulty=1, why="Common MC: pick what gets capitalized; also the first step of multi-part problems.",
    prereq=["E3-PPE-OBJ01"],
    conventions=["Ex1: 160,000 + 2,500 + 2,800 + 1,000 = 166,300; the $2,000 repair one month after use is expensed.", "Painting to match decor is NOT capitalized (S39 HW1)."],
    mistakes=["Capitalizing repairs, maintenance or insurance after the asset is in use.", "Expensing installation or freight."],
    practice=["S15 Ex1", "S38 HW1", "S38 HW5"])
obj("E3-PPE-OBJ03", U, "Lump-sum purchases: allocate cost by relative market value",
    "Allocate a single purchase price across land, building and equipment using each asset's share of total market value; debit each asset separately.",
    ["S18 [00:05]-[04:15]", "S19 p1", "S15 Ex2", "S39 HW2, HW5"],
    ["Cost of asset = (asset market value / total market value) x lump-sum price"],
    [je("Lump-sum purchase", ("Dr", "Land"), ("Dr", "Building"), ("Dr", "Equipment"), ("Cr", "Cash"))],
    difficulty=2, why="Fast calc MC; lecture example plus two homework problems.",
    prereq=["E3-PPE-OBJ02"],
    conventions=["Record each asset separately (not one 'PP&E' debit) because they depreciate differently (S18 [03:35]-[04:15]).", "Ex2: 70,000 split 20/30/50% -> 14,000 / 21,000 / 35,000."],
    mistakes=["Recording assets at market value (80,000) instead of cost (70,000).", "Allocating before adding asset-specific get-ready costs (HW5 adds legal/grading to land, renovation to building)."],
    practice=["S15 Ex2", "S38 HW2", "S38 HW5"])
obj("E3-PPE-OBJ04", U, "Capital vs revenue expenditures",
    "Classify costs after acquisition: capital expenditures (improve efficiency, capacity or extend life; large, infrequent) are capitalized; revenue expenditures (ordinary repairs/maintenance) are expensed and never change depreciation.",
    ["S18 [04:15]-[08:24]", "S19 p2", "S34 [00:05]-[05:35]", "S35 p1", "S15 Ex6"],
    [],
    [je("Capital expenditure", ("Dr", "Asset (e.g. Machine/Truck/Building)"), ("Cr", "Cash")),
     je("Revenue expenditure", ("Dr", "Repair Expense"), ("Cr", "Cash"))],
    difficulty=1, why="Concept MC and the first step of the overhaul problems.",
    prereq=["E3-PPE-OBJ02"],
    conventions=["Ex6: purchase 60,000 and overhaul 10,000 are capital; re-lubrication 150 and worn parts 520 are revenue.", "Painting the building (HW11) and tires/oil changes (HW9) are repair expense."],
    mistakes=["Capitalizing a routine repair because it is large.", "Forgetting a capital expenditure triggers a depreciation revision."],
    practice=["S15 Ex6", "S38 HW9", "S38 HW11"], modes_na=("formula",))
obj("E3-PPE-OBJ05", U, "Depreciation concept, adjusting entry, accumulated depreciation, book value",
    "Explain depreciation as cost allocation under the matching concept (not valuation); land is not depreciated; record the year-end adjusting entry; show accumulated depreciation as a contra asset; compute book value; state FS effects.",
    ["S20 [00:04]-[11:04]", "S21 p1-3", "S23 p1"],
    ["Book value = Cost - Accumulated depreciation"],
    [je("Annual depreciation (adjusting)", ("Dr", "Depreciation Expense"), ("Cr", "Accumulated Depreciation"))],
    difficulty=1, why="Underlies every PP&E calculation; FS-effect MC likely.",
    prereq=["E3-PPE-OBJ02"],
    conventions=["'Depreciation has ABSOLUTELY NOTHING to do with the value of an asset' (S21 p1; S20 [01:31]).", "Depreciation: IS expense up, NI down; BS assets down (contra) and RE down; SCF no effect (non-cash) (S20 [09:18]-[10:38])."],
    mistakes=["Saying depreciation reflects falling market value.", "Depreciating land.", "Saying depreciation is a cash outflow."],
    hints=["Book value always declines over time because accumulated depreciation keeps growing (S20 [08:37])."],
    practice=["S15 Ex3"])
obj("E3-PPE-OBJ06", U, "Straight-line depreciation",
    "Compute (cost - residual) / life per year and year-end book values; know that a fully depreciated asset's book value equals its residual value.",
    ["S22 [00:47]-[09:14]", "S23 p2-3", "S15 Ex3"],
    ["SL expense = (Cost - Residual) / Life", "BV(end of year t) = Cost - SL expense x t"],
    [je("Annual depreciation", ("Dr", "Depreciation Expense"), ("Cr", "Accumulated Depreciation"))],
    difficulty=1, why="Most frequent method in homework, change-in-estimate and disposal problems.",
    prereq=["E3-PPE-OBJ05"],
    conventions=["Residual = salvage value (S22 [02:52]).", "Ex3 truck: (38,000 - 4,000) / 4 = 8,500; BVs 29,500 / 21,000 / 12,500 / 4,000.", "Ending BV must equal residual under every method (S22 [07:09]-[08:34])."],
    mistakes=["Forgetting to subtract residual value."], practice=["S15 Ex3", "S38 HW3, HW6, HW10"])
obj("E3-PPE-OBJ07", U, "Sum-of-the-years'-digits depreciation",
    "Compute (cost - residual) x (remaining life / SYD), where the numerator starts at the life and drops by 1 each year and SYD stays constant.",
    ["S24 [00:05]-[09:21]", "S25 p1-2", "S15 Ex3"],
    ["SYD = n(n+1)/2 (e.g. 4 -> 10, 5 -> 15, 7 -> 28, 10 -> 55)", "SYD expense(year k) = (Cost - Residual) x (n - k + 1) / SYD"],
    [je("Annual depreciation", ("Dr", "Depreciation Expense"), ("Cr", "Accumulated Depreciation"))],
    difficulty=2, why="Appears in lecture, change-in-estimate (Ex5, HW7) and HW3, HW6.",
    prereq=["E3-PPE-OBJ06"],
    conventions=["Ex3: 13,600 / 10,200 / 6,800 / 3,400; BVs 24,400 / 14,200 / 7,400 / 4,000."],
    mistakes=["Changing the denominator each year.", "Forgetting residual value (unlike DDB, SYD subtracts it)."],
    practice=["S15 Ex3", "S38 HW3, HW6, HW7"])
obj("E3-PPE-OBJ08", U, "Double-declining-balance depreciation and the residual floor",
    "Compute beginning-of-year book value x (2 / life), ignoring residual in the calculation, and in the final year (or when needed) record only enough to bring book value down to residual value.",
    ["S26 [00:05]-[14:02]", "S27 p1-4", "S15 Ex3"],
    ["DDB expense = Beginning BV x (2 / Life)", "Beginning BV(year 1) = Cost", "Final-year plug: expense = Beginning BV - Residual"],
    [je("Annual depreciation", ("Dr", "Depreciation Expense"), ("Cr", "Accumulated Depreciation"))],
    difficulty=3, why="The residual-floor plug is his favourite DDB trap; DDB also appears in lease amortization (HW4) and disposal (HW4b).",
    prereq=["E3-PPE-OBJ06"],
    conventions=["Residual value is ignored in the DDB calculation (S26 [02:54]-[03:36]) but book value must stop at residual: Ex3 year 4 is 750, not 2,375 (S26 [08:27]-[11:59]).",
                 "Rate 2/life is constant; the declining book value creates the decline (S26 [01:32])."],
    mistakes=["Subtracting residual value before applying 2/life.", "Letting book value fall below residual in the last year.", "Applying 2/life to cost every year."],
    hints=["He notes BV = expense each year in Ex3 only because life = 4 (S26 [07:03]-[07:46]); don't generalize."],
    practice=["S15 Ex3", "S38 HW3, HW10", "S51 HW4"])
obj("E3-PPE-OBJ09", U, "Units-of-production depreciation",
    "Compute a usage rate = (cost - residual) / total estimated usage and multiply by actual usage this year; know UOP best follows matching but needs a measurable usage base.",
    ["S30 [00:04]-[06:56]", "S31 p1-2", "S15 Ex3"],
    ["Usage rate = (Cost - Residual) / Total estimated units", "UOP expense = Usage rate x Actual units this year"],
    [je("Annual depreciation", ("Dr", "Depreciation Expense"), ("Cr", "Accumulated Depreciation"))],
    difficulty=2, why="Lecture plus HW3, HW8, HW9; concept MC on why no partial-year adjustment.",
    prereq=["E3-PPE-OBJ06"],
    conventions=["Ex3: 34,000 / 85,000 = $0.40 per mile; 2031 8,800; 2032 10,600.", "Life in years is not used in UOP (S30 [02:49]-[03:30])."],
    mistakes=["Applying a months/12 adjustment to UOP.", "Using total miles to date instead of this year's miles."],
    practice=["S15 Ex3", "S38 HW3, HW8, HW9"])
obj("E3-PPE-OBJ10", U, "Partial-year depreciation (mid-year purchase or sale)",
    "Multiply a full year of SL, SYD or DDB depreciation by months owned / 12 in the year of purchase or sale; never adjust UOP.",
    ["S30 [07:39]-[10:31]", "S31 p3", "S36 [08:26]-[09:54]", "S39 HW4b, HW5, HW8, HW11"],
    ["Partial-year expense = full-year expense x months owned / 12"],
    difficulty=2, why="Built into the disposal and acquisition homework; easy place to lose points.",
    prereq=["E3-PPE-OBJ06", "E3-PPE-OBJ07", "E3-PPE-OBJ08"],
    conventions=["Aug 1 purchase: SL 8,500 x 5/12 = 3,542; DDB 19,000 x 5/12 = 7,917; UOP stays 8,800 (S31 p3).", "Months count from the purchase month through December (Aug-Dec = 5) and January through the month before the sale date (Oct 1 sale = 9 months)."],
    mistakes=["Counting months wrong (Oct 1 sale = 9 months, not 10).", "Adjusting UOP for time."],
    practice=["S38 HW4b, HW5, HW8, HW11"], modes_na=NOJE)
obj("E3-PPE-OBJ11", U, "Comparing straight-line vs accelerated methods",
    "In the first year SL gives higher NI and higher total assets while accelerated gives a tax advantage; in the last year NI/tax answers flip and total assets are equal; total depreciation over life is the same for all methods.",
    ["S26 [12:39]-[14:02]", "S28 [00:05]-[07:14]", "S29 p1-3", "S39 HW6(3)"],
    [], difficulty=2, why="Pure concept MC that he scripted as Q&A slides; very likely on the exam.",
    prereq=["E3-PPE-OBJ06", "E3-PPE-OBJ07", "E3-PPE-OBJ08"],
    conventions=["Total depreciation over the life is identical; the difference is timing (S26 [13:20]-[14:02])."],
    mistakes=["Saying accelerated methods record more depreciation in total.", "Saying SL has higher assets at the end of the last year (all equal)."],
    hints=["Expect 'which method shows the highest net income in the first year?' style MC with both-first-and-last-year variants."],
    practice=["S38 HW6(3)"], modes_na=NOJE + ("formula",))
obj("E3-PPE-OBJ12", U, "Change in estimate (useful life or residual value)",
    "Never restate past depreciation; depreciate the remaining book value less the (new) residual over the remaining years; for SYD use the remaining-years SYD fraction.",
    ["S32 [00:04]-[11:23]", "S33 p1-2", "S15 Ex4-5", "S39 HW7"],
    ["Revised SL expense = (BV at change - new residual) / remaining years", "Remaining years = new total life - years already depreciated", "Revised SYD expense = (BV - new residual) x (remaining years left / SYD of remaining years)"],
    difficulty=3, why="Two lecture examples + homework; multi-step fill-in candidate.",
    prereq=["E3-PPE-OBJ06", "E3-PPE-OBJ07"],
    conventions=["Not retroactive (S32 [00:45]-[01:32]).", "Ex4: (80,000 - 45,000 - 5,000) / (14 - 6) = 3,750.", "Ex5: (900,000 - 304,000 - 45,000) x 4/10 = 220,400; 4/10 because 4 years remain: 4/(4+3+2+1) (S32 [10:02]-[11:23])."],
    mistakes=["Dividing by the new total life instead of remaining life.", "Using the old residual value.", "For SYD, continuing the original 10/55 sequence."],
    practice=["S15 Ex4", "S15 Ex5", "S38 HW7"], modes_na=NOJE)
obj("E3-PPE-OBJ13", U, "Capital expenditure that revises depreciation",
    "Add the capital expenditure to cost, compute the new book value, and depreciate it (less new residual) over the remaining life; repairs only hit repair expense.",
    ["S34 [05:35]-[10:30]", "S35 p1-2", "S15 Ex6", "S39 HW9, HW11"],
    ["New BV = Cost + capital expenditure - Accumulated depreciation", "Revised expense = (New BV - new residual) / remaining years (or per remaining units for UOP)"],
    [je("Overhaul / improvement", ("Dr", "Asset"), ("Cr", "Cash"))],
    difficulty=3, why="Combines three ideas; appears in lecture and two long homework problems.",
    prereq=["E3-PPE-OBJ04", "E3-PPE-OBJ12"],
    conventions=["Ex6: 60,000 + 10,000 - 48,000 = 22,000; (22,000 - 1,000) / 4 = 5,250; 2033 IS: depreciation 8,000, repair 670; 2034: 5,250 and 0.", "UOP version (HW9): (85,000 + 22,000 - 25,500) / 240,000 remaining miles x 60,000 = 20,375."],
    mistakes=["Leaving the overhaul out of book value.", "Dividing by the total new life (10) instead of remaining (4)."],
    practice=["S15 Ex6", "S38 HW9", "S38 HW11"])
obj("E3-PPE-OBJ14", U, "Sale or disposal: gain or loss and the journal entry",
    "Bring depreciation up to the sale date, compute book value, compare with cash received, and record cash, remove accumulated depreciation and the asset at cost, and record the gain (revenue) or loss (expense).",
    ["S36 [00:05]-[11:17]", "S37 p1-3", "S15 Ex7", "S39 HW4, HW8, HW10, HW11"],
    ["Book value at sale = Cost - Accumulated depreciation to the sale date", "Gain (loss) = Cash received - Book value"],
    [je("Sale at a loss", ("Dr", "Cash"), ("Dr", "Accumulated Depreciation"), ("Dr", "Loss on Sale"), ("Cr", "Asset (at cost)")),
     je("Sale at a gain", ("Dr", "Cash"), ("Dr", "Accumulated Depreciation"), ("Cr", "Gain on Sale"), ("Cr", "Asset (at cost)"))],
    difficulty=2, why="Lecture capstone (4 items in the entry) + 4 homework problems; MC and fill-in friendly.",
    prereq=["E3-PPE-OBJ05", "E3-PPE-OBJ10"],
    conventions=["Remove the asset at its capitalized cost (S36 [04:14]).", "Ex7: Dec 31, 2035 sale -> BV 28,000, loss 4,000; Oct 1, 2036 -> accumulated 45,000, BV 19,000, gain 5,000.", "Gain is a revenue, loss an expense; both on the income statement (S36 [00:46]; S39 HW10)."],
    mistakes=["Removing the asset at book value instead of cost.", "Forgetting the partial-year depreciation before a mid-year sale.", "Comparing cash with cost instead of book value."],
    practice=["S15 Ex7", "S38 HW4, HW8, HW10, HW11"])

# ======================= DEBT FINANCING =======================
U = "Debt Financing"
obj("E3-DEBT-OBJ01", U, "Long-term notes and the amortization table",
    "Split each installment into interest (balance x annual rate x months between payments / 12) and principal reduction (payment - interest), and roll the balance forward.",
    ["S41 [00:05]-[09:14]", "S42 p1-2", "S40 Ex1", "S52 HW7"],
    ["Interest = Beginning balance x annual rate x (months between payments / 12)", "Principal reduction = Payment - Interest", "Ending balance = Beginning balance - Principal reduction"],
    difficulty=2, why="'Amortization tables are a really big deal in this topic' (S45 [07:04]-[07:48]); used in notes, mortgages and leases.",
    prereq=["E3-TVM-OBJ01"],
    conventions=["Use the stated annual rate x months/12; do NOT also halve the rate (that would halve it twice) (S41 [07:47]-[08:31]).", "The denominator is always 12 (S41 [06:23]).", "Ex1: 40,000 at 10% semi-annual, 5,200 payments -> 36,800, 33,440, 29,912."],
    mistakes=["Using 5% x 6/12 for a 10% semi-annual loan.", "Computing interest on the original balance every period."],
    practice=["S40 Ex1", "S51 HW7"], modes_na=NOJE)
obj("E3-DEBT-OBJ02", U, "Journal entries for borrowing and installment payments (notes and mortgages)",
    "Record the borrowing at the amount borrowed and each payment as interest expense plus a reduction of the liability.",
    ["S43 [01:25]-[07:03]", "S44 p1-2", "S40 Ex2", "S52 HW1, HW5, HW7"],
    [],
    [je("Borrow (note or mortgage)", ("Dr", "Cash"), ("Cr", "Notes Payable / Mortgage Payable")),
     je("Installment payment", ("Dr", "Interest Expense"), ("Dr", "Notes Payable / Mortgage Payable"), ("Cr", "Cash"))],
    difficulty=1, why="Same entry every period; JE-selection MC is likely.",
    prereq=["E3-DEBT-OBJ01"],
    conventions=["Accounts never change between payments; only the split changes (S43 [06:23]-[07:03]).", "Ex2 first payment: Dr Interest 1,200, Dr Mortgage Payable 3,440, Cr Cash 4,640."],
    mistakes=["Debiting the whole payment to the liability.", "Recording the mortgage at the total of all payments."],
    practice=["S40 Ex2", "S51 HW1, HW5, HW7"], modes_na=("formula",))
obj("E3-DEBT-OBJ03", U, "Monthly mortgage tables, year-end balance and cash-flow totals",
    "Run a monthly table to a balance-sheet date and total the year's interest (operating outflow) and principal (financing outflow).",
    ["S43 [09:12]-[14:06]", "S44 p2-4", "S40 Ex2"],
    ["Monthly interest = balance x rate x 1/12", "Financing outflow = sum of principal reductions; operating outflow = sum of interest"],
    difficulty=2, why="Lecture requirement 3-4; the year-end balance is classic fill-in.",
    prereq=["E3-DEBT-OBJ01"],
    conventions=["Round to whole dollars when told (Ex2): balance 12/31/30 = 226,137; interest 4,697 (operating); principal 13,863 (financing)."],
    mistakes=["Classifying interest paid as financing.", "Counting the wrong number of payments in the year (Sept 30-Dec 31 = 4)."],
    practice=["S40 Ex2", "S51 HW1, HW5"], modes_na=NOJE)
obj("E3-DEBT-OBJ04", U, "Financial-statement effects of debt payments",
    "State the IS (interest expense, NI down), BS (cash down, liability down by principal, RE down by interest) and SCF (interest operating, principal financing) effects of a payment.",
    ["S43 [07:03]-[09:52]", "S44 p2"], difficulty=1, importance="med",
    why="He walks through it explicitly; concept MC.", prereq=["E3-DEBT-OBJ02"], modes_na=NOJE + ("formula",))
obj("E3-DEBT-OBJ05", U, "Current vs long-term portion of a liability",
    "Classify next year's principal reductions (from the next rows of the amortization table) as current and the rest as long-term.",
    ["S52 HW2b, HW6c, HW7c"],
    ["Current portion = principal reductions in the next 12 months", "Long-term portion = balance - current portion"],
    difficulty=2, importance="med", why="Only in homework solutions (not in the lecture videos), but three times.",
    prereq=["E3-DEBT-OBJ01"],
    conventions=["Complete the next line(s) of the table; HW7: 12,751.02 + 13,516.08 = 26,267.10 current of 55,816.38."],
    mistakes=["Calling the next payment (with interest) the current portion."], practice=["S51 HW2b, HW6c, HW7c"], modes_na=NOJE)
obj("E3-DEBT-OBJ06", U, "Lease basics for the lessee",
    "Define lease, lessee, lessor; at inception record a leased asset and lease liability at the PV of the lease payments; residual value is zero; asset life = lease term if returned, economic life if ownership transfers.",
    ["S45 [00:04]-[07:48]", "S46 p1-2"], difficulty=1,
    why="Rules drive every lease number; concept MC on which life to use is very likely.",
    prereq=["E3-TVM-OBJ06"],
    conventions=["'The first thing that you should do is calculate the present value of the lease payments' (S45 [02:10]).", "Any depreciation method may be used for the leased asset; usually SL (S45 [03:33]-[04:14])."],
    mistakes=["Using economic life when the asset is returned (or lease term when ownership transfers).", "Assuming a residual value for a leased asset."],
    modes_na=NOJE + ("formula",))
obj("E3-DEBT-OBJ07", U, "Lease inception: PV of payments and the entry",
    "Compute PV of the lease payments with the PVA factor (payments at year-end) and record the leased asset and lease liability.",
    ["S47 [00:46]-[02:55]", "S48 p1", "S40 Ex3", "S52 HW2, HW4, HW6"],
    ["Lease PV = Payment x PVAF(i, n)"],
    [je("Lease inception", ("Dr", "Leased Asset"), ("Cr", "Lease Liability"))],
    difficulty=2, why="First number in every lease problem; ties TVM to Debt.",
    prereq=["E3-DEBT-OBJ06", "E3-TVM-OBJ06"],
    conventions=["Ex3: 10,000 x 3.170 = 31,700."], mistakes=["Recording the undiscounted total (40,000)."],
    practice=["S40 Ex3", "S51 HW2, HW4, HW6"])
obj("E3-DEBT-OBJ08", U, "Amortization (depreciation) of the leased asset",
    "Compute annual amortization of the leased asset (PV / life with zero residual for SL, or DDB etc.) and record it.",
    ["S47 [02:55]-[04:57], [13:20]-[15:24]", "S48 p1, p4", "S40 Ex3", "S52 HW2, HW4"],
    ["SL amortization = Lease PV / (lease term or economic life)", "DDB amortization = BV x 2 / life"],
    [je("Annual amortization of leased asset", ("Dr", "Amortization Expense"), ("Cr", "Leased Asset"))],
    difficulty=2, why="Lecture requirements 2 and 5; the life choice is the trap.",
    prereq=["E3-DEBT-OBJ06", "E3-PPE-OBJ06"],
    conventions=["Ex3: returned -> 31,700 / 4 = 7,925; ownership transfers -> 31,700 / 5 = 6,340.", "Credit goes straight to Leased Asset (no accumulated account) (S46 p1)."],
    mistakes=["Crediting Lease Liability for amortization.", "Using the wrong life."],
    practice=["S40 Ex3", "S51 HW2, HW4"])
obj("E3-DEBT-OBJ09", U, "Lease amortization table, final-year rounding plug and payment entries",
    "Build the lease liability table (annual interest = balance x rate x 12/12), force the last principal reduction to equal the remaining balance and back into interest, and record each payment.",
    ["S47 [04:57]-[13:20]", "S48 p2-3", "S40 Ex3", "S52 HW2, HW6"],
    ["Interest = Lease liability balance x rate", "Final year: principal = remaining balance; interest = payment - principal"],
    [je("Lease payment", ("Dr", "Interest Expense"), ("Dr", "Lease Liability"), ("Cr", "Cash"))],
    difficulty=3, why="Longest Debt calculation; the forced-zero last row is a specific professor rule.",
    prereq=["E3-DEBT-OBJ01", "E3-DEBT-OBJ07"],
    conventions=["Ex3 table: 3,170/6,830/24,870; 2,487/7,513/17,357; 1,736/8,264/9,093; last row forced 907/9,093/0 (unforced would leave $2) (S47 [09:10]-[11:57]).",
                 "Two entries every Dec 31: the payment and the asset amortization (S52 HW2)."],
    mistakes=["Leaving a rounding balance on the books.", "Forgetting interest in the first year is on the full PV."],
    practice=["S40 Ex3", "S51 HW2, HW6"])
obj("E3-DEBT-OBJ10", U, "Debt ratios: debt-to-equity and times interest earned",
    "Compute and interpret debt-to-equity (total liabilities / total equity; higher = riskier for creditors) and times interest earned ((NI + tax + interest) / interest; higher is better).",
    ["S49 [00:05]-[06:20]", "S50 p1-2", "S52 HW3"],
    ["Debt-to-equity = Total liabilities / Total stockholders' equity", "TIE = (Net income + Income tax expense + Interest expense) / Interest expense = EBIT / Interest"],
    difficulty=1, importance="med", why="Two formulas + interpretation; quick MC.",
    prereq=[], conventions=["D/E 1.30 means liabilities 30% larger than equity; 0.80 means equity 20% larger (S49 [01:28]-[02:09])."],
    mistakes=["Using long-term liabilities only for D/E.", "Using net income alone as the TIE numerator."],
    practice=["S51 HW3"], modes_na=NOJE)

# ======================= EQUITY FINANCING =======================
U = "Equity Financing"
obj("E3-EQ-OBJ01", U, "Debt vs equity; contributed capital vs retained earnings; preferred vs common",
    "Contrast debt and equity financing; name the two categories of equity; contrast preferred (dividend preference, fixed %, usually no vote) with common (votes, board-set dividends, paid after preferred).",
    ["S54 [00:04]-[05:44]", "S55 p1-2"], difficulty=1, importance="low",
    why="Definitions; concept MC.", modes_na=NOJE + ("formula",))
obj("E3-EQ-OBJ02", U, "Par value and issuing stock",
    "Record stock issuance: cash at the total received, the stock account at par x shares, and the excess in Paid-in Capital labelled by class; preferred and common are accounted for identically.",
    ["S54 [05:44]-[08:30]", "S56 [00:05]-[05:39]", "S55 p2-3", "S57 p1-2", "S53 Ex1", "S71 HW3a-b, HW4, HW8a"],
    ["Stock account = shares issued x par", "Paid-in capital = shares x (issue price - par)"],
    [je("Issue common stock", ("Dr", "Cash"), ("Cr", "Common Stock (par)"), ("Cr", "Paid-in Capital - Common")),
     je("Issue preferred stock", ("Dr", "Cash"), ("Cr", "Preferred Stock (par)"), ("Cr", "Paid-in Capital - Preferred"))],
    difficulty=1, why="Most basic equity entry; appears in nearly every equity problem.",
    prereq=["E3-EQ-OBJ01"],
    conventions=["Label paid-in capital by source (common / preferred / treasury) (S54 [08:30]).", "Ex1: 5,000 x $14 -> CS 50,000, PIC-common 20,000; 3,000 x $112 -> PS 300,000, PIC-preferred 36,000."],
    mistakes=["Crediting the stock account for the full proceeds.", "Recording par value as market value."],
    practice=["S53 Ex1", "S70 HW3, HW4, HW8"])
obj("E3-EQ-OBJ03", U, "Own-stock transactions never affect income; FS effects",
    "State that issuing, buying back and reissuing your own stock never hits the income statement; state BS and SCF (financing) effects.",
    ["S56 [01:30]-[03:33]", "S57 p1", "S58 [02:14]-[03:36]", "S59 p1"], difficulty=1,
    why="'Transactions involving our own stock never affect the income statement' is repeated in four modules.",
    prereq=["E3-EQ-OBJ02"],
    conventions=["PIC-treasury is 'NOT A GAIN' (S61 p1; S60 [05:02])."],
    mistakes=["Recording a gain or loss on treasury stock reissue."], modes_na=NOJE + ("formula",))
obj("E3-EQ-OBJ04", U, "Authorized, issued and outstanding shares",
    "Define the three share counts; outstanding = issued - treasury; give reasons companies buy back stock.",
    ["S56 [05:39]-[08:29]", "S57 p2-3", "S71 HW1a"],
    ["Outstanding shares = Issued shares - Treasury shares"],
    difficulty=1, importance="med", why="Share counts feed dividends and EPS; quick MC.",
    prereq=["E3-EQ-OBJ02"], practice=["S70 HW1a"], modes_na=NOJE)
obj("E3-EQ-OBJ05", U, "Buying treasury stock (cost method)",
    "Record reacquired shares in Treasury Stock (contra equity, debit balance) at reacquisition cost, not par; treasury shares are issued but not outstanding, with no votes or dividends.",
    ["S58 [00:05]-[07:06]", "S59 p1-2", "S53 Ex2", "S71 HW3c, HW8b, HW9"],
    ["Treasury stock balance = shares reacquired x reacquisition cost"],
    [je("Reacquire own shares", ("Dr", "Treasury Stock (cost)"), ("Cr", "Cash"))],
    difficulty=1, why="Starts every treasury sequence.",
    prereq=["E3-EQ-OBJ04"],
    conventions=["Ex2: 8,000 x $20 = 160,000; issued 10,000, outstanding 2,000."],
    mistakes=["Recording treasury stock at par.", "Counting treasury shares as outstanding."],
    practice=["S53 Ex2", "S70 HW3, HW8"])
obj("E3-EQ-OBJ06", U, "Reissuing treasury stock above cost",
    "Debit cash, credit Treasury Stock at reacquisition cost, credit the excess to Paid-in Capital - Treasury.",
    ["S60 [00:47]-[06:26]", "S61 p1", "S53 Ex2", "S71 HW3e, HW4, HW8d"],
    ["PIC - Treasury credit = shares x (reissue price - cost)"],
    [je("Reissue above cost", ("Dr", "Cash"), ("Cr", "Treasury Stock (at cost)"), ("Cr", "Paid-in Capital - Treasury"))],
    difficulty=2, why="Lecture + 3 homework problems.",
    prereq=["E3-EQ-OBJ05"],
    conventions=["Always remove treasury stock at reacquisition cost (S60 [01:29]-[02:54]).", "Ex2 Aug 26: 2,500 x $22 -> TS 50,000, PIC-treasury 5,000; outstanding 4,500."],
    mistakes=["Crediting Treasury Stock at the reissue price.", "Calling the excess a gain."], practice=["S53 Ex2", "S70 HW3, HW4, HW8"])
obj("E3-EQ-OBJ07", U, "Reissuing treasury stock below cost",
    "Debit cash, credit Treasury Stock at cost, debit Paid-in Capital - Treasury for the shortfall but only down to zero, and debit Retained Earnings for any remainder.",
    ["S60 [06:26]-[11:28]", "S61 p2", "S53 Ex2", "S71 HW3d, HW4, HW8e-f"],
    ["Shortfall = shares x (cost - reissue price)", "RE debit = Shortfall - available PIC-Treasury balance (if positive)"],
    [je("Reissue below cost", ("Dr", "Cash"), ("Dr", "Paid-in Capital - Treasury (up to its balance)"), ("Dr", "Retained Earnings (remainder)"), ("Cr", "Treasury Stock (at cost)"))],
    difficulty=3, why="Most-tested equity trap: needs the running PIC-treasury balance from earlier entries.",
    prereq=["E3-EQ-OBJ06"],
    conventions=["Ex2 Oct 4: 3,000 x $16 -> PIC-treasury 5,000 (all of it) + RE 7,000; alternative at $19 -> PIC-treasury 3,000 only (S60 [08:42]-[11:28]).", "If no PIC-treasury exists yet, the whole shortfall goes to RE (S71 HW3d)."],
    mistakes=["Debiting PIC-treasury below zero.", "Debiting PIC-common.", "Ignoring PIC-treasury created by earlier reissues."],
    practice=["S53 Ex2", "S70 HW3, HW4, HW8"])
obj("E3-EQ-OBJ08", U, "Stockholders' equity section presentation",
    "Present contributed capital (stock at par with share counts, all paid-in capital accounts), retained earnings, less treasury stock at cost, and total SE.",
    ["S60 [11:28]-[14:17]", "S61 p3", "S71 HW1b, HW9b"],
    ["Total SE = Preferred + Common + all PIC + Retained earnings - Treasury stock"],
    difficulty=2, importance="med", why="Total-SE fill-ins (HW1, HW9) and the base of reverse-engineering problems.",
    prereq=["E3-EQ-OBJ02", "E3-EQ-OBJ05"],
    conventions=["Issued - outstanding = shares in treasury (S60 [12:51]-[13:34])."],
    mistakes=["Adding treasury stock instead of subtracting.", "Leaving out PIC-treasury."],
    practice=["S70 HW1b", "S70 HW9b"], modes_na=NOJE)
obj("E3-EQ-OBJ09", U, "Cash dividends: amounts, three dates, entries and effects",
    "Compute preferred dividends (par x rate x preferred shares outstanding) and common dividends (rate x common shares outstanding, no treasury); record declaration and payment, no entry at the record date; state FS effects.",
    ["S62 [00:04]-[12:02]", "S63 p1-4", "S53 Ex3", "S71 HW3f, HW6"],
    ["Preferred dividend = Par x Dividend rate x Preferred shares outstanding", "Common dividend = Rate per share x (Issued - Treasury) common shares"],
    [je("Declaration date", ("Dr", "Dividends"), ("Cr", "Dividends Payable")),
     je("Record date", ("--", "No entry")),
     je("Payment date", ("Dr", "Dividends Payable"), ("Cr", "Cash"))],
    difficulty=2, why="Lecture example + homework; date-effect concept MC likely.",
    prereq=["E3-EQ-OBJ04"],
    conventions=["Dividends are not an expense; contra equity with a debit balance; liability arises at declaration (S62 [01:33]-[02:56]).", "Ex3: 40,000 + 198,000 x 2.50 = 535,000.",
                 "Declaration: liabilities up, equity down, no IS/SCF effect; payment: assets and liabilities down, financing outflow (S63 p3-4)."],
    mistakes=["Paying dividends on treasury shares (using 200,000 instead of 198,000).", "Making an entry on the date of record.", "Reducing RE on the payment date."],
    practice=["S53 Ex3", "S70 HW3f, HW6"])
obj("E3-EQ-OBJ10", U, "Cumulative preferred stock and dividends in arrears",
    "Allocate each year's dividend: preferred first gets arrears plus the current year, common gets the rest; track arrears; arrears are disclosed in notes, not recorded as a liability; contrast non-cumulative.",
    ["S64 [00:05]-[09:55]", "S65 p1-3", "S53 Ex4", "S71 HW2, HW7"],
    ["Annual preferred dividend = Par x rate x shares", "Preferred this year = min(available, arrears + annual)", "Common = available - preferred", "New arrears = arrears + annual - preferred paid"],
    difficulty=3, why="Lecture table over 8 years + two homework problems; classic multi-year question.",
    prereq=["E3-EQ-OBJ09"],
    conventions=["Dividend preference does not guarantee a dividend (S64 [00:46]).", "Ex4 (annual 4,000): common gets 8,200, 3,000, 0, 0, 0, 0, 8,000, 0; arrears end at 0, 0, 2,000, 6,000, 6,000, 3,000, 0, 1,000."],
    mistakes=["Recording arrears as a liability.", "Paying common before arrears are cleared.", "Applying arrears logic to non-cumulative stock (HW7a)."],
    practice=["S53 Ex4", "S70 HW2", "S70 HW7"], modes_na=NOJE)
obj("E3-EQ-OBJ11", U, "Reverse-engineering the equity section",
    "From an SE section, back out the par-value stock balance, average issue price, paid-in capital, treasury cost per share, shares outstanding, and dividends via the retained-earnings roll-forward.",
    ["S66 [00:05]-[07:15]", "S67 p1-2", "S53 Ex5", "S71 HW5, HW9"],
    ["Average issue price = (Stock + PIC of that class) / shares issued", "Treasury cost per share = Treasury balance / treasury shares", "Ending RE = Beginning RE + NI - Dividends", "Common dividends = total dividends - preferred dividends"],
    difficulty=3, why="'Comprehensive problem covering everything' (S66 [00:05]); a natural source of several MCs.",
    prereq=["E3-EQ-OBJ08", "E3-EQ-OBJ09"],
    conventions=["Ex5 answers: PS 480,000; $22 average common price; PIC-preferred 96,000; treasury $15/share; common dividends 23,400."],
    mistakes=["Dividing by outstanding instead of issued shares for average issue price.", "Forgetting to remove preferred dividends before the common amount."],
    practice=["S53 Ex5", "S70 HW5", "S70 HW9"], modes_na=NOJE)
obj("E3-EQ-OBJ12", U, "Equity ratios: ROE, EPS, P/E",
    "Compute and interpret ROE (NI / average equity), EPS ((NI - preferred dividends) / common shares outstanding) and P/E (market price / EPS); all 'higher is better'; P/E mixes market and accounting numbers.",
    ["S68 [00:04]-[07:50]", "S69 p1-3", "S71 HW6"],
    ["ROE = Net income / [(Beginning equity + Ending equity) / 2]", "EPS = (Net income - Preferred dividends) / Common shares outstanding", "P/E = Market price per share / EPS"],
    difficulty=2, importance="med", why="Formula MC; HW6 needs NI backed out of RE first.",
    prereq=["E3-EQ-OBJ08", "E3-EQ-OBJ09"],
    conventions=["Total equity subtracts treasury stock (S71 HW6)."],
    mistakes=["Using ending equity instead of average.", "Forgetting to subtract preferred dividends in EPS.", "Using issued instead of outstanding shares."],
    practice=["S70 HW6"], modes_na=NOJE)

# ---------- write outputs ----------
(OUT / "objectives.json").write_text(json.dumps({"course": "ACCTMIS 2200 AU26 (Prof. Marc H. Smith)", "exam": "Exam 3",
    "generated": "2026-11-03", "objectives": O}, indent=1))

md = ["# Exam 3 learning-objective registry", "",
      "ACCTMIS 2200 AU26, Prof. Marc H. Smith. Generated from `tools/build_objectives.py` (same data as `objectives.json`).",
      "Source IDs are from `sources/inventory.md`; `[mm:ss]` is a timestamp in that video's transcript; `p#` is a slide-PDF page.",
      "Every worked number quoted here was recomputed by `tools/verify_examples.py`.", ""]
from collections import Counter
cnt = Counter(o["unit"] for o in O)
md += ["| Unit | Objectives | High | Med | Low |", "|---|---|---|---|---|"]
for u in cnt:
    imp = Counter(o["exam_importance"] for o in O if o["unit"] == u)
    md.append(f"| {u} | {cnt[u]} | {imp['high']} | {imp['med']} | {imp['low']} |")
md.append(f"| **Total** | **{len(O)}** | | | |\n")
cur = None
for o in O:
    if o["unit"] != cur:
        cur = o["unit"]; md += [f"## {cur}", ""]
    md += [f"### {o['id']}: {o['topic']}", "", o["description"], "",
           f"- **Difficulty:** {o['difficulty']} / 3  |  **Exam importance:** {o['exam_importance']}: {o['importance_reason']}",
           f"- **Sources:** {'; '.join(o['sources'])}"]
    if o["prerequisites"]: md.append(f"- **Prerequisites:** {', '.join(o['prerequisites'])}")
    if o["formulas"]: md.append("- **Formulas:** " + "; ".join(f"`{x}`" for x in o["formulas"]))
    for e in o["journal_entries"]:
        md.append(f"- **JE, {e['entry']}:** " + "; ".join(f"{l['side']} {l['account']}" for l in e["lines"]))
    for k, lab in [("professor_conventions", "Professor's method"), ("common_mistakes", "Common mistakes"), ("exam_hints", "Exam hints")]:
        for x in o[k]: md.append(f"- **{lab}:** {x}")
    if o["practice"]: md.append(f"- **Practice:** {'; '.join(o['practice'])}")
    md.append("")
(OUT / "objectives.md").write_text("\n".join(md))

modes = ["guide", "formula", "practice", "flashcards", "diagnostic", "mastery", "journal", "video", "checkpoint", "exam"]
with open(OUT / "coverage-matrix.csv", "w", newline="") as fh:
    w = csv.writer(fh); w.writerow(["objective_id", "unit"] + modes)
    for o in O:
        w.writerow([o["id"], o["unit"]] + ["n/a" if m in o["modes_na"] else "planned" for m in modes])
print(len(O), dict(cnt))
