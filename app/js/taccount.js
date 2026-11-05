/* Reusable T-account component — one layout used everywhere (pages, practice, journal lab, Watch canvas scenes).
   Convention from Prof. Smith's lectures: the beginning AND ending balance sit on the account's NORMAL-balance side
   ("our beginning and ending balance found on the credit side of the allowance", AR M4 [10:05]; "it's an asset, so the
   beginning and ending balance on the debit side", SCF M5 [01:41]); an unknown amount is shown as X and solved
   from Beginning + Increases − Decreases = Ending ("we'll make that X, and set up an algebra equation", AR M7 [07:43]).
   A ruled line separates the activity from the ending balance (standard convention — the slides draw the T without one;
   logged as an assumption in research/taccount-convention.md).
   spec = { name, normal: 'D'|'C', beg, entries: [{ side: 'D'|'C', label, amt }], end?, unknown?: 'beg'|'end'|<entry index>,
            begLabel?, endLabel?, hideEnd? } — amounts are numbers (or null when unknown). */
(function (root) {
  'use strict';
  const money = (n) => n === null || n === undefined || isNaN(n) ? '' : (n < 0 ? '−$' : '$') + Math.abs(Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // signed ending balance in the normal direction: beginning + normal-side entries − opposite-side entries
  function ending(spec) {
    let v = spec.beg || 0; (spec.entries || []).forEach(e => { v += (e.side === spec.normal ? 1 : -1) * (e.amt || 0); }); return v;
  }
  // solve the one unknown (beginning, ending or an entry) so the account balances
  function solve(spec) {
    const sgn = (e) => e.side === spec.normal ? 1 : -1, known = (spec.entries || []).reduce((s, e, i) => s + (i === spec.unknown ? 0 : sgn(e) * e.amt), 0);
    if (spec.unknown === 'end') return (spec.beg || 0) + known;
    if (spec.unknown === 'beg') return spec.end - known;
    const e = spec.entries[spec.unknown]; return (spec.end - (spec.beg || 0) - known) / sgn(e);
  }
  // rows: [{ side, label, amt, kind: 'beg'|'entry'|'end', unknown }] in display order
  function rows(spec) {
    const out = [], n = spec.normal, opp = n === 'D' ? 'C' : 'D';
    if (!spec.noBeg) out.push({ side: n, label: spec.begLabel || 'Beginning balance', amt: spec.unknown === 'beg' ? null : spec.beg, kind: 'beg', unknown: spec.unknown === 'beg' });
    (spec.entries || []).forEach((e, i) => out.push({ side: e.side, label: e.label, amt: spec.unknown === i ? null : e.amt, kind: 'entry', unknown: spec.unknown === i, idx: i }));
    if (!spec.hideEnd) { const end = spec.end !== undefined ? spec.end : ending(spec); out.push({ side: end < 0 ? opp : n, label: spec.endLabel || 'Ending balance', amt: spec.unknown === 'end' ? null : Math.abs(end), kind: 'end', unknown: spec.unknown === 'end' }); }
    return out;
  }
  // HTML: two-column T with a ruled line above the ending balance
  function html(spec, opts) {
    opts = opts || {}; const rs = rows(spec), act = rs.filter(r => r.kind !== 'end'), end = rs.find(r => r.kind === 'end');
    const L = act.filter(r => r.side === 'D'), R = act.filter(r => r.side === 'C'), n = Math.max(L.length, R.length);
    const cell = (r) => r ? `<td class="tl">${esc(r.label)}</td><td class="tv${r.unknown ? ' tx' : ''}${r.kind === 'end' ? ' tendv' : ''}">${r.unknown ? (opts.unknownHTML || 'X') : money(r.amt)}</td>` : '<td class="tl"></td><td class="tv"></td>';
    let body = ''; for (let i = 0; i < n; i++) body += `<tr>${cell(L[i])}${cell(R[i]).replace('class="tl"', 'class="tl tr"')}</tr>`;
    const endRow = end ? `<tr class="tend">${end.side === 'D' ? cell(end) + '<td class="tl tr"></td><td class="tv"></td>' : '<td class="tl"></td><td class="tv"></td>' + cell(end).replace('class="tl"', 'class="tl tr"')}</tr>` : '';
    const legend = rs.some(r => r.unknown) ? '<div class="tlegend">X = balancing figure (the amount that makes the account balance) · <b>bold, double-underlined</b> = ending balance</div>' : '';
    return `<div class="twrap"><table class="tacct2"><caption>${esc(spec.name)}${opts.note ? ` <span class="tnote">${esc(opts.note)}</span>` : ''}</caption><thead><tr><th colspan="2">Debit</th><th colspan="2">Credit</th></tr></thead><tbody>${body}${endRow}</tbody></table>${legend}</div>`;
  }
  // backwards-compatible helper for the old tacct(name, leftRows, rightRows) signature
  function fromRows(name, left, right) {
    const fmt = (x) => ({ label: String(x[0]).replace(/<[^>]+>/g, ''), raw: String(x[1]) });
    const L = left.map(fmt), R = right.map(fmt), n = Math.max(L.length, R.length); let body = '';
    const c = (x, r) => x ? `<td class="tl${r ? ' tr' : ''}">${esc(x.label)}</td><td class="tv">${x.raw}</td>` : `<td class="tl${r ? ' tr' : ''}"></td><td class="tv"></td>`;
    for (let i = 0; i < n; i++) body += `<tr>${c(L[i])}${c(R[i], true)}</tr>`;
    return `<table class="tacct2"><caption>${esc(name)}</caption><thead><tr><th colspan="2">Debit</th><th colspan="2">Credit</th></tr></thead><tbody>${body}</tbody></table>`;
  }
  // canvas renderer for Watch scenes. box = {x, y, w, h}; st = {fg, muted, mark, font(weight, size)}; alpha(i) → opacity per row
  function draw(ctx, spec, box, st, alpha) {
    const rs = rows(spec), cx = box.x + box.w / 2, top = box.y, a0 = alpha ? alpha(-1) : 1;
    ctx.save(); ctx.globalAlpha = a0; ctx.fillStyle = st.fg; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.font = st.font('700', 30); ctx.fillText(spec.name, cx, top);
    ctx.strokeStyle = st.fg; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(box.x, top + 50); ctx.lineTo(box.x + box.w, top + 50); ctx.moveTo(cx, top + 50); ctx.lineTo(cx, top + box.h); ctx.stroke();
    ctx.font = st.font('600', 20); ctx.fillStyle = st.muted; ctx.fillText('DEBIT', cx - box.w / 4, top + 60); ctx.fillText('CREDIT', cx + box.w / 4, top + 60);
    let yl = top + 100, yr = top + 100; const act = rs.filter(r => r.kind !== 'end'), end = rs.find(r => r.kind === 'end');
    act.forEach((r, i) => { const a = alpha ? alpha(i) : 1; if (a <= 0) return; ctx.globalAlpha = a; const left = r.side === 'D', y = left ? yl : yr; ctx.font = st.font('600', 25); ctx.fillStyle = r.unknown ? st.mark : st.fg; ctx.textAlign = left ? 'right' : 'left'; ctx.fillText(r.label + '  ' + (r.unknown ? 'X' : money(r.amt)), left ? cx - 24 : cx + 24, y); if (left) yl += 52; else yr += 52; });
    if (end) { const a = alpha ? alpha(act.length) : 1; if (a > 0) { ctx.globalAlpha = a; const y = Math.max(yl, yr) + 6, left = end.side === 'D'; ctx.strokeStyle = st.fg; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(box.x + 20, y); ctx.lineTo(box.x + box.w - 20, y); ctx.stroke(); ctx.font = st.font('700', 26); ctx.fillStyle = st.mark; ctx.textAlign = left ? 'right' : 'left'; ctx.fillText(end.label + '  ' + (end.unknown ? 'X' : money(end.amt)), left ? cx - 24 : cx + 24, y + 14); } }
    ctx.restore();
  }
  root.TACCT = { ending, solve, rows, html, fromRows, draw, money };
})(typeof window !== 'undefined' ? window : globalThis);
