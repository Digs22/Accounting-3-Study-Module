// node tools/watch_report.js → watch-audit.md (coverage matrix + content inventory from the real recorded timings)
global.window = global;
require('../app/js/taccount.js'); require('../app/js/engine.js'); require('../app/js/watch-lessons.js'); require('../app/js/watch-dur.js'); require('../app/js/watch.js');
const V = window.WATCH_V, L = window.WATCH_LESSONS, OBJ = window.WATCH_OBJECTIVES, E = window.ENGINE, fs = require('fs');
V.build(L, window.WATCH_DUR);
const fmt = (x) => Math.floor(x / 60) + ':' + String(Math.floor(x % 60)).padStart(2, '0');
const NAME = { TVM: 'Time Value of Money', PPE: 'Property, Plant & Equipment', DEBT: 'Debt Financing', EQ: 'Equity Financing' };
let md = `# Watch tab — coverage matrix and audit\nGenerated ${new Date().toISOString().slice(0, 10)} from the recorded narration timings (app/js/watch-dur.js). Runtime = narrated video time; checkpoints add your answering time.\n\n`;
md += '| Unit | Runtime | Chapters | Narrated scenes | Checkpoints (5-choice) | Solve It Yourself | Objectives taught |\n|---|---|---|---|---|---|---|\n';
const per = {};
Object.keys(L).forEach(u => { const tl = V.timeline(u), sc = tl.scenes; const o = Object.keys(OBJ[u]), taught = o.filter(k => sc.some(s => (s.obj || []).includes(k) && s.k !== 'mc' && s.k !== 'solve'));
  per[u] = { tl, sc, taught, o }; md += `| ${NAME[u]} | ${fmt(tl.total)} | ${tl.chapters.length} | ${sc.filter(s => s.k !== 'mc' && s.k !== 'solve').length} | ${sc.filter(s => s.k === 'mc').length} | ${sc.filter(s => s.k === 'solve').length} | ${taught.length}/${o.length} |\n`; });
Object.keys(L).forEach(u => { const { tl, sc, o } = per[u];
  md += `\n## ${NAME[u]} (${fmt(tl.total)})\n\n### Chapters\n` + tl.chapters.map((c, i) => `${i + 1}. ${c.title} — ${fmt(c.start)}`).join('\n') + '\n';
  md += `\n### Coverage matrix\n| Objective (Carmen weekly objectives) | Taught at (chapter · time) | Checkpoints / Solve It Yourself |\n|---|---|---|\n`;
  o.forEach(k => { const t = sc.filter(s => (s.obj || []).includes(k)); const teach = t.filter(s => s.k !== 'mc' && s.k !== 'solve'), pr = t.filter(s => s.k === 'mc' || s.k === 'solve'); md += `| ${k}: ${OBJ[u][k]} | ${teach.length ? teach.map(s => `Ch${s._ch + 1} ${fmt(s._start)} (${(s.head || s.term || s.title || '').slice(0, 40)})`).join('; ') : '**Not covered** — see limitations'} | ${pr.map(s => s.k === 'mc' ? s.id : 'Solve: ' + E.SKILLS[s.skill].name).join('; ') || '—'} |\n`; });
  md += `\n### Formulas and procedures demonstrated\n` + sc.filter(s => ['calc', 'steps', 'tacct', 'layers'].includes(s.k)).map(s => `- ${fmt(s._start)} ${s.head}`).join('\n') + '\n';
  md += `\n### Journal entries demonstrated\n` + (sc.filter(s => s.k === 'je').map(s => `- ${fmt(s._start)} ${s.head}: ` + s.lines.map(l => `${l[1] ? 'Dr' : 'Cr'} ${l[0].trim()} ${l[1] || l[2]}`).join('; ')).join('\n') || '- (none — entries for this unit are practiced in the Journal Entries lab)') + '\n';
  md += `\n### Interactive checkpoints\n` + sc.filter(s => s.k === 'mc' || s.k === 'solve').map(s => `- ${fmt(s._start + s._cp)} ${s.k === 'mc' ? `[${s.demand}] ${s.q}` : `[Solve It Yourself · ${s.demand}] fresh ${E.SKILLS[s.skill].name} problem, level ${s.level}`}`).join('\n') + '\n';
});
md += `
## Accuracy audit
- Every checkpoint's correct answer and every wrong choice labeled with a specific misconception was recomputed from the course formulas (tests/watch.test.js, 851 checks).
- Every number shown in narrated visuals that comes from a worked example was recomputed (same test file).
- Solve It Yourself problems come from js/engine.js, whose solvers match 80 official answers (tests/verify.js). Every generated multiple-choice set has five distinct choices, no two within grading tolerance, and an answer key that matches the displayed choice (24,000 generated questions checked).
- Discounts in generated problems now use exact cents (previously rounded to whole dollars, which could create two nearly identical choices).

## Visual audit (changes made)
- Inflation/deflation table previously colored FIFO green and LIFO red, implying one method is "good." Now only "Increase"/"Decrease" cells are colored, and every cell has a text label (color is never the only signal).
- Inventory layer diagrams now state that bar height = number of units (not dollars) and that shading = units sold. LIFO shades from the top (newest) layers down, FIFO from the bottom (oldest) up, matching the periodic method.
- Indirect-method visuals show the sign rule in words ("Increase in a current asset → SUBTRACT") with the business reason, so an increase in accounts receivable is never shown as adding cash.
- T-accounts place each item on the correct side (allowance: beginning, recoveries, bad debt expense on the credit side; write-offs on the debit side; investments: dividends under the equity method on the credit side).
- Checkpoint scenes show no answer on screen; the narration only says to answer, never the answer.

## Known typos in course materials (shown corrected)
- Practice exam key Q41 prints 75,000 + 63,000 − X = 39,000; the land T-account starts at 57,000 (answer 97,000 is correct).
- Inventory M4 slide: "FIFO: $122.50 + $24.50 = $247" should read $124.50 (used correctly in the video).
- Inventory ratio example: 47.34 days uses the professor's rounded turnover (7.71); unrounded it is 47.31.

## Limitations (honest)
- IV1 "Explain why corporations invest" appears in the Carmen weekly objectives, but none of the five Investments lecture videos or slides explain it, so it is not taught here rather than invented.
- The narration is synthesized with the macOS "Ava (Premium)" voice, not recorded by a person. Pronunciation was reviewed for accounting terms (e.g., "F O B", "two, ten, net thirty").
- Building a complete statement of cash flows end to end is demonstrated (example 1) but practiced step by step in the Mastery Lab skill "Full statement of cash flows (step by step)", not inside the video.
- Visuals are programmatic (no AI-generated images); all text and numbers are typed from verified calculations.
`;
fs.writeFileSync('watch-audit.md', md); console.log(md.split('\n').slice(0, 9).join('\n'));
