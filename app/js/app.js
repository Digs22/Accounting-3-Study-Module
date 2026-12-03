/* Exam 3 Study Lab — UI. State lives in localStorage (key below); Export/Import in the sidebar backs it up. */
(function () {
  'use strict';
  const E = window.ENGINE, C = window.CONTENT, $ = (s, el) => (el || document).querySelector(s);
  const KEY = 'acct2200-exam3-v1', EXAM_AT = new Date('2026-12-07T19:15:00'); // never touches the Exam 2 key
  const UNIT_W = { TVM: 0.235, PPE: 0.325, DEBT: 0.19, EQ: 0.25 }; // ESTIMATED from lecture minutes + homework counts (research/blueprint.md)
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const L = 'ABCDE';

  // ---------- state ----------
  const blank = () => ({ attempts: [], mistakes: [], cards: {}, exams: [], teach: [], diag: null, examRun: null, labDone: {} });
  let S;
  try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = blank(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage may be unavailable */ } };

  // ---------- questions ----------
  const newSeed = () => Math.floor(Math.random() * 2 ** 31);
  function makeQ(skill, level, mc, seed) {
    seed = seed === undefined ? newSeed() : seed;
    let q = E.SKILLS[skill].gen ? E.generate(skill, level, seed) : C.conceptQuestion(skill, seed);
    if (mc && q.type !== 'mc') q = E.toMC(q, E.rng(seed + 1));
    return q;
  }
  function makeQWhere(skill, level, re, mc) { // pick a version whose question text matches re (used to control what the diagnostic asks)
    for (let i = 0; i < 200; i++) { const q = makeQ(skill, level, mc); if (!re || re.test(q.ask)) return q; }
    return makeQ(skill, level, mc);
  }
  function parseNum(s) {
    if (s === null || s === undefined) return NaN; let t = String(s).trim(); if (!t) return NaN;
    const neg = /^\(.*\)$/.test(t) || /^[-−–]/.test(t) || /^\$\s*[-−–]/.test(t);
    t = t.replace(/[()$,%\s]|days?|times?|−|–|-/gi, '');
    const v = parseFloat(t); return isNaN(v) ? NaN : (neg ? -v : v);
  }
  function diagnose(q, val) { // mistake tag for a wrong numeric answer
    if (!isFinite(val)) return 'other';
    const d = (q.distractors || []).find(x => Math.abs(x.v - val) <= Math.max(q.tol || 1, Math.abs(x.v) * 0.002));
    if (d) return d.tag;
    if (Math.abs(Math.abs(val) - Math.abs(q.answer)) <= Math.max(q.tol || 1, Math.abs(q.answer) * 0.0005) && Math.sign(val) !== Math.sign(q.answer)) return 'gain-loss-reversed';
    if (q.answer && Math.abs(val - q.answer) / Math.abs(q.answer) < 0.04) return 'arithmetic';
    return q.demand === 'rearrange' ? 'rearrangement' : q.demand === 'multistep' ? 'multistep-chain' : 'other';
  }
  function grade(q, resp) { // resp: index for mc, string for num
    if (q.type === 'mc') { const ok = resp === q.correct; return { ok, tag: ok ? null : ((q.choiceTags && q.choiceTags[resp]) || 'other'), shown: q.choices[resp] }; }
    const v = parseNum(resp), ok = isFinite(v) && Math.abs(v - q.answer) <= (q.tol || 0.5);
    return { ok, tag: ok ? null : diagnose(q, v), shown: isFinite(v) ? E.fmtVal(v, q.fmt) : String(resp) };
  }
  function record(q, g, o) {
    o = o || {};
    S.attempts.push({ t: Date.now(), skill: q.skill, unit: q.unit, level: q.level || 1, ok: g.ok, mode: o.mode || 'practice', ms: o.ms || 0, conf: o.conf || null, tag: g.tag, assisted: !!o.assisted, seed: q.seed, why: o.why || null, demand: q.demand || null });
    if (!g.ok) S.mistakes.push({ t: Date.now(), skill: q.skill, unit: q.unit, tag: g.tag || 'other', ask: stripTags(q.ask).slice(0, 160), yours: g.shown, right: q.type === 'mc' ? q.choices[q.correct] : E.fmtVal(q.answer, q.fmt), level: q.level || 1, seed: q.seed, mode: o.mode || 'practice' });
    if (S.attempts.length > 4000) S.attempts = S.attempts.slice(-4000);
    save();
  }
  const stripTags = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  // ---------- evidence-based status ----------
  const STATUS = { na: ['Not assessed', 'st-na'], crit: ['Critical weakness', 'st-crit'], imp: ['Needs improvement', 'st-imp'], dev: ['Developing mastery', 'st-dev'], strong: ['Strong', 'st-strong'], mast: ['Mastered', 'st-mast'] };
  function skillStats(skill) {
    const all = S.attempts.filter(a => a.skill === skill), ind = all.filter(a => !a.assisted);
    const recent = ind.slice(-8), acc = recent.length ? recent.filter(a => a.ok).length / recent.length : null;
    const concept = !E.SKILLS[skill].gen, hasHard = concept || ind.some(a => a.ok && a.level >= 3), hasMid = concept || ind.some(a => a.ok && a.level >= 2);
    const firstOk = ind.find(a => a.ok), retained = !!firstOk && ind.some(a => a.ok && a.t - firstOk.t > 30 * 60 * 1000);
    let st = 'na';
    if (ind.length) {
      if (ind.length < 3) st = acc === 0 ? 'imp' : 'dev';
      else if (acc < 0.5) st = 'crit'; else if (acc < 0.75) st = 'imp';
      else if (ind.length >= 6 && acc >= 0.9 && hasHard && hasMid && retained) st = 'mast';
      else if (ind.length >= 4 && acc >= 0.8 && hasMid) st = 'strong'; else st = 'dev';
    }
    const ms = ind.filter(a => a.ms).map(a => a.ms), avgMs = ms.length ? ms.reduce((s, x) => s + x, 0) / ms.length : null;
    return { n: ind.length, assisted: all.length - ind.length, acc, st, retained, avgMs, hasHard };
  }
  function unitStats(u) {
    const sk = Object.keys(E.SKILLS).filter(s => E.SKILLS[s].unit === u), ind = S.attempts.filter(a => a.unit === u && !a.assisted), recent = ind.slice(-30);
    const acc = recent.length ? recent.filter(a => a.ok).length / recent.length : null;
    const sts = sk.map(skillStats), assessed = sts.filter(x => x.st !== 'na');
    const knowledge = assessed.length ? assessed.reduce((s, x) => s + ({ crit: 20, imp: 45, dev: 65, strong: 85, mast: 100 }[x.st]), 0) / sk.length : null;
    const ret = sts.filter(x => x.retained).length;
    const counts = {}; sts.forEach(x => counts[x.st] = (counts[x.st] || 0) + 1);
    let st = 'na'; if (assessed.length) { const avg = knowledge * sk.length / assessed.length; st = avg >= 95 && assessed.length === sk.length ? 'mast' : avg >= 80 ? 'strong' : avg >= 60 ? 'dev' : avg >= 40 ? 'imp' : 'crit'; }
    return { acc, n: ind.length, knowledge, ret, skills: sk.length, assessed: assessed.length, st };
  }
  function priorities() {
    return Object.keys(E.SKILLS).map(s => {
      const x = skillStats(s), w = UNIT_W[E.SKILLS[s].unit];
      const need = x.st === 'na' ? 0.85 : { crit: 1, imp: 0.8, dev: 0.5, strong: 0.2, mast: 0.05 }[x.st];
      const lastT = (S.attempts.filter(a => a.skill === s).slice(-1)[0] || {}).t || 0, stale = Math.min(1, (Date.now() - lastT) / (6 * 3600e3));
      const tMiss = S.attempts.filter(a => a.skill === 'je_tacct' && !a.ok && a.obj && a.obj.some(o => (E.SKILLS[s].obj || []).indexOf(o) >= 0)).slice(-10).length;
      return { s, score: need * (0.6 + w) + (x.st === 'strong' || x.st === 'mast' ? 0.15 * stale : 0) + Math.min(0.3, 0.1 * tMiss), x };
    }).sort((a, b) => b.score - a.score);
  }
  function readiness() {
    let tot = 0, cov = 0; E.UNIT_ORDER.forEach(u => { const x = unitStats(u); if (x.acc !== null) { tot += UNIT_W[u] * x.acc; cov += UNIT_W[u]; } });
    return cov ? { est: tot / cov, coverage: cov } : null;
  }

  // ---------- rendering helpers ----------
  const pct = (x) => x === null || x === undefined ? '—' : Math.round(x * 100) + '%';
  const stTag = (k) => `<span class="status ${STATUS[k][1]}">${STATUS[k][0]}</span>`;
  const unitPill = (u) => `<span class="pill ${u}">${E.UNITS[u]}</span>`;
  const bar = (x) => `<div class="bar"><i style="width:${Math.round((x || 0) * 100)}%"></i></div>`;
  const view = $('#view');
  function setCrumb(t) { $('#crumb').textContent = t; document.title = t + ' · Exam 3 Study Lab'; }


  /* Step-by-step exercise (full statement of cash flows). Same opts as questionCard. */
  function stepCard(host, q, opts) {
    opts = opts || {}; const t0 = Date.now(); let i = 0, firstTry = 0, hintsUsed = 0; const wrong = []; window.__q = q;
    const lab = opts.label === false ? '' : `<div class="row small muted" style="margin-bottom:8px">${unitPill(q.unit)}<span>${esc(E.SKILLS[q.skill].name)}</span><span>· level ${q.level}${q.level === 1 ? ' (guided)' : q.level === 3 ? ' (advanced, independent)' : ''}</span></div>`;
    host.innerHTML = `<div class="card q">${lab}<div>${q.stem}</div></div><div class="grid g2"><div class="card" id="cur"></div><div class="card"><b>Your statement so far</b><table id="built" style="margin-top:8px"><tbody></tbody></table></div></div>`;
    const built = $('#built tbody', host), secShown = {};
    const addLine = (st, val, ok) => { if (st.sec !== 'Classify' && !secShown[st.sec]) { secShown[st.sec] = 1; built.insertAdjacentHTML('beforeend', `<tr><td colspan="2"><b>${{ Operating: 'Operating activities', Investing: 'Investing activities', Financing: 'Financing activities', Reconcile: 'Cash reconciliation' }[st.sec]}</b></td></tr>`); }
      built.insertAdjacentHTML('beforeend', `<tr><td class="small">${st.label}</td><td style="text-align:right;white-space:nowrap;font-family:var(--mono);font-size:13px;color:${ok ? 'var(--good)' : 'var(--bad)'}">${st.kind === 'choice' ? esc(st.choices[st.correct]) : E.money(st.answer)}${ok ? '' : ' ✕'}</td></tr>`); };
    const show = () => {
      if (i >= q.steps.length) return finish();
      const st = q.steps[i], cur = $('#cur', host); let hintShown = false, done = false, sel = null;
      cur.innerHTML = `<div class="small muted">Step ${i + 1} of ${q.steps.length} · ${st.sec === 'Reconcile' ? 'Cash reconciliation' : st.sec}</div><div class="ask" style="margin-top:6px">${st.label}</div>
        ${st.kind === 'choice' ? `<div class="choices">${st.choices.map((c, k) => `<button class="choice" data-k="${k}"><span class="k">${L[k]}</span><span>${esc(c)}</span></button>`).join('')}</div>` : `<div class="answer-in"><input id="sv" inputmode="decimal" placeholder="e.g. 12,000 or -12,000" autocomplete="off"></div>`}
        <div class="row" style="margin-top:12px"><button class="btn" id="sc">Check</button>${opts.hints ? '<button class="btn sec" id="sh">Hint</button>' : ''}</div><div id="sfb"></div>`;
      cur.querySelectorAll('.choice').forEach(b => b.onclick = () => { if (done) return; sel = +b.dataset.k; cur.querySelectorAll('.choice').forEach(x => x.classList.toggle('sel', x === b)); });
      const inp = $('#sv', cur); if (inp) { setTimeout(() => inp.focus(), 20); inp.onkeydown = (e) => { if (e.key === 'Enter') $('#sc', cur).click(); }; }
      const hb = $('#sh', cur); if (hb) hb.onclick = () => { if (!hintShown) { hintShown = true; hintsUsed++; $('#sfb', cur).insertAdjacentHTML('afterbegin', `<div class="hint"><b>Hint:</b> ${st.hint}</div>`); hb.disabled = true; } };
      $('#sc', cur).onclick = () => {
        if (done) return; let ok, tag = null, shown;
        if (st.kind === 'choice') { if (sel === null) return; ok = sel === st.correct; shown = st.choices[sel]; tag = ok ? null : 'classification'; cur.querySelectorAll('.choice').forEach((b, k) => { b.disabled = true; if (k === st.correct) b.classList.add('ok'); else if (k === sel) b.classList.add('no'); }); }
        else { const v = parseNum(inp.value); if (!isFinite(v)) return; ok = Math.abs(v - st.answer) <= 1; shown = E.money(v);
          if (!ok) { const m = st.tags.find(t => Math.abs(t[0] - v) <= 1); tag = m ? m[1] : Math.abs(Math.abs(v) - Math.abs(st.answer)) <= 1 ? 'outflow-sign' : st.answer && Math.abs(v - st.answer) / Math.abs(st.answer) < 0.04 ? 'arithmetic' : st.sec === 'Reconcile' || /<b>/.test(st.label) ? 'arithmetic' : 'other'; } inp.disabled = true; }
        done = true; if (ok) firstTry++; else wrong.push({ st, tag, shown });
        const mk = !ok && tag && tag !== 'other' && E.MISTAKES[tag];
        $('#sfb', cur).innerHTML = `<div class="fb ${ok ? 'ok' : 'no'}"><b>${ok ? 'Correct.' : 'Not quite.'}</b> ${ok ? '' : `Correct: <b>${st.kind === 'choice' ? esc(st.choices[st.correct]) : E.money(st.answer)}</b> · you entered ${esc(shown)}.`}<div style="margin-top:6px">${st.explain}</div>${mk ? `<div style="margin-top:6px"><b>Likely mistake:</b> ${esc(mk.label)}. ${esc(mk.fix)}</div>` : ''}${ok ? '' : '<div class="small" style="margin-top:6px">The correct amount is carried forward so you can keep going.</div>'}</div><div class="row" style="margin-top:10px"><button class="btn" id="sn">${i === q.steps.length - 1 ? 'Finish' : 'Next step'}</button></div>`;
        addLine(st, null, ok); $('#sc', cur).disabled = true; if (hb) hb.disabled = true;
        const nb = $('#sn', cur); nb.onclick = () => { i++; show(); }; nb.focus();
      };
    };
    const finish = () => {
      const n = q.steps.length, okAll = firstTry / n >= 0.85, ms = Date.now() - t0;
      const g = { ok: okAll, tag: okAll ? null : (wrong[0] && wrong[0].tag) || 'other', shown: `${firstTry}/${n} steps` };
      S.attempts.push({ t: Date.now(), skill: q.skill, unit: q.unit, level: q.level, ok: okAll, mode: opts.mode || 'practice', ms, conf: null, tag: g.tag, assisted: hintsUsed > 0, seed: q.seed, demand: 'multistep' });
      wrong.forEach(w => S.mistakes.push({ t: Date.now(), skill: q.skill, unit: q.unit, tag: w.tag || 'other', ask: stripTags(w.st.label).slice(0, 160), yours: w.shown, right: w.st.kind === 'choice' ? w.st.choices[w.st.correct] : E.money(w.st.answer), level: q.level, seed: q.seed, mode: opts.mode || 'practice' }));
      save();
      $('#cur', host).innerHTML = `<div class="fb ${okAll ? 'ok' : 'no'}"><b>${firstTry}/${n} steps right on the first try.</b> ${okAll ? 'Counts as a correct, independent attempt.' : 'Below 85% — counts as a miss so this skill comes back for more practice.'}${hintsUsed ? ` Hints used: ${hintsUsed} (logged as assisted).` : ''}</div>
        ${wrong.length ? `<div class="sol"><b>Review the steps you missed</b><ol>${wrong.map(w => `<li>${w.st.label}: ${w.st.explain}</li>`).join('')}</ol></div>` : ''}
        <details style="margin-top:10px"><summary class="small">Full solved statement</summary><div class="sol"><ol>${q.solution.map(x => `<li>${x}</li>`).join('')}</ol></div></details>
        ${opts.onNext ? `<div class="row" style="margin-top:12px"><button class="btn" id="next">${opts.nextLabel || 'Next exercise'}</button></div>` : ''}`;
      if (opts.onDone) opts.onDone(g);
      const nb = $('#next', host); if (nb) nb.onclick = opts.onNext;
    };
    show();
  }

  /* Question card. opts: {mode, hints:bool, conf:bool, why:bool, onDone(g), nextLabel, onNext, label:bool} */
  function questionCard(host, q, opts) {
    if (q.type === 'steps') return stepCard(host, q, opts);
    opts = opts || {}; const t0 = Date.now(); let hintN = 0, done = false, sel = null, conf = null; window.__q = q; // __q: lets the self-test read the current question
    const lab = opts.label === false ? '' : `<div class="row small muted" style="margin-bottom:8px">${unitPill(q.unit)}<span>${esc(E.SKILLS[q.skill].name)}</span>${q.level ? `<span>· level ${q.level}</span>` : ''}</div>`;
    host.innerHTML = `<div class="card q">${lab}<div>${q.stem || ''}</div><div class="ask">${q.ask}</div>
      ${q.type === 'mc' ? `<div class="choices">${q.choices.map((c, i) => `<button class="choice" data-i="${i}"><span class="k">${L[i]}</span><span>${c}</span></button>`).join('')}</div>` : `<div class="answer-in"><input id="ans" inputmode="decimal" placeholder="${q.fmt === 'money' ? 'e.g. 12,345 or -500' : q.fmt === 'pct' ? 'percent, e.g. 48.57' : 'number'}" autocomplete="off"><span class="small muted" style="align-self:center">${q.fmt === 'money' ? 'dollars' : q.fmt === 'pct' ? '%' : q.fmt === 'days' ? 'days' : q.fmt === 'times' ? 'times' : ''}</span></div>`}
      ${opts.conf ? `<div class="conf small"><span class="muted" style="align-self:center">Confidence:</span>${['Guess', 'Unsure', 'Sure'].map(c => `<button data-conf="${c}">${c}</button>`).join('')}</div>` : ''}
      ${opts.why ? `<textarea id="why" placeholder="Optional: why did you choose this? (one line)" style="min-height:52px;margin-top:10px"></textarea>` : ''}
      <div class="row" style="margin-top:14px"><button class="btn" id="check">Check</button>${opts.hints && q.hints ? `<button class="btn sec" id="hint">Hint (${q.hints.length})</button>` : ''}<button class="btn sec" id="giveup">Show solution</button>${FT.needs(q) ? FT.btn() : ''}</div>
      <div id="hints"></div><div id="fb"></div></div>`;
    const finish = (resp, gaveUp) => {
      if (done) return; done = true;
      const g = gaveUp ? { ok: false, tag: 'other', shown: '(gave up)' } : grade(q, resp), ms = Date.now() - t0;
      record(q, g, { mode: opts.mode, ms, conf, assisted: hintN > 0 || gaveUp && opts.mode === 'lab-guided', why: opts.why ? ($('#why', host) || {}).value : null });
      if (q.type === 'mc') host.querySelectorAll('.choice').forEach((b, i) => { b.disabled = true; if (i === q.correct) b.classList.add('ok'); else if (i === resp) b.classList.add('no'); });
      const m = !g.ok && g.tag && E.MISTAKES[g.tag];
      $('#fb', host).innerHTML = `<div class="fb ${g.ok ? 'ok' : 'no'}"><b>${g.ok ? 'Correct.' : gaveUp ? 'Here is the full solution.' : 'Not quite.'}</b> ${q.type === 'num' && !g.ok ? `Correct answer: <b>${E.fmtVal(q.answer, q.fmt)}</b>${gaveUp ? '' : ` · you entered ${esc(g.shown)}`}.` : ''}
        ${m && g.tag !== 'other' ? `<div style="margin-top:6px"><b>Likely mistake:</b> ${esc(m.label)}. ${esc(m.fix)}</div>` : ''}${g.ok && conf === 'Guess' ? '<div style="margin-top:6px">You marked this as a guess — it counts, but make sure the reasoning below matches yours.</div>' : ''}${hintN ? `<div class="small" style="margin-top:6px">Hints used: ${hintN} (logged as assisted, not independent).</div>` : ''}</div>
        <div class="sol"><b>Solution</b><ol>${q.solution.map(s => `<li>${s}</li>`).join('')}</ol></div>
        ${opts.onNext ? `<div class="row" style="margin-top:12px"><button class="btn" id="next">${opts.nextLabel || 'Next question'}</button></div>` : ''}`;
      ['#check', '#hint', '#giveup'].forEach(id => { const b = $(id, host); if (b) b.disabled = true; });
      if (opts.onDone) opts.onDone(g);
      const nb = $('#next', host); if (nb) { nb.onclick = opts.onNext; nb.focus(); }
    };
    host.querySelectorAll('.choice').forEach(b => b.onclick = () => { if (done) return; sel = +b.dataset.i; host.querySelectorAll('.choice').forEach(x => x.classList.toggle('sel', x === b)); });
    host.querySelectorAll('[data-conf]').forEach(b => b.onclick = () => { conf = b.dataset.conf; host.querySelectorAll('[data-conf]').forEach(x => x.classList.toggle('on', x === b)); });
    $('#check', host).onclick = () => { if (q.type === 'mc') { if (sel === null) return; finish(sel); } else { const v = $('#ans', host).value; if (!v.trim()) return; finish(v); } };
    const ai = $('#ans', host); if (ai) { ai.onkeydown = (e) => { if (e.key === 'Enter') $('#check', host).click(); }; setTimeout(() => ai.focus(), 30); }
    const hb = $('#hint', host); if (hb) hb.onclick = () => { if (hintN < q.hints.length) { $('#hints', host).insertAdjacentHTML('beforeend', `<div class="hint"><b>Hint ${hintN + 1}:</b> ${q.hints[hintN]}</div>`); hintN++; hb.textContent = `Hint (${q.hints.length - hintN} left)`; if (hintN >= q.hints.length) hb.disabled = true; } };
    $('#giveup', host).onclick = () => finish(null, true);
  }

  // ---------- views ----------
  const ROUTES = {};
  function dashboard() {
    setCrumb('Dashboard');
    const r = readiness(), pr = priorities(), top = pr.slice(0, 5), tags = {};
    S.mistakes.forEach(m => tags[m.tag] = (tags[m.tag] || 0) + 1);
    const topTags = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const ind = S.attempts.filter(a => !a.assisted), acc = ind.length ? ind.filter(a => a.ok).length / ind.length : null;
    const next = !S.diag ? ['Take the diagnostic (20 questions, ~30 min)', '#/diagnostic'] : S.exams.length === 0 && ind.length > 40 ? ['Take a timed practice exam', '#/exam'] : ['Mastery Lab: ' + E.SKILLS[top[0].s].name, '#/lab'];
    view.innerHTML = `<h1>Your Exam 3 dashboard</h1><p class="lead">Exam 3 is <b>Mon Dec 7, 7:15–9:00 pm</b> (105 minutes) · covers Time Value of Money, PP&E, Debt Financing and Equity Financing — not cumulative · room assignments are posted on Carmen about a week before (wrong room = −40 points) · bring photo ID and a non-programmable calculator · no formula sheet allowed.</p>
      <div class="grid g4">
        <div class="card"><div class="muted small">Readiness estimate</div><div class="stat">${r ? Math.round(r.est * 100) + '%' : '—'}</div><div class="small muted">${r ? `weighted by est. exam mix; covers ${Math.round(r.coverage * 100)}% of the exam` : 'needs data — start with the diagnostic'}</div></div>
        <div class="card"><div class="muted small">Independent accuracy</div><div class="stat">${pct(acc)} <small>${ind.length} answered</small></div><div class="small muted">hinted answers excluded</div></div>
        <div class="card"><div class="muted small">Practice exams</div><div class="stat">${S.exams.length ? Math.round(S.exams[S.exams.length - 1].pct * 100) + '%' : '—'}</div><div class="small muted">${S.exams.length ? 'latest of ' + S.exams.length : 'none yet'}</div></div>
        <div class="card"><div class="muted small">Logged mistakes</div><div class="stat">${S.mistakes.length}</div><div class="small muted"><a href="#/mistakes">open notebook</a></div></div>
      </div>
      <div class="card"><div class="row" style="justify-content:space-between"><div><div class="muted small">Recommended next</div><b>${next[0]}</b></div><a class="btn" href="${next[1]}">Start</a></div></div>
      <h2>By unit</h2><div class="card"><table><thead><tr><th>Unit</th><th>Est. weight</th><th>Knowledge score</th><th>Independent accuracy</th><th>Retention</th><th>Status</th></tr></thead><tbody>
      ${E.UNIT_ORDER.map(u => { const x = unitStats(u); return `<tr><td>${unitPill(u)}</td><td>${Math.round(UNIT_W[u] * 100)}%</td><td style="min-width:120px">${x.knowledge === null ? '—' : Math.round(x.knowledge)}${x.knowledge === null ? '' : bar(x.knowledge / 100)}</td><td>${pct(x.acc)} <span class="muted small">(${x.n})</span></td><td>${x.ret}/${x.skills} skills</td><td>${stTag(x.st)}</td></tr>`; }).join('')}
      </tbody></table><p class="small muted" style="margin:8px 0 0">Knowledge score = average skill status across all skills in the unit (untested skills count as 0). Retention = skills answered correctly again ≥30 min after the first correct answer. Weights are ESTIMATES from lecture minutes and homework counts — the Exam 3 practice exam is not posted yet.</p></div>
      <div class="grid g2"><div class="card"><h3 style="margin-top:0">Highest-priority skills</h3><table><tbody>${top.map(p => `<tr><td>${esc(E.SKILLS[p.s].name)}<div class="small muted">${E.UNITS[E.SKILLS[p.s].unit]}</div></td><td>${stTag(p.x.st)}</td><td>${pct(p.x.acc)}</td><td><a class="btn sm sec" href="#/practice/${p.s}">Drill</a></td></tr>`).join('')}</tbody></table></div>
      <div class="card"><h3 style="margin-top:0">Most frequent mistakes</h3>${topTags.length ? `<table><tbody>${topTags.map(([t, n]) => `<tr><td>${esc((E.MISTAKES[t] || E.MISTAKES.other).label)}</td><td><b>${n}</b></td></tr>`).join('')}</tbody></table>` : '<p class="muted">None logged yet.</p>'}</div></div>
      ${window.JE_DASH ? window.JE_DASH() : ''}
      ${window.WATCH_DASH ? window.WATCH_DASH() : ''}
      <h2>All skills</h2><div class="card"><table><thead><tr><th>Skill</th><th>Unit</th><th>Answered</th><th>Recent acc.</th><th>Avg time</th><th>Status</th><th></th></tr></thead><tbody>
      ${Object.keys(E.SKILLS).map(s => { const x = skillStats(s); return `<tr><td>${esc(E.SKILLS[s].name)}</td><td>${unitPill(E.SKILLS[s].unit)}</td><td>${x.n}${x.assisted ? ` <span class="muted small">+${x.assisted} assisted</span>` : ''}</td><td>${pct(x.acc)}</td><td>${x.avgMs ? Math.round(x.avgMs / 1000) + 's' : '—'}</td><td>${stTag(x.st)}</td><td><a class="small" href="#/practice/${s}">practice</a></td></tr>`; }).join('')}
      </tbody></table><p class="small muted">Mastered requires 6+ independent answers at ≥90% recently, a correct level-2 and level-3 answer, and a correct answer ≥30 min after the first. Status can drop again if you start missing it.</p></div>
      ${S.exams.length ? `<h2>Practice exam history</h2><div class="card"><table><thead><tr><th>When</th><th>Type</th><th>Score</th><th>TVM</th><th>PP&amp;E</th><th>Debt</th><th>Equity</th><th>Time</th></tr></thead><tbody>${S.exams.slice().reverse().map(x => `<tr><td>${new Date(x.t).toLocaleString()}</td><td>${x.kind}</td><td><b>${x.right}/${x.total}</b> (${Math.round(x.pct * 100)}%)</td>${E.UNIT_ORDER.map(u => `<td>${x.byUnit[u] ? x.byUnit[u][0] + '/' + x.byUnit[u][1] : '—'}</td>`).join('')}<td>${Math.round(x.secs / 60)} min</td></tr>`).join('')}</tbody></table></div>` : ''}`;
  }
  ROUTES[''] = dashboard;

  const SKILL_GUIDE = {}; E.UNIT_ORDER.forEach(u => C.GUIDE[u].sections.forEach((sec, i) => sec.skills.forEach(k => { if (!SKILL_GUIDE[k]) SKILL_GUIDE[k] = [u, i]; })));
  const sectionHTML = (sec, lvl) => `<div class="small muted" style="margin-bottom:6px">Objectives: ${sec.obj.join(', ')}</div><div class="tabs">${C.LEVELS.map((t, i) => `<button data-lvl="${i}" class="${i === lvl ? 'on' : ''}">${i + 1} · ${t}</button>`).join('')}</div><div class="lvlbody">${sec.l[lvl]}</div>${sec.traps && sec.traps.length ? `<b>Traps</b><ul class="traps">${sec.traps.map(t => `<li>${t}</li>`).join('')}</ul>` : ''}${sec.prof ? `<div class="prof"><b>Professor:</b> ${sec.prof}</div>` : ''}`;
  function wireLevelTabs(host, sec) { host.querySelectorAll('[data-lvl]').forEach(b => b.onclick = () => { host.innerHTML = sectionHTML(sec, +b.dataset.lvl); wireLevelTabs(host, sec); }); }

  ROUTES.guide = function (u) {
    u = u || 'TVM'; const g = C.GUIDE[u]; setCrumb('Study Guide · ' + g.title);
    view.innerHTML = `<h1>Study Guide</h1><p class="lead">Every concept at five levels — intuition, rules, worked example, flexible application, independent application — with the professor's own emphasis and the traps he names. Built from his slides, ${g.videos} of lecture captions and the homework keys.</p>
      <div class="tabs">${E.UNIT_ORDER.map(k => `<button onclick="location.hash='#/guide/${k}'" class="${k === u ? 'on' : ''}">${C.GUIDE[k].title}</button>`).join('')}</div>
      ${g.sections.map((s, i) => `<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${i + 1}. ${s.t}</h2><span class="row">${Object.keys(SKILL_GUIDE).filter(k => SKILL_GUIDE[k][0] === u && SKILL_GUIDE[k][1] === i).map(k => `<a class="btn sm sec" href="#/practice/${k}">Drill: ${esc(E.SKILLS[k].name)}</a>`).join('')}</span></div><div class="secbody" data-i="${i}"></div></div>`).join('')}`;
    view.querySelectorAll('.secbody').forEach(h => { const sec = g.sections[+h.dataset.i]; h.innerHTML = sectionHTML(sec, 0); wireLevelTabs(h, sec); });
  };

  ROUTES.formulas = function (mode) {
    setCrumb('Formula Sheet');
    if (mode === 'onepage') {
      view.innerHTML = `<div class="noprint row" style="margin-bottom:12px"><a class="btn sec" href="#/formulas">← Full sheet</a><button class="btn" onclick="window.print()">Print / save PDF</button><span class="small muted">Study aid only — formula sheets are NOT allowed in the exam.</span></div>
      <div class="card onepage"><h2 style="margin-top:0">ACCTMIS 2200 · Exam 3 — one-page review</h2>${E.UNIT_ORDER.map(u => `<h3>${E.UNITS[u]}</h3>${C.FORMULAS[u].map(f => `<div class="fx"><b>${f.n}:</b> <code>${esc(f.f)}</code>${f.rev && f.rev !== '—' ? ` <span class="muted">· ${esc(f.rev)}</span>` : ''}</div>`).join('')}`).join('')}
      <h3>Rules that decide answers</h3><div class="fx">Always use the posted 3-decimal table factors. Annuity due = factor × (1 + periodic i). Compare options in present value.</div><div class="fx">DDB ignores residual but stops at it. Partial year = months/12 (never for units of production). Change in estimate: remaining book value − new residual over remaining years.</div><div class="fx">Loan interest = balance × annual rate × months/12; interest paid = operating, principal = financing. Lease: PV of payments; returned → lease term, transfer → economic life; residual 0; force the last row to zero.</div><div class="fx">Stock at par, excess to PIC. Treasury at cost; below-cost reissue: PIC–Treasury to zero, then retained earnings. Dividends on outstanding shares only; record date: no entry; arrears are not a liability.</div></div>`;
      return;
    }
    view.innerHTML = `<h1>Formula Sheet</h1><p class="lead">Every formula from the Exam 3 materials with the cue that tells you to use it, a worked example from the course, every rearrangement, the logic behind it and the mistakes to avoid. <a href="#/formulas/onepage">One-page printable version →</a></p>
      <div class="note">Exams are closed-book with no formula cards — use this to learn the relationships, then test yourself in <a href="#/flashcards">Flashcards</a>.</div>
      <h2>How to get any missing balance</h2><div class="card"><p>Any balance-sheet account works as one equation: <span class="formula gold" style="display:inline-block">Beginning + Increases − Decreases = Ending</span>. The professor puts the beginning and ending balances on the account's normal-balance side and solves the unknown as X.</p><div class="grid g2">${window.TACCT.html({ name: 'Accumulated Depreciation', normal: 'C', beg: 45000, entries: [{ side: 'C', label: 'Depreciation expense', amt: 12000 }, { side: 'D', label: 'Removed on sale', amt: 0 }], unknown: 1, end: 41000 })}${window.TACCT.html({ name: 'Retained Earnings', normal: 'C', beg: 100000, entries: [{ side: 'C', label: 'Net income', amt: 82000 }, { side: 'D', label: 'Dividends', amt: 0 }], unknown: 1, end: 125000 })}</div><p class="small muted">Left: X = 45,000 + 12,000 − 41,000 = 16,000 removed on the asset sold. Right: X = 100,000 + 82,000 − 125,000 = 57,000 dividends (Equity Ex5). Practice in the <a href="#/journal/tacct">T-Account Mastery Lab</a>.</p></div>
      ${E.UNIT_ORDER.map(u => `<h2>${E.UNITS[u]}</h2>${u === 'TVM' ? `<div class="row" style="margin:-4px 0 10px"><span class="small muted">Prof. Smith's four posted tables, exactly as printed:</span>${FT.btn()}</div>` : ''}<div class="fl">${C.FORMULAS[u].map(f => `<div class="fcell"><b>${f.n}</b> <span class="small muted">${f.obj.join(', ')}</span><div class="f">${esc(f.f)}</div><div class="small"><b>Use when:</b> ${esc(f.when)} · <b>Example:</b> ${esc(f.ex)} · <b>Rearranged:</b> ${esc(f.rev)} · <b>Why:</b> ${esc(f.why)} · <b>Mistakes:</b> ${esc(f.miss)}</div></div>`).join('')}</div>`).join('')}`;
  };

  ROUTES.practice = function (skill) {
    setCrumb('Practice Problems');
    const skills = Object.keys(E.SKILLS);
    const st = (window.__pr = window.__pr || { skill: skill || 'tvm_lump', level: 2, fmt: 'num' }); if (skill) st.skill = skill;
    view.innerHTML = `<h1>Practice Problems</h1><p class="lead">Original problems generated fresh every time from the course's methods — numbers, unknowns and wording change, so you can't memorize answers. Three levels: 1 fundamentals · 2 exam standard · 3 multi-step / changed unknown. Every question shows its learning objective.</p>
      <div class="card row"><label>Skill <select id="sk">${E.UNIT_ORDER.map(u => `<optgroup label="${E.UNITS[u]}">${skills.filter(s => E.SKILLS[s].unit === u).map(s => `<option value="${s}" ${s === st.skill ? 'selected' : ''}>${esc(E.SKILLS[s].name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <label>Level <select id="lv">${[1, 2, 3].map(l => `<option ${l === st.level ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>Format <select id="fm"><option value="num" ${st.fmt === 'num' ? 'selected' : ''}>Fill-in (like the exam's fill-in questions)</option><option value="mc" ${st.fmt === 'mc' ? 'selected' : ''}>Multiple choice (exam style)</option></select></label>
      <label class="small"><input type="checkbox" id="hn" ${st.hints !== false ? 'checked' : ''}> allow hints</label></div><div id="qhost"></div>`;
    const go = () => { st.skill = $('#sk').value; st.level = +$('#lv').value; st.fmt = $('#fm').value; st.hints = $('#hn').checked; const q = makeQ(st.skill, st.level, st.fmt === 'mc'); questionCard($('#qhost'), q, { mode: 'practice', hints: st.hints, conf: true, onNext: go }); };
    ['#sk', '#lv', '#fm', '#hn'].forEach(id => $(id).onchange = go); go();
  };

  ROUTES.mixed = function () {
    setCrumb('Mixed Practice');
    view.innerHTML = `<h1>Mixed Practice</h1><p class="lead">Unlabeled questions from all four Exam 3 units — you decide which method applies. Weighted toward your weaker skills.</p><div id="qhost"></div>`;
    const go = () => { const pr = priorities(), pool = pr.slice(0, 12), pick = Math.random() < 0.7 ? pool[Math.floor(Math.random() * pool.length)].s : pr[Math.floor(Math.random() * pr.length)].s; const lvl = 1 + Math.floor(Math.random() * 3); const q = makeQ(pick, lvl, Math.random() < 0.5); questionCard($('#qhost'), q, { mode: 'mixed', label: false, conf: true, onNext: go }); };
    go();
  };

  // ---- Diagnostic ----
  // [skill, level, question-text filter, demand] — demand: concept | calc (one or two steps) | rearrange (solve for a non-standard unknown) | multistep (chain of 3+ linked calculations)
  const DIAG = [['tvm_concepts', 1, null, 'concept'], ['tvm_lump', 2, /worth|invest today/, 'calc'], ['tvm_solve', 2, /years/, 'rearrange'], ['tvm_annuity', 2, null, 'calc'], ['tvm_payment', 2, /amount of each/, 'rearrange'], ['tvm_compare', 3, /Which option/, 'multistep'],
    ['ppe_concepts', 1, null, 'concept'], ['ppe_lumpsum', 3, null, 'calc'], ['ppe_methods', 2, /depreciation expense/, 'calc'], ['ppe_methods', 3, /book value|accumulated/, 'multistep'], ['ppe_change', 2, null, 'multistep'], ['ppe_disposal', 2, /gain or loss/, 'multistep'],
    ['debt_concepts', 1, null, 'concept'], ['debt_amort', 2, /balance/, 'multistep'], ['debt_lease', 2, /amortization|record the leased/, 'calc'], ['debt_ratios', 3, /net income|total liabilities/, 'rearrange'],
    ['eq_concepts', 1, null, 'concept'], ['eq_treasury', 2, /Retained Earnings/, 'multistep'], ['eq_dividends', 2, null, 'calc'], ['eq_se', 2, /average/, 'rearrange']];
  const DEMAND = { concept: 'Concept / classification', calc: 'Direct calculation', rearrange: 'Rearranged formula (unusual unknown)', multistep: 'Multi-step calculation' };
  ROUTES.diagnostic = function () {
    setCrumb('Diagnostic');
    let i = 0; const res = [];
    const intro = () => { view.innerHTML = `<h1>Diagnostic assessment</h1><p class="lead">20 questions across all four Exam 3 units and every objective type: 4 concept, 6 direct calculations, 4 rearranged-formula questions (solving for an unusual unknown) and 6 multi-step problems. No hints. Rate your confidence and (optionally) say why. Your answers, time, confidence and mistake types build your weakness report.</p>${S.diag ? `<div class="note">You took it ${new Date(S.diag.t).toLocaleString()}. Retaking adds new evidence.</div>` : ''}<div class="card"><button class="btn" id="go">Start diagnostic</button></div>`; $('#go').onclick = step; };
    const step = () => {
      if (i >= DIAG.length) return report();
      const [sk, lv, re, dm] = DIAG[i], q = makeQWhere(sk, lv, re, false); q.demand = dm;
      view.innerHTML = `<div class="row" style="justify-content:space-between"><h1>Diagnostic · ${i + 1} / ${DIAG.length}</h1><div style="width:200px">${bar(i / DIAG.length)}</div></div><div id="qhost"></div>`;
      questionCard($('#qhost'), q, { mode: 'diagnostic', conf: true, why: true, label: false, onDone: (g) => res.push({ sk, ok: g.ok, tag: g.tag, demand: dm }), onNext: () => { i++; step(); }, nextLabel: i === DIAG.length - 1 ? 'See my report' : 'Next' });
    };
    const report = () => { S.diag = { t: Date.now(), res }; save(); location.hash = '#/report'; };
    intro();
  };
  ROUTES.report = function () {
    setCrumb('Weakness Report');
    const rows = Object.keys(E.SKILLS).map(s => ({ s, x: skillStats(s), conf: S.attempts.filter(a => a.skill === s && a.conf).slice(-5) })).filter(r => r.x.n);
    const order = { crit: 0, imp: 1, na: 2, dev: 3, strong: 4, mast: 5 }; rows.sort((a, b) => order[a.x.st] - order[b.x.st]);
    const lucky = S.attempts.filter(a => a.ok && a.conf === 'Guess').length, wrongSure = S.attempts.filter(a => !a.ok && a.conf === 'Sure').length;
    const tags = {}; S.mistakes.forEach(m => tags[m.tag] = (tags[m.tag] || 0) + 1);
    const types = {}; S.mistakes.forEach(m => { const t = (E.MISTAKES[m.tag] || E.MISTAKES.other).type; types[t] = (types[t] || 0) + 1; });
    view.innerHTML = `<h1>Personalized weakness report</h1><p class="lead">Built only from your answers (no assumptions). Assisted answers are excluded from accuracy.</p>
      <div class="grid g3"><div class="card"><div class="muted small">Correct but marked "Guess"</div><div class="stat">${lucky}</div><div class="small muted">treated as unproven — these skills get re-tested</div></div><div class="card"><div class="muted small">Wrong while "Sure"</div><div class="stat">${wrongSure}</div><div class="small muted">hidden misconceptions — highest priority</div></div><div class="card"><div class="muted small">Mistake types</div><div class="small">${Object.entries(types).map(([t, n]) => `${t}: <b>${n}</b>`).join(' · ') || '—'}</div></div></div>
      <div class="card"><b>By type of thinking required</b> <span class="small muted">(diagnostic and later questions with a known type)</span><table style="margin-top:8px"><thead><tr><th>Question type</th><th>Correct</th><th>Accuracy</th><th>Most common error</th></tr></thead><tbody>${Object.keys(DEMAND).map(d => { const a = S.attempts.filter(x => x.demand === d && !x.assisted), ok = a.filter(x => x.ok).length, tg = {}; a.filter(x => !x.ok && x.tag).forEach(x => tg[x.tag] = (tg[x.tag] || 0) + 1); const top = Object.entries(tg).sort((p, q) => q[1] - p[1])[0]; return `<tr><td>${DEMAND[d]}</td><td>${a.length ? ok + '/' + a.length : '—'}</td><td>${a.length ? pct(ok / a.length) : '—'}</td><td class="small">${top ? esc((E.MISTAKES[top[0]] || E.MISTAKES.other).label) : '—'}</td></tr>`; }).join('')}</tbody></table></div>
      <div class="card"><table><thead><tr><th>Topic</th><th>Accuracy</th><th>Concept understanding</th><th>Speed</th><th>Confidence</th><th>Priority</th></tr></thead><tbody>
      ${rows.map(r => { const tg = S.mistakes.filter(m => m.skill === r.s).slice(-1)[0]; const c = r.conf.map(a => a.conf[0]).join(''); return `<tr><td>${esc(E.SKILLS[r.s].name)}<div class="small muted">${E.UNITS[E.SKILLS[r.s].unit]}</div></td><td>${pct(r.x.acc)} <span class="small muted">(${r.x.n})</span></td><td class="small">${tg ? esc((E.MISTAKES[tg.tag] || E.MISTAKES.other).label) : 'no errors yet'}</td><td>${r.x.avgMs ? Math.round(r.x.avgMs / 1000) + 's' : '—'}</td><td class="small">${c || '—'}</td><td>${stTag(r.x.st)}</td></tr>`; }).join('')}</tbody></table>
      <p class="small muted">Confidence column: last answers as G(uess)/U(nsure)/S(ure). Speed is the average time per independent answer; the real exam allows about 2.3 minutes per question (45 questions in 105 minutes, the practice exam format).</p></div>
      <div class="card"><b>Study plan</b><ol>${priorities().slice(0, 6).map(p => `<li>${esc(E.SKILLS[p.s].name)} — ${STATUS[p.x.st][0].toLowerCase()} → <a href="#/lab">Mastery Lab</a> or <a href="#/practice/${p.s}">drill</a></li>`).join('')}<li>Then a <a href="#/exam">timed practice exam</a> and review the <a href="#/mistakes">mistake notebook</a>.</li></ol></div>`;
  };

  // ---- Mastery Lab ----
  const STAGES = ['Explain', 'Show', 'Guided', 'Independent', 'Variation', 'Challenge'];
  ROUTES.lab = function () {
    setCrumb('Mastery Lab');
    const lab = (window.__lab = window.__lab || { skill: null, stage: 0, retrieval: [], count: 0, misses: 0 });
    if (!lab.skill) lab.skill = priorities()[0].s;
    const concept = !E.SKILLS[lab.skill].gen;
    const head = () => `<h1>Accounting Mastery Lab</h1><p class="lead">Adaptive loop: explain → show → guided → independent → variation → challenge, with surprise retrieval of earlier skills. Target is chosen from your evidence (weakness × exam weight).</p>
      <div class="card row" style="justify-content:space-between"><div><div class="muted small">Current target</div><b>${esc(E.SKILLS[lab.skill].name)}</b> ${unitPill(E.SKILLS[lab.skill].unit)} ${stTag(skillStats(lab.skill).st)}</div><div class="row"><select id="pickSk"><option value="">Change target…</option>${E.UNIT_ORDER.map(u => `<optgroup label="${E.UNITS[u]}">${priorities().filter(p => E.SKILLS[p.s].unit === u).map(p => `<option value="${p.s}">${esc(E.SKILLS[p.s].name)} (${STATUS[p.x.st][0]})</option>`).join('')}</optgroup>`).join('')}</select></div></div>
      <div class="stage">${STAGES.map((s, i) => `<span class="${i === lab.stage ? 'on' : i < lab.stage ? 'done' : ''}">${s}</span>`).join('')}</div><div id="labhost"></div>`;
    view.innerHTML = head();
    $('#pickSk').onchange = (e) => { if (e.target.value) { lab.skill = e.target.value; lab.stage = 0; lab.misses = 0; ROUTES.lab(); } };
    const host = $('#labhost'), [gu, gi] = SKILL_GUIDE[lab.skill] || [E.SKILLS[lab.skill].unit, 0], sec = C.GUIDE[gu].sections[gi];
    const advance = (to) => { lab.stage = to; lab.count++; ROUTES.lab(); };
    const finishSkill = () => { S.labDone[lab.skill] = Date.now(); save(); lab.retrieval.push(lab.skill); const nxt = priorities().find(p => p.s !== lab.skill); lab.skill = nxt.s; lab.stage = 0; lab.misses = 0; host.innerHTML = `<div class="card"><b>Loop complete for this skill.</b> It will come back later as a surprise retrieval question. Next target: <b>${esc(E.SKILLS[nxt.s].name)}</b>.<div class="row" style="margin-top:10px"><button class="btn" id="cont">Continue</button></div></div>`; $('#cont').onclick = () => ROUTES.lab(); };
    // surprise retrieval every 4th step once something is in the queue
    if (lab.retrieval.length && lab.count && lab.count % 4 === 0 && lab.stage >= 2 && !lab.inRetrieval) {
      lab.inRetrieval = true; const rs = lab.retrieval[Math.floor(Math.random() * lab.retrieval.length)];
      host.innerHTML = `<div class="note">Surprise retrieval — a skill you worked on earlier. No label, no hints.</div><div id="qh"></div>`;
      questionCard($('#qh', host), makeQ(rs, 2, false), { mode: 'lab-retrieval', label: false, onNext: () => { lab.inRetrieval = false; lab.count++; ROUTES.lab(); }, nextLabel: 'Back to target' });
      return;
    }
    if (lab.stage === 0) {
      const fs = (C.FORMULAS[gu] || []).slice(0, 12);
      host.innerHTML = `<div class="card"><h2 style="margin-top:0">${sec.t}</h2><div id="sb"></div><details style="margin-top:10px"><summary class="small">Formulas for this unit</summary><div class="fl" style="margin-top:8px">${fs.map(f => `<div class="fcell"><b>${f.n}</b><div class="f">${esc(f.f)}</div></div>`).join('')}</div></details><div class="row" style="margin-top:14px"><button class="btn" id="nx">${concept ? 'Test me' : 'Show me a worked example'}</button></div></div>`;
      const sb = $('#sb', host); sb.innerHTML = sectionHTML(sec, 0); wireLevelTabs(sb, sec);
      $('#nx', host).onclick = () => advance(concept ? 3 : 1); return;
    }
    if (lab.stage === 1) {
      const q = makeQ(lab.skill, 1, false);
      host.innerHTML = `<div class="card q"><div class="note" style="margin-bottom:10px">Worked example — read every step and ask why it's needed.</div>${q.stem}<div class="ask">${q.ask}</div><div class="sol"><ol>${q.solution.map(s => `<li>${s}</li>`).join('')}</ol></div><div class="row" style="margin-top:12px"><button class="btn" id="nx">Try one with hints</button>${FT.needs(q) ? FT.btn() : ''}</div></div>`;
      $('#nx', host).onclick = () => advance(2); return;
    }
    const lvl = { 2: 1, 3: 2, 4: 2, 5: 3 }[lab.stage], q = makeQ(lab.skill, concept ? 1 : lvl, lab.stage === 4 && Math.random() < 0.5);
    questionCard(host, q, { mode: lab.stage === 2 ? 'lab-guided' : 'lab', hints: lab.stage === 2, conf: lab.stage >= 3, label: false,
      onDone: (g) => { lab.lastOk = g.ok; if (!g.ok && lab.stage >= 2) lab.misses++; },
      onNext: () => {
        if (concept) { lab.cHits = (lab.cHits || 0) + (lab.lastOk ? 1 : 0); lab.cTries = (lab.cTries || 0) + 1; if (lab.cTries >= 4) { const okEnough = lab.cHits >= 3; lab.cHits = lab.cTries = 0; if (okEnough) return finishSkill(); } return advance(3); }
        if (lab.stage === 2) { if (lab.lastOk) { lab.misses = 0; return advance(3); } if (lab.misses >= 2) { lab.misses = 0; return advance(1); } return advance(2); }
        if (!lab.lastOk) { if (lab.misses >= 2) { lab.misses = 0; return advance(1); } return advance(2); } // after 2 misses: fresh worked example, then rebuild
        if (lab.stage === 5) return finishSkill();
        advance(lab.stage + 1);
      }, nextLabel: 'Continue' });
  };

  // ---- Flashcards (Leitner) ----
  const BOX_MIN = [0, 0, 10, 60, 360, 1440];
  ROUTES.flashcards = function (u) {
    setCrumb('Flashcards'); u = u || 'all';
    const now = Date.now(), deck = C.CARDS.filter(c => u === 'all' || c.u === u), st = (c) => S.cards[c.id] || { box: 1, due: 0 };
    const due = deck.filter(c => st(c).due <= now).sort((a, b) => st(a).box - st(b).box || Math.random() - 0.5);
    const boxes = [1, 2, 3, 4, 5].map(b => deck.filter(c => st(c).box === b).length);
    view.innerHTML = `<h1>Flashcards</h1><p class="lead">Active recall with spaced repetition: answer in your head (or out loud) before flipping. Missed cards return to box 1 and come back soon; known cards move up and wait longer (10 min → 1 h → 6 h → 1 day).</p>
      <div class="tabs">${['all', ...E.UNIT_ORDER].map(k => `<button onclick="location.hash='#/flashcards/${k}'" class="${k === u ? 'on' : ''}">${k === 'all' ? 'All' : E.UNITS[k]}</button>`).join('')}</div>
      <div class="row small muted" style="margin-bottom:10px">${boxes.map((n, i) => `<span>Box ${i + 1}: <b>${n}</b></span>`).join('')}<span>· due now: <b>${due.length}</b></span></div><div id="fc"></div>`;
    const host = $('#fc');
    if (!due.length) { host.innerHTML = `<div class="card"><b>Nothing due.</b> <span class="muted">Come back later, or</span> <button class="btn sm sec" id="all">review the whole deck anyway</button></div>`; $('#all').onclick = () => { deck.forEach(c => { S.cards[c.id] = Object.assign(st(c), { due: 0 }); }); save(); ROUTES.flashcards(u); }; return; }
    const c = due[0], label = { def: 'Definition', formula: 'Formula', apply: 'Application', reverse: 'Reverse / missing variable', concept: 'Why it works', error: 'Spot the error' }[c.type];
    host.innerHTML = `<div class="card"><div class="row small muted">${unitPill(c.u)}<span>${label}</span><span>${c.obj.join(', ')}</span></div><div class="flash" id="face">${esc(c.front)}</div><div class="row" id="ctl"><button class="btn sec" id="flip">Flip <span class="kbd">space</span></button></div></div>`;
    const flip = () => { $('#face').classList.add('back'); $('#face').innerHTML = `<div><div class="small muted" style="margin-bottom:8px">${esc(c.front)}</div>${esc(c.back)}</div>`; $('#ctl').innerHTML = `<button class="btn sec" id="miss">Missed it <span class="kbd">1</span></button><button class="btn good" id="got">Got it <span class="kbd">2</span></button>`; $('#miss').onclick = () => rate(false); $('#got').onclick = () => rate(true); };
    const rate = (ok) => { const s = st(c), box = ok ? Math.min(5, s.box + 1) : 1; S.cards[c.id] = { box, due: Date.now() + BOX_MIN[box] * 60000 * (ok ? 1 : 0) + (ok ? 0 : 20000) }; save(); ROUTES.flashcards(u); };
    $('#flip').onclick = flip; $('#face').onclick = flip;
    document.onkeydown = (e) => { if (!location.hash.startsWith('#/flashcards')) return; if (e.key === ' ') { e.preventDefault(); if ($('#flip')) flip(); } if (e.key === '1' && $('#miss')) rate(false); if (e.key === '2' && $('#got')) rate(true); };
  };

  // ---- Teach it back ----
  // in-app check: which key ideas the explanation shows, which misconceptions it contains, and follow-up questions
  function teachCheck(t, text) {
    const found = t.k.map(([label, re]) => ({ label, ok: re.test(text) })), mis = t.mis.filter(([re]) => re.test(text)).map(x => x[1]);
    const words = text.trim().split(/\s+/).filter(Boolean).length, missing = found.filter(f => !f.ok);
    return { found, mis, words, score: found.filter(f => f.ok).length / found.length, follow: missing.length ? t.follow : [], tooShort: words < 25 };
  }
  ROUTES.teach = function (n) {
    setCrumb('Teach It Back'); n = n === undefined ? Math.floor(Math.random() * C.TEACH.length) : +n;
    const t = C.TEACH[n], prev = S.teach.filter(x => x.n === n).slice(-1)[0];
    view.innerHTML = `<h1>Teach It Back</h1><p class="lead">Explain it as if to someone who has never taken accounting. "Check my explanation" looks for each key idea and for known misconceptions, then asks follow-up questions about what's missing. You can also tick the key points yourself or copy it for Claude to grade.</p>
      <div class="card row"><select id="tp">${E.UNIT_ORDER.map(u => `<optgroup label="${E.UNITS[u]}">${C.TEACH.map((x, i) => x.u !== u ? '' : `<option value="${i}" ${i === n ? 'selected' : ''}>${E.UNITS[x.u]}: ${esc(x.p.slice(0, 80))}…</option>`).join('')}</optgroup>`).join('')}</select><button class="btn sec sm" id="rnd">Random</button></div>
      <div class="card">${unitPill(t.u)} <span class="small muted">${t.obj.join(', ')}</span><h2 style="margin:10px 0">${esc(t.p)}</h2><textarea id="tx" placeholder="Your explanation…">${prev ? esc(prev.text) : ''}</textarea>
      <div class="row" style="margin-top:10px"><button class="btn" id="auto">Check my explanation</button><button class="btn sec" id="chk">Self-check key points</button><button class="btn sec" id="cp">Copy for Claude to grade</button></div><div id="kp"></div></div>
      ${S.teach.length ? `<p class="small muted">${S.teach.length} explanations saved. Average score: ${Math.round(S.teach.reduce((s, x) => s + x.score, 0) / S.teach.length * 100)}% of key points.</p>` : ''}`;
    $('#tp').onchange = (e) => location.hash = '#/teach/' + e.target.value; $('#rnd').onclick = () => location.hash = '#/teach/' + Math.floor(Math.random() * C.TEACH.length);
    $('#cp').onclick = () => { const txt = `TEACH IT BACK — please grade my explanation strictly (missing steps, misconceptions):\nPrompt: ${t.p}\nKey ideas expected: ${t.k.map(k => k[0]).join('; ')}\nMy answer: ${$('#tx').value}`; navigator.clipboard && navigator.clipboard.writeText(txt); $('#cp').textContent = 'Copied — paste it in the chat'; };
    $('#auto').onclick = () => {
      const text = $('#tx').value, r = teachCheck(t, text);
      S.teach.push({ t: Date.now(), n, text, score: r.score, mode: 'auto', missing: r.found.filter(f => !f.ok).map(f => f.label), mis: r.mis }); save();
      $('#kp').innerHTML = `<div class="fb ${r.score === 1 && !r.mis.length ? 'ok' : 'no'}"><b>${r.found.filter(f => f.ok).length}/${r.found.length} key ideas found${r.mis.length ? ` · ${r.mis.length} possible misconception${r.mis.length > 1 ? 's' : ''}` : ''}.</b>${r.tooShort ? ' Your explanation is very short — aim for a few full sentences.' : ''}</div>
        <ul>${r.found.map(f => `<li>${f.ok ? '✓' : '✗'} ${esc(f.label)}</li>`).join('')}</ul>
        ${r.mis.length ? `<div class="note"><b>Check this:</b><ul>${r.mis.map(m => `<li>${esc(m)}</li>`).join('')}</ul></div>` : ''}
        ${r.follow.length ? `<div class="card"><b>Follow-up questions</b> — answer these, then add them to your explanation:<ol>${r.follow.map(q => `<li>${esc(q)}</li>`).join('')}</ol></div>` : ''}
        <p class="small muted">The check matches wording, so a correct idea phrased unusually can be missed — use the self-check or Claude for a second opinion.</p>`;
    };
    $('#chk').onclick = () => {
      $('#kp').innerHTML = `<h3>Key points — tick the ones your explanation clearly contains</h3>${t.k.map((k, i) => `<label style="display:block;margin:6px 0"><input type="checkbox" data-k="${i}"> ${esc(k[0])}</label>`).join('')}<button class="btn sm" id="sv" style="margin-top:8px">Save self-check</button>`;
      $('#sv').onclick = () => { const ticks = [...document.querySelectorAll('[data-k]')].filter(x => x.checked).length; S.teach.push({ t: Date.now(), n, text: $('#tx').value, score: ticks / t.k.length, mode: 'self' }); save(); $('#sv').outerHTML = `<p><b>${ticks}/${t.k.length}</b> key points. ${ticks < t.k.length ? 'Rewrite it including the missing points, then try a different prompt.' : 'Solid. Try a harder prompt or teach it to a friend.'}</p>`; };
    };
  };

  // ---- Timed exams ----
  // Format evidence: the Exam 3 practice exam (Carmen, Nov 28) = 40 multiple choice + 5 fill-in; Exam 3 = 105 minutes, 180 points (190 available).
  // Generated mock = same 40 + 5 shape and the practice exam's unit mix (TVM 8 · PP&E 12 · Debt 9 · Equity 16 of 45).
  const OFF = window.OFFICIAL || null;
  const EXAM_PLAN = { TVM: { mc: ['tvm_concepts', 'tvm_lump', 'tvm_lump', 'tvm_annuity', 'tvm_annuity', 'tvm_solve', 'tvm_payment', 'tvm_multi'] },
    PPE: { mc: ['ppe_concepts', 'ppe_concepts', 'ppe_concepts', 'ppe_concepts', 'ppe_lumpsum', 'ppe_methods', 'ppe_methods', 'ppe_methods', 'ppe_disposal', 'ppe_disposal', 'ppe_change'] },
    DEBT: { mc: ['debt_concepts', 'debt_concepts', 'debt_amort', 'debt_ratios', 'debt_ratios'] },
    EQ: { mc: ['eq_concepts', 'eq_concepts', 'eq_concepts', 'eq_concepts', 'eq_concepts', 'eq_concepts', 'eq_issue', 'eq_issue', 'eq_treasury', 'eq_treasury', 'eq_treasury', 'eq_dividends', 'eq_dividends', 'eq_ratios', 'eq_ratios', 'eq_year'] } };
  const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
  function fillQ(s) { let q; for (let k = 0; k < 20; k++) { q = makeQ(s, 3, false); if (q.type !== 'mc') break; } return q; }
  function buildExam() {
    const mc = [];
    Object.keys(EXAM_PLAN).forEach(u => EXAM_PLAN[u].mc.forEach(s => mc.push(makeQ(s, Math.random() < 0.35 ? 3 : 2, true))));
    const fill = ['ppe_multi', 'debt_lease_multi', 'debt_lease_multi', pickOne(['tvm_multi', 'eq_year']), pickOne(['debt_amort', 'ppe_change', 'eq_year', 'ppe_multi'])].map(fillQ);
    return mc.sort(() => Math.random() - 0.5).concat(fill.sort(() => Math.random() - 0.5));
  }
  function offQ(o) {
    const q = Object.assign({}, o, { stem: o.stem || '', level: 2, solution: o.sol, official: true });
    if (q.type === 'mc') q.choiceTags = o.choices.map(() => 'other'); else q.distractors = [];
    return q;
  }
  const UNIT_KEYS = ['TVM', 'PPE', 'DEBT', 'EQ'];
  function offPool(srcs, units) { return OFF ? srcs.flatMap(k => OFF[k]).filter(q => units.indexOf(q.unit) >= 0) : []; }
  function buildMixed(n, units, authShare) {
    const weights = { TVM: 8, PPE: 12, DEBT: 9, EQ: 16 }, tot = units.reduce((s, u) => s + weights[u], 0);
    const per = {}; units.forEach(u => per[u] = Math.max(1, Math.round(n * weights[u] / tot)));
    let diff = n - units.reduce((s, u) => s + per[u], 0); while (diff !== 0) { const u = units[Math.floor(Math.random() * units.length)]; if (diff > 0) { per[u]++; diff--; } else if (per[u] > 1) { per[u]--; diff++; } }
    const out = [], seen = new Set();
    units.forEach(u => {
      const auth = offPool(['PE', 'Q5', 'Q6', 'WS'], [u]).sort(() => Math.random() - 0.5), nA = Math.min(auth.length, Math.round(per[u] * authShare));
      auth.forEach(q => { if (out.filter(x => x.unit === u && x.official).length < nA && !seen.has(q.dupe || q.id)) { seen.add(q.dupe || q.id); out.push(offQ(q)); } });
      const gen = Object.keys(E.SKILLS).filter(s => E.SKILLS[s].unit === u);
      for (let k = out.filter(x => x.unit === u).length; k < per[u]; k++) { const s = pickOne(gen), fill = Math.random() < 0.15 && E.SKILLS[s].gen; out.push(fill ? fillQ(s) : makeQ(s, Math.random() < 0.4 ? 3 : 2, true)); }
    });
    return out.sort(() => Math.random() - 0.5).sort((a, b) => (a.type === 'mc' ? 0 : 1) - (b.type === 'mc' ? 0 : 1));
  }
  function startExam(kind, label, qs, minutes) { S.examRun = { kind: label, key: kind, qs, ans: {}, flag: {}, start: Date.now(), cur: 0, done: false, lim: minutes * 60 * 1000 }; save(); runExam(); }
  ROUTES.exam = function () {
    setCrumb('Timed Exams');
    if (S.examRun && !S.examRun.done) return runExam();
    const has = !!OFF, best = (k) => { const xs = S.exams.filter(x => x.key === k || x.kind === k); return xs.length ? ` · last ${Math.round(xs[xs.length - 1].pct * 100)}%` : ''; };
    const wsSets = has ? [...new Set(OFF.WS.map(q => q.ws))] : [];
    view.innerHTML = `<h1>Timed exams</h1><p class="lead">Exam 3: <b>105 minutes</b>, closed book, non-programmable calculator, 180 points (190 available). The Carmen practice exam shows the format: <b>40 multiple choice + 5 fill-in</b> (unit mix TVM 8 · PP&amp;E 12 · Debt 9 · Equity 16). Answers, hints and solutions stay hidden until you submit.</p>
      <h2>Official Carmen questions <span class="pill">authentic</span></h2>
      ${has ? `<div class="grid g3">
        <div class="card"><h3 style="margin-top:0">Official practice exam</h3><p class="small muted">All 45 questions in the original order, wording and choices, graded with Prof. Smith's answer key. Unlimited retakes. 105-minute timer (the practice exam itself has no stated limit).${best('pe')}</p><button class="btn" data-x="pe">Start practice exam</button></div>
        <div class="card"><h3 style="margin-top:0">Quiz 5 (TVM + PP&amp;E)</h3><p class="small muted">6 questions from the Quiz 5 solution. 15-minute pace timer (Carmen had no time limit; 6 questions × ~2.4 min).${best('q5')}</p><button class="btn sec" data-x="q5">Start Quiz 5</button></div>
        <div class="card"><h3 style="margin-top:0">Quiz 6 (Debt + Equity)</h3><p class="small muted">6 questions from the Quiz 6 solution (posted Dec 3). 15-minute pace timer.${best('q6')}</p><button class="btn sec" data-x="q6">Start Quiz 6</button></div>
        <div class="card"><h3 style="margin-top:0">Quizzes 5 + 6 combined</h3><p class="small muted">All 12 quiz questions, shuffled. 30 minutes.${best('q56')}</p><button class="btn sec" data-x="q56">Start combined quizzes</button></div>
        <div class="card"><h3 style="margin-top:0">In-class worksheets</h3><p class="small muted">Your 6 uploaded worksheets (TVM, PP&amp;E, Equity) split into ${OFF.WS.length} gradeable parts. Answers solved independently with the course methods. 2.5 min per part.</p><div class="row"><select id="wsSel"><option value="all">All worksheets</option>${wsSets.map(w => `<option>${w}</option>`).join('')}</select><button class="btn sec" data-x="ws">Start</button></div></div>
      </div>` : '<div class="card muted">Official questions are not bundled with this copy of the app (js/official.js is kept out of the public code repository).</div>'}
      <h2>Generated exams <span class="pill">AI-generated, course methods</span></h2>
      <div class="grid g2"><div class="card"><h3 style="margin-top:0">Mock Exam 3</h3><p class="small muted">45 brand-new questions in the practice exam's shape (40 MC + 5 fill-in) and unit mix, including worksheet-style multi-step problems. Every answer is computed by the solver and re-checked by an independent checker. 105 minutes.${best('mock')}</p><button class="btn" data-x="mock">Start 105-minute mock exam</button></div>
      <div class="card"><h3 style="margin-top:0">Mixed comprehensive exam</h3><p class="small muted">Authentic Carmen/worksheet questions mixed with generated ones (each labeled), weighted like the practice exam. ~2.3 min per question.</p>
        <div class="row"><label>Length <select id="mxN">${[15, 25, 45, 60].map(n => `<option ${n === 25 ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label>Authentic share <select id="mxA"><option value="0.5">about half</option><option value="0.25">about a quarter</option><option value="0.8">mostly authentic</option><option value="0">none (all generated)</option></select></label></div>
        <div class="row small">${UNIT_KEYS.map(u => `<label><input type="checkbox" class="mxU" value="${u}" checked> ${E.UNITS[u]}</label>`).join('')}</div><button class="btn sec" data-x="mixed" style="margin-top:8px">Start mixed exam</button></div></div>
      <div class="note">The timer keeps running if you leave this page; answers save as you go. Practice with your own calculator. Fill-in answers: enter numbers only (a loss as a positive number when the question says so).</div>`;
    view.querySelectorAll('[data-x]').forEach(b => b.onclick = () => {
      const x = b.dataset.x;
      if (x === 'mock') return startExam('mock', 'Mock Exam 3', buildExam(), 105);
      if (x === 'pe') return startExam('pe', 'Official practice exam', OFF.PE.map(offQ), 105);
      if (x === 'q5') return startExam('q5', 'Quiz 5', OFF.Q5.map(offQ), 15);
      if (x === 'q6') return startExam('q6', 'Quiz 6', OFF.Q6.map(offQ), 15);
      if (x === 'q56') return startExam('q56', 'Quizzes 5 + 6', OFF.Q5.concat(OFF.Q6).map(offQ).sort(() => Math.random() - 0.5), 30);
      if (x === 'ws') { const w = $('#wsSel').value, qs = OFF.WS.filter(q => w === 'all' || q.ws === w).map(offQ); return startExam('ws', 'Worksheets' + (w === 'all' ? '' : ' ' + w), qs, Math.ceil(qs.length * 2.5)); }
      const units = [...view.querySelectorAll('.mxU:checked')].map(c => c.value); if (!units.length) return;
      const n = +$('#mxN').value; startExam('mixed', 'Mixed exam', buildMixed(n, units, +$('#mxA').value), Math.ceil(n * 2.33));
    });
  };
  let timerInt = null;
  const srcPill = (q) => q.official ? `<span class="pill auth">Authentic · ${esc(q.srcLabel || 'Carmen')}</span>` : '<span class="pill gen">Generated</span>';
  function runExam() {
    const X = S.examRun, LIM = X.lim || 105 * 60 * 1000;
    const draw = () => {
      const q = X.qs[X.cur], left = Math.max(0, LIM - (Date.now() - X.start));
      view.innerHTML = `<div class="row" style="justify-content:space-between"><h1>${esc(X.kind)} · Q${X.cur + 1}/${X.qs.length}</h1><div class="timer ${left < 600000 ? 'low' : ''}" id="tm"></div></div>
        <div class="grid" style="grid-template-columns:minmax(0,1fr) 230px"><div><div class="card q"><div class="small" style="margin-bottom:6px">${srcPill(q)}</div><div>${q.stem || ''}</div><div class="ask">${q.ask}</div>
        ${q.type === 'mc' ? `<div class="choices">${q.choices.map((c, i) => `<button class="choice ${X.ans[X.cur] === i ? 'sel' : ''}" data-i="${i}"><span class="k">${L[i]}</span><span>${c}</span></button>`).join('')}</div>` : `<div class="answer-in"><input id="ans" value="${X.ans[X.cur] !== undefined ? esc(X.ans[X.cur]) : ''}" placeholder="Enter a number" inputmode="decimal"></div>`}
        <div class="row" style="margin-top:14px"><button class="btn sec" id="prev" ${X.cur === 0 ? 'disabled' : ''}>← Prev</button><button class="btn sec" id="flg">${X.flag[X.cur] ? 'Unflag' : 'Flag'}</button><button class="btn" id="nxt">${X.cur === X.qs.length - 1 ? 'Review' : 'Next →'}</button>${FT.needs(q) ? FT.btn() : ''}</div></div></div>
        <div><div class="card"><div class="small muted" style="margin-bottom:8px">${Object.keys(X.ans).filter(k => X.ans[k] !== '').length}/${X.qs.length} answered</div><div class="navgrid">${X.qs.map((_, i) => `<button data-go="${i}" class="${X.ans[i] !== undefined && X.ans[i] !== '' ? 'ans' : ''} ${i === X.cur ? 'cur' : ''} ${X.flag[i] ? 'flag' : ''}">${i + 1}</button>`).join('')}</div><button class="btn" id="sub" style="margin-top:12px;width:100%">Submit exam</button><button class="ghost" id="abandon" style="margin-top:8px;width:100%">Abandon (no score)</button></div></div></div>`;
      view.querySelectorAll('.choice').forEach(b => b.onclick = () => { X.ans[X.cur] = +b.dataset.i; save(); draw(); });
      const ai = $('#ans'); if (ai) { ai.oninput = () => { X.ans[X.cur] = ai.value; save(); }; ai.onkeydown = (e) => { if (e.key === 'Enter') $('#nxt').click(); }; ai.focus(); }
      $('#prev').onclick = () => { X.cur--; save(); draw(); }; $('#nxt').onclick = () => { if (X.cur < X.qs.length - 1) { X.cur++; save(); draw(); } else { const un = X.qs.length - Object.keys(X.ans).filter(k => X.ans[k] !== '').length; ask(un ? `${un} unanswered. Submit anyway?` : 'Submit the exam?', submit); } };
      $('#flg').onclick = () => { X.flag[X.cur] = !X.flag[X.cur]; save(); draw(); };
      view.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { X.cur = +b.dataset.go; save(); draw(); });
      $('#sub').onclick = () => ask('Submit the exam now?', submit);
      $('#abandon').onclick = () => ask('Abandon this exam? Nothing will be scored.', () => { S.examRun = null; save(); clearInterval(timerInt); ROUTES.exam(); });
    };
    const tick = () => { const left = Math.max(0, LIM - (Date.now() - X.start)), el = $('#tm'); if (el) { el.textContent = Math.floor(left / 60000) + ':' + String(Math.floor(left / 1000) % 60).padStart(2, '0'); el.classList.toggle('low', left < 600000); } if (left <= 0) { clearInterval(timerInt); submit(true); } };
    const submit = (auto) => {
      clearInterval(timerInt); const byUnit = {}, byType = { mc: [0, 0], num: [0, 0] }; let right = 0;
      X.qs.forEach((q, i) => { const resp = X.ans[i], has = resp !== undefined && resp !== ''; const g = has ? grade(q, resp) : { ok: false, tag: 'other', shown: '(blank)' }; X.qs[i].res = g; record(q, g, { mode: q.official ? 'official' : 'exam' }); byUnit[q.unit] = byUnit[q.unit] || [0, 0]; byUnit[q.unit][1]++; byType[q.type][1]++; if (g.ok) { right++; byUnit[q.unit][0]++; byType[q.type][0]++; } });
      X.done = true; X.secs = Math.round(Math.min(LIM, Date.now() - X.start) / 1000);
      S.exams.push({ t: Date.now(), kind: X.kind, key: X.key, right, total: X.qs.length, pct: right / X.qs.length, byUnit, byType, secs: X.secs, lim: LIM, auto: !!auto }); save(); reviewExam();
    };
    if (X.done) return reviewExam();
    draw(); clearInterval(timerInt); timerInt = setInterval(tick, 1000); tick();
  }
  function reviewExam() {
    const X = S.examRun, last = S.exams[S.exams.length - 1], prev = S.exams.filter(x => x.kind === X.kind).slice(-2, -1)[0], LIM = X.lim || 105 * 60 * 1000;
    const tags = {}; X.qs.forEach(q => { if (q.res && !q.res.ok && q.res.tag && q.res.tag !== 'other') tags[q.res.tag] = (tags[q.res.tag] || 0) + 1; });
    const careless = X.qs.filter(q => q.res && !q.res.ok && q.res.tag === 'arithmetic').length, blank = X.qs.filter(q => q.res && q.res.shown === '(blank)').length;
    const wrongSk = {}; X.qs.forEach(q => { if (q.res && !q.res.ok && E.SKILLS[q.skill]) wrongSk[q.skill] = (wrongSk[q.skill] || 0) + 1; });
    const nMC = last.byType.mc[1], nNum = last.byType.num[1], pts = nMC === 40 && nNum === 5 ? ` · estimated ${last.byType.mc[0] * 4 + last.byType.num[0] * 6}/190 points if MC = 4 and fill-in = 6 (Prof. Smith hasn't published the split)` : '';
    setCrumb('Exam results');
    view.innerHTML = `<h1>${esc(X.kind)} — ${last.right}/${last.total} (${Math.round(last.pct * 100)}%)</h1><p class="lead">Time used: ${Math.round(X.secs / 60)} of ${Math.round(LIM / 60000)} min${last.auto ? ' (time expired — auto-submitted)' : ''}${prev ? ` · previous attempt: ${Math.round(prev.pct * 100)}%` : ''}${pts}.</p>
      <div class="grid g4">${E.UNIT_ORDER.map(u => `<div class="card"><div class="small muted">${E.UNITS[u]}</div><div class="stat">${last.byUnit[u] ? last.byUnit[u][0] + '/' + last.byUnit[u][1] : '—'}</div>${bar(last.byUnit[u] ? last.byUnit[u][0] / last.byUnit[u][1] : 0)}</div>`).join('')}</div>
      <div class="grid g3"><div class="card"><div class="small muted">Multiple choice</div><div class="stat">${last.byType.mc[0]}/${last.byType.mc[1]}</div></div><div class="card"><div class="small muted">Fill-in (calculation)</div><div class="stat">${last.byType.num[0]}/${last.byType.num[1]}</div></div><div class="card"><div class="small muted">Careless (arithmetic) / blank</div><div class="stat">${careless} / ${blank}</div></div></div>
      ${Object.keys(wrongSk).length ? `<div class="card"><b>Recommended targeted practice</b><ul>${Object.entries(wrongSk).sort((a, b) => b[1] - a[1]).map(([s, n]) => `<li><a href="#/practice/${s}">${esc(E.SKILLS[s].name)}</a> — missed ${n}</li>`).join('')}</ul></div>` : ''}
      ${Object.keys(tags).length ? `<div class="card"><b>Mistake patterns this exam</b><ul>${Object.entries(tags).sort((a, b) => b[1] - a[1]).map(([t, n]) => `<li>${esc(E.MISTAKES[t].label)} ×${n} — ${esc(E.MISTAKES[t].fix)}</li>`).join('')}</ul><p class="small muted">These are now in your mistake notebook and raise those skills' priority in the Mastery Lab.</p></div>` : ''}
      <div class="row noprint" style="margin-bottom:12px"><a class="btn" href="#/lab">Drill my weakest skills</a><button class="btn sec" id="newx">Back to exams</button><label class="small"><input type="checkbox" id="onlyWrong"> show only missed questions</label></div>
      <h2>Question review</h2><div id="rv">${X.qs.map((q, i) => `<div class="card q ${q.res.ok ? 'rv-ok' : 'rv-bad'}"><div class="row small"><b>Q${i + 1}</b>${unitPill(q.unit)}${srcPill(q)}<span class="status ${q.res.ok ? 'st-strong' : 'st-crit'}">${q.res.ok ? 'Correct' : 'Incorrect'}</span>${E.SKILLS[q.skill] ? `<span class="muted">${esc(E.SKILLS[q.skill].name)}</span>` : ''}</div><div style="margin-top:8px">${q.stem || ''}</div><div class="ask">${q.ask}</div>
        <p class="small">Your answer: <b>${esc(stripTags(q.res.shown))}</b> · Correct: <b>${q.type === 'mc' ? L[q.correct] + '. ' + q.choices[q.correct] : E.fmtVal(q.answer, q.fmt)}</b>${!q.res.ok && q.res.tag && q.res.tag !== 'other' ? ` · <i>Likely mistake: ${esc(E.MISTAKES[q.res.tag].label)}</i>` : ''}</p><details ${q.res.ok ? '' : 'open'}><summary class="small">Step-by-step solution${q.official ? ' (course method)' : ''}</summary><div class="sol"><ol>${q.solution.map(s => `<li>${s}</li>`).join('')}</ol></div></details>${!q.res.ok && E.SKILLS[q.skill] ? `<a class="btn sm sec" href="#/practice/${q.skill}">Practice this skill</a>` : ''}</div>`).join('')}</div>`;
    $('#newx').onclick = () => { S.examRun = null; save(); ROUTES.exam(); };
    $('#onlyWrong').onchange = (e) => view.querySelectorAll('.rv-ok').forEach(c => c.style.display = e.target.checked ? 'none' : '');
  }

  // ---- Mistake notebook ----
  ROUTES.mistakes = function () {
    setCrumb('Mistake Notebook');
    const by = {}; S.mistakes.forEach(m => { (by[m.tag] = by[m.tag] || []).push(m); });
    const groups = Object.entries(by).sort((a, b) => b[1].length - a[1].length);
    view.innerHTML = `<h1>Mistake Notebook</h1><p class="lead">Every missed question, grouped by the kind of error it most likely was (matched from your exact wrong answer). Each group shows the correction; "Retry" gives you a <i>fresh</i> version of the same skill, never the identical question.</p>
      ${groups.length ? groups.map(([t, list]) => { const m = E.MISTAKES[t] || E.MISTAKES.other, sk = [...new Set(list.map(x => x.skill))]; return `<div class="card"><div class="row" style="justify-content:space-between"><div><b>${esc(m.label)}</b> <span class="pill">${list.length}×</span> <span class="small muted">${m.type}</span></div><div class="row">${sk.slice(0, 3).map(s => E.SKILLS[s] ? `<a class="btn sm sec" href="#/practice/${s}">Retry: ${esc(E.SKILLS[s].name)}</a>` : `<a class="btn sm sec" href="${s === 'je_tacct' ? '#/journal/tacct/adaptive' : '#/journal/adaptive'}">Retry: ${esc((window.JE_SKILL_NAME && window.JE_SKILL_NAME(s)) || 'journal entries')}</a>`).join('')}</div></div><p style="margin:8px 0"><b>Fix:</b> ${esc(m.fix)}</p><details><summary class="small">Examples (${list.length})</summary><table><tbody>${list.slice(-8).reverse().map(x => `<tr><td class="small">${esc(x.ask)}</td><td class="small">yours: ${esc(stripTags(x.yours))}</td><td class="small">correct: <b>${esc(stripTags(x.right))}</b></td><td class="small muted">${x.mode}</td></tr>`).join('')}</tbody></table></details></div>`; }).join('') : '<div class="card muted">No mistakes logged yet — they appear here automatically.</div>'}`;
  };

  ROUTES.watch = function () { setCrumb('Watch'); view.innerHTML = `<h1>Watch</h1><div class="card"><h2 style="margin-top:0">Exam 3 videos coming</h2><p>Narrated videos for Time Value of Money, PP&E, Debt Financing and Equity Financing are the next build step. The player code is kept (js/watch.js) and its T-account scenes now use the shared T-account component.</p><p>Meanwhile: <a href="#/guide">Study Guide</a> · <a href="#/lab">Mastery Lab</a> · <a href="#/journal/tacct">T-Account Mastery Lab</a>.</p></div>`; };
  ROUTES.sources = function () {
    setCrumb('Sources');
    const U = (u, v, n, h) => `<tr><td>${unitPill(u)}</td><td>${v}</td><td>${n}</td><td>${h}</td></tr>`;
    view.innerHTML = `<h1>Sources reviewed</h1><p class="lead">Everything here comes from Carmen course 209795 (AU26 ACCTMIS 2200-2583, Prof. Marc H. Smith): first read Nov 3, 2026, fully rescanned Dec 3, 2026, plus the in-class worksheets you uploaded.</p>
      <div class="card"><table><thead><tr><th>Unit</th><th>Lecture videos (captions read)</th><th>Slides & lecture problems</th><th>Homework</th></tr></thead><tbody>${U('TVM', '5 modules · 60 min', 'Slides M1–5; Examples 1–7; factor tables', '11 problems + solutions')}${U('PPE', '11 modules · 115 min', 'Slides M1–11; Examples 1–7', '11 problems + solutions')}${U('DEBT', '5 modules · 55 min', 'Slides M1–5; Examples 1–3', '7 problems + solutions')}${U('EQ', '8 modules · 79 min', 'Slides M1–8; Examples 1–5', '9 problems + solutions')}</tbody></table>
      <p class="small"><b>Added since the first build:</b> Exam 3 practice exam + answer key (posted Nov 28), Quiz 5 solution, Quiz 6 solution (posted Dec 3), room assignments, and 6 in-class worksheets (TVM, PP&amp;E, Equity; no Debt worksheet was handed out). Not in any course file (so not drilled): bonds, stock dividends, stock splits.</p></div>
      <div class="card"><b>Confirmed vs estimated</b><ul><li>Confirmed: Mon Dec 7, 7:15–9:00 pm; 105 minutes; closed book; no formula sheets; non-programmable calculator; 190 points available on a 180-point exam; not cumulative; use the posted factor tables.</li><li>Format from the practice exam: 40 multiple choice + 5 fill-in; unit mix TVM 8 · PP&amp;E 12 · Debt 9 · Equity 16. The real exam's exact mix and point values are not posted (the dashboard estimate assumes 4 points per MC and 6 per fill-in).</li></ul></div>
      <div class="card"><b>Quirks in official materials (so they don't throw you)</b><ul class="small"><li>A few printed factors differ slightly from the formula (e.g. FVA 8%/7 = 8.925, FVA 5%/18 = 28.150) — always use the printed value; the course examples do.</li><li>The worksheet tables add 4% and 7% columns and 40 periods, with a few printed cells off from the formula (7%: PVA 5 = 4.200, FVA 3 = 3.200, FVA 8 = 10.250; 4%: PVA 12 = 9.400). Worksheet answers use those printed cells.</li><li>Practice exam: Q41 says "20231" (means 2031); the Q44 key text shows 11,957.85 while the table method gives 11,959.87; Q2 choice E prints "$21,00"; Q13 has four choices.</li><li>TVM homework #3 key shows "$100,000 ÷ 3.790" — it means 214,135 ÷ 3.790 = 56,500.</li><li>PP&E homework #4b shows "440,000" for 40,000. Equity homework #4 dates the second reissue 7/29 (it's Oct 12). Equity homework #6 ROE prints 25.94% (exactly 25.93%).</li><li>Lease slide labels the last row 12/31/31 (it's 12/31/32).</li><li>Rounding: Quiz 6 uses whole dollars; practice exam Q42–45 use cents.</li></ul></div>
      <div class="card"><b>Engine accuracy check</b><p class="small">The solvers reproduce all 22 lecture problems and 38 homework answers (<code>node tests/verify.js</code>), and every generator, including the four worksheet-style ones, is re-checked by an independent checker on random versions per skill per level (<code>node tests/checkers.test.js</code>). See <a href="#/priorities">Priorities &amp; coverage</a> for where each skill appears in the official material.</p></div>`;
  };

  // ---------- priorities + coverage matrix ----------
  const PRIO = [['crit', 'Critical', 'On the practice exam or a quiz more than once, and in lectures and homework.'], ['high', 'High', 'On the practice exam, a quiz or the worksheets, or a method the exam needs inside multi-step problems.'], ['std', 'Standard', 'Taught in lectures and homework; light or no direct appearance on the practice exam or quizzes.'], ['sup', 'Supplemental', 'Background that helps you read questions; rarely asked by itself.'], ['exc', 'Excluded', 'Not in any Exam 3 course file. Do not study.']];
  const SKILL_PRIO = { tvm_annuity: ['crit', 'Ordinary vs due with the posted factors; due = ordinary × (1 + i)'], tvm_multi: ['crit', 'Practice exam Q40, Quiz 5, 8 worksheet parts'], tvm_lump: ['crit', 'Practice exam ×2; every multi-step problem uses it'], tvm_compare: ['high', 'Quiz 5 and worksheet vendor choice'], tvm_payment: ['high', 'Practice exam; deposits and loan payments'], tvm_solve: ['std', 'Practice exam ×1'], tvm_concepts: ['std', 'Table rules (M1 [11:00]) and compounding direction'],
    ppe_methods: ['crit', 'Practice exam ×4, 10 worksheet parts; DDB floor (M6)'], ppe_multi: ['crit', 'Practice exam, Quiz 5, worksheet chains'], ppe_disposal: ['crit', 'Practice exam ×2, Quiz 5, worksheets'], ppe_change: ['crit', 'Quiz 5, worksheets, homework #7–9'], ppe_concepts: ['high', 'Practice exam ×4 concept questions'], ppe_lumpsum: ['high', 'Practice exam, 3 worksheet parts'], ppe_capitalize: ['std', 'Lectures M1–2 and homework'],
    debt_lease_multi: ['crit', 'Practice exam Q42–45, Quiz 6 ×3'], debt_lease: ['crit', 'Same lease method, single steps'], debt_amort: ['high', 'Practice exam; mortgage tables'], debt_ratios: ['high', 'Practice exam ×2'], debt_concepts: ['high', 'Practice exam ×2; cash-flow classification'],
    eq_treasury: ['crit', 'Practice exam ×4; reissue above/below cost'], eq_year: ['crit', 'Quiz 6 ×3, 16 worksheet parts'], eq_dividends: ['crit', 'Practice exam ×3 incl. dividends in arrears'], eq_concepts: ['high', 'Practice exam ×5'], eq_issue: ['high', 'Practice exam ×2'], eq_ratios: ['high', 'Practice exam ×2'], eq_se: ['std', 'Homework; balance-sheet completion in worksheets'] };
  ROUTES.priorities = function () {
    setCrumb('Priorities & coverage');
    const off = window.OFFICIAL, cnt = {};
    if (off) ['PE', 'Q5', 'Q6', 'WS'].forEach(k => off[k].forEach(q => { (cnt[q.skill] = cnt[q.skill] || {})[k] = ((cnt[q.skill] || {})[k] || 0) + 1; }));
    const tier = t => `<span class="pill prio-${t}">${PRIO.find(p => p[0] === t)[1]}</span>`;
    const guideFor = s => { for (const u of E.UNIT_ORDER) { const i = C.GUIDE[u].sections.findIndex(x => (x.skills || []).indexOf(s) >= 0); if (i >= 0) return true; } return false; };
    const cards = u => C.CARDS.filter(c => c.u === u).length;
    const rows = Object.keys(E.SKILLS).sort((a, b) => E.UNIT_ORDER.indexOf(E.SKILLS[a].unit) - E.UNIT_ORDER.indexOf(E.SKILLS[b].unit) || PRIO.findIndex(p => p[0] === (SKILL_PRIO[a] || ['std'])[0]) - PRIO.findIndex(p => p[0] === (SKILL_PRIO[b] || ['std'])[0])).map(s => { const k = SKILL_PRIO[s] || ['std', ''], c = cnt[s] || {}, x = skillStats(s); return `<tr><td>${unitPill(E.SKILLS[s].unit)}</td><td><a href="#/practice/${s}">${esc(E.SKILLS[s].name)}</a><div class="small muted">${esc(k[1])}</div></td><td>${tier(k[0])}</td>${off ? ['PE', 'Q5', 'Q6', 'WS'].map(z => `<td>${c[z] || '·'}</td>`).join('') : ''}<td>${guideFor(s) ? '✓' : '·'}</td><td>L1–3</td><td>${stTag(x.st)}</td></tr>`; }).join('');
    view.innerHTML = `<h1>Priorities &amp; coverage</h1><p class="lead">Where to spend your remaining time, based on what the practice exam, quizzes and worksheets actually test. Counts are question parts in each official source.</p>
      <div class="card"><table><tbody>${PRIO.map(p => `<tr><td>${tier(p[0])}</td><td class="small">${p[2]}</td></tr>`).join('')}</tbody></table></div>
      <div class="card" style="overflow-x:auto"><table><thead><tr><th>Unit</th><th>Skill and evidence</th><th>Priority</th>${off ? '<th>Practice exam</th><th>Quiz 5</th><th>Quiz 6</th><th>Worksheets</th>' : ''}<th>Guide</th><th>Generator</th><th>Your status</th></tr></thead><tbody>${rows}</tbody></table>${off ? '' : '<p class="small muted">Official-source counts need js/official.js, which is not in the public code copy.</p>'}</div>
      <div class="grid g2"><div class="card"><b>Excluded ${tier('exc')}</b><ul class="small"><li>Bonds (issue, premium/discount amortization): not in any of the 86 course files.</li><li>Stock dividends and stock splits: not in the Equity slides, videos, homework, quizzes or practice exam.</li></ul></div>
      <div class="card"><b>Scope checks</b><ul class="small"><li><b>Dividends in arrears: in scope.</b> Objective E3-EQ-OBJ10, Equity slides and video M6, homework #2 and #7, and three practice exam questions on cumulative preferred.</li><li>Worksheet-only methods (DDB rate = 2 ÷ remaining life after a revision; switch to straight-line) are High-to-Critical because the worksheets are built on them, but no slide states them.</li><li>Flashcards per unit: ${E.UNIT_ORDER.map(u => `${E.UNITS[u]} ${cards(u)}`).join(' · ')}.</li></ul></div></div>`;
  };

  // ---------- spell out abbreviations in displayed text (Diego's request) ----------
  const ABBR = [[/\bFVA\b/g, 'future value of an annuity'], [/\bPVA\b/g, 'present value of an annuity'], [/\bFV\b/g, 'future value'], [/\bPV\b/g, 'present value'], [/\bDDB\b/g, 'double-declining balance'], [/\bSYD\b/g, 'sum of the years\' digits'], [/\bUOP\b/g, 'units of production'], [/\bPIC\b/g, 'paid-in capital'], [/\bNI\b/g, 'net income'], [/\bRE\b/g, 'retained earnings'], [/\bBV\b/g, 'book value'], [/\bSE\b/g, 'stockholders\' equity'], [/\bOfficial PE\b/g, 'Official practice exam']];
  function expandNode(root) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { if (n.parentNode && /^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode.nodeName)) continue; let t = n.nodeValue, o = t; ABBR.forEach(([re, rp]) => { t = t.replace(re, (m, off, str) => (off === 0 || /[.:!?]\s+$/.test(str.slice(0, off))) ? rp[0].toUpperCase() + rp.slice(1) : rp); }); if (t !== o) n.nodeValue = t; }
  }
  new MutationObserver(() => expandNode(view)).observe(view, { childList: true, subtree: true, characterData: true });
  ['#crumb', '#nav'].forEach(sel => new MutationObserver(() => expandNode($(sel))).observe($(sel), { childList: true, subtree: true }));

  // ---------- nav / router ----------
  const NAV = [['Study', [['', '◎', 'Dashboard'], ['watch', '▶', 'Watch'], ['guide', '❏', 'Study Guide'], ['formulas', 'ƒ', 'Formula Sheet'], ['flashcards', '▤', 'Flashcards']]], ['Practice', [['diagnostic', '◇', 'Diagnostic'], ['lab', '✦', 'Mastery Lab'], ['practice', '✎', 'Practice Problems'], ['mixed', '⤨', 'Mixed Practice'], ['teach', '❝', 'Teach It Back'], ['exam', '⏱', 'Timed Exams'], ['journal', '⊞', 'Journal Entries & Accounts']]], ['Review', [['report', '▲', 'Weakness Report'], ['mistakes', '✕', 'Mistake Notebook'], ['priorities', '★', 'Priorities & Coverage'], ['sources', 'ⓘ', 'Sources']]]];
  function renderNav(cur) { $('#nav').innerHTML = NAV.map(([g, items]) => `<div class="grp">${g}</div>` + items.map(([r, i, t]) => `<a href="#/${r}" class="${cur === r ? 'on' : ''}"><span class="ico">${i}</span>${t}</a>`).join('')).join(''); }
  function route() {
    const parts = (location.hash.replace(/^#\/?/, '') || '').split('/'), r = parts[0] || '';
    renderNav(r); $('#side').classList.remove('open'); if (r !== 'exam') clearInterval(timerInt);
    (ROUTES[r] || dashboard)(parts[1]); window.scrollTo(0, 0);
  }
  function countdown() { const ms = EXAM_AT - Date.now(); $('#countdown').innerHTML = ms > 0 ? `Exam 3 in <b>${Math.floor(ms / 86400e3)}d ${Math.floor(ms / 3600e3) % 24}h ${Math.floor(ms / 60000) % 60}m</b> · check your room on Carmen` : 'Exam 3: Mon Dec 7, 7:15 pm'; }
  window.addEventListener('hashchange', route);
  $('#menuBtn').onclick = () => $('#side').classList.toggle('open');
  $('#exportBtn').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' })); a.download = 'exam3-progress-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.json'; a.click(); };
  $('#importFile').onchange = (e) => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { S = Object.assign(blank(), JSON.parse(t)); save(); route(); ask('Progress imported.'); } catch (err) { ask('That file could not be read.'); } }); };
  // in-page dialog: browser confirm()/alert() are blocked on shared artifact pages, so they silently returned "Cancel"
  function ask(msg, onYes) {
    const d = document.createElement('div'); d.className = 'askwrap';
    d.innerHTML = `<div class="askbox" role="dialog" aria-modal="true"><p>${esc(msg)}</p><div class="row">${onYes ? '<button class="btn sec" data-no>Cancel</button>' : ''}<button class="btn" data-yes>${onYes ? 'Yes' : 'OK'}</button></div></div>`;
    const close = () => { d.remove(); document.removeEventListener('keydown', key); };
    const key = (e) => { if (e.key === 'Escape') close(); };
    d.addEventListener('click', (e) => { if (e.target === d || e.target.hasAttribute('data-no')) close(); if (e.target.hasAttribute('data-yes')) { close(); if (onYes) onYes(); } });
    document.addEventListener('keydown', key); document.body.appendChild(d); d.querySelector('[data-yes]').focus();
  }
  window.APP = { get S() { return S; }, ask, save, esc, setCrumb, pct, stTag, ROUTES, route, parseNum, record, grade };
  countdown(); setInterval(countdown, 30000); route();
})();
