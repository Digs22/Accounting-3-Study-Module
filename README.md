# ACCTMIS 2200 — Exam 3 Study Lab

Exam 3: **Mon Dec 7, 7:15–9:00 pm** (105 min, 180 points / 190 available), closed book, no formula sheet, non-programmable calculator. Units: Time Value of Money, PP&E, Debt Financing, Equity Financing (not cumulative).

Open `app/index.html` in Chrome or Safari (or serve it: `python3 -m http.server 8832` from `app/`). Progress is saved in that browser under the key `acct2200-exam3-v1` (separate from Exam 2). Use **Export progress** to back it up.

## Sections
Dashboard · Watch (4 narrated videos, 55 min, in teaching order: TVM, PP&E, Debt, Equity; 30 checkpoints + 21 Solve It Yourself) · Study Guide (5 levels per section) · Formula Sheet (+ one-page print) · Flashcards · Diagnostic (20 Qs) · Mastery Lab · Practice Problems · Mixed Practice · Teach It Back (auto-check + follow-ups) · Timed Exams (official practice exam, Quiz 5/6 and worksheets when js/official.js is present; 40 MC + 5 fill-in mock exams; mixed exams by length and unit) · Journal Entries & Accounts (6 modes incl. T-Account Mastery Lab) · Weakness Report · Mistake Notebook · Priorities & Coverage · Sources.

## Files
- `app/js/engine.js` 18 generator skills + solvers (posted factor table embedded) · `app/js/content.js` guide, formulas, concept banks, cards, Teach It Back, `PE` hook · `app/js/journal.js` journal lab + T-Account lab · `app/js/taccount.js` shared T-account component · `app/js/app.js` UI · `app/js/watch-lessons.js` video scripts · `app/js/watch-dur.js` + `app/audio/*.mp3` recorded narration (Kokoro af_heart) · `app/js/watch.js` player (audio is the clock).
- `sources/` Carmen evidence; `research/` objectives, blueprint, formulas, discrepancies, problems review, coverage matrix, T-account convention.
- Add the official practice exam (posted ~Dec 2) to `PE` in `app/js/content.js`; the Timed Exams page picks it up.

## Watch videos
- Edit scripts in `app/js/watch-lessons.js`, then re-record: `ESPEAK_DATA_PATH=/tmp/espdata <kokoro-env>/bin/python tools/make_narration_kokoro.py` (all units, ~4 min; env path in RESUME_CHECKPOINT.md) and `node tools/watch_report.js` (writes watch-audit.md).
- Checkpoint results feed the Mastery Lab, Mistake Notebook and a Watch card on the Dashboard; each unit resumes where you stopped.

## Tests (all pass, 2026-11-03)
- `node tests/verify.js` — solvers reproduce every lecture-problem and homework answer: 208/208.
- `node tests/checkers.test.js` — independent checker per generator, 2,000 versions × 18 skills × 3 levels = 108,000 questions: 0 failures (one correct choice, 5 distinct, no equivalent distractors, sane values, solution states the answer).
- `node tests/feedback.test.js` — "Likely mistake" feedback matches its question: generic mistake rules carry no example numbers or dates; every question-specific explanation only cites dates, years and amounts from that question; month counts re-derived; no missing distractor becomes a "$0" choice; answers matching several mistakes are reported as ambiguous; regression for the Jan 1, 2030 / Dec 1, 2033 straight-line sale (Dec 2026): 367,813 checks, 0 failures.
- `node tests/feedback.browser.js http://127.0.0.1:8832` (Node Playwright) — picks wrong answers on every generator in the real page and checks the rendered feedback is that question's own explanation: 520+ checks, 0 failures.
- `node tests/journal.test.js` — account bank, 10,000 generated entries, grading rules, T-Account lab independent checker on 8,000 problems: 71/71.
- `node tests/coverage.test.js` — 45 objectives, 330 planned mode cells built, 0 gaps (rewrites research/coverage-matrix.csv).
- `node tests/watch.test.js` — Watch scripts: every checkpoint answer/misconception and every on-screen number recomputed, phrase timings match captions: 1986/1986.
- `python tests/watch.browser.py http://127.0.0.1:8841 PPE EQ TVM DEBT` — real playback in Chrome (audio clock, seek click/drag/rapid, speed, chapters, checkpoints, retry tracking, persistence, Dashboard): 102/102 (also via file://). Frames → tests/frames/.
- `python tests/factor-tables.browser.py http://127.0.0.1:8851` (needs Playwright + PyMuPDF) — Factor Tables viewer: all 840 cells vs the PDF, button placement on every factor question type, open/close side effects, 1280/390 layout: 88/88. Rebuild the data with `python tools/build_factor_tables.py` (also checks the engine table).
- `python tests/browser.test.py http://127.0.0.1:8832` (Playwright + installed Chrome) — all routes, grading, T-account levels, exam, phone width: 79/79.
