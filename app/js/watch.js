/* Watch tab — narrated canvas videos (one per unit), modeled on the marketing app's Watch tab:
   deterministic scenes drawn at time T, captions per narration chunk, recorded voiceover (audio/<unit>.mp3,
   made by tools/make_narration.py, durations in js/watch-dur.js), speed, narration/captions toggles,
   scene list, seek ticks, full screen, saved watch progress. */
(function (root) {
  'use strict';
  const BOTTOM = 594; // content never goes below this line; captions (max 2 lines) sit underneath
  const W = 1280, H = 720, LEAD = 0.35, GAP = 0.42, TAIL = 0.65, PAUSE = 3.2, CPS = 13.5; // LEAD/TAIL must match tools/make_narration.py
  const C = { bg: '#0F151C', panel: '#18222C', panel2: '#1F2B37', line: '#2C3B48', fg: '#EEF2F5', muted: '#A7B3BE', dim: '#62717E', good: '#5ED39B', goodbg: '#12322A', bad: '#FF8A8A', mark: '#F2C94C' };
  const UC = { TVM: '#7AA7F0', PPE: '#4CC38A', DEBT: '#F0A63C', EQ: '#B58EF0' };
  const UNAME = { TVM: 'Time Value of Money', PPE: 'Property-Plant-Equipment', DEBT: 'Debt Financing', EQ: 'Equity Financing' };
  const FD = 'Inter, system-ui, sans-serif', FM = '"JetBrains Mono", ui-monospace, Menlo, monospace';

  // ---------- timeline ----------
  function chunkify(say) { // → [{t:text}|{pause:true}]
    const out = []; String(say || '').split('|').forEach((part, pi) => { if (pi > 0) out.push({ pause: true }); part.split(/(?<=[.?!]~?)\s+(?=[A-Z0-9"'])/).map(s => s.trim()).filter(Boolean).forEach(s => out.push(/~$/.test(s) ? { t: s.slice(0, -1), long: true } : { t: s })); });
    return out;
  }
  // ---------- align on-screen items to the sentence that speaks them ----------
  const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  function words(n) { // integer → words, as the narration writes them ("one hundred eighty-four thousand")
    if (n < 20) return ONES[n]; if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
    if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + words(n % 100) : '');
    if (n < 1e6) return words(Math.floor(n / 1000)) + ' thousand' + (n % 1000 ? ' ' + words(n % 1000) : '');
    return words(Math.floor(n / 1e6)) + ' million' + (n % 1e6 ? ' ' + words(n % 1e6) : '');
  }
  function itemTexts(s) {
    switch (s.k) {
      case 'cards': return s.items.map(x => x.join(' ')); case 'calc': return s.lines.map(x => x.join(' ')); case 'je': return s.lines.map(x => x.join(' '));
      case 'table': return s.rows.map(x => x.join(' ')); case 'steps': return s.steps; case 'tacct': return root.TACCT.rows(s.spec).map(x => x.label); case 'recap': return s.items;
      case 'flows': return s.buckets.map(b => b[0] + ' ' + b[1].join(' ')); default: return null;
    }
  }
  function align(s) { // → sentence index per item (monotonic); items with a spoken number snap to that sentence
    const items = itemTexts(s); if (!items) return null;
    const sp = s._chunks.filter(c => !c.pause).map(c => c.t.toLowerCase()), n = items.length, out = []; let cur = 0;
    items.forEach((txt, i) => {
      const prop = Math.min(sp.length - 1, Math.floor(i * sp.length / n));
      const numOf = (str) => (String(str || '').match(/\$?\(?[0-9][0-9,]*(\.[0-9]+)?/g) || []).map(x => Math.floor(parseFloat(x.replace(/[$,(]/g, '')))).filter(x => x >= 20 && x < 1e9);
      const row = (s.lines || [])[i], amountCol = row && (s.k === 'calc' ? numOf(row[1]) : s.k === 'je' ? numOf(row[1] || row[2]) : []);
      const nums = amountCol && amountCol.length ? amountCol.concat(numOf(row[0]).reverse()) : (txt.match(/\$?\(?[0-9][0-9,]*(\.[0-9]+)?/g) || []).map(x => Math.floor(parseFloat(x.replace(/[$,(]/g, '')))).filter(x => x >= 20 && x < 1e9).reverse(); // the line's result (last number) is what the narrator announces
      let hit = -1;
      const has = (str, w) => new RegExp('(^|[^a-z-])' + w.replace(/[-]/g, '\\-') + '($|[^a-z-])').test(str);
      for (const v of nums) { const w = words(v); for (let j = cur; j < sp.length; j++) if (has(sp[j], w)) { hit = j; break; } if (hit >= 0) break; }
      if (hit < 0) { const label = txt.replace(/[$0-9,().%=+−→×÷:·]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase(); // fall back to the line's label
        if (label.length >= 8) for (let j = cur; j < sp.length; j++) if (sp[j].includes(label)) { hit = j; break; } }
      const idx = hit >= 0 ? hit : Math.max(cur, prop);
      out.push(idx); cur = idx;
    });
    return out;
  }
  const TL = {};
  function build(LESSONS, DUR) {
    Object.keys(LESSONS).forEach(u => {
      let T0 = 0;
      const scenes = LESSONS[u].map((sc, i) => {
        const s = Object.assign({}, sc), chunks = chunkify(s.say), rec = DUR && DUR[u] && DUR[u][i]; let t = LEAD, k = 0;
        if (rec && rec.segs && rec.segs.length === chunks.filter(c => !c.pause).length) { // measured timings (continuous recording)
          chunks.forEach(c => { if (!c.pause) { c.s = LEAD + rec.segs[k][0]; c.e = LEAD + rec.segs[k][1]; k++; } }); t = LEAD + rec.len;
        } else chunks.forEach(c => { if (c.pause) { c.s = t; c.e = t + PAUSE; t += PAUSE; s._pauseEnd = t; } else { const d = Array.isArray(rec) && rec[k] !== undefined ? rec[k] : c.t.length / CPS; c.s = t; c.e = t + d; t += d + (c.long ? 0.85 : GAP); k++; } });
        s._chunks = chunks; s._rev = align(s); s._speechEnd = t; s._dur = t + TAIL; s._start = T0; T0 += s._dur;
        if (s.k === 'mc' || s.k === 'solve') s._cp = t; // checkpoint: pause right after the prompt is read
        return s;
      });
      const chapters = []; scenes.forEach((s, i) => { if (s.ch || !chapters.length) chapters.push({ title: s.ch || 'Introduction', start: s._start, first: i }); s._ch = chapters.length - 1; });
      TL[u] = { scenes, total: T0, chapters };
    });
  }
  function locate(u, T) { const sc = TL[u].scenes; let si = sc.length - 1; for (let i = 0; i < sc.length; i++) if (T < sc[i]._start + sc[i]._dur) { si = i; break; } return { si, t: T - sc[si]._start, s: sc[si] }; }

  // ---------- drawing helpers ----------
  const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, eo = (x) => 1 - Math.pow(1 - cl(x), 3), ap = (t, s, d = 0.45) => eo((t - s) / d);
  function F(ctx, w, s, f) { ctx.font = `${w} ${s}px ${f || FD}`; }
  function wrap(ctx, text, mw) { const out = []; String(text).split('\n').forEach(p => { let cur = ''; p.split(/\s+/).filter(Boolean).forEach(w => { const tst = cur ? cur + ' ' + w : w; if (ctx.measureText(tst).width > mw && cur) { out.push(cur); cur = w; } else cur = tst; }); out.push(cur); }); return out; }
  function text(ctx, s, x, y, mw, o = {}) { let size = o.size || 26; const lh = o.lh || 1.3, mh = o.mh || 1e9; let lines; for (;;) { F(ctx, o.w || '400', size, o.f); lines = wrap(ctx, s, mw); if (lines.length * size * lh <= mh || size <= 13) break; size--; } ctx.fillStyle = o.c || C.fg; ctx.textAlign = o.al || 'left'; ctx.textBaseline = 'top'; const ax = o.al === 'center' ? x + mw / 2 : o.al === 'right' ? x + mw : x; lines.forEach((l, i) => ctx.fillText(l, ax, y + i * size * lh)); return lines.length * size * lh; }
  function fit(ctx, str, w8, size, maxW, f) { let z = size; F(ctx, w8, z, f); while (ctx.measureText(str).width > maxW && z > 14) { z--; F(ctx, w8, z, f); } }
  function cell(ctx, str, x, cy, mw, mh) { // left-aligned label, wrapped to as many lines as fit, vertically centered
    let z = 25, lines; for (;;) { F(ctx, '600', z); lines = wrap(ctx, str, mw); if (lines.length * z * 1.18 <= mh || z <= 16) break; z--; }
    ctx.fillStyle = C.fg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; const lh = z * 1.18; lines.forEach((l, i) => ctx.fillText(l, x, cy + (i - (lines.length - 1) / 2) * lh)); }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function box(ctx, x, y, w, h, fill, stroke) { rr(ctx, x, y, w, h, 14); ctx.fillStyle = fill || C.panel; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); } }
  function head(ctx, s, uc, t) { ctx.globalAlpha = ap(t, 0); F(ctx, '700', 40); ctx.fillStyle = C.fg; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(s, 70, 54); ctx.fillStyle = uc; ctx.fillRect(70, 108, 70, 5); ctx.globalAlpha = 1; }
  // item i of n reveals across the narration
  const activeIdx = (s, t, n) => { let a = -1; for (let i = 0; i < n; i++) if (t >= revealAt(s, i, n)) a = i; return a; };
  function mark(ctx, x, y, h, uc) { F(ctx, '800', 22); ctx.fillStyle = uc; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('▶', x, y + h / 2); }
  const revealAt = (s, i, n) => { const sp = s._chunks.filter(c => !c.pause); if (!sp.length) return LEAD; const idx = s._rev && s._rev.length === n ? s._rev[i] : Math.min(sp.length - 1, Math.floor(i * sp.length / Math.max(1, n))); return sp[Math.min(sp.length - 1, idx)].s; };

  const DRAW = {
    title(ctx, s, t, uc) { ctx.globalAlpha = ap(t, 0.1, 0.8); F(ctx, '600', 26); ctx.fillStyle = uc; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText('ACCTMIS 2200 · EXAM 3', W / 2, 220); F(ctx, '800', 76); ctx.fillStyle = C.fg; ctx.fillText(s.title, W / 2, 268); ctx.globalAlpha = ap(t, 0.7, 0.8); text(ctx, s.sub, 200, 380, 880, { size: 28, c: C.muted, al: 'center' }); ctx.fillStyle = uc; ctx.fillRect(W / 2 - 60, 460, 120 * ap(t, 0.9, 1), 5); ctx.globalAlpha = 1; },
    cards(ctx, s, t, uc) { head(ctx, s.head, uc, t); const n = s.items.length, gh = Math.min(118, (BOTTOM - 150) / n - 14); s.items.forEach((it, i) => { const a = ap(t, revealAt(s, i, n)); if (a <= 0) return; const y = 150 + i * (gh + 14); ctx.globalAlpha = a; ctx.save(); ctx.translate((1 - a) * 30, 0); const on = i === activeIdx(s, t, n); box(ctx, 70, y, W - 140, gh, on ? C.panel2 : C.panel, on ? uc : null); ctx.fillStyle = uc; ctx.fillRect(70, y, 6, gh); if (on) mark(ctx, 40, y, gh, uc); text(ctx, it[0], 100, y + 16, 330, { size: 27, w: '700', mh: gh - 24 }); text(ctx, it[1], 450, y + 16, W - 580, { size: 25, c: C.muted, mh: gh - 24 }); ctx.restore(); }); ctx.globalAlpha = 1; },
    term(ctx, s, t, uc) { ctx.globalAlpha = ap(t, 0); F(ctx, '600', 24); ctx.fillStyle = uc; ctx.textAlign = 'left'; ctx.fillText('KEY TERM', 90, 130); F(ctx, '800', 60); ctx.fillStyle = C.fg; ctx.fillText(s.term, 90, 168); ctx.globalAlpha = ap(t, revealAt(s, 1, 3)); text(ctx, s.def, 90, 270, W - 180, { size: 32, c: C.fg, mh: 200 }); ctx.globalAlpha = ap(t, revealAt(s, 2, 3)); box(ctx, 90, 500, W - 180, 90, C.panel2); text(ctx, s.ex, 120, 528, W - 240, { size: 26, f: FM, c: C.mark }); ctx.globalAlpha = 1; },
    table(ctx, s, t, uc) { head(ctx, s.head, uc, t); const cols = s.cols, n = s.rows.length, x0 = 70, tw = W - 140, cw = [tw * 0.46].concat(cols.slice(1).map(() => tw * 0.54 / (cols.length - 1))), rh = Math.min(70, (BOTTOM - 150) / (n + 1)); let y = 150; F(ctx, '700', 22); ctx.textBaseline = 'middle'; let x = x0; cols.forEach((c, j) => { ctx.fillStyle = C.muted; ctx.textAlign = j ? 'center' : 'left'; ctx.fillText(c.toUpperCase(), j ? x + cw[j] / 2 : x + 14, y + rh / 2); x += cw[j]; }); y += rh;
      s.rows.forEach((row, i) => { const a = ap(t, revealAt(s, i, n)); if (a <= 0) return; const on = i === activeIdx(s, t, n); ctx.globalAlpha = a; box(ctx, x0, y + 4, tw, rh - 8, i % 2 ? C.panel : C.panel2, on ? uc : null); if (on) mark(ctx, x0 - 30, y + 4, rh - 8, uc); x = x0; row.forEach((c, j) => { if (!j) { cell(ctx, c, x + 18, y + rh / 2, cw[0] - 30, rh - 14); x += cw[0]; return; } F(ctx, '700', 25); ctx.fillStyle = /^Increase/.test(c) ? C.good : /^Decrease/.test(c) ? C.bad : C.fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(c, x + cw[j] / 2, y + rh / 2); x += cw[j]; }); y += rh; }); ctx.globalAlpha = 1; },
    je(ctx, s, t, uc) { head(ctx, s.head, uc, t); const n = s.lines.length, rh = Math.min(62, (BOTTOM - 150) / (n + 1)), x0 = 120, tw = W - 240; let y = 150; F(ctx, '700', 21); ctx.fillStyle = C.muted; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('ACCOUNT', x0 + 10, y + rh / 2); ctx.textAlign = 'right'; ctx.fillText('DEBIT', x0 + tw * 0.78, y + rh / 2); ctx.fillText('CREDIT', x0 + tw - 10, y + rh / 2); y += rh; ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + tw, y); ctx.stroke();
      s.lines.forEach((l, i) => { const a = ap(t, revealAt(s, i, n)); if (a <= 0) return; ctx.globalAlpha = a; if (i === activeIdx(s, t, n)) { rr(ctx, x0 - 6, y + 4, tw + 12, rh - 8, 8); ctx.strokeStyle = uc; ctx.lineWidth = 2; ctx.stroke(); mark(ctx, x0 - 36, y + 4, rh - 8, uc); } const indent = /^\s/.test(l[0]); fit(ctx, l[0].trim(), '600', Math.min(26, rh * 0.62), tw * 0.62 - (indent ? 70 : 10)); ctx.fillStyle = C.fg; ctx.textAlign = 'left'; ctx.fillText(l[0].trim(), x0 + (indent ? 70 : 10), y + rh / 2); F(ctx, '600', Math.min(26, rh * 0.62), FM); ctx.textAlign = 'right'; ctx.fillStyle = uc; if (l[1]) ctx.fillText('$' + l[1], x0 + tw * 0.78, y + rh / 2); if (l[2]) ctx.fillText('$' + l[2], x0 + tw - 10, y + rh / 2); y += rh; }); ctx.globalAlpha = 1; },
    tacct(ctx, s, t, uc) { // drawn by the shared T-account component (js/taccount.js); s.spec = TACCT spec
      head(ctx, s.head, uc, t); const n = (s.spec.entries || []).length + 2;
      root.TACCT.draw(ctx, s.spec, { x: W / 2 - 420, y: 170, w: 840, h: 320 }, { fg: C.fg, muted: C.muted, mark: C.mark, font: (wt, sz) => `${wt} ${sz}px Inter, system-ui, sans-serif` }, (i) => i < 0 ? ap(t, 0.2) : ap(t, revealAt(s, i, n)));
      if (s.foot) { ctx.globalAlpha = ap(t, revealAt(s, n - 1, n) + 0.8); box(ctx, 120, 512, W - 240, 64, C.panel2); text(ctx, s.foot, 140, 530, W - 280, { size: 24, f: FM, c: C.mark, al: 'center', mh: 34 }); } ctx.globalAlpha = 1; },
    calc(ctx, s, t, uc) { head(ctx, s.head, uc, t); const n = s.lines.length, rh = Math.min(76, (BOTTOM - 150) / n); s.lines.forEach((l, i) => { const a = ap(t, revealAt(s, i, n)); if (a <= 0) return; const y = 150 + i * rh, last = i === n - 1; const on = i === activeIdx(s, t, n); ctx.globalAlpha = a; box(ctx, 70, y + 4, W - 140, rh - 10, last || on ? C.panel2 : C.panel, on ? uc : last ? C.line : null); if (on) mark(ctx, 40, y + 4, rh - 10, uc); text(ctx, l[0], 96, y + 16, 640, { size: 24, mh: rh - 24 }); F(ctx, '700', 28, FM); ctx.fillStyle = uc; ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText(l[1] || '', 1000, y + 18); if (l[2]) text(ctx, l[2], 1020, y + 20, 200, { size: 19, c: C.muted, mh: rh - 24 }); }); ctx.globalAlpha = 1; },
    steps(ctx, s, t, uc) { head(ctx, s.head, uc, t); const n = s.steps.length, gh = Math.min(110, (BOTTOM - 150) / n - 14); s.steps.forEach((st, i) => { const a = ap(t, revealAt(s, i, n)); if (a <= 0) return; const y = 150 + i * (gh + 14); ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(110, y + gh / 2, 26, 0, 7); ctx.fillStyle = uc; ctx.fill(); F(ctx, '800', 26); ctx.fillStyle = C.bg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), 110, y + gh / 2); const on = i === activeIdx(s, t, n); box(ctx, 160, y, W - 230, gh, on ? C.panel2 : C.panel, on ? uc : null); text(ctx, st, 186, y + 18, W - 290, { size: 25, mh: gh - 30 }); }); ctx.globalAlpha = 1; },
    flows(ctx, s, t, uc) { head(ctx, s.head, uc, t); const bw = (W - 180) / 3, cols = [C.good, '#7AA7F0', C.mark]; s.buckets.forEach((b, i) => { const a = ap(t, revealAt(s, i, 3)); if (a <= 0) return; const x = 70 + i * (bw + 20); ctx.globalAlpha = a; box(ctx, x, 150, bw, BOTTOM - 150, C.panel, cols[i]); F(ctx, '800', 30); ctx.fillStyle = cols[i]; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(b[0], x + 24, 172); let y = 230; b[1].forEach(it => { y += text(ctx, '• ' + it, x + 24, y, bw - 48, { size: 23 }) + 14; }); }); ctx.globalAlpha = 1; },
    layers(ctx, s, t, uc) { head(ctx, s.head, uc, t); const L = s.layers, total = L.reduce((a, l) => a + l[0], 0), sold = s.sold, x0 = 140, bw = 420, maxH = 400, top = 150, unitH = maxH / total; let y = top + maxH; const order = s.method === 'LIFO' ? L.map((_, i) => L.length - 1 - i) : L.map((_, i) => i); const soldFrom = {}; let left = sold; order.forEach(i => { const tk = Math.min(left, L[i][0]); soldFrom[i] = tk; left -= tk; });
      const prog = ap(t, revealAt(s, 1, 4), 2.2); let cogs = 0, ei = 0;
      L.forEach((l, i) => { const h = l[0] * unitH; y -= h; ctx.globalAlpha = ap(t, 0.2 + i * 0.25); box(ctx, x0, y + 2, bw, h - 4, C.panel2); const sh = soldFrom[i] * unitH * prog; ctx.fillStyle = uc; ctx.globalAlpha *= 0.85; const sy = s.method === 'LIFO' ? y + 2 : y + h - 2 - sh; ctx.fillRect(x0, sy, bw, sh); ctx.globalAlpha = 1; F(ctx, '600', 22, FM); ctx.fillStyle = C.fg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(`${l[0]} @ $${l[1].toFixed(2)}`, x0 + 16, y + h / 2); cogs += soldFrom[i] * l[1]; ei += (l[0] - soldFrom[i]) * l[1]; });
      F(ctx, '600', 20); ctx.fillStyle = C.muted; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; fit(ctx, 'oldest (bottom) → newest (top) · bar height = number of units · shaded = units sold', '600', 20, W - 200); ctx.fillText('oldest (bottom) → newest (top) · bar height = number of units · shaded = units sold', W / 2, top + maxH + 12);
      ctx.globalAlpha = ap(t, revealAt(s, 2, 4)); box(ctx, 650, 200, 520, 120, C.panel, uc); F(ctx, '600', 22); ctx.fillStyle = C.muted; ctx.textAlign = 'left'; ctx.fillText(`${s.method}: cost of goods sold (${sold} units)`, 676, 220); F(ctx, '800', 44, FM); ctx.fillStyle = uc; ctx.fillText('$' + cogs.toFixed(2), 676, 256);
      ctx.globalAlpha = ap(t, revealAt(s, 3, 4)); box(ctx, 650, 350, 520, 120, C.panel); F(ctx, '600', 22); ctx.fillStyle = C.muted; ctx.fillText(`Ending inventory (${total - sold} units)`, 676, 370); F(ctx, '800', 44, FM); ctx.fillStyle = C.fg; ctx.fillText('$' + ei.toFixed(2), 676, 406); ctx.globalAlpha = 1; },
    quiz(ctx, s, t, uc) { const rv = t >= (s._pauseEnd || 1e9); ctx.globalAlpha = ap(t, 0); F(ctx, '700', 24); ctx.fillStyle = C.mark; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText('QUICK CHECK', 90, 70); text(ctx, s.q, 90, 110, W - 180, { size: 34, w: '700', mh: 150 }); s.opts.forEach((o, i) => { const y = 290 + i * 82, ok = rv && i === s.a; ctx.globalAlpha = ap(t, 0.5 + i * 0.25) * (rv && !ok ? 0.45 : 1); box(ctx, 90, y, W - 180, 66, ok ? C.goodbg : C.panel, ok ? C.good : null); F(ctx, '800', 26); ctx.fillStyle = ok ? C.good : C.muted; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('ABCD'[i], 116, y + 33); F(ctx, '600', 26); ctx.fillStyle = C.fg; ctx.fillText(o, 160, y + 33); });
      const pc = s._chunks.find(c => c.pause); if (pc && t >= pc.s && t < pc.e) { const f = (t - pc.s) / (pc.e - pc.s); ctx.globalAlpha = 1; F(ctx, '700', 22); ctx.fillStyle = C.mark; ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText('Think…', W - 90, 70); ctx.fillStyle = C.line; ctx.fillRect(W - 290, 104, 200, 6); ctx.fillStyle = C.mark; ctx.fillRect(W - 290, 104, 200 * f, 6); } ctx.globalAlpha = 1; },
    mc(ctx, s, t, uc) { ctx.globalAlpha = ap(t, 0); F(ctx, '700', 26); ctx.fillStyle = C.mark; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText('CHECKPOINT', W / 2, 250); F(ctx, '800', 48); ctx.fillStyle = C.fg; ctx.fillText('Answer before the video continues', W / 2, 294); F(ctx, '500', 24); ctx.fillStyle = C.muted; ctx.fillText('5 choices · select one · Submit', W / 2, 370); ctx.globalAlpha = 1; },
    solve(ctx, s, t, uc) { ctx.globalAlpha = ap(t, 0); F(ctx, '700', 26); ctx.fillStyle = uc; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText('SOLVE IT YOURSELF', W / 2, 230); F(ctx, '800', 48); ctx.fillStyle = C.fg; ctx.fillText('Scratch paper + calculator', W / 2, 274); F(ctx, '500', 24); ctx.fillStyle = C.muted; ctx.fillText('A new problem every time · choose or type your answer · full solution after you submit', W / 2, 350); ctx.globalAlpha = 1; },
    recap(ctx, s, t, uc) { head(ctx, 'Recap — know these cold', uc, t); const n = s.items.length, gh = Math.min(76, (BOTTOM - 150) / n - 8); s.items.forEach((it, i) => { const a = ap(t, revealAt(s, i, n)); if (a <= 0) return; const y = 150 + i * (gh + 8); ctx.globalAlpha = a; F(ctx, '800', 28); ctx.fillStyle = C.good; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText('✓', 80, y + 14); text(ctx, it, 124, y + 14, W - 210, { size: 25, mh: gh - 12 }); }); ctx.globalAlpha = 1; },
  };
  function draw(ctx, u, T, cap) {
    const { s, t } = locate(u, T), uc = UC[u];
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
    const fadeIn = cl(t / 0.35), fadeOut = cl((s._dur - t) / 0.35); ctx.save(); ctx.globalAlpha = 1;
    (DRAW[s.k] || DRAW.cards)(ctx, s, t, uc); ctx.restore();
    if (fadeIn < 1 || fadeOut < 1) { ctx.fillStyle = C.bg; ctx.globalAlpha = 1 - Math.min(fadeIn, fadeOut); ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    F(ctx, '600', 18); ctx.fillStyle = C.dim; ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText(UNAME[u] + ' · Chapter ' + (s._ch + 1) + ': ' + TL[u].chapters[s._ch].title, W - 40, 24);
    if (cap) { const sp = s._chunks.filter(c => !c.pause), ci = sp.findIndex((c, j) => t >= c.s && (j === sp.length - 1 ? t < c.e + 0.5 : t < sp[j + 1].s)), ch = sp[ci]; if (ch) { let cz = 25, lines; for (;;) { F(ctx, '500', cz); lines = wrap(ctx, ch.t, 1060); if (lines.length <= 2 || cz <= 18) break; cz--; } const lh = Math.round(cz * 1.32), bh = lines.length * lh + 22; ctx.fillStyle = 'rgba(0,0,0,.72)'; rr(ctx, 90, H - bh - 22, W - 180, bh, 10); ctx.fill(); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; lines.forEach((l, i) => ctx.fillText(l, W / 2, H - bh - 22 + 11 + i * lh)); } }
  }
  const V = { build, locate, chunkify, draw, words, align, timeline: (u) => TL[u], W, H, LEAD, GAP, TAIL, PAUSE };
  root.WATCH_V = V;
  if (typeof document === 'undefined' || !root.APP) return;

  // ---------- player UI ----------
  const APP = root.APP, $ = (sel, el) => (el || document).querySelector(sel), esc = APP.esc, E = root.ENGINE;
  build(root.WATCH_LESSONS, root.WATCH_DUR);
  const ORDER = E.UNIT_ORDER.filter(u => TL[u]); // teaching order; TL, progress and positions stay keyed by unit ID
  const VP = { u: ORDER[0], T: 0, want: null, chk: false, playing: false, speed: 1, voice: true, cap: true, last: 0, done: {}, open: null };
  try { const sv = localStorage.getItem('acct2200-exam3-watch-unit'); if (sv && TL[sv]) VP.u = sv; } catch (e) { /* storage unavailable */ }
  const AUD = {}; let aud = null, raf = 0;
  function getAud(u) { if (!AUD[u]) { const a = new Audio(); a.preload = 'auto'; a._url = a.src = 'audio/' + u + '.mp3'; if (/^https?:$/.test(location.protocol)) loadBlob(a); a.addEventListener('error', () => { a._bad = true; const n = $('#voiceNote'); if (n && VP.u === u) n.textContent = 'The narration audio could not load, so this video plays with captions only (timing is estimated).'; }); AUD[u] = a; } return AUD[u]; }
  const live = () => aud && !aud._bad;
  // Served over http(s), each unit's track is loaded once as a blob as soon as it is opened: a blob always seeks, even
  // from servers without range requests (python http.server). The picture holds while it loads. Opened as a file,
  // the plain file URL is used (it seeks), and a failed seek also falls back to the blob.
  function loadBlob(a) { a = a || aud; if (!a || a._blob || a._loading || a._noblob) return; a._loading = true; try { a.pause(); } catch (e) { /* ignore */ }
    fetch(a._url).then(r => { if (!r.ok) throw new Error('fetch'); return r.blob(); }).then(b => { a._blob = true;
      a.addEventListener('loadedmetadata', () => { a._loading = false; if (a !== aud) return; try { a.currentTime = VP.T; a.playbackRate = VP.speed; a.muted = !VP.voice; if (VP.playing) a.play().catch(() => { a._bad = true; }); } catch (e) { /* ignore */ } }, { once: true });
      a.src = URL.createObjectURL(b);
    }).catch(() => { a._loading = false; a._noblob = true; }); }
  const fmt = (x) => { x = Math.max(0, Math.floor(x)); return Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0'); };
  const sceneLabel = (sc) => sc.k === 'mc' ? 'Checkpoint: ' + sc.q.slice(0, 60) + (sc.q.length > 60 ? '…' : '') : sc.k === 'solve' ? 'Solve it yourself: ' + E.SKILLS[sc.skill].name : sc.k === 'title' ? 'Intro: ' + sc.title : sc.k === 'recap' ? 'Recap' : (sc.head || sc.term || '');
  const st = () => { const S = APP.S; S.watch = S.watch || {}; S.watchQ = S.watchQ || {}; return S; };
  // furthest point watched (S.watch) and the resume position (S.watchPos) are kept per unit in the saved progress
  function saveProgress() { const p = VP.T / TL[VP.u].total, S = st(); S.watchPos = S.watchPos || {}; S.watchPos[VP.u] = p > 0.97 ? 0 : VP.T; if (p > (S.watch[VP.u] || 0)) S.watch[VP.u] = p > 0.97 ? 1 : p; APP.save(); }
  const resumeAt = (u) => { const S = st(), t = (S.watchPos || {})[u] || 0; return t > 0 && t < TL[u].total ? t : 0; };
  VP.T = resumeAt(VP.u);
  function ui() { const tl = TL[VP.u], sk = $('#vSeek'); if (!sk) return; sk.value = Math.round(VP.T / tl.total * 1000); $('#vTime').textContent = fmt(VP.T) + ' / ' + fmt(tl.total); const { si } = locate(VP.u, VP.T); document.querySelectorAll('#vScenes button[data-i]').forEach(b => b.classList.toggle('on', +b.dataset.i === si)); $('#vPlay').textContent = VP.playing ? '❚❚' : '▶'; $('#bigPlay').hidden = VP.playing || !!VP.open; }
  function play() { if (VP.open) return; const tl = TL[VP.u]; if (VP.T >= tl.total - 0.05) VP.T = 0; VP.playing = true; VP.last = performance.now(); aud = getAud(VP.u); if (live()) { try { if (aud.readyState >= 1) { aud.currentTime = VP.T; VP.want = null; VP.chk = true; } else VP.want = VP.T; aud.playbackRate = VP.speed; aud.muted = !VP.voice; const pr = aud.play(); if (pr && pr.catch) pr.catch(() => { aud._bad = true; }); } catch (e) { aud._bad = true; } } ui(); }
  function pause() { VP.playing = false; if (aud) try { aud.pause(); } catch (e) { /* ignore */ } saveProgress(); ui(); }
  function seek(T) { VP.T = Math.max(0, Math.min(TL[VP.u].total - 0.01, T)); TL[VP.u].scenes.forEach((sc, i) => { if (sc._cp !== undefined && sc._start + sc._cp > VP.T) delete VP.done[VP.u + ':' + i]; }); if (live()) { VP.want = VP.T; VP.chk = false; if (aud.readyState >= 1) try { aud.currentTime = VP.T; VP.want = null; VP.chk = true; } catch (e) { /* ignore */ } } if (VP.open) closeCk(); ui(); }
  function loop(now) {
    const cv = $('#vcan'); if (!cv) { cancelAnimationFrame(raf); raf = 0; if (aud) try { aud.pause(); } catch (e) { /* ignore */ } VP.playing = false; return; }
    if (VP.playing) {
      const dt = Math.min(0.1, (now - VP.last) / 1000); VP.last = now;
      // single clock: when the narration audio is available, everything (scene, captions, playhead, checkpoints) follows aud.currentTime;
      // while it is buffering the picture holds still. Only if the audio failed to load does a frame timer take over.
      // A seek made before the audio can seek (no metadata yet) is kept in VP.want and applied as soon as it can; the
      // picture holds until the audio has landed there (if it can't land, the track is loaded as a blob, which can).
      let T = VP.T;
      if (live()) {
        if (VP.want !== null) { if (aud.readyState >= 1 && !aud._loading) { try { aud.currentTime = VP.want; } catch (e) { /* ignore */ } VP.want = null; VP.chk = true; } }
        else if (VP.chk) { if (!aud.seeking && aud.readyState >= 1) { VP.chk = false; if (Math.abs(aud.currentTime - VP.T) > 0.5) loadBlob(); else if (aud.paused) aud.play().catch(() => { aud._bad = true; }); } }
        else if (!aud.paused && !aud._loading && aud.readyState >= 2) T = aud.currentTime;
      } else T += dt * VP.speed;
      const { si, s: sc } = locate(VP.u, VP.T), key = VP.u + ':' + si;
      if (sc._cp !== undefined && !VP.done[key] && T >= sc._start + sc._cp) { VP.T = sc._start + sc._cp; pause(); if (live()) try { aud.currentTime = VP.T; } catch (e) { /* ignore */ } openCk(si); }
      else { VP.T = T; if (VP.T >= TL[VP.u].total) { VP.T = TL[VP.u].total - 0.01; pause(); } }
      if (Math.random() < 0.02) saveProgress(); ui();
    }
    draw(cv.getContext('2d'), VP.u, VP.T, VP.cap && !VP.open); raf = requestAnimationFrame(loop);
  }

  // ---------- checkpoints ----------
  const L5 = 'ABCDE';
  function closeCk() { const o = $('#ckpt'); if (o) o.remove(); VP.open = null; ui(); }
  function resumeFrom(si) { VP.done[VP.u + ':' + si] = true; closeCk(); play(); }
  function track(sc, ok, attempt, tag, shownAns, rightAns, q) {
    const S = st(), id = sc.id, w = S.watchQ[id] = S.watchQ[id] || { n: 0, firstOk: null, everOk: false, misses: 0 };
    if (attempt === 1) { w.n++; if (w.firstOk === null || w.n > 1) w.firstOk = ok; }
    if (ok) w.everOk = true; else w.misses++;
    w.last = Date.now(); w.lastResult = ok ? (attempt === 1 ? 'first' : 'retry') : 'wrong';
    const qq = Object.assign({}, q, { unit: VP.u, skill: sc.skill, demand: sc.demand, level: q.level || sc.level || 1 });
    APP.record(qq, { ok, tag: ok ? null : tag, shown: shownAns }, { mode: 'watch', assisted: attempt > 1 });
  }
  function overlay(html) { const keep = VP.open; closeCk(); VP.open = keep; ui(); const host = $('#vwrap'); host.insertAdjacentHTML('beforeend', `<div id="ckpt" style="position:absolute;inset:0;background:var(--panel);overflow:auto;padding:22px 26px;z-index:3">${html}</div>`); return $('#ckpt'); }
  function choiceList(opts) { return `<div class="choices">${opts.map((o, i) => `<button class="choice" data-i="${i}"><span class="k">${L5[i]}</span><span>${o}</span></button>`).join('')}</div>`; }
  function wire(o, onSel) { o.querySelectorAll('.choice').forEach(b => b.onclick = () => { if (b.disabled) return; o.querySelectorAll('.choice').forEach(x => x.classList.toggle('sel', x === b)); onSel(+b.dataset.i); }); }
  function flagLink(sc) { const S = st(), m = S.attempts.filter(a => a.skill === sc.skill && a.mode === 'watch' && !a.ok).length; return m >= 2 && E.SKILLS[sc.skill] ? `<div class="note" style="margin-top:10px">You've missed <b>${esc(E.SKILLS[sc.skill].name)}</b> ${m} times in the videos — it is now prioritized in the Mastery Lab. <a href="#/practice/${sc.skill}">Practice it now</a></div>` : ''; }
  function openCk(si) {
    const sc = TL[VP.u].scenes[si]; VP.open = si; ui();
    if (sc.k === 'mc') return openMC(sc, si);
    return openSolve(sc, si, E.generate(sc.skill, sc.level || 2));
  }
  const FT_MC = ['tvm-pv', 'tvm-n', 'tvm-due', 'tvm-pmt']; // MC checkpoints that need a table factor (the rest give the PV or ask a concept)
  function openMC(sc, si) {
    let sel = null, attempt = 0;
    const prev = sc._ch !== undefined ? TL[VP.u].scenes.slice(0, si).reverse().find(x => x.k !== 'mc' && x.k !== 'solve') : null;
    const o = overlay(`<div class="row small" style="justify-content:space-between"><b style="color:var(--warn)">CHECKPOINT — video paused</b><span class="muted">${esc(TL[VP.u].chapters[sc._ch].title)}</span></div><div class="q" style="margin-top:8px"><div class="ask">${esc(sc.q)}</div>${choiceList(sc.opts.map(esc))}</div><div class="row" style="margin-top:12px"><button class="btn" id="ckSub">Submit</button>${FT_MC.indexOf(sc.id) >= 0 ? FT.btn() : ''}</div><div id="ckOut"></div>`);
    wire(o, i => sel = i);
    const q = { type: 'mc', choices: sc.opts, correct: sc.a, ask: sc.q, choiceTags: sc.opts.map((_, i) => i === sc.a ? null : 'concept'), level: 1 };
    const finish = (showWhy) => { o.querySelectorAll('.choice').forEach((b, i) => { b.disabled = true; if (i === sc.a) b.classList.add('ok'); }); $('#ckSub', o).disabled = true; $('#ckOut', o).insertAdjacentHTML('beforeend', `${showWhy ? `<div class="sol"><b>Correct answer: ${L5[sc.a]}. ${esc(sc.opts[sc.a])}</b><div style="margin-top:6px">${esc(sc.why)}</div></div>` : ''}${flagLink(sc)}<div class="row" style="margin-top:12px"><button class="btn" id="ckGo">Continue video ▶</button>${prev ? '<button class="btn sec" id="ckRe">Rewatch the explanation</button>' : ''}</div>`); $('#ckGo', o).onclick = () => resumeFrom(si); const rb = $('#ckRe', o); if (rb) rb.onclick = () => { closeCk(); seek(prev._start + 0.02); play(); }; };
    $('#ckSub', o).onclick = () => {
      if (sel === null) return; attempt++; const ok = sel === sc.a;
      track(sc, ok, attempt, 'concept', sc.opts[sel], sc.opts[sc.a], q);
      o.querySelectorAll('.choice').forEach((b, i) => b.classList.toggle('no', !ok && i === sel));
      const miss = !ok && sc.miss && sc.miss[sel];
      $('#ckOut', o).innerHTML = `<div class="fb ${ok ? 'ok' : 'no'}"><b>${ok ? (attempt === 1 ? 'Correct on the first try.' : 'Correct after a retry.') : 'Not quite.'}</b>${ok ? '' : `<div style="margin-top:6px">${miss ? '<b>Why this choice is tempting but wrong:</b> ' + esc(miss) : 'This choice doesn\'t point to one specific misconception.'}</div>`}</div>`;
      if (ok) return finish(true);
      if (attempt === 1) { $('#ckOut', o).insertAdjacentHTML('beforeend', '<div class="row" style="margin-top:10px"><button class="btn sec" id="ckTry">Try again</button><button class="btn sec" id="ckShow">Show the answer</button></div>'); $('#ckTry', o).onclick = () => { sel = null; o.querySelectorAll('.choice').forEach(b => b.classList.remove('sel', 'no')); $('#ckOut', o).innerHTML = '<div class="small muted" style="margin-top:8px">Second attempt — counts as "correct after a retry," not first-try mastery.</div>'; }; $('#ckShow', o).onclick = () => { $('#ckOut', o).querySelector('.row').remove(); finish(true); }; }
      else finish(true);
    };
  }
  function openSolve(sc, si, q) {
    const mc = E.toMC(q, E.rng((q.seed || 1) + 7)); let sel = null, attempt = 0; VP.q = { q, mc };
    const o = overlay(`<div class="row small" style="justify-content:space-between"><b style="color:var(--info)">SOLVE IT YOURSELF — video paused</b><span class="muted">${esc(TL[VP.u].chapters[sc._ch].title)}</span></div><p class="small muted" style="margin:6px 0">Work it on scratch paper with your calculator. Then pick a choice, or type your number instead.</p><div class="q">${q.stem}<div class="ask">${q.ask}</div>${choiceList(mc.choices)}<div class="answer-in"><input id="ckNum" inputmode="decimal" placeholder="or type your answer" autocomplete="off"></div></div><div class="row" style="margin-top:12px"><button class="btn" id="ckSub">Submit</button>${FT.needs(q) ? FT.btn() : ''}</div><div id="ckOut"></div>`);
    wire(o, i => { sel = i; $('#ckNum', o).value = ''; });
    $('#ckNum', o).oninput = () => { if ($('#ckNum', o).value) { sel = null; o.querySelectorAll('.choice').forEach(b => b.classList.remove('sel')); } };
    const solution = () => `<div class="sol"><b>Full solution</b><ol>${q.solution.map(x => `<li>${x}</li>`).join('')}</ol></div>`;
    const done = () => { o.querySelectorAll('.choice').forEach((b, i) => { b.disabled = true; if (i === mc.correct) b.classList.add('ok'); }); $('#ckNum', o).disabled = true; $('#ckSub', o).disabled = true; $('#ckOut', o).insertAdjacentHTML('beforeend', solution() + flagLink(sc) + `<div class="row" style="margin-top:12px"><button class="btn" id="ckGo">Continue video ▶</button><button class="btn sec" id="ckNew">New variation</button></div>`); $('#ckGo', o).onclick = () => resumeFrom(si); $('#ckNew', o).onclick = () => openSolve(sc, si, E.generate(sc.skill, sc.level || 2)); };
    $('#ckSub', o).onclick = () => {
      const typed = $('#ckNum', o).value.trim(); if (sel === null && !typed) return; attempt++;
      let ok, tag, shown;
      let g0;
      if (typed) { g0 = APP.grade(q, typed); ok = g0.ok; tag = g0.tag; shown = g0.shown; }
      else { ok = sel === mc.correct; g0 = ok ? { ok } : Object.assign({ ok }, E.diagnoseResp(mc, sel)); tag = ok ? null : g0.tag; shown = mc.choices[sel]; o.querySelectorAll('.choice').forEach((b, i) => b.classList.toggle('no', !ok && i === sel)); }
      track(sc, ok, attempt, tag, shown, E.fmtVal(q.answer, q.fmt), q);
      const mh = ok ? '' : E.mistakeHTML(g0, { word: 'Likely misconception', skip: ['arithmetic', 'concept'] });
      $('#ckOut', o).innerHTML = `<div class="fb ${ok ? 'ok' : 'no'}"><b>${ok ? (attempt === 1 ? 'Correct on the first try.' : 'Correct after a retry.') : 'Not quite.'}</b>${ok ? '' : `<div style="margin-top:6px">${mh ? mh : tag === 'arithmetic' ? 'Your answer is close — likely an arithmetic slip. Recheck each step.' : 'This answer doesn\'t point to one specific error.'}</div>`}</div>`;
      if (ok || attempt >= 2) return done();
      $('#ckOut', o).insertAdjacentHTML('beforeend', '<div class="row" style="margin-top:10px"><button class="btn sec" id="ckTry">Try again</button><button class="btn sec" id="ckShow">Show the solution</button></div>');
      $('#ckTry', o).onclick = () => { sel = null; $('#ckNum', o).value = ''; o.querySelectorAll('.choice').forEach(b => b.classList.remove('sel', 'no')); $('#ckOut', o).innerHTML = '<div class="small muted" style="margin-top:8px">Second attempt — counts as "correct after a retry."</div>'; };
      $('#ckShow', o).onclick = () => { $('#ckOut', o).querySelector('.row').remove(); done(); };
    };
  }

  // ---------- page ----------
  function setUnit(u) { pause(); closeCk(); VP.u = u; VP.T = resumeAt(u); VP.done = {}; aud = getAud(u); try { localStorage.setItem('acct2200-exam3-watch-unit', u); } catch (e) { /* ignore */ } render(); }
  function coverageHTML(u) {
    const tl = TL[u], objs = (root.WATCH_OBJECTIVES || {})[u] || {};
    return `<table><thead><tr><th>Learning objective</th><th>Where it is taught (chapter · time)</th><th>Practice in the video</th></tr></thead><tbody>${Object.keys(objs).map(k => { const sc = tl.scenes.filter(x => (x.obj || []).includes(k)); const teach = sc.filter(x => x.k !== 'mc' && x.k !== 'solve'), prac = sc.filter(x => x.k === 'mc' || x.k === 'solve'); return `<tr><td class="small"><b>${k}</b> ${esc(objs[k])}</td><td class="small">${teach.length ? teach.map(x => `Ch ${x._ch + 1} · ${fmt(x._start)}`).join(', ') : '<span style="color:var(--bad)">not covered in the lectures</span>'}</td><td class="small">${prac.length ? prac.length + ' (' + prac.filter(x => x.k === 'solve').length + ' Solve It Yourself)' : '—'}</td></tr>`; }).join('')}</tbody></table>`;
  }
  function render() {
    const view = $('#view'), tl = TL[VP.u], S = st(), prog = S.watch;
    APP.setCrumb('Watch · ' + UNAME[VP.u]);
    const cks = tl.scenes.map((x, i) => ({ x, i })).filter(o => o.x._cp !== undefined), first = cks.filter(o => S.watchQ[o.x.id] && S.watchQ[o.x.id].firstOk === true).length, tried = cks.filter(o => S.watchQ[o.x.id]).length;
    view.innerHTML = `<h1>Watch</h1><p class="lead">Narrated lessons scripted from Prof. Smith's lectures and examples (in Prof. Smith's teaching order: TVM, PP&amp;E, Debt, Equity${E.UNIT_ORDER.some(u => !TL[u]) ? ' — ' + E.UNIT_ORDER.filter(u => !TL[u]).map(u => UNAME[u]).join(', ') + ' still coming' : ''}). The video pauses at every checkpoint until you answer. Use scratch paper for "Solve It Yourself."</p>
      <div class="tabs">${ORDER.map(u => `<button data-u="${u}" class="${u === VP.u ? 'on' : ''}">${UNAME[u]}${prog[u] ? ` <span class="small">${prog[u] >= 1 ? '✓' : Math.round(prog[u] * 100) + '%'}</span>` : ''}</button>`).join('')}</div>
      <p class="small muted" id="vMeta">${fmt(tl.total)} · ${tl.chapters.length} chapters · ${cks.filter(o => o.x.k === 'mc').length} checkpoints · ${cks.filter(o => o.x.k === 'solve').length} Solve It Yourself · answered ${tried}/${cks.length}, correct on first try ${first}</p>
      <div class="card" style="padding:0;overflow:hidden" id="player"><div id="vwrap" style="position:relative;background:#0F151C"><canvas id="vcan" width="${W}" height="${H}" style="width:100%;display:block;aspect-ratio:16/9;cursor:pointer"></canvas><button id="bigPlay" style="position:absolute;inset:0;margin:auto;width:84px;height:84px;border-radius:50%;border:0;background:rgba(255,255,255,.92);font-size:30px;cursor:pointer;z-index:2" aria-label="Play">▶</button></div>
        <div style="padding:10px 14px"><div style="position:relative"><input type="range" id="vSeek" min="0" max="1000" value="0" style="width:100%" aria-label="Seek"><div style="position:absolute;left:0;right:0;top:-2px;height:4px;pointer-events:none">${tl.scenes.slice(1).map(x => `<i style="position:absolute;left:${(x._start / tl.total * 100).toFixed(2)}%;width:${x._cp !== undefined ? 4 : 2}px;height:${x._cp !== undefined ? 9 : 6}px;background:${x._cp !== undefined ? 'var(--warn)' : 'var(--muted)'};opacity:${x._cp !== undefined ? 0.9 : 0.45}"></i>`).join('')}</div></div>
        <div class="row" style="justify-content:space-between;margin-top:6px"><div class="row"><button class="btn sm" id="vPlay" aria-label="Play or pause">▶</button><button class="btn sm sec" id="vBack" aria-label="Back 10 seconds">↺ 10s</button><button class="btn sm sec" id="vPrev" aria-label="Previous scene">⏮</button><button class="btn sm sec" id="vNext" aria-label="Next scene">⏭</button><span id="vTime" class="small" style="font-family:var(--mono)">0:00 / 0:00</span></div>
        <div class="row small"><label>Speed <select id="vSpeed">${[0.85, 1, 1.25, 1.5].map(x => `<option value="${x}" ${x === VP.speed ? 'selected' : ''}>${x}×</option>`).join('')}</select></label><button class="btn sm ${VP.voice ? '' : 'sec'}" id="vVoice" aria-pressed="${VP.voice}">Narration</button><button class="btn sm ${VP.cap ? '' : 'sec'}" id="vCap" aria-pressed="${VP.cap}">Captions</button><button class="btn sm sec" id="vFull" aria-label="Full screen">⛶</button></div></div></div></div>
      <p class="small muted" id="voiceNote">Recorded voiceover (${esc(root.WATCH_VOICE || 'synthesized voice')}). Turn Narration off to watch with captions only. Space bar plays and pauses. Orange ticks on the seek bar are checkpoints.</p>
      <div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Chapters and scenes</h3><span class="small muted">Click to jump</span></div><div id="vScenes" style="margin-top:8px">${tl.chapters.map((c, ci) => `<div style="margin-top:10px"><button class="btn sm sec" data-ch="${ci}">Chapter ${ci + 1}: ${esc(c.title)} · ${fmt(c.start)}</button><ol style="list-style:none;padding-left:0;margin:6px 0 0;display:grid;gap:2px">${tl.scenes.map((x, i) => ({ x, i })).filter(o => o.x._ch === ci).map(o => { const w = o.x.id && S.watchQ[o.x.id]; return `<li><button data-i="${o.i}" class="ghost" style="width:100%;text-align:left;font-size:14px;color:var(--ink);display:flex;gap:10px;border-color:transparent"><span style="font-family:var(--mono);color:var(--muted);min-width:44px">${fmt(o.x._start)}</span><span>${esc(sceneLabel(o.x))}</span>${w ? `<span class="small" style="margin-left:auto;color:${w.firstOk ? 'var(--good)' : 'var(--bad)'}">${w.firstOk ? '✓ first try' : w.everOk ? '✓ after retry' : '✕ missed'}</span>` : ''}</button></li>`; }).join('')}</ol></div>`).join('')}</div></div>
      <details class="card"><summary><b>Coverage map</b> <span class="small muted">— every Carmen learning objective for this unit, where it's taught, and how it's practiced</span></summary><div style="margin-top:10px">${coverageHTML(VP.u)}</div></details>`;
    view.querySelectorAll('[data-u]').forEach(b => b.onclick = () => setUnit(b.dataset.u));
    $('#vPlay').onclick = () => VP.playing ? pause() : play(); $('#bigPlay').onclick = play; $('#vcan').onclick = () => VP.playing ? pause() : play();
    $('#vSeek').oninput = (e) => seek(e.target.value / 1000 * tl.total);
    $('#vBack').onclick = () => seek(VP.T - 10);
    const cur = () => locate(VP.u, VP.T).si; $('#vPrev').onclick = () => { const si = cur(), x = tl.scenes[si]; seek(VP.T - x._start > 2 || si === 0 ? x._start + 0.02 : tl.scenes[si - 1]._start + 0.02); }; $('#vNext').onclick = () => { const si = cur(); if (si < tl.scenes.length - 1) seek(tl.scenes[si + 1]._start + 0.02); };
    $('#vSpeed').onchange = (e) => { VP.speed = +e.target.value; if (live()) try { aud.playbackRate = VP.speed; } catch (er) { /* ignore */ } };
    $('#vVoice').onclick = () => { VP.voice = !VP.voice; if (aud) aud.muted = !VP.voice; $('#vVoice').className = 'btn sm ' + (VP.voice ? '' : 'sec'); $('#vVoice').setAttribute('aria-pressed', VP.voice); };
    $('#vCap').onclick = () => { VP.cap = !VP.cap; $('#vCap').className = 'btn sm ' + (VP.cap ? '' : 'sec'); $('#vCap').setAttribute('aria-pressed', VP.cap); };
    $('#vFull').onclick = () => { const pl = $('#player'); if (document.fullscreenElement) document.exitFullscreen(); else if (pl.requestFullscreen) pl.requestFullscreen(); };
    view.querySelectorAll('#vScenes button[data-i]').forEach(b => b.onclick = () => { seek(tl.scenes[+b.dataset.i]._start + 0.02); play(); $('#player').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
    view.querySelectorAll('#vScenes button[data-ch]').forEach(b => b.onclick = () => { seek(tl.chapters[+b.dataset.ch].start + 0.02); play(); $('#player').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
    aud = getAud(VP.u); ui(); if (!raf) raf = requestAnimationFrame(loop);
  }
  document.addEventListener('keydown', (e) => { if (!location.hash.startsWith('#/watch') || VP.open !== null || /INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement.tagName)) return; if (e.key === ' ') { e.preventDefault(); VP.playing ? pause() : play(); } });
  window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/watch')) { if (VP.playing) pause(); VP.open = null; } });
  root.__watchState = () => ({ T: VP.T, playing: VP.playing, audio: aud ? { t: aud.currentTime, paused: aud.paused, bad: !!aud._bad, ready: aud.readyState, muted: aud.muted, rate: aud.playbackRate } : null, open: VP.open }); // self-test hook
  // Dashboard card: how far each video was watched and how its checkpoints went (first try vs after a retry)
  root.WATCH_DASH = function () {
    const S = st(); return `<h2>Watch</h2><div class="card"><table><thead><tr><th>Video</th><th>Watched</th><th>Checkpoints answered</th><th>Correct first try</th><th>Correct after retry</th><th></th></tr></thead><tbody>${ORDER.map(u => {
      const cks = TL[u].scenes.filter(x => x._cp !== undefined), w = cks.map(x => S.watchQ[x.id]).filter(Boolean);
      return `<tr><td>${esc(UNAME[u])}</td><td style="min-width:110px">${Math.round((S.watch[u] || 0) * 100)}%</td><td>${w.length}/${cks.length}</td><td>${w.filter(x => x.firstOk === true).length}</td><td>${w.filter(x => x.firstOk === false && x.everOk).length}</td><td><a class="btn sm sec" href="#/watch/${u}">${S.watch[u] ? 'Resume' : 'Watch'}</a></td></tr>`; }).join('')}</tbody></table><p class="small muted" style="margin:8px 0 0">Checkpoint answers also count in the Mastery Lab and Mistake Notebook (retries are marked assisted).</p></div>`;
  };
  // read-only hooks for tests/watch.browser.py (player state + the current Solve It Yourself problem)
  root.WATCH_TEST = { state: () => ({ u: VP.u, T: VP.T, playing: VP.playing, open: VP.open, speed: VP.speed, live: live(), aT: aud ? aud.currentTime : null, aPaused: aud ? aud.paused : null, aRate: aud ? aud.playbackRate : null, total: TL[VP.u].total }), cps: () => TL[VP.u].scenes.map((x, i) => ({ i, id: x.id, k: x.k, a: x.a, t: x._cp !== undefined ? x._start + x._cp : null })).filter(x => x.t !== null), chapters: () => TL[VP.u].chapters.map(c => c.start), scenes: () => TL[VP.u].scenes.map(x => ({ k: x.k, ch: x._ch, start: x._start, dur: x._dur })), solve: () => VP.q && { answer: VP.q.q.answer, correct: VP.q.mc.correct } };
  APP.ROUTES.watch = function (u) { if (u && TL[u] && u !== VP.u) { pause(); VP.u = u; VP.T = resumeAt(u); VP.done = {}; aud = getAud(u); } VP.open = null; render(); };
  if (location.hash.startsWith('#/watch')) APP.route();
})(typeof window !== 'undefined' ? window : globalThis);
