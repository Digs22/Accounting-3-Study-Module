// Run: node tests/coverage.test.js — checks every objective in research/coverage-matrix.csv against what the app
// actually contains, then rewrites the matrix with real statuses: built | n/a | pending (Checkpoint E) | GAP.
// Fails if any mode that should exist is a GAP.
const fs = require('fs'), path = require('path');
require('../app/js/taccount.js'); require('../app/js/engine.js'); require('../app/js/engine-plus.js'); require('../app/js/content.js'); require('../app/js/journal.js');
const E = globalThis.ENGINE, C = globalThis.CONTENT, J = globalThis.JE_CORE;
const csvPath = path.join(__dirname, '../research/coverage-matrix.csv');
const lines = fs.readFileSync(csvPath, 'utf8').trim().split(/\r?\n/), head = lines[0].split(','), modes = head.slice(2);
const appSrc = fs.readFileSync(path.join(__dirname, '../app/js/app.js'), 'utf8');
const sect = (name) => appSrc.slice(appSrc.indexOf(name), appSrc.indexOf('];', appSrc.indexOf(name)) + 2);
const diagSkills = [...sect('const DIAG = [').matchAll(/\['([a-z_]+)'/g)].map(m => m[1]);
const examSkills = [...appSrc.slice(appSrc.indexOf('const EXAM_PLAN'), appSrc.indexOf('function offQ')).matchAll(/'([a-z]+(?:_[a-z]+)+)'/g)].map(m => m[1]);

// objectives each piece of content covers
const cover = { guide: new Set(), formula: new Set(), practice: new Set(), flashcards: new Set(), diagnostic: new Set(), mastery: new Set(), journal: new Set(), exam: new Set() };
Object.values(C.GUIDE).forEach(g => g.sections.forEach(s => s.obj.forEach(o => cover.guide.add(o))));
Object.values(C.FORMULAS).forEach(fl => fl.forEach(f => f.obj.forEach(o => cover.formula.add(o))));
C.CARDS.forEach(c => c.obj.forEach(o => cover.flashcards.add(o)));
const skillObj = {};
Object.keys(E.SKILLS).forEach(s => { skillObj[s] = new Set();
  if (E.SKILLS[s].gen) { for (let l = 1; l <= 3; l++) for (let k = 0; k < 400; k++) E.generate(s, l, k * 17 + l).obj.forEach(o => skillObj[s].add(o)); }
  else C.CONCEPTS.filter(c => c.s === s).forEach(c => c.obj.forEach(o => skillObj[s].add(o))); });
Object.values(skillObj).forEach(set => set.forEach(o => { cover.practice.add(o); cover.mastery.add(o); }));
diagSkills.forEach(s => skillObj[s].forEach(o => cover.diagnostic.add(o)));
examSkills.forEach(s => skillObj[s] && skillObj[s].forEach(o => cover.exam.add(o)));
J.GEN_KEYS.forEach(k => (J.makeEntry(k, 1).obj || []).forEach(o => cover.journal.add(o)));
Object.values(J.T_EVENTS).forEach(evs => evs.forEach(e => cover.journal.add(e[4])));

let gaps = 0, built = 0; const out = [lines[0]];
lines.slice(1).forEach(line => {
  const cells = line.split(','), id = cells[0];
  const row = modes.map((m, j) => {
    const planned = cells[2 + j];
    if (m === 'video' || m === 'checkpoint') return planned === 'n/a' ? 'n/a' : 'pending (Checkpoint E)';
    const has = cover[m] && cover[m].has(id);
    if (planned === 'n/a') return has ? 'built' : 'n/a';
    if (has) { built++; return 'built'; }
    gaps++; console.log('GAP', id, m); return 'GAP';
  });
  out.push([id, cells[1]].concat(row).join(','));
});
fs.writeFileSync(csvPath, out.join('\n') + '\n');
console.log(`${lines.length - 1} objectives; ${built} planned cells built; ${gaps} gaps; diagnostic covers ${cover.diagnostic.size} objectives, exam plan ${cover.exam.size}.`);
process.exitCode = gaps ? 1 : 0;
