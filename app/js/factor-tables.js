/* Factor Tables viewer: Prof. Smith's four posted TVM tables in a dialog over the current page.
   Data: window.FACTOR_DATA (js/factor-data.js, generated from the PDF; display strings as printed).
   FT.btn() is the one shared button; any [data-ft] click opens the viewer. It always opens on the first tab with nothing
   highlighted (never hints at the table, rate, period or factor a question needs), and it never re-renders, pauses or
   resets what is underneath: closing just removes the dialog and puts focus back on the button. */
(function (root) {
  'use strict';
  const D = root.FACTOR_DATA;
  const TABS = [['FV', 'FV of $1'], ['PV', 'PV of $1'], ['FVA', 'FV ordinary annuity'], ['PVA', 'PV ordinary annuity']];
  // skills and entries whose questions can't be answered without a factor (the stem gives rate and periods, not a factor-free amount)
  const SKILLS = ['tvm_lump', 'tvm_solve', 'tvm_annuity', 'tvm_payment', 'tvm_compare', 'debt_lease', 'tvm_multi', 'debt_lease_multi'];
  const ENTRIES = ['lease_start'];
  const needs = (q) => !!q && (q.official ? !!q.ft : (SKILLS.indexOf(q.skill) >= 0 || ENTRIES.indexOf(q.key) >= 0)); // official questions flag ft themselves
  const btn = (extra) => `<button type="button" class="btn sec sm ft-btn" data-ft aria-haspopup="dialog"${extra ? ' ' + extra : ''}>▦ Factor Tables</button>`;

  let wrap = null, trigger = null, prevOverflow = '';
  const tableHTML = (k) => { const t = D.tables[k];
    return `<table class="ft-table" data-table="${k}" aria-labelledby="ftCap"><thead><tr><th scope="col" class="ft-corner">Periods</th>${D.rates.map((r, j) => `<th scope="col" data-c="${j}">${r}</th>`).join('')}</tr></thead>
      <tbody>${t.rows.map(([n, vals], i) => `<tr><th scope="row" data-r="${i}">${n}</th>${vals.map((v, j) => `<td data-r="${i}" data-c="${j}">${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`; };
  function show(k) {
    wrap.querySelectorAll('[role=tab]').forEach(b => { const on = b.dataset.k === k; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; b.classList.toggle('on', on); });
    wrap.querySelector('.ft-cap').innerHTML = `<b>${D.tables[k].title}</b> · ${D.caption}`;
    const sc = wrap.querySelector('.ft-scroll'); sc.innerHTML = tableHTML(k); sc.scrollTop = 0; sc.scrollLeft = 0;
  }
  function mark(cell) { // gold row + column cross for the hovered/tapped cell
    const tb = wrap && wrap.querySelector('.ft-table'); if (!tb) return;
    tb.querySelectorAll('.ft-hi, .ft-x').forEach(x => x.classList.remove('ft-hi', 'ft-x'));
    if (!cell || cell.tagName !== 'TD') return;
    const r = cell.dataset.r, c = cell.dataset.c;
    tb.querySelectorAll(`[data-r="${r}"], [data-c="${c}"]`).forEach(x => x.classList.add('ft-hi')); cell.classList.add('ft-x');
  }
  function key(e) {
    e.stopPropagation(); // keep Space/1/2/Enter from reaching the page underneath (video player, flashcards, exam)
    if (e.key === 'Escape') { e.preventDefault(); return close(); }
    const tabs = [...wrap.querySelectorAll('[role=tab]')], i = tabs.indexOf(document.activeElement);
    if (i >= 0 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); const t = tabs[(i + (e.key === 'ArrowRight' ? 1 : 3)) % 4]; show(t.dataset.k); t.focus(); return; }
    if (e.key === 'Tab') { const f = [...wrap.querySelectorAll('button:not([tabindex="-1"]), .ft-scroll')]; const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  }
  function open(from) {
    if (wrap) return; trigger = from || document.activeElement;
    wrap = document.createElement('div'); wrap.className = 'ftwrap';
    wrap.innerHTML = `<div class="ftbox" role="dialog" aria-modal="true" aria-labelledby="ftTitle"><div class="ft-head"><div><h2 id="ftTitle">Factor Tables</h2><div class="small muted">Prof. Smith's posted tables, values exactly as printed. Rates are per period; periods are rows.</div></div><button type="button" class="btn sec sm" data-ft-close aria-label="Close factor tables">Close ✕</button></div>
      <div class="tabs ft-tabs" role="tablist">${TABS.map(([k, t]) => `<button type="button" role="tab" data-k="${k}" aria-selected="false">${t}</button>`).join('')}</div>
      <div class="ft-cap small muted" id="ftCap"></div><div class="ft-scroll" tabindex="0" aria-label="Factor table, scrolls both ways"></div></div>`;
    wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-ft-close]')) return close(); const t = e.target.closest('[role=tab]'); if (t) return show(t.dataset.k); const c = e.target.closest('td'); if (c) mark(c); });
    wrap.addEventListener('mousemove', (e) => { const c = e.target.closest('td'); if (c && !c.classList.contains('ft-x')) mark(c); }); // movement only: a pointer resting where the dialog opens must not pre-highlight anything
    wrap.addEventListener('mouseleave', () => mark(null));
    wrap.addEventListener('keydown', key);
    prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    document.body.appendChild(wrap); show(TABS[0][0]); wrap.querySelector('[data-ft-close]').focus();
  }
  function close() {
    if (!wrap) return; wrap.remove(); wrap = null; document.body.style.overflow = prevOverflow;
    if (trigger && trigger.isConnected) trigger.focus(); trigger = null;
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-ft]'); if (b) { e.preventDefault(); open(b); } });
  root.FT = { btn, needs, open, close, isOpen: () => !!wrap };
})(window);
