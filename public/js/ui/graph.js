const GCH = [['rotate', 'v', 'Rot', '#e5484d'], ['translate', 'x', 'Tx', '#e6b23e'], ['translate', 'y', 'Ty', '#f0d27a'], ['scale', 'x', 'Sx', '#46b86a'], ['scale', 'y', 'Sy', '#8ee0a4'], ['shear', 'x', 'Hx', '#4cc9f0'], ['shear', 'y', 'Hy', '#9ad9f5']];
const G = { on: false, vis: {}, x0: 44, manual: false, ymin: -1, ymax: 1, drag: null, w: 800, h: 200, pts: [] };
GCH.forEach(([ch, c]) => { G.vis[ch + '.' + c] = true; });
const gcv = $('#graph'), gg = gcv.getContext('2d'), GPAD = 18;
const gx = t => G.x0 + t * S.fw, gt = p => (p - G.x0) / S.fw, gy = v => G.h - GPAD - (v - G.ymin) / (G.ymax - G.ymin) * (G.h - 2 * GPAD), gv = p => G.ymin + (G.h - GPAD - p) / (G.h - 2 * GPAD) * (G.ymax - G.ymin);
const keyRaw = (k, c) => c === 'v' ? k.v : k[c], setRaw = (k, c, v) => { if (c === 'v') k.v = v; else k[c] = v; };
const gBase = (b, ch, c) => ch === 'rotate' ? b.rotation : ch === 'translate' ? (c === 'x' ? b.x : b.y) : ch === 'scale' ? (c === 'x' ? b.scaleX : b.scaleY) : (c === 'x' ? b.shearX : b.shearY);
const gAbs = (b, ch, c, raw) => ch === 'scale' ? gBase(b, ch, c) * raw : gBase(b, ch, c) + raw;
const gRaw = (b, ch, c, abs) => ch === 'scale' ? (gBase(b, ch, c) ? abs / gBase(b, ch, c) : abs) : abs - gBase(b, ch, c);
const rawAt = (keys, ch, c, t) => { const s = samp(keys, t, REST[ch]); return c === 'v' ? s.v : s[c]; };
const niceStep = span => { const r = span / 6, p = Math.pow(10, Math.floor(Math.log10(r))), m = r / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; };
(function buildGraphUI() { $('#gch').innerHTML = GCH.map(([ch, c, label, col]) => `<button data-g="${ch}.${c}" class="on" style="--c:${col}" title="Show / hide the ${ch} ${c === 'v' ? '' : c.toUpperCase() + ' '}curve">${label}</button>`).join(''); })();
$('#gch').addEventListener('click', e => { const b = e.target.closest('button[data-g]'); if (b) { G.vis[b.dataset.g] = !G.vis[b.dataset.g]; drawGraph(); } });
function setView(v) { G.on = v === 'graph'; $('#tlbody').hidden = G.on; $('#graphwrap').hidden = !G.on; $('#vgraph').classList.toggle('on', G.on); $('#vdope').classList.toggle('on', !G.on); drawTimeline(); }
$('#vdope').onclick = () => setView('dope');
$('#vgraph').onclick = () => setView('graph');
$('#gfit').onclick = () => { G.manual = false; G.x0 = 44; drawGraph(); };
function drawGraph() {
  if (!G.on) return; const r = $('#graphwrap').getBoundingClientRect(), d = devicePixelRatio || 1; G.w = r.width || 800; G.h = r.height || 200;
  if (gcv.width !== Math.round(G.w * d) || gcv.height !== Math.round(G.h * d)) { gcv.width = Math.round(G.w * d); gcv.height = Math.round(G.h * d); }
  const g = gg; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, G.w, G.h); G.pts = [];
  const b = S.sel, a = curAnim(), tr = b && a ? a.tracks[b.name] || {} : {}, curves = GCH.filter(([ch, c]) => G.vis[ch + '.' + c] && tr[ch] && tr[ch].length);
  $$('#gch button').forEach(btn => { const ch = btn.dataset.g.split('.')[0]; btn.classList.toggle('on', !!G.vis[btn.dataset.g]); btn.classList.toggle('nokeys', !(tr[ch] && tr[ch].length)); });
  g.font = '11px system-ui, sans-serif'; g.textBaseline = 'middle';
  const say = msg => { g.fillStyle = '#8a919b'; g.textAlign = 'center'; g.fillText(msg, G.w / 2, G.h / 2); };
  if (!b) return say('Select a bone to see its curves');
  if (!G.manual && !G.drag) {
    let mn = Infinity, mx = -Infinity; const take = v => { if (isFinite(v)) { mn = Math.min(mn, v); mx = Math.max(mx, v); } };
    for (const [ch, c] of curves) { const keys = tr[ch]; keys.forEach(k => take(gAbs(b, ch, c, keyRaw(k, c)))); for (let t = 0; t <= S.dur; t += Math.max(1, S.dur / 60)) take(gAbs(b, ch, c, rawAt(keys, ch, c, t)));
      keys.forEach((k, i) => { const n = keys[i + 1]; if (n && Array.isArray(k.curve)) { const dv = keyRaw(n, c) - keyRaw(k, c); take(gAbs(b, ch, c, keyRaw(k, c) + k.curve[1] * dv)); take(gAbs(b, ch, c, keyRaw(k, c) + k.curve[3] * dv)); } }); }
    if (mn === Infinity) { mn = -1; mx = 1; } if (mx - mn < 1e-6) { mn -= 1; mx += 1; } const pad = (mx - mn) * .14; G.ymin = mn - pad; G.ymax = mx + pad;
  }
  
  g.lineWidth = 1; g.textAlign = 'left'; g.fillStyle = '#8a919b'; const fs = Math.max(1, Math.ceil(46 / S.fw / 5) * 5);
  for (let f = 0; f <= S.dur; f += fs) { const x = Math.round(gx(f)) + .5; g.strokeStyle = '#ffffff10'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, G.h); g.stroke(); g.fillText(String(f), x + 3, 8); }
  const st = niceStep(G.ymax - G.ymin); g.textAlign = 'right';
  for (let v = Math.ceil(G.ymin / st) * st; v <= G.ymax; v += st) { const y = Math.round(gy(v)) + .5; g.strokeStyle = v === 0 ? '#ffffff30' : '#ffffff10'; g.beginPath(); g.moveTo(0, y); g.lineTo(G.w, y); g.stroke(); g.fillText(+v.toFixed(3) + '', G.w - 4, y - 7); }
  g.strokeStyle = '#ffffff30'; g.beginPath(); g.moveTo(gx(S.dur) + .5, 0); g.lineTo(gx(S.dur) + .5, G.h); g.stroke();
  if (!curves.length) say('No keys on "' + b.name + '" — set keys in Animate mode (K)');
  for (const [ch, c, , col] of curves) { 
    const keys = tr[ch]; g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath();
    for (let px = Math.max(0, Math.floor(gx(0))); px <= Math.min(G.w, Math.ceil(gx(S.dur))); px += 2) { const t = clamp(gt(px), 0, S.dur), y = gy(gAbs(b, ch, c, rawAt(keys, ch, c, t))); if (px <= Math.floor(gx(0)) + 1) g.moveTo(px, y); else g.lineTo(px, y); }
    g.stroke();
  }
  for (const [ch, c, , col] of curves) { 
    const keys = tr[ch];
    keys.forEach((k, i) => { const n = keys[i + 1]; if (!n || !Array.isArray(k.curve) || !S.ksel.has(k)) return; const rA = keyRaw(k, c), dv = keyRaw(n, c) - rA; if (Math.abs(dv) < 1e-6) return;
      const dt = n.t - k.t, h1 = { x: gx(k.t + k.curve[0] * dt), y: gy(gAbs(b, ch, c, rA + k.curve[1] * dv)) }, h2 = { x: gx(k.t + k.curve[2] * dt), y: gy(gAbs(b, ch, c, rA + k.curve[3] * dv)) };
      const ka = { x: gx(k.t), y: gy(gAbs(b, ch, c, rA)) }, kb = { x: gx(n.t), y: gy(gAbs(b, ch, c, keyRaw(n, c))) };
      g.strokeStyle = col; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(ka.x, ka.y); g.lineTo(h1.x, h1.y); g.moveTo(kb.x, kb.y); g.lineTo(h2.x, h2.y); g.stroke(); g.setLineDash([]);
      [[h1, 1], [h2, 2]].forEach(([h, which]) => { g.fillStyle = '#1a1c20'; g.strokeStyle = col; g.lineWidth = 1.5; g.fillRect(h.x - 4, h.y - 4, 8, 8); g.strokeRect(h.x - 4, h.y - 4, 8, 8); G.pts.push({ type: 'h', x: h.x, y: h.y, key: k, n, ch, comp: c, which }); });
    });
    keys.forEach(k => { const x = gx(k.t), y = gy(gAbs(b, ch, c, keyRaw(k, c))), sel = S.ksel.has(k); g.fillStyle = sel ? '#fff' : col; g.strokeStyle = sel ? col : '#000a'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, sel ? 5 : 4, 0, 7); g.fill(); g.stroke(); G.pts.push({ type: 'k', x, y, key: k, ch, comp: c }); });
  }
  const px = Math.round(gx(S.t)) + .5; g.strokeStyle = '#e5484d'; g.lineWidth = 1; g.beginPath(); g.moveTo(px, 0); g.lineTo(px, G.h); g.stroke();
}
gcv.addEventListener('pointerdown', e => {
  const r = gcv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; gcv.setPointerCapture(e.pointerId); const b = S.sel;
  if (e.button === 1 || e.button === 2) { G.drag = { type: 'pan', px, py }; return; }
  const hit = [...G.pts].reverse().find(p => Math.hypot(p.x - px, p.y - py) <= 7);
  if (hit && hit.type === 'h') { if (!needAnimate()) return; G.drag = { type: 'h', hit }; return; }
  if (hit) {
    if (e.shiftKey) { S.ksel.has(hit.key) ? S.ksel.delete(hit.key) : S.ksel.add(hit.key); } else if (!S.ksel.has(hit.key)) S.ksel = new Set([hit.key]);
    const tr = (curAnim().tracks[b.name] || {})[hit.ch] || [];
    G.drag = S.mode === 'animate' && !e.shiftKey ? { type: 'k', hit, x0: px, y0: py, moved: false, items: [...S.ksel].map(k => ({ k, t0: k.t, raw0: tr.includes(k) ? keyRaw(k, hit.comp) : null })) } : null; drawGraph(); return;
  }
  if (!e.shiftKey && S.ksel.size) S.ksel = new Set();
  G.drag = { type: 'scrub' }; setTime(Math.round(clamp(gt(px), 0, S.dur))); drawGraph();
});
gcv.addEventListener('pointermove', e => {
  const D = G.drag; if (!D) return; const r = gcv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, b = S.sel;
  if (D.type === 'pan') { G.x0 += px - D.px; if (G.manual) { const dv = (py - D.py) / (G.h - 2 * GPAD) * (G.ymax - G.ymin); G.ymin += dv; G.ymax += dv; } D.px = px; D.py = py; drawGraph(); }
  else if (D.type === 'scrub') { setTime(Math.round(clamp(gt(px), 0, S.dur))); }
  else if (D.type === 'k') {
    let dt = Math.round((px - D.x0) / S.fw), dyv = gv(py) - gv(D.y0); if (e.shiftKey) { if (Math.abs(px - D.x0) > Math.abs(py - D.y0)) dyv = 0; else dt = 0; }
    if (dt === 0 && dyv === 0 && !D.moved) return; D.moved = true;
    const lo = Math.min(...D.items.map(i => i.t0)), hi = Math.max(...D.items.map(i => i.t0)); dt = clamp(dt, -lo, S.dur - hi);
    for (const it of D.items) { it.k.t = it.t0 + dt; if (it.raw0 !== null) setRaw(it.k, D.hit.comp, Math.round(gRaw(b, D.hit.ch, D.hit.comp, gAbs(b, D.hit.ch, D.hit.comp, it.raw0) + dyv) * 10000) / 10000); }
    sortTracks(); syncPose(); syncProps(); draw(); drawGraph();
  } else if (D.type === 'h') {
    const { key: k, n, ch, comp, which } = D.hit, dt = n.t - k.t, rA = keyRaw(k, comp), dv = keyRaw(n, comp) - rA; if (!dt || Math.abs(dv) < 1e-6) return;
    const x = clamp((gt(px) - k.t) / dt, 0, 1), y = (gRaw(b, ch, comp, gv(py)) - rA) / dv, c = [...k.curve], r3 = v => Math.round(v * 1000) / 1000;
    c[which === 1 ? 0 : 2] = r3(x); c[which === 1 ? 1 : 3] = r3(y); k.curve = c; D.moved = true; syncPose(); syncProps(); draw(); drawGraph();
  }
});
gcv.addEventListener('pointerup', () => { const D = G.drag; G.drag = null; if (D && D.moved && (D.type === 'k' || D.type === 'h')) afterKeyEdit(); else drawGraph(); });
gcv.addEventListener('wheel', e => {
  e.preventDefault();
  if (e.altKey) {
    if (typeof zoomTimeline === 'function') {
      const r = gcv.getBoundingClientRect();
      const px = e.clientX - r.left;
      const t = gt(px);
      const oldFw = S.fw;
      zoomTimeline(e.deltaY);
      const newFw = S.fw;
      G.x0 = px - t * newFw;
      drawGraph();
    }
    return;
  }
  if (e.shiftKey) { G.x0 -= e.deltaY; drawGraph(); return; }
  const r = gcv.getBoundingClientRect(), v = gv(e.clientY - r.top), f = e.deltaY < 0 ? .85 : 1 / .85; G.ymin = v - (v - G.ymin) * f; G.ymax = v + (G.ymax - v) * f; G.manual = true; drawGraph();
}, { passive: false });
gcv.addEventListener('dblclick', e => { const r = gcv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; if (!G.pts.some(p => Math.hypot(p.x - px, p.y - py) <= 7)) { G.manual = false; G.x0 = 44; drawGraph(); } });
gcv.addEventListener('contextmenu', e => e.preventDefault());
new ResizeObserver(() => drawGraph()).observe($('#graphwrap'));

