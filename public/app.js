(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const S = { bones: [], sel: null, tool: 'select', mode: 'setup', v: { x: 0, y: 0, z: 1 }, t: 0, play: false, fps: 30, dur: 120, fw: 12, anims: {}, anim: '', ksel: new Set(), autoKey: false, clip: [], show: { bones: true, grid: true, axes: true, images: true, mesh: true }, images: {}, slots: [], selSlot: null, selImage: null, msel: new Set(), mp: null, snap: false, iks: [], selIk: null, ikPick: null, skins: ['default'], skin: 'default', events: [], selEvent: null, evlog: [], evPrev: -1 };
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI, r1 = n => Math.round(n * 10) / 10;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 1900); }
const todo = n => toast(n + ' — not implemented yet (see CHECKLIST.md)');

const POSE = ['x', 'y', 'rotation', 'scaleX', 'scaleY', 'shearX', 'shearY'], RESERVED = /^(__proto__|constructor|prototype)$/;

function mk(name, parent, x, y, rotation, length) {
  const b = { name, parent, x, y, rotation, length, scaleX: 1, scaleY: 1, shearX: 0, shearY: 0, inheritRotation: true, inheritScale: true, color: '#e6b23e' };
  b.c = {}; POSE.forEach(k => b.c[k] = b[k]); S.bones.push(b); return b;
}
const uniq = base => { let n = base, i = 1; while (S.bones.some(b => b.name === n)) n = base + (++i); return n; };
const kids = b => S.bones.filter(c => c.parent === b);
const depth = b => b.parent ? 1 + depth(b.parent) : 0;

const cd = d => Math.cos(rad(d)), sd = d => Math.sin(rad(d));
const wrap = a => ((a + 180) % 360 + 360) % 360 - 180;
function world(b) {
  const u = b.i ? Object.assign({}, b.c, b.i) : b.c, rot = u.rotation, shx = u.shearX, shy = u.shearY, scx = u.scaleX, scy = u.scaleY;
  const loc = r => [cd(r + shx) * scx, cd(r + 90 + shy) * scy, sd(r + shx) * scx, sd(r + 90 + shy) * scy]; 
  let m;
  if (!b.parent) { const [la, lb, lc, ld] = loc(rot); m = { a: la, b: lb, c: lc, d: ld, x: u.x, y: u.y }; }
  else {
    const p = world(b.parent), x = p.a * u.x + p.b * u.y + p.x, y = p.c * u.x + p.d * u.y + p.y;
    const ir = b.inheritRotation !== false, is = b.inheritScale !== false;
    if (ir && is) { const [la, lb, lc, ld] = loc(rot); m = { a: p.a * la + p.b * lc, b: p.a * lb + p.b * ld, c: p.c * la + p.d * lc, d: p.c * lb + p.d * ld, x, y }; }
    else if (!ir && !is) { const [la, lb, lc, ld] = loc(rot); m = { a: la, b: lb, c: lc, d: ld, x, y }; }
    else if (ir) { 
      let za = p.a * cd(rot) + p.b * sd(rot), zc = p.c * cd(rot) + p.d * sd(rot), s = Math.hypot(za, zc);
      if (s > 1e-5) s = 1 / s; za *= s; zc *= s; s = Math.hypot(za, zc);
      const q = Math.PI / 2 + Math.atan2(zc, za), zb = Math.cos(q) * s, zd = Math.sin(q) * s, [la, lb, lc, ld] = loc(0);
      m = { a: za * la + zb * lc, b: za * lb + zb * ld, c: zc * la + zd * lc, d: zc * lb + zd * ld, x, y };
    } else { 
      let pa = p.a, pb = p.b, pc = p.c, pd = p.d, prx, s = pa * pa + pc * pc;
      if (s > 1e-4) { s = Math.abs(p.a * p.d - p.b * p.c) / s; pb = -pc * s; pd = pa * s; prx = deg(Math.atan2(pc, pa)); }
      else { pa = 0; pc = 0; prx = 90 - deg(Math.atan2(pd, pb)); }
      const rx = rot + shx - prx, ry = rot + shy - prx + 90, la = cd(rx) * scx, lb = cd(ry) * scy, lc = sd(rx) * scx, ld = sd(ry) * scy;
      m = { a: pa * la + pb * lc, b: pa * lb + pb * ld, c: pc * la + pd * lc, d: pc * lb + pd * ld, x, y };
    }
  }
  m.r = deg(Math.atan2(m.c, m.a)); return m;
}

function inv(p, dx, dy) { const det = p.a * p.d - p.b * p.c; return Math.abs(det) < 1e-9 ? [dx, dy] : [(p.d * dx - p.b * dy) / det, (-p.c * dx + p.a * dy) / det]; }
const toLocalVec = (par, dx, dy) => par ? inv(world(par), dx, dy) : [dx, dy];

function solveRotation(b, theta) {
  const u = b.c, p = b.parent && b.inheritRotation !== false ? world(b.parent) : null, flip = u.scaleX < 0 ? 180 : 0;
  if (!p) return theta - u.shearX + flip;
  const [lx, ly] = inv(p, cd(theta), sd(theta));
  return deg(Math.atan2(ly, lx)) - u.shearX + flip;
}
function buildDefault() {
  S.bones = []; S.ksel = new Set(); S.skins = ['default']; S.skin = 'default'; S.events = []; S.selEvent = null; S.iks = []; S.selIk = null; S.ikPick = null; S.images = {}; S.slots = []; S.selSlot = null; S.selImage = null;
  const root = mk('root', null, 0, -150, 0, 40);
  const spine = mk('spine', root, 40, 0, 90, 120);
  mk('head', spine, 120, 0, 0, 70);
  mk('arm_l', spine, 95, 0, 70, 85);
  mk('arm_r', spine, 95, 0, -70, 85);
  const K = (t, o) => ({ t, ...o, curve: 'linear' });
  S.anims = { animation1: { duration: 60, loop: true, tracks: {
    arm_l: { rotate: [K(0, { v: 0 }), K(30, { v: -55 }), K(60, { v: 0 })] },
    head: { rotate: [K(0, { v: 0 }), K(15, { v: 12 }), K(45, { v: -12 }), K(60, { v: 0 })] },
    spine: { translate: [K(0, { x: 0, y: 0 }), K(30, { x: 0, y: 8 }), K(60, { x: 0, y: 0 })] }
  } } };
  S.anim = 'animation1'; S.dur = 60;
  return spine;
}
function newSkeleton() {
  S.sel = buildDefault(); S.fname = 'skeleton.json'; setTime(0); refresh(); frameAll(); commit(); stamp(); toast('New skeleton created (Ctrl+Z to undo)');
}
function removeBone(b) { return removeBones(b ? [b] : []); }
function removeBones(list) {
  if (S.mode === 'animate') return toast('Switch to Setup mode to delete bones');
  const targets = list.filter(b => b && b.parent); if (!targets.length) return toast('The root bone cannot be deleted');
  const del = new Set(); targets.forEach(function walk(x) { del.add(x); kids(x).forEach(walk); });
  const par = targets[0].parent; S.bones = S.bones.filter(x => !del.has(x)); selectOnly(del.has(par) ? S.bones[0] : par);
  for (const a of Object.values(S.anims)) del.forEach(x => delete a.tracks[x.name]);
  S.slots = S.slots.filter(sl => !del.has(sl.bone)); if (S.selSlot && !S.slots.includes(S.selSlot)) S.selSlot = null;
  const gone = S.iks.filter(k => k.bones.some(b => del.has(b)) || del.has(k.target)); S.iks = S.iks.filter(k => !gone.includes(k)); gone.forEach(k => { for (const a of Object.values(S.anims)) delete a.tracks['ik:' + k.name]; });
  refresh(); commit();
}
const parseCurve = c => c === 'stepped' ? 'stepped' : Array.isArray(c) && c.length === 4 && c.every(v => typeof v === 'number' && isFinite(v)) ? [clamp(c[0], 0, 1), c[1], clamp(c[2], 0, 1), c[3]] : 'linear';
const CHAN = ['rotate', 'translate', 'scale', 'shear'], CHLAB = { rotate: 'Rotate', translate: 'Translate', scale: 'Scale', shear: 'Shear' };
const TCH = [...CHAN, 'ik', 'ev']; 
const exKey = k => { const { t, v, ...r } = k; return v !== undefined ? { time: t, value: v, ...r } : { time: t, ...r }; };
function toData(full) {
  const animations = {};
  for (const [n, a] of Object.entries(S.anims)) {
    const bones = {};
    for (const [bn, tr] of Object.entries(a.tracks)) { const o = {}; for (const ch of CHAN) if (tr[ch] && tr[ch].length) o[ch] = tr[ch].map(exKey); if (Object.keys(o).length) bones[bn] = o; }
    const ikA = {}; for (const [bn, tr] of Object.entries(a.tracks)) if (bn.startsWith('ik:') && tr.ik && tr.ik.length) ikA[bn.slice(3)] = tr.ik.map(q => ({ time: q.t, mix: q.mix, bendPositive: q.bend > 0, curve: q.curve }));
    const evA = []; for (const [bn, tr] of Object.entries(a.tracks)) if (bn.startsWith('ev:') && tr.ev) for (const q of tr.ev) { const o = { time: q.t, name: bn.slice(3) }; ['int', 'float', 'string'].forEach(f => { if (q[f] !== undefined) o[f] = q[f]; }); evA.push(o); }
    evA.sort((p, q) => p.time - q.time || (p.name < q.name ? -1 : 1));
    animations[n] = { duration: a.duration, loop: a.loop, bones, ...(Object.keys(ikA).length ? { ik: ikA } : {}), ...(evA.length ? { events: evA } : {}) };
  }
  return {
    skeleton: { name: 'skeleton', fps: S.fps, activeAnimation: S.anim, activeSkin: S.skin },
    bones: S.bones.map(b => { const o = { ...b }; delete o.c; if (b.parent) o.parent = b.parent.name; else delete o.parent; return o; }),
    skins: Object.fromEntries(S.skins.filter(n => n !== 'default').map(n => [n, Object.fromEntries(S.slots.filter(sl => sl.skinAtts && sl.skinAtts[n]).map(sl => [sl.name, { ...sl.skinAtts[n] }]))])),
    events: Object.fromEntries(S.events.map(e => [e.name, { int: e.int, float: e.float, string: e.string }])),
    ik: S.iks.map(k => ({ name: k.name, bones: k.bones.map(b => b.name), target: k.target.name, mix: k.mix, bendPositive: k.bend > 0, stretch: k.stretch, compress: k.compress, uniform: k.uniform })),
    images: Object.fromEntries(Object.entries(S.images).map(([n, id]) => { const st = IMGSTORE[id]; return [n, full ? { src: st.src, width: st.w, height: st.h } : { ref: id, width: st.w, height: st.h }]; })),
    slots: S.slots.map(sl => ({ name: sl.name, bone: sl.bone.name, visible: sl.visible, attachment: sl.att ? { ...sl.att } : null })),
    animations
  };
}

function fromData(d) {
  const num = (v, def) => typeof v === 'number' && isFinite(v) ? v : def;
  if (!d || !Array.isArray(d.bones) || !d.bones.length) throw new Error('no bones found');
  const raw = new Map();
  for (const o of d.bones) {
    if (!o || typeof o.name !== 'string' || !o.name.trim() || RESERVED.test(o.name) || o.name.startsWith('ik:') || o.name.startsWith('ev:')) throw new Error('a bone has a missing or reserved name');
    if (raw.has(o.name)) throw new Error('duplicate bone name "' + o.name + '"');
    raw.set(o.name, o);
  }
  const roots = d.bones.filter(o => o.parent == null);
  if (roots.length !== 1) throw new Error('expected exactly one root bone');
  for (const o of d.bones) if (o.parent != null && !raw.has(o.parent)) throw new Error('unknown parent "' + o.parent + '"');
  const out = [];
  (function walk(o, parent) {
    const b = { name: o.name, parent, x: num(o.x, 0), y: num(o.y, 0), rotation: num(o.rotation, 0), length: Math.max(0, num(o.length, 50)),
      scaleX: num(o.scaleX, 1), scaleY: num(o.scaleY, 1), shearX: num(o.shearX, 0), shearY: num(o.shearY, 0),
      inheritRotation: o.inheritRotation !== false, inheritScale: o.inheritScale !== false,
      color: /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : '#e6b23e' };
    b.c = {}; POSE.forEach(k => b.c[k] = b[k]); out.push(b); d.bones.filter(c => c.parent === o.name).forEach(c => walk(c, b));
  })(roots[0], null);
  if (out.length !== raw.size) throw new Error('the bone hierarchy contains a cycle');
  const images = {}, srcI = d.images && typeof d.images === 'object' ? d.images : {};
  for (const [n, im] of Object.entries(srcI)) {
    if (RESERVED.test(n) || !im || typeof im !== 'object') continue; let id = null;
    if (typeof im.ref === 'string' && IMGSTORE[im.ref]) id = im.ref;
    else if (typeof im.src === 'string' && im.src.length < 8e6 && IMG_RE.test(im.src)) id = regImage(im.src, num(im.width, 0), num(im.height, 0));
    if (id) images[n] = id;
  }
  const parseAtt = a => ({ image: a.image, x: num(a.x, 0), y: num(a.y, 0), rotation: num(a.rotation, 0), scaleX: num(a.scaleX, 1), scaleY: num(a.scaleY, 1), alpha: clamp(num(a.alpha, 1), 0, 1) });
  const slotsOut = [], seenSlots = new Set();
  for (const o of Array.isArray(d.slots) ? d.slots : []) {
    if (!o || typeof o.name !== 'string' || !o.name || RESERVED.test(o.name) || seenSlots.has(o.name)) continue;
    const bone = out.find(b => b.name === o.bone); if (!bone) continue; seenSlots.add(o.name);
    const a = o.attachment && typeof o.attachment === 'object' ? o.attachment : null;
    const att = a && images[a.image] ? parseAtt(a) : null;
    slotsOut.push({ name: o.name, bone, visible: o.visible !== false, att });
  }
  const skinNames = ['default'], srcSk = d.skins && typeof d.skins === 'object' ? d.skins : {};
  for (const [sn, map] of Object.entries(srcSk)) {
    if (sn === 'default' || RESERVED.test(sn) || !sn || sn.length > 60 || !map || typeof map !== 'object') continue; skinNames.push(sn);
    for (const [slName, a] of Object.entries(map)) { const sl = slotsOut.find(x => x.name === slName); if (!sl || !a || typeof a !== 'object' || !images[a.image]) continue; (sl.skinAtts = sl.skinAtts || {})[sn] = parseAtt(a); }
  }
  const events = [], evNames = new Set(), srcEv = d.events && typeof d.events === 'object' ? d.events : {};
  for (const [en, o] of Object.entries(srcEv)) { if (RESERVED.test(en) || !en || en.length > 60 || !o || typeof o !== 'object') continue; evNames.add(en); events.push({ name: en, int: Number.isInteger(o.int) ? o.int : 0, float: num(o.float, 0), string: typeof o.string === 'string' ? o.string.slice(0, 200) : '' }); }
  const iks = [], seenIk = new Set(), boneObj = n => out.find(b => b.name === n);
  for (const o of Array.isArray(d.ik) ? d.ik : []) {
    if (!o || typeof o.name !== 'string' || !o.name || RESERVED.test(o.name) || seenIk.has(o.name) || !Array.isArray(o.bones) || o.bones.length < 1 || o.bones.length > 2) continue;
    const bs = o.bones.map(boneObj), tg = boneObj(o.target); if (bs.some(b => !b) || !tg || (bs.length === 2 && bs[1].parent !== bs[0]) || bs.some(b => isUnder(tg, b))) continue;
    seenIk.add(o.name); const mix = clamp(num(o.mix, 1), 0, 1), bend = o.bendPositive === false ? -1 : 1;
    iks.push({ name: o.name, bones: bs, target: tg, mix, bend, stretch: o.stretch === true, compress: o.compress === true, uniform: o.uniform === true, c: { mix, bend } });
  }
  const anims = {}, srcA = d.animations && typeof d.animations === 'object' ? d.animations : {};
  const dflt = Math.max(1, Math.round(num(d.skeleton && d.skeleton.duration, 120)));
  for (const [an, a] of Object.entries(srcA)) {
    if (!a || typeof a !== 'object' || RESERVED.test(an)) continue;
    const tracks = {}, src = a.bones && typeof a.bones === 'object' ? a.bones : {};
    for (const [bn, tr] of Object.entries(src)) {
      if (!raw.has(bn) || !tr || typeof tr !== 'object') continue; const o = {};
      for (const ch of CHAN) {
        if (!Array.isArray(tr[ch])) continue; const mp = new Map();
        for (const k of tr[ch]) {
          if (!k || typeof k.time !== 'number' || !isFinite(k.time) || k.time < 0) continue;
          const key = { t: Math.round(k.time * 1000) / 1000, curve: parseCurve(k.curve) };
          if (ch === 'rotate') key.v = num(k.value, 0); else { const rest = ch === 'scale' ? 1 : 0; key.x = num(k.x, rest); key.y = num(k.y, rest); }
          mp.set(key.t, key);
        }
        if (mp.size) o[ch] = [...mp.values()].sort((p, q) => p.t - q.t);
      }
      if (Object.keys(o).length) tracks[bn] = o;
    }
    for (const [kn, arr] of Object.entries(a.ik && typeof a.ik === 'object' ? a.ik : {})) {
      if (!seenIk.has(kn) || !Array.isArray(arr)) continue; const mp = new Map();
      for (const q of arr) { if (!q || typeof q.time !== 'number' || !isFinite(q.time) || q.time < 0) continue; const t = Math.round(q.time * 1000) / 1000; mp.set(t, { t, mix: clamp(num(q.mix, 1), 0, 1), bend: q.bendPositive === false ? -1 : 1, curve: parseCurve(q.curve) }); }
      if (mp.size) tracks['ik:' + kn] = { ik: [...mp.values()].sort((p, q) => p.t - q.t) };
    }
    for (const q of Array.isArray(a.events) ? a.events : []) {
      if (!q || typeof q.time !== 'number' || !isFinite(q.time) || q.time < 0 || !evNames.has(q.name)) continue; const t = Math.round(q.time * 1000) / 1000, key = { t, curve: 'linear' };
      if (Number.isInteger(q.int)) key.int = q.int; if (typeof q.float === 'number' && isFinite(q.float)) key.float = q.float; if (typeof q.string === 'string') key.string = q.string.slice(0, 200);
      const tr = tracks['ev:' + q.name] || (tracks['ev:' + q.name] = { ev: [] }); const i = tr.ev.findIndex(x => x.t === t); if (i >= 0) tr.ev.splice(i, 1); tr.ev.push(key);
    }
    for (const tr of Object.values(tracks)) if (tr.ev) tr.ev.sort((p, q) => p.t - q.t);
    anims[an] = { duration: Math.max(1, Math.round(num(a.duration, dflt))), loop: a.loop !== false, tracks };
  }
  if (!Object.keys(anims).length) anims.animation1 = { duration: dflt, loop: true, tracks: {} };
  const want = d.skeleton && d.skeleton.activeAnimation;
  S.skins = skinNames; S.skin = skinNames.includes(d.skeleton && d.skeleton.activeSkin) ? d.skeleton.activeSkin : 'default'; S.events = events; S.selEvent = null;
  S.iks = iks; S.selIk = null; S.ikPick = null; S.bones = out; S.images = images; S.slots = slotsOut; S.selSlot = null; S.selImage = S.images[S.selImage] ? S.selImage : null; S.anims = anims; S.anim = anims[want] ? want : Object.keys(anims)[0]; S.dur = anims[S.anim].duration; S.ksel = new Set();
  S.fps = Math.max(1, num(d.skeleton && d.skeleton.fps, 30));
}
function saveJson() {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(toData(true), null, 2)], { type: 'application/json' }));
  a.download = S.fname || 'skeleton.json'; a.click(); URL.revokeObjectURL(a.href); toast((S.fname || 'skeleton.json') + ' downloaded');
}

const cv = $('#cv'), g = cv.getContext('2d'); let W = 1, H = 1;
const sx = x => W / 2 + S.v.x + x * S.v.z, sy = y => H / 2 + S.v.y - y * S.v.z;
const wx = x => (x - W / 2 - S.v.x) / S.v.z, wy = y => -(y - H / 2 - S.v.y) / S.v.z;
function resize() {
  const r = cv.parentElement.getBoundingClientRect(), d = devicePixelRatio || 1; W = r.width; H = r.height;
  cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px'; g.setTransform(d, 0, 0, d, 0, 0); if (!framedOnce && W > 120) { framedOnce = true; frameAll(); } draw();
}
function tip(b) { const w = world(b); return { x: w.x + w.a * b.length, y: w.y + w.c * b.length }; }
function drawBone(b, col, a) {
  const w = world(b), t = tip(b), x0 = sx(w.x), y0 = sy(w.y), x1 = sx(t.x), y1 = sy(t.y);
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, k = clamp(L * .13, 4, 11) * clamp(Math.hypot(w.b, w.d), .5, 2);
  g.globalAlpha = a; g.fillStyle = col; g.strokeStyle = '#000a'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + dx * .15 + nx * k, y0 + dy * .15 + ny * k); g.lineTo(x1, y1); g.lineTo(x0 + dx * .15 - nx * k, y0 + dy * .15 - ny * k); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.arc(x0, y0, 4.5, 0, 7); g.fillStyle = '#1a1c20'; g.fill(); g.strokeStyle = col; g.lineWidth = 1.5; g.stroke(); g.globalAlpha = 1;
}
function draw() {
  applyIK(); g.clearRect(0, 0, W, H);
  if (S.show.grid) {
    const step = S.v.z < .5 ? 100 : 50; g.lineWidth = 1; g.strokeStyle = '#ffffff0d'; g.beginPath();
    for (let x = Math.floor(wx(0) / step) * step; sx(x) < W; x += step) { g.moveTo(Math.round(sx(x)) + .5, 0); g.lineTo(Math.round(sx(x)) + .5, H); }
    for (let y = Math.floor(wy(H) / step) * step; sy(y) > 0; y += step) { g.moveTo(0, Math.round(sy(y)) + .5); g.lineTo(W, Math.round(sy(y)) + .5); }
    g.stroke();
  }
  if (S.show.axes) {
    g.lineWidth = 1; g.strokeStyle = '#e5484d99'; g.beginPath(); g.moveTo(0, sy(0)); g.lineTo(W, sy(0)); g.stroke();
    g.strokeStyle = '#46b86a99'; g.beginPath(); g.moveTo(sx(0), 0); g.lineTo(sx(0), H); g.stroke();
  }
  if (S.show.images) for (const sl of S.slots) {
    const at0 = ac(sl); if (!at0 || !sl.visible) continue; const st = IMGSTORE[S.images[at0.image]]; if (!st || !st.el || !st.el.complete || !st.el.naturalWidth) continue;
    const m = attWorld(sl), iw = st.w || st.el.naturalWidth, ih = st.h || st.el.naturalHeight;
    g.save(); g.translate(W / 2 + S.v.x, H / 2 + S.v.y); g.scale(S.v.z, -S.v.z); g.transform(m.a, m.c, m.b, m.d, m.x, m.y); g.scale(1, -1);
    g.globalAlpha = at0.alpha; g.drawImage(st.el, -iw / 2, -ih / 2, iw, ih);
    if (sl === S.selSlot) { g.globalAlpha = 1; g.strokeStyle = '#4cc9f0'; g.lineWidth = 1.5 / S.v.z; g.setLineDash([6 / S.v.z, 4 / S.v.z]); g.strokeRect(-iw / 2, -ih / 2, iw, ih); }
    g.restore();
  }
  if (S.show.bones) { const ms = new Set(sels()); S.bones.forEach(b => { if (b !== S.sel) drawBone(b, ms.has(b) ? '#7fd8f5' : (b.color || '#e6b23e'), ms.has(b) ? 1 : .85); }); }
  if (S.show.bones && S.sel) drawBone(S.sel, '#4cc9f0', 1);
  if (S.show.bones && S.sel) { 
    const w = world(S.sel), ox = sx(w.x), oy = sy(w.y);
    [[w.a, w.c, '#e5484d'], [w.b, w.d, '#46b86a']].forEach(([vx, vy, col]) => {
      const l = Math.hypot(vx, vy) || 1, ex = ox + vx / l * 38, ey = oy - vy / l * 38;
      g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 1.5; g.beginPath(); g.moveTo(ox, oy); g.lineTo(ex, ey); g.stroke(); g.beginPath(); g.arc(ex, ey, 3, 0, 7); g.fill();
    });
  }
  if (S.show.bones) for (const k of S.iks) { 
    const last = k.bones[k.bones.length - 1], t = tip(last), tw = world(k.target); g.save(); g.strokeStyle = '#6fd16f'; g.lineWidth = k === S.selIk ? 2.2 : 1.2; g.setLineDash([5, 4]);
    g.beginPath(); g.moveTo(sx(t.x), sy(t.y)); g.lineTo(sx(tw.x), sy(tw.y)); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(sx(tw.x), sy(tw.y), 8, 0, 7); g.stroke(); g.restore();
  }
  if (D && D.type === 'box') { g.save(); g.fillStyle = '#4cc9f01f'; g.strokeStyle = '#4cc9f0'; g.lineWidth = 1; g.setLineDash([4, 3]); g.fillRect(D.x0, D.y0, D.x1 - D.x0, D.y1 - D.y0); g.strokeRect(D.x0, D.y0, D.x1 - D.x0, D.y1 - D.y0); g.restore(); }
  if (D && D.type === 'create') {
    g.strokeStyle = '#4cc9f0'; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(sx(D.x0), sy(D.y0)); g.lineTo(sx(D.x1), sy(D.y1)); g.stroke(); g.setLineDash([]);
  }
}
function pick(px, py) {
  for (let i = S.bones.length - 1; i >= 0; i--) {
    const b = S.bones[i], w = world(b), t = tip(b), ax = sx(w.x), ay = sy(w.y), bx = sx(t.x), by = sy(t.y);
    const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1, u = clamp(((px - ax) * vx + (py - ay) * vy) / l2, 0, 1);
    if (Math.hypot(px - (ax + u * vx), py - (ay + u * vy)) < 9) return b;
  }
  return null;
}
let D = null, panKey = false;
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, x = wx(px), y = wy(py);
  cv.setPointerCapture(e.pointerId);
  if (e.button === 1 || e.button === 2 || S.tool === 'pan' || panKey) { D = { type: 'pan', px, py, rc: e.button === 2, moved: 0 }; return; }
  if (S.ikPick) { finishIk(pick(px, py), x, y); return; }
  if (S.tool === 'create') { if (S.mode === 'animate') return toast('Switch to Setup mode to create bones'); D = { type: 'create', x0: sp(x), y0: sp(y), x1: sp(x), y1: sp(y) }; return; }
  const hit = pick(px, py), sl = hit ? null : pickSlot(x, y), add = e.ctrlKey || e.metaKey || (S.tool === 'select' && e.shiftKey);
  if (hit && add) { toggleSel(hit); S.selSlot = null; S.ksel.clear(); refreshUI(); return; }
  if (hit) {
    if (sels().includes(hit)) { if (hit !== S.sel || S.selSlot || S.selIk) { S.sel = hit; S.mp = hit; S.selSlot = null; S.selIk = null; S.ksel.clear(); refreshUI(); } }
    else { selectOnly(hit); S.selSlot = null; S.ksel.clear(); refreshUI(); }
  }
  else if (sl) { if (sl !== S.selSlot) { S.selSlot = sl; selectOnly(sl.bone); S.ksel.clear(); refreshUI(); } }
  else if (S.tool === 'select') { D = { type: 'box', x0: px, y0: py, x1: px, y1: py, add }; return; } 
  else if (S.sel || S.selSlot) { selectOnly(null); S.selSlot = null; S.ksel.clear(); refreshUI(); }
  if (hit && S.tool === 'translate') D = { type: 'move', x, y, p0: { ...world(hit) }, items: tops().map(b => ({ b, lx: b.c.x, ly: b.c.y })) };
  if (hit && S.tool === 'rotate') { const w = world(hit); D = { type: 'rot', a0: deg(Math.atan2(y - w.y, x - w.x)), items: tops().map(b => ({ b, r0: world(b).r })) }; }
  if (hit && S.tool === 'scale') { const w = world(hit); D = { type: 'scale', d0: Math.max(Math.hypot(x - w.x, y - w.y), 10 / S.v.z), items: tops().map(b => ({ b, sx0: b.c.scaleX, sy0: b.c.scaleY })) }; }
  if (sl && ['translate', 'rotate', 'scale'].includes(S.tool)) {
    if (S.mode === 'animate') return toast('Switch to Setup mode to edit attachments');
    const at = curSkinAtt(sl); if (!at) return toast("This slot shows the default skin's image — choose an image for it in Properties to edit it in this skin"); const m = attWorld(sl);
    if (S.tool === 'translate') D = { type: 'atrans', x, y, ax: at.x, ay: at.y };
    if (S.tool === 'rotate') D = { type: 'arot', a0: deg(Math.atan2(y - m.y, x - m.x)), r0: at.rotation };
    if (S.tool === 'scale') D = { type: 'ascale', sx0: at.scaleX, sy0: at.scaleY, d0: Math.max(Math.hypot(x - m.x, y - m.y), 10 / S.v.z) };
  }
  if (hit && S.tool === 'shear') { const w = world(hit); D = { type: 'shear', a0: deg(Math.atan2(y - w.y, x - w.x)), items: tops().map(b => ({ b, sx0: b.c.shearX, sy0: b.c.shearY })) }; }
});
cv.addEventListener('pointermove', e => {
  const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, x = wx(px), y = wy(py);
  $('#coord').textContent = `x ${Math.round(x)} · y ${Math.round(y)}`;
  if (!D) return;
  if (D.type === 'pan') { S.v.x += px - D.px; S.v.y += py - D.py; D.moved += Math.abs(px - D.px) + Math.abs(py - D.py); D.px = px; D.py = py; }
  else if (D.type === 'create') { D.x1 = sp(x); D.y1 = sp(y); }
  else if (D.type === 'box') { D.x1 = px; D.y1 = py; }
  else if (D.type === 'move') {
    let dx = x - D.x, dy = y - D.y;
    if (S.snap) { const st = snapP(); dx = Math.round((D.p0.x + dx) / st) * st - D.p0.x; dy = Math.round((D.p0.y + dy) / st) * st - D.p0.y; }
    for (const it of D.items) { const [lx, ly] = toLocalVec(it.b.parent, dx, dy); edit(it.b, 'x', rr(it.lx + lx)); edit(it.b, 'y', rr(it.ly + ly)); }
    syncProps();
  } else if (D.type === 'rot' && S.sel) {
    const w = world(S.sel), a = deg(Math.atan2(y - w.y, x - w.x)), step = snapA();
    if (D.items.length === 1) { const b = D.items[0].b; edit(b, 'rotation', rr(wrap(solveRotation(b, S.snap ? Math.round(a / step) * step : a)))); }
    else { let da = wrap(a - D.a0); if (S.snap) da = Math.round(da / step) * step; for (const it of D.items) edit(it.b, 'rotation', rr(wrap(solveRotation(it.b, it.r0 + da)))); }
    syncProps();
  } else if (D.type === 'scale' && S.sel) {
    const w = world(S.sel), r3 = n => Math.round(n * 1000) / 1000; let f = Math.max(Math.hypot(x - w.x, y - w.y) / D.d0, .01); if (S.snap) f = Math.max(.05, Math.round(f / .05) * .05);
    for (const it of D.items) { if (!e.altKey) edit(it.b, 'scaleX', r3(it.sx0 * f)); if (!e.shiftKey) edit(it.b, 'scaleY', r3(it.sy0 * f)); }
    syncProps();
  } else if (D.type === 'shear' && S.sel) {
    const w = world(S.sel); let da = deg(Math.atan2(y - w.y, x - w.x)) - D.a0; if (S.snap) da = Math.round(da / (snapA() / 3)) * (snapA() / 3);
    for (const it of D.items) { if (e.shiftKey) edit(it.b, 'shearY', rr(wrap(it.sy0 + da))); else edit(it.b, 'shearX', rr(wrap(it.sx0 + da))); }
    syncProps();
  } else if (D.type === 'atrans' && S.selSlot) {
    const [dx, dy] = toLocalVec(S.selSlot.bone, x - D.x, y - D.y); curSkinAtt(S.selSlot).x = r1(D.ax + dx); curSkinAtt(S.selSlot).y = r1(D.ay + dy); syncSlotProps();
  } else if (D.type === 'arot' && S.selSlot) {
    const m = attWorld(S.selSlot); curSkinAtt(S.selSlot).rotation = r1(wrap(D.r0 + deg(Math.atan2(y - m.y, x - m.x)) - D.a0)); syncSlotProps();
  } else if (D.type === 'ascale' && S.selSlot) {
    const m = attWorld(S.selSlot), f = Math.max(Math.hypot(x - m.x, y - m.y) / D.d0, .01), r3 = n => Math.round(n * 1000) / 1000;
    if (!e.altKey) curSkinAtt(S.selSlot).scaleX = r3(D.sx0 * f); if (!e.shiftKey) curSkinAtt(S.selSlot).scaleY = r3(D.sy0 * f); syncSlotProps();
  }
  draw();
});
cv.addEventListener('pointerup', e => {
  if (D && D.type === 'pan' && D.rc && D.moved < 4) { D = null; lastCtx = performance.now(); openViewportMenu(e.clientX, e.clientY); return; }
  if (D && D.type === 'box') {
    const bx = D; D = null;
    if (Math.hypot(bx.x1 - bx.x0, bx.y1 - bx.y0) <= 4) { if (!bx.add && (S.sel || S.selSlot)) { selectOnly(null); S.selSlot = null; S.ksel.clear(); refreshUI(); } else draw(); return; }
    const x0 = Math.min(bx.x0, bx.x1), x1 = Math.max(bx.x0, bx.x1), y0 = Math.min(bx.y0, bx.y1), y1 = Math.max(bx.y0, bx.y1), inR = (a, b) => a >= x0 && a <= x1 && b >= y0 && b <= y1;
    const hits = S.bones.filter(b => { const w = world(b), t = tip(b); return [[w.x, w.y], [(w.x + t.x) / 2, (w.y + t.y) / 2], [t.x, t.y]].some(([a, b2]) => inR(sx(a), sy(b2))); });
    const cur = bx.add ? sels() : []; const all = [...new Set([...cur, ...hits])];
    if (all.length) { S.msel = new Set(all); S.sel = hits.length ? hits[hits.length - 1] : all[all.length - 1]; S.mp = S.sel; } else selectOnly(null);
    S.selSlot = null; S.ksel.clear(); refreshUI(); if (all.length > 1) toast(all.length + ' bones selected'); return;
  }
  if (D && D.type === 'create') {
    const par = S.sel || S.bones[0], p = world(par), [lx, ly] = inv(p, D.x0 - p.x, D.y0 - p.y);
    let len = Math.hypot(D.x1 - D.x0, D.y1 - D.y0), ang = deg(Math.atan2(D.y1 - D.y0, D.x1 - D.x0));
    if (len < 5) { len = 80; ang = 0; }
    const nb = mk(uniq('bone'), par, rr(lx), rr(ly), 0, 1); nb.rotation = nb.c.rotation = rr(wrap(solveRotation(nb, ang)));
    const nw = world(nb); { const L = len / (Math.hypot(nw.a, nw.c) || 1); nb.length = Math.max(1, S.snap ? Math.round(L * 1000) / 1000 : Math.round(L)); } S.sel = nb; refresh();
  }
  const t = D && D.type; D = null; draw();
  if (['atrans', 'arot', 'ascale'].includes(t)) commit();
  if (['create', 'move', 'rot', 'scale', 'shear'].includes(t)) {
    const ch = { move: 'translate', rot: 'rotate', scale: 'scale', shear: 'shear' }[t];
    if (ch && S.mode === 'animate' && S.autoKey && S.sel) { tops().forEach(b => setKeyCh(b, ch, Math.round(S.t))); cleanTracks(); drawTimeline(); }
    commit();
  }
});
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => {
  e.preventDefault(); const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, ox = wx(px), oy = wy(py);
  S.v.z = clamp(S.v.z * (e.deltaY < 0 ? 1.12 : 1 / 1.12), .15, 8); S.v.x = px - W / 2 - ox * S.v.z; S.v.y = py - H / 2 + oy * S.v.z; zoomLabel(); draw();
}, { passive: false });
const zoomLabel = () => $('#zoom').textContent = Math.round(S.v.z * 100) + '%';
function zoomBy(f) { S.v.z = clamp(S.v.z * f, .15, 8); S.v.x *= f; S.v.y *= f; zoomLabel(); draw(); }
function resetView() { S.v = { x: 0, y: 0, z: 1 }; zoomLabel(); draw(); }

function frameAll() {
  if (W < 120 || H < 120 || !S.bones.length) return; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const b of S.bones) { const w = world(b), t = tip(b); add(w.x, w.y); add(t.x, t.y); }
  for (const sl of S.slots) { const at = ac(sl), st = at && IMGSTORE[S.images[at.image]]; if (!st || !st.w) continue; const m = attWorld(sl), hw = st.w / 2, hh = st.h / 2; [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].forEach(([u, v]) => add(m.a * u + m.b * v + m.x, m.c * u + m.d * v + m.y)); }
  const bw = Math.max(x1 - x0, 60), bh = Math.max(y1 - y0, 60), z = clamp(Math.min((W - 170) / bw, (H - 90) / bh), .15, 2);
  S.v.z = z; S.v.x = -(x0 + x1) / 2 * z + 26; S.v.y = (y0 + y1) / 2 * z; zoomLabel(); draw();
}
let framedOnce = false;
$('#zin').onclick = () => zoomBy(1.25); $('#zout').onclick = () => zoomBy(.8); $('#zfit').onclick = frameAll; $('#zfit').title = 'Frame all (Home)';

function drawTree() {
  const el = $('#tree'); el.innerHTML = '';
  const row = (label, d, cls, on, extra, fn) => { const r = document.createElement('div'); r.className = 'ti ' + cls + (on ? ' on' : ''); r.style.paddingLeft = 8 + d * 14 + 'px'; r.innerHTML = `<span class="ic">${cls === 'grpn' ? '▸' : cls === 'slot' ? '▭' : cls === 'ik' ? '⛓' : cls === 'skin' ? '◧' : cls === 'event' ? '✦' : '◆'}</span>${label}${extra ? `<em>${extra}</em>` : ''}`; r.onclick = fn; el.appendChild(r); return r; };
  row('skeleton', 0, 'grpn', false, '', () => { });
  (function walk(b, d) { { const r = row(b.name, d, '', sels().includes(b) && !S.selSlot, '', ev => { if (ev && (ev.ctrlKey || ev.metaKey)) toggleSel(b); else if (ev && ev.shiftKey && S.sel) rangeSel(b); else selectOnly(b); S.selSlot = null; refreshUI(); }); r.dataset.bone = b.name; r.draggable = !!b.parent; r.title = b.parent ? 'Drag onto a bone to re-parent · drop on its top/bottom edge to reorder · Shift = keep local values' : 'Root bone'; } kids(b).forEach(c => walk(c, d + 1)); })(S.bones[0], 1);
  row('Slots', 1, 'grpn', false, String(S.slots.length), () => { });
  S.slots.forEach(sl => { const r = row(esc(sl.name), 2, 'slot', sl === S.selSlot, esc(sl.bone.name), () => { S.selSlot = sl; selectOnly(sl.bone); refreshUI(); }); r.dataset.slot = sl.name; });
  row('IK constraints', 1, 'grpn', false, String(S.iks.length), () => { });
  S.iks.forEach(k => { const r = row(esc(k.name), 2, 'ik', k === S.selIk, esc(k.target.name), () => selectIk(k)); r.dataset.ik = k.name; });
  row('Skins', 1, 'grpn', false, String(S.skins.length), () => { });
  S.skins.forEach(n => { const r = row(esc(n), 2, 'skin', n === S.skin, '', () => setSkin(n)); r.dataset.skin = n; });
  row('Events', 1, 'grpn', false, String(S.events.length), () => { });
  S.events.forEach(e => { const r = row(esc(e.name), 2, 'event', e === S.selEvent, '', () => { S.selEvent = e; setRTab('events'); refreshUI(); }); r.dataset.event = e.name; });
  ['Draw order keys', 'Transform constraints', 'Path constraints', 'Physics'].forEach(n => row(n, 1, 'grpn', false, '0', () => todo(n)));
}

const TRANSFORM = new Set(POSE), CH = { x: 'translate', y: 'translate', rotation: 'rotate', scaleX: 'scale', scaleY: 'scale', shearX: 'shear', shearY: 'shear' };
const FIELDS = [
  ['Bone', [['name', 'Name', 'text'], ['parent', 'Parent', 'parent']]],
  ['Transform', [['x', 'Position', 'number', 'y', 'translate'], ['rotation', 'Rotation', 'number', null, 'rotate'], ['scaleX', 'Scale', 'number', 'scaleY', 'scale'], ['shearX', 'Shear', 'number', 'shearY', 'shear'], ['length', 'Length', 'number']]],
  ['Inherit', [['inheritRotation', 'Rotation', 'checkbox'], ['inheritScale', 'Scale', 'checkbox']]],
  ['Appearance', [['color', 'Color', 'color']]]
];

function edit(b, k, v) { b.c[k] = v; if (S.mode !== 'animate') b[k] = v; }
function buildProps() {
  const el = $('#props'); el.innerHTML = '';
  for (const [title, rows] of FIELDS) {
    el.insertAdjacentHTML('beforeend', `<div class="ph">${title}</div>`);
    for (const [k, label, type, k2, ch] of rows) {
      const r = document.createElement('div'); r.className = 'pr';
      if (type === 'parent') { r.innerHTML = '<span>Parent</span><div class="w2"><select id="parentsel" title="Re-parent: the bone keeps its position in the pose"></select></div>'; el.appendChild(r); continue; }
      const inp = key => `<input data-k="${key}" type="${type}" ${type === 'number' ? 'step="any"' : ''}>`;
      r.innerHTML = `<span>${label}</span>` + (k2 ? inp(k) + inp(k2) : `<div class="w2">${inp(k)}</div>`) + (ch ? `<button class="kb" data-ch="${ch}" title="Set / remove the ${ch} key at the current frame">◆</button>` : '');
      el.appendChild(r);
    }
  }
  $$('#props input[data-k]').forEach(i => i.addEventListener('input', () => {
    const b = S.sel; if (!b) return; const k = i.dataset.k;
    if (i.type === 'checkbox') b[k] = i.checked;
    else if (i.type === 'number') { const v = parseFloat(i.value); if (!isNaN(v)) { if (TRANSFORM.has(k)) edit(b, k, v); else b[k] = v; } }
    else if (k === 'name') {
      const v = i.value.trim();
      if (v && !RESERVED.test(v) && !S.bones.some(o => o !== b && o.name === v)) { for (const a of Object.values(S.anims)) if (a.tracks[b.name]) { a.tracks[v] = a.tracks[b.name]; delete a.tracks[b.name]; } b.name = v; }
    } else b[k] = i.value;
    if (k === 'name') { drawTree(); drawTimeline(); } syncProps(); draw();
  }));
  $$('#props input[data-k]').forEach(i => i.addEventListener('change', () => {
    const k = i.dataset.k;
    if (S.mode === 'animate' && S.autoKey && S.sel && TRANSFORM.has(k)) { setKeyCh(S.sel, CH[k], Math.round(S.t)); cleanTracks(); drawTimeline(); }
    syncProps(); commit();
  }));
  $$('#props .kb').forEach(btn => btn.onclick = () => toggleKey(btn.dataset.ch));
  $('#parentsel').onchange = e => { const b = S.sel, p = S.bones.find(x => x.name === e.target.value); if (b && p && p !== b.parent) reparent(b, p, null, true); else syncParentSel(); };
  buildSlotProps(); buildIkProps();
}
function syncProps() {
  const b = S.sel, an = S.mode === 'animate', a = curAnim(), f = Math.round(S.t), ref = b && an ? poseAt(b, a, S.t) : null;
  $$('#props input[data-k]').forEach(i => {
    const k = i.dataset.k, tf = TRANSFORM.has(k);
    i.disabled = !b || (an && !tf);
    i.classList.toggle('dirty', !!(ref && tf && Math.abs(b.c[k] - ref[k]) > 1e-6)); 
    if (!b || document.activeElement === i) return;
    const v = tf ? b.c[k] : b[k];
    if (i.type === 'checkbox') i.checked = !!v; else i.value = typeof v === 'number' ? +v.toFixed(3) : (v ?? '');
  });
  $$('#props .kb').forEach(btn => btn.classList.toggle('on', !!(b && an && ((a.tracks[b.name] || {})[btn.dataset.ch] || []).some(k => k.t === f))));
  syncParentSel(); syncIkProps(); if ($('#evkey')) drawEvents();
}

const REST = { rotate: { v: 0 }, translate: { x: 0, y: 0 }, scale: { x: 1, y: 1 }, shear: { x: 0, y: 0 } };
const curAnim = () => S.anims[S.anim];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const unwrapNear = (v, ref) => v - 360 * Math.round((v - ref) / 360);

function bez(c, f) {
  if (f <= 0) return 0; if (f >= 1) return 1;
  let lo = 0, hi = 1, u = f; const [x1, y1, x2, y2] = c;
  for (let i = 0; i < 40; i++) { const m = 1 - u, x = 3 * m * m * u * x1 + 3 * m * u * u * x2 + u * u * u; if (Math.abs(x - f) < 1e-8) break; if (x < f) lo = u; else hi = u; u = (lo + hi) / 2; }
  const n = 1 - u; return 3 * n * n * u * y1 + 3 * n * u * u * y2 + u * u * u;
}

function splitCurve(c, f) {
  const [x1, y1, x2, y2] = c; let lo = 0, hi = 1, u = f;
  for (let i = 0; i < 40; i++) { u = (lo + hi) / 2; const m = 1 - u; if (3 * m * m * u * x1 + 3 * m * u * u * x2 + u * u * u < f) lo = u; else hi = u; }
  const L = (a, b) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], P1 = [x1, y1], P2 = [x2, y2], Q0 = [u * x1, u * y1], Q1 = L(P1, P2), Q2 = L(P2, [1, 1]), R0 = L(Q0, Q1), R1 = L(Q1, Q2), S = L(R0, R1);
  if (S[0] < 1e-4 || S[0] > 1 - 1e-4 || Math.abs(S[1]) < 1e-4 || Math.abs(1 - S[1]) < 1e-4) return null;
  const r = v => Math.round(v * 10000) / 10000;
  return [[r(Q0[0] / S[0]), r(Q0[1] / S[1]), r(R0[0] / S[0]), r(R0[1] / S[1])], [r((R1[0] - S[0]) / (1 - S[0])), r((R1[1] - S[1]) / (1 - S[1])), r((Q2[0] - S[0]) / (1 - S[0])), r((Q2[1] - S[1]) / (1 - S[1]))]];
}

function samp(keys, t, rest) {
  if (!keys || !keys.length || t < keys[0].t) return rest;
  let i = keys.length - 1; while (keys[i].t > t) i--;
  const k = keys[i], n = keys[i + 1];
  if (!n || k.curve === 'stepped') return k;
  let f = (t - k.t) / (n.t - k.t); if (Array.isArray(k.curve)) f = bez(k.curve, f);
  return 'v' in rest ? { v: k.v + (n.v - k.v) * f } : { x: k.x + (n.x - k.x) * f, y: k.y + (n.y - k.y) * f };
}

function poseAt(b, a, t) {
  const p = {}; POSE.forEach(k => p[k] = b[k]);
  const tr = a && a.tracks[b.name]; if (!tr) return p;
  if (tr.rotate) p.rotation += samp(tr.rotate, t, REST.rotate).v;
  if (tr.translate) { const s = samp(tr.translate, t, REST.translate); p.x += s.x; p.y += s.y; }
  if (tr.scale) { const s = samp(tr.scale, t, REST.scale); p.scaleX *= s.x; p.scaleY *= s.y; }
  if (tr.shear) { const s = samp(tr.shear, t, REST.shear); p.shearX += s.x; p.shearY += s.y; }
  return p;
}
function syncPose() {
  const a = S.mode === 'animate' ? curAnim() : null;
  for (const b of S.bones) Object.assign(b.c, poseAt(b, a, S.t));
  for (const k of S.iks) { const tr = a && a.tracks['ik:' + k.name], q = tr && tr.ik ? sampIk(tr.ik, S.t, k) : k; k.c = { mix: q.mix, bend: q.bend }; }
  applyIK();
}
function sampIk(keys, t, base) { 
  if (!keys || !keys.length || t < keys[0].t) return { mix: base.mix, bend: base.bend };
  let i = keys.length - 1; while (keys[i].t > t) i--; const k = keys[i], n = keys[i + 1];
  if (!n || k.curve === 'stepped') return { mix: k.mix, bend: k.bend };
  let f = (t - k.t) / (n.t - k.t); if (Array.isArray(k.curve)) f = bez(k.curve, f);
  return { mix: k.mix + (n.mix - k.mix) * f, bend: k.bend };
}

function applyIK() {
  S.bones.forEach(b => { b.i = null; });
  for (const k of S.iks) {
    const mix = k.c.mix, bs = k.bones; if (mix <= 0 || !S.bones.includes(k.target) || bs.some(b => !S.bones.includes(b))) continue;
    const T = world(k.target); if (bs.length === 1) ik1(bs[0], T, k, mix); else ik2(bs[0], bs[1], T, k, mix, k.c.bend);
  }
}
function ik1(b, T, k, mix) {
  const w = world(b), rot = solveRotation(b, deg(Math.atan2(T.y - w.y, T.x - w.x))), ov = { rotation: b.c.rotation + wrap(rot - b.c.rotation) * mix };
  if (k.stretch || k.compress) {
    const lw = b.length * Math.hypot(w.a, w.c), dist = Math.hypot(T.x - w.x, T.y - w.y);
    if (lw > 1e-4 && ((k.compress && dist < lw) || (k.stretch && dist > lw))) { const s = (dist / lw - 1) * mix + 1; ov.scaleX = b.c.scaleX * s; if (k.uniform) ov.scaleY = b.c.scaleY * s; }
  }
  b.i = Object.assign(b.i || {}, ov);
}
function ik2(p, c, T, k, mix, bend) { 
  const wp = world(p), wc = world(c), vx = wc.x - wp.x, vy = wc.y - wp.y, l1 = Math.hypot(vx, vy), l2 = c.length * Math.hypot(wc.a, wc.c), dx = T.x - wp.x, dy = T.y - wp.y;
  let d = Math.hypot(dx, dy); if (l1 < 1e-4 || l2 < 1e-4 || d < 1e-4) return;
  const d0 = d, s = k.stretch && d > l1 + l2 ? d / (l1 + l2) : 1, L1 = l1 * s, L2 = l2 * s; d = clamp(d, Math.abs(L1 - L2) + 1e-4, L1 + L2);
  const a1 = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), phi1 = Math.atan2(dy, dx) - bend * a1, delta = Math.atan2(vy, vx) - rad(wp.r);
  const rotP = solveRotation(p, deg(phi1 - delta)); p.i = Object.assign(p.i || {}, { rotation: p.c.rotation + wrap(rotP - p.c.rotation) * mix });
  if (s !== 1) p.i.scaleX = p.c.scaleX * ((s - 1) * mix + 1);
  const w2 = world(c), rotC = solveRotation(c, deg(Math.atan2(T.y - w2.y, T.x - w2.x))); c.i = Object.assign(c.i || {}, { rotation: c.c.rotation + wrap(rotC - c.c.rotation) * mix });
  
  if (mix >= 1 - 1e-9 && d0 <= L1 + L2 + 1e-9) for (let n = 0; n < 24; n++) {
    const wc3 = world(c), tx = wc3.x + wc3.a * c.length, ty = wc3.y + wc3.c * c.length; if (Math.hypot(T.x - tx, T.y - ty) < 1e-6) break;
    const wp3 = world(p), dA = wrap(deg(Math.atan2(T.y - wp3.y, T.x - wp3.x) - Math.atan2(ty - wp3.y, tx - wp3.x)));
    p.i.rotation = solveRotation(p, wp3.r + dA); const w4 = world(c); c.i.rotation = solveRotation(c, deg(Math.atan2(T.y - w4.y, T.x - w4.x)));
  }
}
function setKeyCh(b, ch, f) {
  const a = curAnim(), tr = a.tracks[b.name] || (a.tracks[b.name] = {}), arr = tr[ch] || (tr[ch] = []), c = b.c, prev = arr.filter(k => k.t < f).pop();
  const ratio = (cur, base) => base ? cur / base : 1;
  const val = ch === 'rotate' ? { v: unwrapNear(c.rotation - b.rotation, prev ? prev.v : 0) }
    : ch === 'translate' ? { x: c.x - b.x, y: c.y - b.y }
    : ch === 'scale' ? { x: ratio(c.scaleX, b.scaleX), y: ratio(c.scaleY, b.scaleY) }
    : { x: c.shearX - b.shearX, y: c.shearY - b.shearY };
  for (const k of Object.keys(val)) val[k] = Math.round(val[k] * 10000) / 10000;
  const k = arr.find(q => q.t === f);
  if (k) Object.assign(k, val);
  else { 
    const nk = { t: f, ...val, curve: 'linear' }, nxt = arr.find(q => q.t > f);
    if (prev && prev.curve === 'stepped') nk.curve = 'stepped';
    else if (prev && nxt && Array.isArray(prev.curve)) {
      const sm = samp(arr, f, REST[ch]);
      if (Object.keys(val).every(c => Math.abs(sm[c] - val[c]) < 2e-3)) { const sp = splitCurve(prev.curve, (f - prev.t) / (nxt.t - prev.t)); if (sp) { prev.curve = sp[0]; nk.curve = sp[1]; } }
    }
    arr.push(nk); arr.sort((p, q) => p.t - q.t);
  }
}
function eachTrack(fn) { for (const a of Object.values(S.anims)) for (const tr of Object.values(a.tracks)) for (const ch of TCH) if (tr[ch]) fn(tr, ch); }
function cleanTracks() { for (const a of Object.values(S.anims)) for (const [bn, tr] of Object.entries(a.tracks)) { for (const ch of TCH) if (tr[ch] && !tr[ch].length) delete tr[ch]; if (!Object.keys(tr).length) delete a.tracks[bn]; } }
function sortTracks() { eachTrack((tr, ch) => tr[ch].sort((p, q) => p.t - q.t)); }
function normalizeTracks() { 
  eachTrack((tr, ch) => {
    const out = []; tr[ch].sort((p, q) => p.t - q.t);
    for (const k of tr[ch]) { const l = out[out.length - 1]; if (l && l.t === k.t) { if (S.ksel.has(k) || !S.ksel.has(l)) out[out.length - 1] = k; } else out.push(k); }
    tr[ch] = out;
  });
}
function afterKeyEdit() { normalizeTracks(); cleanTracks(); syncPose(); refreshUI(); commit(); }
const needAnimate = () => S.mode === 'animate' || (toast('Switch to Animate mode to edit keys'), false);
function setKey() {
  if (!needAnimate()) return;
  if (S.selIk) { setIkKey(S.selIk, Math.round(S.t)); return afterKeyEdit(); }
  const bs = sels(); if (!bs.length) return toast('Select a bone first');
  const f = Math.round(S.t); bs.forEach(b => CHAN.forEach(ch => setKeyCh(b, ch, f))); afterKeyEdit();
}
function toggleKey(ch) {
  if (!needAnimate()) return; const bs = sels(); if (!bs.length) return toast('Select a bone first');
  const f = Math.round(S.t), has = b => ((curAnim().tracks[b.name] || {})[ch] || []).some(k => k.t === f);
  if (bs.every(has)) bs.forEach(b => { const tr = curAnim().tracks[b.name]; tr[ch] = tr[ch].filter(k => k.t !== f); }); else bs.forEach(b => setKeyCh(b, ch, f));
  afterKeyEdit();
}
function deleteKeys() {
  if (!S.ksel.size) return false; if (!needAnimate()) return true;
  const n = S.ksel.size; eachTrack((tr, ch) => { tr[ch] = tr[ch].filter(k => !S.ksel.has(k)); }); S.ksel = new Set(); afterKeyEdit(); toast('Deleted ' + n + ' key(s)'); return true;
}
function delSel() { if (!deleteKeys()) { if (S.selSlot) removeSlot(S.selSlot); else removeBones(sels()); } }
function copyKeys() {
  const items = []; for (const [bn, tr] of Object.entries(curAnim().tracks)) for (const ch of TCH) for (const k of tr[ch] || []) if (S.ksel.has(k)) items.push({ bn, ch, k: { ...k } });
  if (!items.length) return toast('Select keys in the dopesheet first');
  const t0 = Math.min(...items.map(i => i.k.t)); S.clip = items.map(i => ({ bn: i.bn, ch: i.ch, dt: i.k.t - t0, k: i.k })); toast('Copied ' + items.length + ' key(s)');
}
function pasteKeys() {
  if (!S.clip.length) return toast('Nothing to paste — copy keys first (Ctrl+C)'); if (!needAnimate()) return;
  const a = curAnim(), f = Math.round(S.t), added = new Set(); let skipped = 0;
  for (const it of S.clip) {
    const t = f + it.dt; if (t > S.dur || !(S.bones.some(b => b.name === it.bn) || S.iks.some(k => 'ik:' + k.name === it.bn) || S.events.some(e => 'ev:' + e.name === it.bn))) { skipped++; continue; }
    const tr = a.tracks[it.bn] || (a.tracks[it.bn] = {}), arr = tr[it.ch] || (tr[it.ch] = []), i = arr.findIndex(k => k.t === t); if (i >= 0) arr.splice(i, 1);
    const nk = { ...it.k, t }; arr.push(nk); added.add(nk);
  }
  S.ksel = added; afterKeyEdit(); toast('Pasted ' + added.size + ' key(s)' + (skipped ? ', skipped ' + skipped : ''));
}
function setCurve(c) { if (!needAnimate()) return; if (!S.ksel.size) return toast('Select keys in the dopesheet first'); S.ksel.forEach(k => k.curve = Array.isArray(c) ? [...c] : c); afterKeyEdit(); }

const uniqAnim = base => { let n = base, i = 1; while (S.anims[n]) n = base + (++i); return n; };
function askName(msg, dflt) { const n = (prompt(msg, dflt) || '').trim(); if (!n) return null; if (RESERVED.test(n)) { toast('Reserved name'); return null; } if (S.anims[n]) { toast('An animation named "' + n + '" already exists'); return null; } return n; }
function useAnim(n) { if (!S.anims[n]) return; if (S.play) togglePlay(); S.anim = n; S.dur = S.anims[n].duration; S.ksel = new Set(); S.t = clamp(S.t, 0, S.dur); syncTimeInputs(); setTime(S.t); refreshUI(); commit(); }
function newAnim() { const n = askName('New animation name:', uniqAnim('animation')); if (!n) return; S.anims[n] = { duration: 60, loop: true, tracks: {} }; useAnim(n); }
function dupAnim() { const n = askName('Duplicate "' + S.anim + '" as:', uniqAnim(S.anim + '_copy')); if (!n) return; S.anims[n] = JSON.parse(JSON.stringify(curAnim())); useAnim(n); }
function renAnim() {
  const n = askName('Rename "' + S.anim + '" to:', S.anim); if (!n) return;
  const o = {}; for (const [k, v] of Object.entries(S.anims)) o[k === S.anim ? n : k] = v; S.anims = o; S.anim = n; refreshUI(); commit();
}
function delAnim() {
  if (Object.keys(S.anims).length < 2) return toast('At least one animation is required');
  if (!confirm('Delete animation "' + S.anim + '"?')) return; const rest = Object.keys(S.anims).filter(k => k !== S.anim); delete S.anims[S.anim]; useAnim(rest[0]);
}
function toggleAuto() { S.autoKey = !S.autoKey; drawAnims(); toast('Auto key ' + (S.autoKey ? 'on' : 'off')); }
function toggleLoop() { const a = curAnim(); a.loop = !a.loop; drawAnims(); commit(); }
function drawAnims() {
  const ul = $('#animlist'); ul.innerHTML = '';
  for (const [n, a] of Object.entries(S.anims)) { const li = document.createElement('li'); li.dataset.anim = n; if (n === S.anim) li.className = 'on'; li.innerHTML = `<span>${esc(n)}</span><em>${a.duration} f · ${(a.duration / S.fps).toFixed(2)} s</em>`; li.onclick = () => n !== S.anim && useAnim(n); ul.appendChild(li); }
  const sel = $('#animsel'); sel.innerHTML = ''; for (const n of Object.keys(S.anims)) { const o = document.createElement('option'); o.textContent = n; sel.appendChild(o); } sel.value = S.anim;
  const a = curAnim(); $('#tloop').classList.toggle('on', !!(a && a.loop)); $('#tauto').classList.toggle('on', S.autoKey);
}
$('#anew').onclick = newAnim; $('#adup').onclick = dupAnim; $('#aren').onclick = renAnim; $('#adel').onclick = delAnim;
$('#animsel').onchange = e => useAnim(e.target.value); $('#tloop').onclick = toggleLoop; $('#tauto').onclick = toggleAuto;
$('#clin').onclick = () => setCurve('linear'); $('#cstep').onclick = () => setCurve('stepped'); $('#cbez').onclick = () => setCurve([0.25, 0, 0.75, 1]);
$('#cpre').onchange = e => { const v = e.target.value; e.target.value = ''; if (v) setCurve(v.split(',').map(Number)); };

let KREG = [];
function drawTimeline() {
  if (G.on) return drawGraph();
  const a = curAnim(), w = S.dur * S.fw, box = $('#tlbody'), top = box.scrollTop, left = box.scrollLeft; KREG = [];
  const keyEls = (groups, kc = '') => groups.map(g => { const i = KREG.push(g) - 1; return `<i class="key${kc}${g.keys.every(k => k.curve === 'stepped') ? ' stepped' : g.keys.every(k => Array.isArray(k.curve)) ? ' bezier' : ''}${g.keys.every(k => S.ksel.has(k)) ? ' sel' : ''}" data-k="${i}" style="left:${g.keys[0].t * S.fw}px"></i>`; }).join('');
  let h = `<div class="tlw" style="width:${170 + w}px"><div class="row ruler" data-r="1"><div class="nm">${esc(S.anim)}</div><div class="cells" style="width:${w}px">`;
  for (let f = 0; f <= S.dur; f += 5) h += `<span class="tick${f % 10 ? '' : ' big'}" style="left:${f * S.fw}px">${f % 10 ? '' : f}</span>`;
  h += '</div></div>';
  const rowH = (bone, label, cls, d, groups, kc = '') => `<div class="row ${cls}" data-b="${esc(bone)}"><div class="nm" style="padding-left:${8 + d * 12}px">${esc(label)}</div><div class="cells" style="width:${w}px">${keyEls(groups, kc)}</div></div>`;
  S.bones.forEach(b => {
    const tr = a.tracks[b.name] || {}, byT = new Map();
    for (const ch of CHAN) for (const k of tr[ch] || []) { if (!byT.has(k.t)) byT.set(k.t, []); byT.get(k.t).push(k); }
    h += rowH(b.name, b.name, b === S.sel ? 'sel' : '', depth(b), [...byT.values()].map(keys => ({ keys })));
    if (b === S.sel) CHAN.forEach(ch => h += rowH(b.name, CHLAB[ch], 'sub', depth(b) + 1, (tr[ch] || []).map(k => ({ keys: [k] }))));
  });
  S.iks.forEach(k => { const tr = a.tracks['ik:' + k.name] || {}; h += rowH('ik:' + k.name, '⛓ ' + k.name, k === S.selIk ? 'sel' : '', 0, (tr.ik || []).map(q => ({ keys: [q] }))); });
  S.events.forEach(e => { const tr = a.tracks['ev:' + e.name] || {}; h += rowH('ev:' + e.name, '✦ ' + e.name, e === S.selEvent ? 'sel' : '', 0, (tr.ev || []).map(q => ({ keys: [q] })), ' event'); });
  h += `<div id="ph" style="left:${170 + S.t * S.fw}px"></div></div>`;
  box.innerHTML = h; box.scrollTop = top; box.scrollLeft = left;
}
function setTime(t) {
  S.t = clamp(t, 0, S.dur); const ph = $('#ph'); if (ph) ph.style.left = 170 + S.t * S.fw + 'px';
  if (document.activeElement !== $('#tcur')) $('#tcur').value = Math.round(S.t);
  syncPose(); syncProps(); draw(); if (G.on) drawGraph();
}
let scrub = false, tdrag = null;
const tlb = $('#tlbody'), frameAt = (e, row) => Math.round((e.clientX - row.querySelector('.cells').getBoundingClientRect().left) / S.fw);
tlb.addEventListener('pointerdown', e => {
  if (e.button !== 0) return; 
  const row = e.target.closest('.row'); if (!row) return; tlb.setPointerCapture(e.pointerId);
  const ke = e.target.closest('.key');
  if (ke) {
    const g = KREG[+ke.dataset.k]; if (!g) return;
    if (e.shiftKey) { const all = g.keys.every(k => S.ksel.has(k)); g.keys.forEach(k => all ? S.ksel.delete(k) : S.ksel.add(k)); }
    else if (!g.keys.every(k => S.ksel.has(k))) S.ksel = new Set(g.keys);
    const b = S.bones.find(x => x.name === row.dataset.b); if (b) { S.sel = b; S.selSlot = null; S.selIk = null; } else { const ik = S.iks.find(x => 'ik:' + x.name === row.dataset.b); if (ik) { S.selIk = ik; S.selSlot = null; } else { const ev = S.events.find(x => 'ev:' + x.name === row.dataset.b); if (ev) S.selEvent = ev; } }
    tdrag = S.mode === 'animate' && !e.shiftKey ? { x0: e.clientX, orig: [...S.ksel].map(k => [k, k.t]), moved: false } : null;
    refreshUI(); return;
  }
  if (row.dataset.r) { scrub = true; setTime(frameAt(e, row)); return; }
  if (!e.shiftKey) S.ksel = new Set();
  const b = S.bones.find(x => x.name === row.dataset.b); if (b) { S.sel = b; S.selSlot = null; S.selIk = null; } else { const ik = S.iks.find(x => 'ik:' + x.name === row.dataset.b); if (ik) { S.selIk = ik; S.selSlot = null; } else { const ev = S.events.find(x => 'ev:' + x.name === row.dataset.b); if (ev) S.selEvent = ev; } }
  setTime(frameAt(e, $('#tlbody .row'))); refreshUI();
});
tlb.addEventListener('pointermove', e => {
  if (scrub) return setTime(frameAt(e, $('#tlbody .row')));
  if (!tdrag) return;
  const d = Math.round((e.clientX - tdrag.x0) / S.fw); if (d === 0 && !tdrag.moved) return; tdrag.moved = true;
  const lo = Math.min(...tdrag.orig.map(o => o[1])), hi = Math.max(...tdrag.orig.map(o => o[1])), dd = clamp(d, -lo, S.dur - hi);
  tdrag.orig.forEach(([k, t0]) => k.t = t0 + dd); sortTracks(); syncPose(); syncProps(); draw(); drawTimeline();
});
tlb.addEventListener('pointerup', () => { scrub = false; const m = tdrag && tdrag.moved; tdrag = null; if (m) afterKeyEdit(); });
let last = 0;
function loop(ts) {
  if (!S.play) return; const dt = (ts - last) / 1000; last = ts; let t = S.t + dt * S.fps, wrapped = false; const prev = S.evPrev;
  if (t >= S.dur) { if (curAnim().loop) { t = S.dur > 0 ? t % S.dur : 0; wrapped = true; } else { fireEvents(prev, S.dur, false); setTime(S.dur); togglePlay(); return; } }
  fireEvents(prev, t, wrapped); S.evPrev = t; setTime(t); requestAnimationFrame(loop);
}
function togglePlay() {
  if (!S.play && S.mode !== 'animate') return toast('Switch to Animate mode to play animations');
  S.play = !S.play; $('#tplay').textContent = S.play ? '⏸' : '▶'; if (S.play) { S.evPrev = S.t === 0 ? -1 : S.t; last = performance.now(); requestAnimationFrame(loop); }
}
function setMode(m) { if (S.play) togglePlay(); S.mode = m; document.body.className = m; $$('#modes button').forEach(x => x.classList.toggle('on', x.dataset.mode === m)); refresh(); }
$('#tplay').onclick = togglePlay; $('#tfirst').onclick = () => setTime(0); $('#tlast').onclick = () => setTime(S.dur);
$('#tprev').onclick = () => setTime(Math.round(S.t) - 1); $('#tnext').onclick = () => setTime(Math.round(S.t) + 1); $('#tkey').onclick = setKey;
$('#tcur').onchange = e => setTime(+e.target.value || 0);
$('#tfps').onchange = e => { S.fps = Math.max(1, +e.target.value || 30); drawAnims(); commit(); };
$('#tdur').onchange = e => { S.dur = curAnim().duration = Math.max(1, Math.round(+e.target.value || 60)); setTime(S.t); drawAnims(); drawTimeline(); commit(); };
$('#tzoom').oninput = e => { S.fw = +e.target.value; drawTimeline(); };

const IMGSTORE = {}, SRC2ID = new Map(), IMG_RE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/=]+$/; let imgSeq = 0;

function regImage(src, w, h) {
  if (SRC2ID.has(src)) { const id = SRC2ID.get(src), st = IMGSTORE[id]; if (w && !st.w) { st.w = w; st.h = h; } return id; }
  const id = 'i' + (++imgSeq), el = new Image(), st = { src, w, h, el }; IMGSTORE[id] = st; SRC2ID.set(src, id);
  el.onload = () => { if (!st.w) { st.w = el.naturalWidth; st.h = el.naturalHeight; } refreshUI(); };
  el.src = src; return id;
}

const curSkinAtt = sl => S.skin === 'default' ? sl.att : ((sl.skinAtts && sl.skinAtts[S.skin]) || null), ac = sl => curSkinAtt(sl) || sl.att;
function attWorld(sl) { 
  const W = world(sl.bone), at = ac(sl), r = rad(at.rotation), la = Math.cos(r) * at.scaleX, lb = -Math.sin(r) * at.scaleY, lc = Math.sin(r) * at.scaleX, ld = Math.cos(r) * at.scaleY;
  return { a: W.a * la + W.b * lc, b: W.a * lb + W.b * ld, c: W.c * la + W.d * lc, d: W.c * lb + W.d * ld, x: W.a * at.x + W.b * at.y + W.x, y: W.c * at.x + W.d * at.y + W.y };
}
function pickSlot(x, y) {
  for (let i = S.slots.length - 1; i >= 0; i--) {
    const sl = S.slots[i], at0 = ac(sl); if (!at0 || !sl.visible) continue; const st = IMGSTORE[S.images[at0.image]]; if (!st || !st.w) continue;
    const m = attWorld(sl), [u, v] = inv(m, x - m.x, y - m.y); if (Math.abs(u) <= st.w / 2 && Math.abs(v) <= st.h / 2) return sl;
  }
  return null;
}
const needSetup = what => S.mode === 'setup' || (toast('Switch to Setup mode to ' + what), false);
function readImage(f) {
  return new Promise(res => {
    if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) return res(null);
    if (f.size > 3e6) { toast(f.name + ' is larger than 3 MB — skipped'); return res(null); }
    const fr = new FileReader(); fr.onerror = () => res(null);
    fr.onload = () => { const src = String(fr.result), im = new Image(); im.onload = () => res({ name: f.name.replace(/\.[^.]+$/, '') || 'image', src, w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => { toast('Could not decode ' + f.name); res(null); }; im.src = src; };
    fr.readAsDataURL(f);
  });
}
const uniqSlot = base => { let n = base, i = 1; while (S.slots.some(s => s.name === n)) n = base + (++i); return n; };
const defaultAtt = (bone, image) => ({ image, x: r1(bone.length / 2), y: 0, rotation: r1(wrap(-world(bone).r)), scaleX: 1, scaleY: 1, alpha: 1 });
function makeSlot(name, bone, x, y) { 
  const att = defaultAtt(bone, name);
  if (x !== undefined) { const w = world(bone), [lx, ly] = inv(w, x - w.x, y - w.y); att.x = r1(lx); att.y = r1(ly); }
  const sl = S.skin === 'default' ? { name: uniqSlot(name), bone, visible: true, att } : { name: uniqSlot(name), bone, visible: true, att: null, skinAtts: { [S.skin]: att } }; S.slots.push(sl); return sl;
}
function attachImage(name, bone, x, y) {
  if (!needSetup('attach images') || !S.images[name]) return; bone = bone || S.sel || S.bones[0];
  const sl = makeSlot(name, bone, x, y); S.selSlot = sl; S.sel = bone; refreshUI(); commit();
}
function attachSelectedImage() { if (!S.selImage || !S.images[S.selImage]) return toast('Select an image in the Images panel first'); attachImage(S.selImage, S.sel); }
function newSlot() { if (!needSetup('create slots')) return; const bone = S.sel || S.bones[0], sl = { name: uniqSlot('slot'), bone, visible: true, att: null }; S.slots.push(sl); S.selSlot = sl; S.sel = bone; refreshUI(); commit(); }
function removeSlot(sl) { if (!needSetup('delete slots')) return; S.slots = S.slots.filter(x => x !== sl); if (S.selSlot === sl) S.selSlot = null; refreshUI(); commit(); }
function moveSlot(sl, how) {
  const i = S.slots.indexOf(sl); S.slots.splice(i, 1);
  S.slots.splice(how === 'back' ? Math.max(0, i - 1) : how === 'fwd' ? Math.min(S.slots.length, i + 1) : how === 'bottom' ? 0 : S.slots.length, 0, sl);
}
function addImageFiles(files, at) {
  const list = [...files]; if (!list.some(f => /^image\//.test(f.type))) return toast('Only PNG, JPEG, WebP or GIF images can be imported');
  Promise.all(list.map(readImage)).then(res => {
    const done = res.filter(Boolean); if (!done.length) return; const names = [];
    for (const r of done) { let n = r.name.replace(/[^\w .-]/g, '_').slice(0, 60) || 'image'; if (RESERVED.test(n)) n = 'image'; let u = n, i = 1; while (S.images[u]) u = n + (++i); S.images[u] = regImage(r.src, r.w, r.h); names.push(u); }
    S.selImage = names[names.length - 1];
    if (at) { names.forEach(n => { S.selSlot = makeSlot(n, at.bone, at.x, at.y); }); S.sel = at.bone; }
    refreshUI(); commit(); toast('Imported ' + names.length + ' image(s)');
  });
}
function removeImage() {
  const n = S.selImage; if (!n || !S.images[n]) return toast('Select an image first'); if (!needSetup('remove images')) return;
  const used = S.slots.filter(s => s.att && s.att.image === n), ovr = S.slots.filter(s => s.skinAtts && Object.values(s.skinAtts).some(a => a.image === n));
  if ((used.length || ovr.length) && !confirm(used.length + ' slot(s) and ' + ovr.length + ' skin override(s) use "' + n + '" and will be removed. Continue?')) return;
  ovr.forEach(s => { for (const [k, a] of Object.entries(s.skinAtts)) if (a.image === n) delete s.skinAtts[k]; });
  S.slots = S.slots.filter(s => !used.includes(s)); if (used.includes(S.selSlot)) S.selSlot = null; delete S.images[n]; S.selImage = null; refreshUI(); commit();
}
let imgSig = '';
function drawImages() {
  const names = Object.keys(S.images), sig = names.map(n => n + S.images[n] + IMGSTORE[S.images[n]].w).join('|') + '#' + S.selImage;
  $('#imgempty').hidden = names.length > 0; if (sig === imgSig) return; imgSig = sig;
  const ul = $('#imglist'); ul.innerHTML = '';
  names.forEach(n => {
    const st = IMGSTORE[S.images[n]], li = document.createElement('li'); if (n === S.selImage) li.className = 'on'; li.draggable = true; li.dataset.img = n;
    li.innerHTML = `<img alt="" src="${st.src}"><span>${esc(n)}</span><em>${st.w}×${st.h}</em>`;
    li.onclick = () => { S.selImage = n; drawImages(); };
    li.ondblclick = () => attachImage(n, S.sel);
    li.ondragstart = e => { e.dataTransfer.setData('text/x-randabones-image', n); e.dataTransfer.effectAllowed = 'copy'; };
    ul.appendChild(li);
  });
}
const SLOTF = [['name', 'Name', 'text'], ['x', 'Position', 'number', 'y'], ['rotation', 'Rotation', 'number'], ['scaleX', 'Scale', 'number', 'scaleY'], ['alpha', 'Alpha', 'number'], ['visible', 'Visible', 'checkbox']];
function buildSlotProps() {
  const sec = document.createElement('div'); sec.id = 'slotsec'; sec.hidden = true;
  let h = '<div class="ph">Slot · Attachment</div><div class="pr"><span>Image</span><div class="w2"><select data-s="image"></select></div></div><div class="pr"><span></span><div class="w2 mut" id="skinhint"></div></div>';
  for (const [k, label, type, k2] of SLOTF) { const i = key => `<input data-s="${key}" type="${type}" ${type === 'number' ? 'step="any"' : ''}>`; h += `<div class="pr"><span>${label}</span>${k2 ? i(k) + i(k2) : `<div class="w2">${i(k)}</div>`}</div>`; }
  h += '<div class="pr"><span>Draw order</span><div class="w2 btns"><button data-o="back" title="Draw earlier (behind the previous slot)">◀</button><button data-o="fwd" title="Draw later (in front of the next slot)">▶</button><button data-o="bottom" title="Send to back">⇤</button><button data-o="top" title="Bring to front">⇥</button></div></div>';
  h += '<div class="pr"><span></span><div class="w2"><button data-o="del">Delete slot</button></div></div>';
  sec.innerHTML = h; $('#props').appendChild(sec);
  sec.addEventListener('input', e => {
    const i = e.target, k = i.dataset.s, sl = S.selSlot; if (!k || !sl || S.mode === 'animate') return;
    if (k === 'name') { const v = i.value.trim(); if (v && !RESERVED.test(v) && !S.slots.some(o => o !== sl && o.name === v)) sl.name = v; drawTree(); return; }
    if (k === 'visible') { sl.visible = i.checked; draw(); return; }
    if (k === 'image') {
      const at = curSkinAtt(sl);
      if (S.skin === 'default') { if (!i.value) sl.att = null; else if (sl.att) sl.att.image = i.value; else sl.att = defaultAtt(sl.bone, i.value); }
      else { sl.skinAtts = sl.skinAtts || {}; if (!i.value) delete sl.skinAtts[S.skin]; else if (at) at.image = i.value; else sl.skinAtts[S.skin] = sl.att ? { ...sl.att, image: i.value } : defaultAtt(sl.bone, i.value); }
      syncSlotProps(); draw(); return;
    }
    const at2 = curSkinAtt(sl); if (!at2) return; const v = parseFloat(i.value); if (isNaN(v)) return; at2[k] = k === 'alpha' ? clamp(v, 0, 1) : v; draw();
  });
  sec.addEventListener('change', e => { if (e.target.dataset.s && S.mode !== 'animate') { syncSlotProps(); commit(); } });
  sec.addEventListener('click', e => {
    const b = e.target.closest('button[data-o]'), sl = S.selSlot; if (!b || !sl || !needSetup('edit slots')) return;
    if (b.dataset.o === 'del') return removeSlot(sl); moveSlot(sl, b.dataset.o); refreshUI(); commit();
  });
}
function syncSlotProps() {
  const sec = $('#slotsec'); if (!sec) return; const sl = S.selSlot; sec.hidden = !sl; if (!sl) return;
  const an = S.mode === 'animate', sel = $('[data-s=image]', sec), sig = S.skin + '|' + Object.keys(S.images).join('|'), at = curSkinAtt(sl);
  if (sel.dataset.sig !== sig) { sel.innerHTML = '<option value="">' + (S.skin === 'default' ? '(none)' : '(use default skin)') + '</option>' + Object.keys(S.images).map(n => `<option>${esc(n)}</option>`).join(''); sel.dataset.sig = sig; }
  sel.value = at ? at.image : ''; sel.disabled = an; $('#skinhint').textContent = S.skin === 'default' ? '' : at ? 'Own attachment in skin "' + S.skin + '"' : 'Skin "' + S.skin + '" shows the default skin\'s attachment — choose an image to override it';
  $$('input[data-s]', sec).forEach(i => {
    const k = i.dataset.s; i.disabled = an || (!at && k !== 'name' && k !== 'visible'); if (document.activeElement === i) return;
    const v = k === 'name' ? sl.name : k === 'visible' ? sl.visible : at ? at[k] : '';
    if (i.type === 'checkbox') i.checked = !!v; else i.value = typeof v === 'number' ? +v.toFixed(3) : (v ?? '');
  });
  $$('button[data-o]', sec).forEach(b => b.disabled = an);
}
const imgIn = document.createElement('input'); imgIn.type = 'file'; imgIn.multiple = true; imgIn.accept = 'image/png,image/jpeg,image/webp,image/gif';
imgIn.onchange = () => { const f = [...imgIn.files]; imgIn.value = ''; addImageFiles(f); };
$('#imp').onclick = () => imgIn.click(); $('#iadd').onclick = attachSelectedImage; $('#irem').onclick = removeImage;
$('#bslot').onclick = newSlot; $('#bimg').onclick = attachSelectedImage;
const ip = $('[data-p=images]'); ip.addEventListener('dragover', e => e.preventDefault());
ip.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer && e.dataTransfer.files ? [...e.dataTransfer.files] : []; if (f.length) addImageFiles(f); });

async function exportPlayer() {
  let rt; try { const r = await fetch('runtime/randabones-runtime.js'); if (!r.ok) throw 0; rt = await r.text(); } catch { return toast('Could not load runtime/randabones-runtime.js — run the editor through its Node server'); }
  const base = (S.fname || 'skeleton').replace(/\.json$/i, ''), data = JSON.stringify(toData(true)).replace(/</g, '\\u003c');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(base)}</title>
<style>html,body{margin:0;height:100%;background:#1a1c20;color:#d9dce1;font:13px system-ui,sans-serif}canvas{display:block;width:100%;height:100%}#ui{position:fixed;left:10px;top:10px;display:flex;gap:6px}#log{position:fixed;left:10px;bottom:8px;margin:0;color:#c9b3f0;font:12px ui-monospace,Menlo,Consolas,monospace}select,button{background:#2d3137;color:inherit;border:1px solid #3d434b;border-radius:4px;padding:4px 8px}</style></head>
<body><canvas id="c"></canvas><div id="ui"><select id="a"></select><select id="s" hidden></select><button id="p">Pause</button></div><pre id="log"></pre>
<script>${rt}</script>
<script>
var DATA = ${data};
var player = Randabones.Player(document.getElementById('c'), DATA);
var sel = document.getElementById('a');
player.animations().forEach(function (n) { var o = document.createElement('option'); o.textContent = n; sel.appendChild(o); });
sel.value = player.skeleton.animation; sel.onchange = function () { player.play(sel.value); };
var ss = document.getElementById('s'); player.skins().forEach(function (n) { var o = document.createElement('option'); o.textContent = n; ss.appendChild(o); });
ss.hidden = ss.options.length < 2; ss.value = player.skeleton.skin; ss.onchange = function () { player.setSkin(ss.value); };
var L = [], logEl = document.getElementById('log'); player.skeleton.onEvent = function (e) { L.unshift(e.name + ' (' + e.int + ', ' + e.float + (e.string ? ', "' + e.string + '"' : '') + ')'); L.length = Math.min(L.length, 4); logEl.textContent = 'events: ' + L.join(' | '); };
document.getElementById('p').onclick = function () { player.paused = !player.paused; this.textContent = player.paused ? 'Play' : 'Pause'; };
</script></body></html>`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = base + '.player.html'; a.click(); URL.revokeObjectURL(a.href); toast(base + '.player.html downloaded');
}

function sels() {
  if (!S.sel) return []; if (S.mp !== S.sel) { S.msel = new Set([S.sel]); S.mp = S.sel; }
  S.msel.forEach(b => { if (!S.bones.includes(b)) S.msel.delete(b); }); S.msel.add(S.sel); return [...S.msel];
}
function tops() { const set = new Set(sels()); return [...set].filter(b => { for (let p = b.parent; p; p = p.parent) if (set.has(p)) return false; return true; }); } 
function selectOnly(b) { S.sel = b; S.msel = new Set(b ? [b] : []); S.mp = b; S.selIk = null; }
function toggleSel(b) {
  const cur = sels();
  if (cur.includes(b)) { S.msel.delete(b); if (S.sel === b) { const rest = [...S.msel]; S.sel = rest[rest.length - 1] || null; } } else { S.msel.add(b); S.sel = b; }
  S.mp = S.sel; if (!S.sel) S.msel = new Set();
}
function rangeSel(b) { const i = S.bones.indexOf(S.sel), j = S.bones.indexOf(b); if (i < 0 || j < 0) return selectOnly(b); const set = new Set(sels()); S.bones.slice(Math.min(i, j), Math.max(i, j) + 1).forEach(x => set.add(x)); S.msel = set; S.sel = b; S.mp = b; }
function selectAll() { if (!S.bones.length) return; S.msel = new Set(S.bones); S.sel = S.sel || S.bones[0]; S.mp = S.sel; S.selSlot = null; refreshUI(); toast(S.bones.length + ' bones selected'); }
const snapP = () => Math.max(1, +$('#snapp').value || 10), snapA = () => Math.max(1, +$('#snapa').value || 15);
const sp = v => S.snap ? Math.round(v / snapP()) * snapP() : v, rr = v => S.snap ? Math.round(v * 1000) / 1000 : r1(v);
function toggleSnap() { S.snap = !S.snap; $('#snap').classList.toggle('on', S.snap); toast('Snap ' + (S.snap ? 'on — ' + snapP() + ' units / ' + snapA() + '°' : 'off')); }
$('#snap').onclick = toggleSnap;
function uniqBone(base) { const b0 = base.replace(/\d+$/, '') || 'bone'; let i = 2, n = b0 + i; while (S.bones.some(x => x.name === n)) n = b0 + (++i); return n; }

function duplicateBones() {
  if (!needSetup('duplicate bones')) return; const src = tops().filter(b => b.parent);
  if (!src.length) return toast(sels().length ? 'The root bone cannot be duplicated' : 'Select a bone first');
  const map = new Map(), clones = [];
  for (const top of src) clones.push((function copy(b, par) {
    const n = mk(uniqBone(b.name), par, b.x, b.y, b.rotation, b.length); ['scaleX', 'scaleY', 'shearX', 'shearY', 'inheritRotation', 'inheritScale', 'color'].forEach(k => n[k] = b[k]); POSE.forEach(k => n.c[k] = n[k]);
    map.set(b, n); kids(b).forEach(c => { if (!map.has(c)) copy(c, n); }); return n;
  })(top, top.parent));
  const made = new Set(map.values());
  src.forEach((top, i) => { const orig = S.bones.filter(x => x.parent === top.parent && !made.has(x)); rebuildOrder(top.parent, clones[i], orig[orig.indexOf(top) + 1] || null); });
  for (const [o, n] of map) for (const sl of S.slots.filter(q => q.bone === o)) S.slots.splice(S.slots.indexOf(sl) + 1, 0, { name: uniqSlot(sl.name), bone: n, visible: sl.visible, att: sl.att ? { ...sl.att } : null, skinAtts: sl.skinAtts ? JSON.parse(JSON.stringify(sl.skinAtts)) : {} });
  for (const a of Object.values(S.anims)) for (const [o, n] of map) if (a.tracks[o.name]) a.tracks[n.name] = JSON.parse(JSON.stringify(a.tracks[o.name]));
  S.msel = new Set(clones); S.sel = clones[clones.length - 1]; S.mp = S.sel; S.selSlot = null; refresh(); commit(); toast('Duplicated ' + map.size + ' bone(s)');
}
function resetPose() {
  if (S.mode !== 'animate') return toast('Reset pose works in Animate mode — Setup mode always shows the setup pose');
  const bs = S.sel ? sels() : S.bones; bs.forEach(b => POSE.forEach(k => b.c[k] = b[k])); S.iks.forEach(k => { k.c = { mix: k.mix, bend: k.bend }; }); refreshUI(); toast('Reset ' + bs.length + ' bone(s) to the setup pose (not keyed)');
}

function setSetupPose() {
  if (S.mode !== 'animate') return toast('Switch to Animate mode — the pose you see becomes the new setup pose');
  const bs = S.sel ? sels() : S.bones, rd = v => Math.round(v * 10000) / 10000;
  for (const b of bs) {
    const o = {}; POSE.forEach(k => o[k] = b[k]); const n = { ...b.c };
    for (const a of Object.values(S.anims)) {
      const tr = a.tracks[b.name]; if (!tr) continue;
      (tr.rotate || []).forEach(k => k.v = rd(k.v - (n.rotation - o.rotation)));
      (tr.translate || []).forEach(k => { k.x = rd(k.x - (n.x - o.x)); k.y = rd(k.y - (n.y - o.y)); });
      (tr.scale || []).forEach(k => { if (o.scaleX && n.scaleX) k.x = rd(k.x * o.scaleX / n.scaleX); if (o.scaleY && n.scaleY) k.y = rd(k.y * o.scaleY / n.scaleY); });
      (tr.shear || []).forEach(k => { k.x = rd(k.x - (n.shearX - o.shearX)); k.y = rd(k.y - (n.shearY - o.shearY)); });
    }
    POSE.forEach(k => b[k] = n[k]);
  }
  syncPose(); refreshUI(); commit(); toast('Setup pose updated for ' + bs.length + ' bone(s); keys adjusted so the animations look the same');
}

const uniqName = (list, base) => { let n = base, i = 1; while (list.includes(n)) n = base + (++i); return n; };
function askText(msg, dflt, taken) { const n = (prompt(msg, dflt) || '').trim(); if (!n) return null; if (RESERVED.test(n) || n.length > 60) { toast('Invalid name'); return null; } if (taken.includes(n)) { toast('"' + n + '" already exists'); return null; } return n; }
function setSkin(n) { if (!S.skins.includes(n)) return; S.skin = n; refreshUI(); commit(); }
function newSkin() { if (!needSetup('create skins')) return; const n = askText('New skin name:', uniqName(S.skins, 'skin'), S.skins); if (!n) return; S.skins.push(n); S.skin = n; refreshUI(); commit(); toast('Skin "' + n + '" created — it shows the default skin until you override images'); }
function dupSkin() { 
  if (!needSetup('duplicate skins')) return; const n = askText('Duplicate "' + S.skin + '" as:', uniqName(S.skins, S.skin + '_copy'), S.skins); if (!n) return;
  for (const sl of S.slots) { const at = curSkinAtt(sl); if (at) { sl.skinAtts = sl.skinAtts || {}; sl.skinAtts[n] = { ...at }; } }
  S.skins.push(n); S.skin = n; refreshUI(); commit();
}
function renSkin() {
  if (S.skin === 'default') return toast('The default skin cannot be renamed'); if (!needSetup('rename skins')) return; const n = askText('Rename "' + S.skin + '" to:', S.skin, S.skins); if (!n) return;
  for (const sl of S.slots) if (sl.skinAtts && sl.skinAtts[S.skin]) { sl.skinAtts[n] = sl.skinAtts[S.skin]; delete sl.skinAtts[S.skin]; }
  S.skins[S.skins.indexOf(S.skin)] = n; S.skin = n; refreshUI(); commit();
}
function delSkin() {
  if (S.skin === 'default') return toast('The default skin cannot be deleted'); if (!needSetup('delete skins') || !confirm('Delete skin "' + S.skin + '"?')) return;
  for (const sl of S.slots) if (sl.skinAtts) delete sl.skinAtts[S.skin]; S.skins = S.skins.filter(x => x !== S.skin); S.skin = 'default'; refreshUI(); commit();
}
function drawSkins() {
  const ul = $('#skinlist'); ul.innerHTML = '';
  for (const n of S.skins) { const cnt = n === 'default' ? S.slots.filter(s => s.att).length : S.slots.filter(s => s.skinAtts && s.skinAtts[n]).length, li = document.createElement('li'); li.dataset.skin = n; if (n === S.skin) li.className = 'on'; li.innerHTML = `<span>${esc(n)}</span><em>${cnt} attachment${cnt === 1 ? '' : 's'}</em>`; li.onclick = () => n !== S.skin && setSkin(n); ul.appendChild(li); }
  const sel = $('#skinsel'); sel.innerHTML = ''; for (const n of S.skins) { const o = document.createElement('option'); o.textContent = n; sel.appendChild(o); } sel.value = S.skin;
}
$('#snew').onclick = newSkin; $('#sdup').onclick = dupSkin; $('#sren').onclick = renSkin; $('#sdel').onclick = delSkin; $('#skinsel').onchange = e => setSkin(e.target.value);

const evKeys = ev => { const tr = curAnim().tracks['ev:' + ev.name]; return tr && tr.ev ? tr.ev : []; };
function selEventKey() { 
  if (S.ksel.size !== 1) return null; const k = [...S.ksel][0];
  for (const [bn, tr] of Object.entries(curAnim().tracks)) if (bn.startsWith('ev:') && tr.ev && tr.ev.includes(k)) return { ev: S.events.find(e => 'ev:' + e.name === bn), key: k };
  return null;
}
function newEvent() { if (!needSetup('create events')) return; const n = askText('New event name:', uniqName(S.events.map(e => e.name), 'event'), S.events.map(e => e.name)); if (!n) return; const e = { name: n, int: 0, float: 0, string: '' }; S.events.push(e); S.selEvent = e; setRTab('events'); refreshUI(); commit(); }
function renEvent() {
  const e = S.selEvent; if (!e) return toast('Select an event first'); if (!needSetup('rename events')) return; const n = askText('Rename "' + e.name + '" to:', e.name, S.events.map(x => x.name)); if (!n) return;
  for (const a of Object.values(S.anims)) if (a.tracks['ev:' + e.name]) { a.tracks['ev:' + n] = a.tracks['ev:' + e.name]; delete a.tracks['ev:' + e.name]; } e.name = n; refreshUI(); commit();
}
function delEvent() {
  const e = S.selEvent; if (!e) return toast('Select an event first'); if (!needSetup('delete events') || !confirm('Delete event "' + e.name + '" and its keys?')) return;
  S.events = S.events.filter(x => x !== e); for (const a of Object.values(S.anims)) delete a.tracks['ev:' + e.name]; S.selEvent = null; refreshUI(); commit();
}
function toggleEventKey() {
  const e = S.selEvent; if (!e) return toast('Select an event first'); if (!needAnimate()) return; const a = curAnim(), f = Math.round(S.t), tr = a.tracks['ev:' + e.name] || (a.tracks['ev:' + e.name] = {}), arr = tr.ev || (tr.ev = []);
  if (arr.some(k => k.t === f)) tr.ev = arr.filter(k => k.t !== f); else { arr.push({ t: f, curve: 'linear' }); arr.sort((p, q) => p.t - q.t); } afterKeyEdit();
}

function fireEvents(prev, now, wrapped) {
  const out = [], a = curAnim();
  for (const [bn, tr] of Object.entries(a.tracks)) { if (!bn.startsWith('ev:') || !tr.ev) continue; const def = S.events.find(e => 'ev:' + e.name === bn); if (!def) continue;
    for (const k of tr.ev) if (wrapped ? (k.t > prev || k.t <= now) : (k.t > prev && k.t <= now)) out.push({ name: def.name, time: k.t, int: k.int !== undefined ? k.int : def.int, float: k.float !== undefined ? k.float : def.float, string: k.string !== undefined ? k.string : def.string }); }
  out.sort((p, q) => (wrapped ? (p.time > prev ? 0 : 1) - (q.time > prev ? 0 : 1) : 0) || p.time - q.time || (p.name < q.name ? -1 : p.name > q.name ? 1 : 0));
  out.forEach(ev => S.evlog.unshift('f' + ev.time + ' · ' + ev.name + ' (int ' + ev.int + ', float ' + ev.float + (ev.string ? ', "' + ev.string + '"' : '') + ')')); S.evlog.length = Math.min(S.evlog.length, 40);
  if (out.length) drawEventLog(); return out;
}
function drawEventLog() { const ul = $('#evlog'); if (!ul) return; ul.innerHTML = S.evlog.map(l => `<li>${esc(l)}</li>`).join(''); }
function drawEvents() {
  const ul = $('#evlist'); ul.innerHTML = ''; $('#evempty').hidden = S.events.length > 0;
  for (const e of S.events) { const li = document.createElement('li'); li.dataset.event = e.name; if (e === S.selEvent) li.className = 'on'; li.innerHTML = `<span>${esc(e.name)}</span><em>${e.int}, ${e.float}${e.string ? ', "' + esc(e.string) + '"' : ''}</em>`; li.onclick = () => { S.selEvent = e; refreshUI(); }; ul.appendChild(li); }
  const e = S.selEvent, form = $('#evform'); form.hidden = !e;
  if (e) { const set = (id, v) => { const i = $(id); if (document.activeElement !== i) i.value = v; i.disabled = S.mode === 'animate'; }; set('#evint', e.int); set('#evfloat', e.float); set('#evstr', e.string); }
  const sk = selEventKey(), kf = $('#evkeyform'); kf.hidden = !sk;
  if (sk) { const set = (id, v, d) => { const i = $(id); if (document.activeElement !== i) i.value = v === undefined ? '' : v; i.placeholder = 'default: ' + d; }; set('#evkint', sk.key.int, sk.ev.int); set('#evkfloat', sk.key.float, sk.ev.float); set('#evkstr', sk.key.string, sk.ev.string); $('#evkname').textContent = sk.ev.name + ' @ frame ' + sk.key.t; }
  const has = e && evKeys(e).some(k => k.t === Math.round(S.t)); $('#evkey').classList.toggle('on', !!has);
}
$('#evnew').onclick = newEvent; $('#evren').onclick = renEvent; $('#evdel').onclick = delEvent; $('#evkey').onclick = toggleEventKey; $('#evclr').onclick = () => { S.evlog = []; drawEventLog(); };
[['#evint', 'int', v => Math.round(parseFloat(v)) || 0], ['#evfloat', 'float', v => parseFloat(v) || 0], ['#evstr', 'string', v => v.slice(0, 200)]].forEach(([id, f, cv]) => {
  $(id).addEventListener('input', e => { if (S.selEvent && S.mode !== 'animate') { S.selEvent[f] = cv(e.target.value); } }); $(id).addEventListener('change', () => { drawEvents(); commit(); });
});
[['#evkint', 'int', v => Math.round(parseFloat(v))], ['#evkfloat', 'float', v => parseFloat(v)], ['#evkstr', 'string', v => v.slice(0, 200)]].forEach(([id, f, cv]) => {
  $(id).addEventListener('input', e => { const sk = selEventKey(); if (!sk || S.mode !== 'animate') return; const v = e.target.value; if (v === '') delete sk.key[f]; else { const x = cv(v); if (x === undefined || (typeof x === 'number' && isNaN(x))) return; sk.key[f] = x; } });
  $(id).addEventListener('change', () => { drawEvents(); commit(); });
});

const uniqIk = base => { let n = base, i = 1; while (S.iks.some(k => k.name === n)) n = base + (++i); return n; };
const ikTargets = k => S.bones.filter(b => !k.bones.some(c => isUnder(b, c)));
function selectIk(k) { S.selSlot = null; selectOnly(null); S.selIk = k; refreshUI(); }
function startIk() { 
  if (!needSetup('create IK constraints')) return; if (S.ikPick) { S.ikPick = null; setTool(S.tool); return toast('IK constraint cancelled'); }
  let bs = sels(); if (bs.length < 1 || bs.length > 2) return toast('Select 1 or 2 bones to constrain first (a bone and its parent for a two-bone chain)');
  if (bs.length === 2) { if (bs[0].parent === bs[1]) bs = [bs[1], bs[0]]; else if (bs[1].parent !== bs[0]) return toast('Two constrained bones must be directly connected (parent and child)'); }
  S.ikPick = { bones: bs }; $('#hint').textContent = 'IK: click the target bone — or empty space to create one (Esc cancels)'; toast('Click the target bone, or empty space to create a new one');
}
function finishIk(target, x, y) {
  const bs = S.ikPick.bones; S.ikPick = null; setTool(S.tool);
  if (!target) { const root = S.bones[0], w = world(root), [lx, ly] = inv(w, x - w.x, y - w.y); let nm = 'ik_target', i = 1; while (S.bones.some(b => b.name === nm)) nm = 'ik_target' + (++i); target = mk(nm, root, rr(lx), rr(ly), 0, 40); }
  if (bs.some(b => isUnder(target, b))) return toast('The target cannot be a constrained bone or one of its children');
  const k = { name: uniqIk('ik'), bones: bs, target, mix: 1, bend: 1, stretch: false, compress: false, uniform: false, c: { mix: 1, bend: 1 } }; S.iks.push(k);
  if (bs.length === 2) { 
    const err = bend => { k.bend = k.c.bend = bend; applyIK(); return bs.reduce((e, b) => e + (b.i ? Math.abs(wrap(b.i.rotation - b.c.rotation)) : 0), 0); };
    const e1 = err(1), e2 = err(-1); k.bend = k.c.bend = e1 <= e2 ? 1 : -1;
  }
  S.selSlot = null; selectOnly(null); S.selIk = k; refresh(); commit(); toast('IK constraint "' + k.name + '" created — move the target bone');
}
function ikEdit(k, f, v) { k.c[f] = v; if (S.mode !== 'animate') k[f] = v; }
function setIkKey(k, f) {
  const a = curAnim(), tr = a.tracks['ik:' + k.name] || (a.tracks['ik:' + k.name] = {}), arr = tr.ik || (tr.ik = []), val = { mix: Math.round(k.c.mix * 10000) / 10000, bend: k.c.bend }, e = arr.find(q => q.t === f);
  if (e) Object.assign(e, val); else { arr.push({ t: f, ...val, curve: 'linear' }); arr.sort((p, q) => p.t - q.t); }
}
function toggleIkKey() {
  if (!needAnimate()) return; const k = S.selIk; if (!k) return; const f = Math.round(S.t), tr = curAnim().tracks['ik:' + k.name];
  if (tr && tr.ik && tr.ik.some(q => q.t === f)) tr.ik = tr.ik.filter(q => q.t !== f); else setIkKey(k, f); afterKeyEdit();
}
function buildIkProps() {
  const sec = document.createElement('div'); sec.id = 'iksec'; sec.hidden = true;
  const chk = (k, l) => `<div class="pr"><span>${l}</span><div class="w2"><input data-i="${k}" type="checkbox"></div></div>`;
  sec.innerHTML = '<div class="ph">IK constraint</div><div class="pr"><span>Name</span><div class="w2"><input data-i="name" type="text"></div></div>'
    + '<div class="pr"><span>Target</span><div class="w2"><select data-i="target"></select></div></div><div class="pr"><span>Bones</span><div class="w2 mut" id="ikbones"></div></div>'
    + '<div class="pr"><span>Mix</span><input data-i="mix" type="number" step="0.05" min="0" max="1"><span></span><button class="kb" id="ikkey" title="Set / remove the IK key (mix + bend) at the current frame">◆</button></div>'
    + '<div class="pr"><span>Bend</span><div class="w2"><select data-i="bend"><option value="1">Positive</option><option value="-1">Negative</option></select></div></div>'
    + chk('stretch', 'Stretch') + chk('compress', 'Compress') + chk('uniform', 'Uniform') + '<div class="pr"><span></span><div class="w2"><button data-ikdel>Delete constraint</button></div></div>';
  $('#props').appendChild(sec);
  sec.addEventListener('input', e => {
    const i = e.target, f = i.dataset.i, k = S.selIk; if (!f || !k) return;
    if (f === 'mix') { const v = parseFloat(i.value); if (!isNaN(v)) ikEdit(k, 'mix', clamp(v, 0, 1)); }
    else if (f === 'bend') ikEdit(k, 'bend', +i.value < 0 ? -1 : 1);
    else if (S.mode === 'animate') return;
    else if (f === 'name') { const v = i.value.trim(); if (v && !RESERVED.test(v) && !S.iks.some(o => o !== k && o.name === v)) { for (const a of Object.values(S.anims)) if (a.tracks['ik:' + k.name]) { a.tracks['ik:' + v] = a.tracks['ik:' + k.name]; delete a.tracks['ik:' + k.name]; } k.name = v; } drawTree(); }
    else if (f === 'target') { const t = S.bones.find(b => b.name === i.value); if (t && ikTargets(k).includes(t)) k.target = t; }
    else k[f] = i.checked;
    syncIkProps(); draw();
  });
  sec.addEventListener('change', e => {
    const f = e.target.dataset.i, k = S.selIk; if (!f || !k) return;
    if (S.mode === 'animate' && S.autoKey && (f === 'mix' || f === 'bend')) { setIkKey(k, Math.round(S.t)); cleanTracks(); drawTimeline(); }
    syncIkProps(); drawTree(); commit();
  });
  sec.addEventListener('click', e => {
    if (e.target.closest('#ikkey')) return toggleIkKey();
    if (e.target.closest('[data-ikdel]') && S.selIk && needSetup('delete IK constraints')) { const k = S.selIk; S.iks = S.iks.filter(x => x !== k); for (const a of Object.values(S.anims)) delete a.tracks['ik:' + k.name]; S.selIk = null; refresh(); commit(); }
  });
}
function syncIkProps() {
  const sec = $('#iksec'); if (!sec) return; const k = S.selIk; sec.hidden = !k; if (!k) return;
  const an = S.mode === 'animate', a = curAnim(), tr = a && a.tracks['ik:' + k.name], ref = an ? (tr && tr.ik ? sampIk(tr.ik, S.t, k) : k) : null, f = Math.round(S.t);
  const tsel = $('[data-i=target]', sec), opts = ikTargets(k), sig = opts.map(b => b.name).join('|'); if (tsel.dataset.sig !== sig) { tsel.innerHTML = opts.map(b => `<option>${esc(b.name)}</option>`).join(''); tsel.dataset.sig = sig; }
  tsel.value = k.target.name; $('#ikbones', sec).textContent = k.bones.map(b => b.name).join(' → ');
  $$('[data-i]', sec).forEach(i => {
    const fld = i.dataset.i, keyed = fld === 'mix' || fld === 'bend'; i.disabled = an && !keyed;
    i.classList.toggle('dirty', !!(ref && keyed && (fld === 'mix' ? Math.abs(k.c.mix - ref.mix) > 1e-6 : k.c.bend !== ref.bend)));
    if (document.activeElement === i) return; const v = fld === 'name' ? k.name : fld === 'target' ? k.target.name : fld === 'mix' ? k.c.mix : fld === 'bend' ? String(k.c.bend) : k[fld];
    if (i.type === 'checkbox') i.checked = !!v; else if (fld !== 'target') i.value = typeof v === 'number' ? +v.toFixed(3) : v;
  });
  $('#ikkey', sec).classList.toggle('on', !!(an && tr && tr.ik && tr.ik.some(q => q.t === f)));
}
$('#bik').onclick = () => startIk();

const isUnder = (x, anc) => { for (let p = x; p; p = p.parent) if (p === anc) return true; return false; };
const canReparent = (b, p) => !!b.parent && !!p && !isUnder(p, b); 
function rebuildOrder(np, b, before) { 
  const kidsOf = new Map();
  for (const x of S.bones) { if (x === b) continue; if (!kidsOf.has(x.parent)) kidsOf.set(x.parent, []); kidsOf.get(x.parent).push(x); }
  const sib = kidsOf.get(np) || []; kidsOf.set(np, sib); const i = before ? sib.indexOf(before) : -1; if (i >= 0) sib.splice(i, 0, b); else sib.push(b);
  const out = []; (function walk(x) { out.push(x); (kidsOf.get(x) || []).forEach(walk); })(S.bones.find(x => !x.parent)); S.bones = out;
}

function reparent(b, np, before, keepWorld) {
  if (!needSetup('re-parent bones')) return false;
  if (!canReparent(b, np)) { toast(!b.parent ? 'The root bone cannot be re-parented' : 'A bone cannot become a child of itself or of its own children'); return false; }
  const same = b.parent === np, wb = world(b), hadKeys = Object.values(S.anims).some(a => a.tracks[b.name]); let approx = false;
  b.parent = np;
  if (!same && keepWorld) {
    const P = world(np), r5 = v => Math.round(v * 1e5) / 1e5, [lx, ly] = inv(P, wb.x - P.x, wb.y - P.y);
    const onlyT = b.inheritRotation === false && b.inheritScale === false;
    const [la, lc] = onlyT ? [wb.a, wb.c] : inv(P, wb.a, wb.c), [lb, ld] = onlyT ? [wb.b, wb.d] : inv(P, wb.b, wb.d);
    const gx = b.scaleX < 0 ? -1 : 1, gy = b.scaleY < 0 ? -1 : 1, ax = deg(Math.atan2(lc * gx, la * gx)), ay = deg(Math.atan2(ld * gy, lb * gy)), rot = ax - b.shearX;
    b.x = r5(lx); b.y = r5(ly); b.rotation = r5(wrap(rot)); b.scaleX = r5(gx * Math.hypot(la, lc)); b.scaleY = r5(gy * Math.hypot(lb, ld)); b.shearY = r5(wrap(ay - rot - 90));
    POSE.forEach(k => b.c[k] = b[k]);
    const wa = world(b); approx = ['a', 'b', 'c', 'd', 'x', 'y'].some(k => Math.abs(wa[k] - wb[k]) > 1e-3);
  }
  rebuildOrder(np, b, before); S.sel = b; S.selSlot = null; refresh(); commit();
  const notes = []; if (approx) notes.push('position kept, but rotation/scale are approximate because of the Inherit options');
  if (hadKeys && !same) notes.push('keys on "' + b.name + '" are relative to its parent — review the animations');
  toast(same ? 'Bone moved' : 'Re-parented under "' + np.name + '"' + (keepWorld ? '' : ' (local values kept)') + (notes.length ? ' — ' + notes.join('; ') : '')); return true;
}
function syncParentSel() {
  const sel = $('#parentsel'); if (!sel) return; const b = S.sel;
  const opts = b && b.parent ? S.bones.filter(p => p === b.parent || canReparent(b, p)) : [], sig = (b ? b.name : '') + '|' + opts.map(p => p.name).join('|');
  if (sel.dataset.sig !== sig) { sel.innerHTML = b && !b.parent ? '<option value="">(root)</option>' : opts.map(p => `<option>${esc(p.name)}</option>`).join(''); sel.dataset.sig = sig; }
  sel.value = b && b.parent ? b.parent.name : ''; sel.disabled = !b || !b.parent || S.mode === 'animate';
}
let dragBone = null;
const treeEl = $('#tree'), clearMarks = () => $$('#tree .ti').forEach(r => r.classList.remove('drop-into', 'drop-before', 'drop-after'));
function dropInfo(e) {
  const row = e.target.closest && e.target.closest('.ti[data-bone]'); if (!row || !dragBone) return null;
  const t = S.bones.find(x => x.name === row.dataset.bone); if (!t) return null;
  const rc = row.getBoundingClientRect(), f = (e.clientY - rc.top) / (rc.height || 1); let zone = f < .28 ? 'before' : f > .72 ? 'after' : 'into';
  if (!t.parent) zone = 'into'; 
  const np = zone === 'into' ? t : t.parent;
  if (!canReparent(dragBone, np) || (zone !== 'into' && t === dragBone)) return null;
  let before = null; if (zone === 'before') before = t; else if (zone === 'after') { const sib = kids(np).filter(x => x !== dragBone); before = sib[sib.indexOf(t) + 1] || null; }
  return { row, zone, np, before };
}
treeEl.addEventListener('dragstart', e => {
  const row = e.target.closest && e.target.closest('.ti[data-bone]'), b = row && S.bones.find(x => x.name === row.dataset.bone);
  if (!b || !b.parent || S.mode === 'animate') { e.preventDefault(); if (b && b.parent) toast('Switch to Setup mode to re-parent bones'); return; }
  dragBone = b; row.classList.add('dragging'); if (e.dataTransfer) { e.dataTransfer.setData('text/x-randabones-bone', b.name); e.dataTransfer.effectAllowed = 'move'; }
});
treeEl.addEventListener('dragover', e => { clearMarks(); const d = dropInfo(e); if (!d) return; e.preventDefault(); d.row.classList.add('drop-' + d.zone); if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'; });
treeEl.addEventListener('dragleave', e => { if (!treeEl.contains(e.relatedTarget)) clearMarks(); });
treeEl.addEventListener('drop', e => { const d = dropInfo(e), b = dragBone; clearMarks(); dragBone = null; if (!d) return; e.preventDefault(); reparent(b, d.np, d.before, !e.shiftKey); });
treeEl.addEventListener('dragend', () => { clearMarks(); $$('#tree .dragging').forEach(r => r.classList.remove('dragging')); dragBone = null; });

const GCH = [['rotate', 'v', 'Rot', '#e5484d'], ['translate', 'x', 'Tx', '#e6b23e'], ['translate', 'y', 'Ty', '#f0d27a'], ['scale', 'x', 'Sx', '#46b86a'], ['scale', 'y', 'Sy', '#8ee0a4'], ['shear', 'x', 'Hx', '#4cc9f0'], ['shear', 'y', 'Hy', '#9ad9f5']];
const G = { on: false, vis: {}, x0: 44, manual: false, ymin: -1, ymax: 1, drag: null, w: 800, h: 200, pts: [] }; GCH.forEach(([ch, c]) => { G.vis[ch + '.' + c] = true; });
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
$('#vdope').onclick = () => setView('dope'); $('#vgraph').onclick = () => setView('graph');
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
  e.preventDefault(); if (e.shiftKey) { G.x0 -= e.deltaY; drawGraph(); return; }
  const r = gcv.getBoundingClientRect(), v = gv(e.clientY - r.top), f = e.deltaY < 0 ? .85 : 1 / .85; G.ymin = v - (v - G.ymin) * f; G.ymax = v + (G.ymax - v) * f; G.manual = true; drawGraph();
}, { passive: false });
gcv.addEventListener('dblclick', e => { const r = gcv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; if (!G.pts.some(p => Math.hypot(p.x - px, p.y - py) <= 7)) { G.manual = false; G.x0 = 44; drawGraph(); } });
gcv.addEventListener('contextmenu', e => e.preventDefault());
new ResizeObserver(() => drawGraph()).observe($('#graphwrap'));

function setTool(t) { S.tool = t; $$('#tools button').forEach(b => b.classList.toggle('on', b.dataset.tool === t)); cv.style.cursor = { pan: 'grab', create: 'crosshair' }[t] || 'default'; $('#hint').textContent = { create: 'Click and drag to create a bone (parent: selected bone)', translate: 'Drag the selected bone to move it', rotate: 'Drag to rotate the selected bone', scale: 'Drag a bone to scale it · Shift = X only · Alt = Y only', shear: 'Drag a bone to shear its X axis · Shift = Y axis', pan: 'Drag to pan the canvas' }[t] || ''; }
$$('#tools button').forEach(b => b.onclick = () => setTool(b.dataset.tool));
$$('[data-todo]').forEach(b => b.onclick = () => todo(b.dataset.todo));
$$('[data-show]').forEach(b => b.onclick = () => { const k = b.dataset.show; S.show[k] = !S.show[k]; b.classList.toggle('on', S.show[k]); draw(); });
$$('#modes button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
function setRTab(n) { $$('#rtabs button,#rrail [data-p]').forEach(x => x.classList.toggle('on', x.dataset.p === n)); $$('.rpane').forEach(p => p.classList.toggle('on', p.dataset.p === n)); }
$$('#rtabs button').forEach(b => b.onclick = () => { setRTab(b.dataset.p); L.rtab = b.dataset.p; store.set(LK, L); });

const MENUS = {
  File: [['New skeleton', '', newSkeleton], ['Open…', 'Ctrl+O', () => openFile()], ['Save JSON', 'Ctrl+S', saveJson], ['Import images…', '', () => imgIn.click()], ['Import data…'], ['Export player (HTML)…', 'Ctrl+E', exportPlayer], ['Pack texture…']],
  Edit: [['Undo', 'Ctrl+Z', () => undo()], ['Redo', 'Ctrl+Y', () => redo()], ['Delete bone / slot / keys', 'Del', () => delSel()], ['Copy keys', 'Ctrl+C', () => copyKeys()], ['Paste keys', 'Ctrl+V', () => pasteKeys()], ['Duplicate', 'Ctrl+D', () => duplicateBones()], ['Select all bones', 'Ctrl+A', () => selectAll()], ['Reset pose (Animate)', '', () => resetPose()], ['Preferences…']],
  Create: [['Bone', 'B', () => setTool('create')], ['Slot', '', newSlot], ['Region attachment (selected image)', '', attachSelectedImage], ['Mesh'], ['IK constraint', '', () => startIk()], ['Transform constraint'], ['Path constraint']],
  Animate: [['New animation', '', newAnim], ['Duplicate animation', '', dupAnim], ['Rename animation', '', renAnim], ['Delete animation', '', delAnim], ['Set key', 'K', setKey], ['Set setup pose from current', '', () => setSetupPose()], ['Auto key', '', toggleAuto], ['Loop', '', toggleLoop], ['Set speed…']],
  View: [['Frame all', 'Home', frameAll], ['Reset view (100%)', '', resetView], ['Zoom in', '', () => zoomBy(1.25)], ['Zoom out', '', () => zoomBy(.8)], ['Left column (Tree, Properties)', '', () => tog('lc'), () => !L.lc], ['Right column', '', () => tog('rc'), () => !L.rc], ['Timeline', '', () => tog('tc'), () => !L.tc], ['Focus mode', 'F', () => toggleFocus(), () => L.lc && L.rc && L.tc], ['Snap to grid', 'G', () => toggleSnap(), () => S.snap]],
  Window: [['Save layout profile…', '', saveProfile], ['Reset layout', '', () => { profile = 'Default'; store.set(PK2, profile); focusPrev = null; applyLayout(DEF); fillProfiles(); }], ['Show atlas'], ['Graph editor']],
  Help: [['Keyboard shortcuts'], ['About Randabones']]
};
const mw = $('#menus');
for (const [name, items] of Object.entries(MENUS)) {
  const m = document.createElement('div'); m.className = 'mn'; m.innerHTML = `<button>${name}</button><div class="dd"></div>`;
  items.forEach(([l, k, fn, ck]) => { const d = document.createElement('div'); if (!fn) d.className = 'stub'; d.innerHTML = `${ck ? '<span class="ck"></span>' : ''}${l}<em>${k || ''}</em>`; if (ck) d._ck = ck; d.onclick = () => { m.classList.remove('open'); fn ? fn() : todo(l); }; $('.dd', m).appendChild(d); });
  m.firstChild.onclick = e => { e.stopPropagation(); closeCtx(); const o = m.classList.contains('open'); $$('.mn').forEach(x => x.classList.remove('open')); if (!o) { $$('.dd div', m).forEach(d => { if (d._ck) d.firstChild.textContent = d._ck() ? '✓' : ''; }); m.classList.add('open'); } };
  m.firstChild.onmouseenter = () => { if ($('.mn.open') && !m.classList.contains('open')) m.firstChild.click(); };
  mw.appendChild(m);
}
document.addEventListener('click', () => $$('.mn').forEach(x => x.classList.remove('open')));

addEventListener('keydown', e => {
  const inField = /INPUT|SELECT|TEXTAREA/.test(e.target.tagName);
  if (e.ctrlKey || e.metaKey) {
    const c = e.key.toLowerCase();
    if (c === 's') { e.preventDefault(); saveJson(); }
    else if (c === 'e') { e.preventDefault(); exportPlayer(); }
    else if (!inField && c === 'd') { e.preventDefault(); duplicateBones(); }
    else if (!inField && c === 'a') { e.preventDefault(); selectAll(); }
    else if (c === 'o') { e.preventDefault(); openFile(); }
    else if (!inField && c === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (!inField && c === 'y') { e.preventDefault(); redo(); }
    else if (!inField && c === 'c') { e.preventDefault(); copyKeys(); }
    else if (!inField && c === 'v') { e.preventDefault(); pasteKeys(); }
    return;
  }
  if (inField) return;
  const k = e.key.toLowerCase();
  if (k === ' ') { e.preventDefault(); togglePlay(); }
  else if (k === 'v') setTool('select'); else if (k === 'h') setTool('pan'); else if (k === 'b') setTool('create');
  else if (k === 't') setTool('translate'); else if (k === 'r') setTool('rotate'); else if (k === 's') setTool('scale'); else if (k === 'd') setTool('shear'); else if (k === 'k') setKey(); else if (k === 'g') toggleSnap(); else if (k === 'f') toggleFocus(); else if (k === 'home') frameAll();
  else if (k === 'escape') { if (S.ikPick) { S.ikPick = null; setTool(S.tool); toast('IK constraint cancelled'); } }
  else if (k === 'delete' || k === 'backspace') delSel();
  else if (k === 'arrowleft') setTime(Math.round(S.t) - 1); else if (k === 'arrowright') setTime(Math.round(S.t) + 1);
});

const AK = 'randabones.autosave', NK = 'randabones.fname', MAXH = 100;
let hist = [], hi = -1, applying = false, saveT = 0, lastSaved = '';
const snap = () => JSON.stringify(toData(false));
const syncTimeInputs = () => { $('#tfps').value = S.fps; $('#tdur').value = S.dur; };
function stamp() { $('#skname').textContent = (S.fname || 'skeleton.json') + (lastSaved ? ' · autosaved ' + lastSaved : ''); }
function updHist() { $('#undo').disabled = hi <= 0; $('#redo').disabled = hi >= hist.length - 1; }
function resetHistory() { hist = [snap()]; hi = 0; updHist(); }
const fullJson = () => JSON.stringify(toData(true));
let autoWarned = false;
function writeAutosave() {
  try { localStorage.setItem(AK, fullJson()); localStorage.setItem(NK, S.fname || 'skeleton.json'); lastSaved = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }); autoWarned = false; stamp(); }
  catch { if (!autoWarned) toast('Autosave failed — the project may be too large for browser storage. Use File > Save JSON.'); autoWarned = true; }
}
function autosave() { clearTimeout(saveT); saveT = setTimeout(writeAutosave, 400); }
function commit() {
  if (applying) return; const str = snap(); if (str === hist[hi]) return;
  hist = hist.slice(0, hi + 1); hist.push(str); if (hist.length > MAXH) hist.shift(); hi = hist.length - 1; updHist(); autosave(str);
}
function restore(str) {
  const keep = S.sel && S.sel.name, keepSlot = S.selSlot && S.selSlot.name, keepMulti = sels().map(b => b.name), keepIk = S.selIk && S.selIk.name; applying = true;
  try { fromData(JSON.parse(str)); } finally { applying = false; }
  S.sel = S.bones.find(b => b.name === keep) || S.bones[0]; S.msel = new Set(keepMulti.map(n => S.bones.find(b => b.name === n)).filter(Boolean)); S.msel.add(S.sel); S.mp = S.sel; S.selSlot = S.slots.find(x => x.name === keepSlot) || null; S.selIk = S.iks.find(x => x.name === keepIk) || null; syncTimeInputs(); setTime(S.t); refresh(); autosave(str);
}
function undo() { if (hi <= 0) return toast('Nothing to undo'); restore(hist[--hi]); updHist(); }
function redo() { if (hi >= hist.length - 1) return toast('Nothing to redo'); restore(hist[++hi]); updHist(); }
$('#undo').onclick = undo; $('#redo').onclick = redo;
const fin = document.createElement('input'); fin.type = 'file'; fin.accept = '.json,application/json';
fin.onchange = () => { const f = fin.files[0]; fin.value = ''; if (f) loadFile(f); };
function openFile() { fin.click(); }
function loadFile(f) {
  if (!/\.json$/i.test(f.name)) return toast('Only .json skeleton files can be opened');
  if (f.size > 5e6) return toast('File is too large (max 5 MB)');
  f.text().then(t => {
    try { fromData(JSON.parse(t)); } catch (e) { return toast('Cannot open ' + f.name + ': ' + e.message); }
    S.fname = f.name; S.sel = S.bones[0]; syncTimeInputs(); setTime(0); refresh(); frameAll(); commit(); stamp(); toast('Opened ' + f.name + ' (Ctrl+Z to undo)');
  }).catch(() => toast('Could not read ' + f.name));
}
const vp = $('#viewport');
vp.addEventListener('dragover', e => e.preventDefault());
vp.addEventListener('drop', e => {
  e.preventDefault(); const dt = e.dataTransfer; if (!dt) return;
  const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, x = wx(px), y = wy(py);
  const name = dt.types && [...dt.types].includes('text/x-randabones-image') ? dt.getData('text/x-randabones-image') : '';
  if (name && S.images[name]) return attachImage(name, pick(px, py) || S.sel || S.bones[0], x, y);
  const files = dt.files ? [...dt.files] : []; if (!files.length) return;
  if (/\.json$/i.test(files[0].name)) return loadFile(files[0]);
  if (S.mode === 'animate') return toast('Switch to Setup mode to import and attach images');
  addImageFiles(files, { bone: pick(px, py) || S.sel || S.bones[0], x, y });
});
addEventListener('pagehide', () => { clearTimeout(saveT); try { localStorage.setItem(AK, fullJson()); localStorage.setItem(NK, S.fname || 'skeleton.json'); } catch { } });
function initSkeleton() {
  let restored = false;
  try { const a = localStorage.getItem(AK); if (a) { fromData(JSON.parse(a)); S.sel = S.bones[0]; S.fname = localStorage.getItem(NK) || 'skeleton.json'; restored = true; } } catch { }
  if (!restored) { S.sel = buildDefault(); S.fname = 'skeleton.json'; }
  syncTimeInputs(); refresh(); resetHistory(); stamp(); if (restored) toast('Restored your autosaved skeleton');
}

let CM = null, lastCtx = 0;
function closeCtx() { if (!CM) return; CM.cleanup(); CM.el.remove(); CM = null; }
const mi = (label, fn, o = {}) => ({ label, fn, ...o });
function menuEl(items, depth) {
  const el = document.createElement('div'); el.className = depth ? 'ctx sub' : 'ctx'; el.setAttribute('role', 'menu');
  for (const it of items) {
    if (!it) continue;
    if (it === '-') { const s = document.createElement('div'); s.className = 'csep'; el.appendChild(s); continue; }
    if (it.header) { const h = document.createElement('div'); h.className = 'chead'; h.textContent = it.header; el.appendChild(h); continue; }
    const d = document.createElement('div'); d.className = 'citem' + (it.disabled ? ' dis' : '') + (it.items ? ' has' : ''); d.setAttribute('role', 'menuitem'); d.tabIndex = -1;
    const ck = document.createElement('span'); ck.className = 'ck'; ck.textContent = it.checked ? '✓' : ''; const lb = document.createElement('span'); lb.textContent = it.label; d.append(ck, lb);
    if (it.key) { const em = document.createElement('em'); em.textContent = it.key; d.appendChild(em); }
    if (it.items) { const ar = document.createElement('em'); ar.textContent = '▸'; d.appendChild(ar); d.appendChild(menuEl(it.items.filter(Boolean), depth + 1)); }
    d.addEventListener('click', e => { e.stopPropagation(); if (it.disabled) return; if (it.items) { d.classList.toggle('open'); return; } closeCtx(); if (it.fn) it.fn(); });
    el.appendChild(d);
  }
  return el;
}
function showCtx(x, y, items) {
  closeCtx(); items = items.filter(Boolean); if (!items.length) return; const el = menuEl(items, 0); document.body.appendChild(el);
  const r = el.getBoundingClientRect(); el.style.left = Math.max(4, Math.min(x, innerWidth - r.width - 4)) + 'px'; el.style.top = Math.max(4, Math.min(y, innerHeight - r.height - 4)) + 'px';
  $$('.sub', el).forEach(s => { s.style.display = 'block'; const q = s.getBoundingClientRect(); s.style.display = ''; if (q.right > innerWidth - 4) s.classList.add('flip'); });
  const off = e => { if (!el.contains(e.target)) closeCtx(); }, onKey = e => {
    const act = document.activeElement && el.contains(document.activeElement) ? document.activeElement.closest('.citem') : null, menu = act ? act.parentElement : el;
    const list = [...menu.children].filter(c => c.classList.contains('citem') && !c.classList.contains('dis')), stop = () => { e.preventDefault(); e.stopPropagation(); };
    if (e.key === 'Escape') { stop(); if (act && menu !== el) { const p = menu.parentElement; p.classList.remove('open'); p.focus(); } else closeCtx(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { stop(); const i = list.indexOf(act), n = e.key === 'ArrowDown' ? (i + 1) % list.length : (i <= 0 ? list.length - 1 : i - 1); if (list[n]) list[n].focus(); }
    else if (e.key === 'ArrowRight' && act && act.classList.contains('has')) { stop(); act.classList.add('open'); const f = act.querySelector('.ctx .citem:not(.dis)'); if (f) f.focus(); }
    else if (e.key === 'ArrowLeft' && act && menu !== el) { stop(); const p = menu.parentElement; p.classList.remove('open'); p.focus(); }
    else if ((e.key === 'Enter' || e.key === ' ') && act) { stop(); act.click(); }
  };
  addEventListener('pointerdown', off, true); addEventListener('keydown', onKey, true); addEventListener('resize', closeCtx); addEventListener('blur', closeCtx);
  CM = { el, cleanup() { removeEventListener('pointerdown', off, true); removeEventListener('keydown', onKey, true); removeEventListener('resize', closeCtx); removeEventListener('blur', closeCtx); } };
}
function createBoneAt(x, y) { 
  if (!needSetup('create bones')) return; const par = S.sel || S.bones[0], p = world(par), [lx, ly] = inv(p, x - p.x, y - p.y), nb = mk(uniq('bone'), par, rr(lx), rr(ly), 0, 1);
  nb.rotation = nb.c.rotation = rr(wrap(solveRotation(nb, 0))); const nw = world(nb); nb.length = Math.max(1, Math.round(80 / (Math.hypot(nw.a, nw.c) || 1))); selectOnly(nb); S.selSlot = null; refresh(); commit();
}
function selectChildren(b) { const set = new Set(sels()); (function walk(x) { set.add(x); kids(x).forEach(walk); })(b); S.msel = set; S.sel = b; S.mp = b; S.selSlot = null; refreshUI(); }
const reparentItems = b => { const ps = S.bones.filter(p => p !== b.parent && canReparent(b, p)).slice(0, 40).map(p => mi(p.name, () => reparent(b, p, null, true))); return ps.length ? ps : [mi('(no other parent)', null, { disabled: true })]; };
const curveItems = () => [mi('Linear', () => setCurve('linear')), mi('Stepped', () => setCurve('stepped')), mi('Bezier', () => setCurve([0.25, 0, 0.75, 1])), '-',
  { label: 'Easing', items: [['Ease in-out', [0.42, 0, 0.58, 1]], ['Ease in', [0.42, 0, 1, 1]], ['Ease out', [0, 0, 0.58, 1]], ['Back out (overshoot)', [0.34, 1.56, 0.64, 1]], ['Back in', [0.36, 0, 0.66, -0.56]]].map(([l, c]) => mi(l, () => setCurve(c))) }];
const showItems = () => ['bones', 'images', 'mesh', 'grid', 'axes'].map(k => mi(k[0].toUpperCase() + k.slice(1), () => { S.show[k] = !S.show[k]; $(`[data-show=${k}]`).classList.toggle('on', S.show[k]); draw(); }, { checked: S.show[k] }));
function boneMenu(b, at) { 
  const setup = S.mode === 'setup', an = !setup, many = sels().length > 1, items = [{ header: many ? sels().length + ' bones selected' : b.name }];
  items.push(mi(at ? 'Create child bone here' : 'Create child bone', () => { selectOnly(b); const t = at || tip(b); createBoneAt(t.x, t.y); }, { disabled: !setup }));
  items.push(mi(many ? 'Duplicate bones' : 'Duplicate', () => duplicateBones(), { key: 'Ctrl+D', disabled: !setup || tops().every(q => !q.parent) }), mi('Delete', () => removeBones(sels()), { key: 'Del', disabled: !setup || sels().every(q => !q.parent) }), '-');
  items.push(mi('IK constraint…', () => startIk(), { disabled: !setup || sels().length > 2 }), { label: 'Re-parent to', items: reparentItems(b), disabled: !setup || !b.parent }, '-');
  items.push({ label: 'Key', disabled: !an, items: [mi('All channels', () => setKey(), { key: 'K' }), '-', ...CHAN.map(ch => mi(CHLAB[ch], () => toggleKey(ch)))] }, mi('Reset pose', () => resetPose(), { disabled: !an }), '-');
  items.push(mi('Select children', () => selectChildren(b)), mi('Select all', () => selectAll(), { key: 'Ctrl+A' })); return items;
}
function slotMenu(sl) {
  const setup = S.mode === 'setup', i = S.slots.indexOf(sl), mv = how => () => { moveSlot(sl, how); refreshUI(); commit(); };
  return [{ header: 'Slot ' + sl.name }, mi('Bring to front', mv('top'), { disabled: !setup || i === S.slots.length - 1 }), mi('Bring forward', mv('fwd'), { disabled: !setup || i === S.slots.length - 1 }), mi('Send backward', mv('back'), { disabled: !setup || i === 0 }), mi('Send to back', mv('bottom'), { disabled: !setup || i === 0 }), '-',
    mi(sl.visible ? 'Hide' : 'Show', () => { sl.visible = !sl.visible; refreshUI(); commit(); }, { disabled: !setup }), mi('Delete slot', () => removeSlot(sl), { key: 'Del', disabled: !setup })];
}
function emptyMenu(x, y) {
  const setup = S.mode === 'setup', an = !setup;
  return [mi('Create bone here', () => createBoneAt(x, y), { disabled: !setup }), mi('New empty slot', () => newSlot(), { disabled: !setup }), '-', mi('Select all bones', () => selectAll(), { key: 'Ctrl+A' }), mi('Paste keys', () => pasteKeys(), { key: 'Ctrl+V', disabled: !an || !S.clip.length }), '-',
    mi('Snap to grid', () => toggleSnap(), { key: 'G', checked: S.snap }), { label: 'Show', items: showItems() }, mi('Frame all', () => frameAll(), { key: 'Home' }), mi('Reset view (100%)', () => resetView()), mi('Focus mode', () => toggleFocus(), { key: 'F', checked: L.lc && L.rc && L.tc })];
}
function openViewportMenu(cx, cy) {
  const r = cv.getBoundingClientRect(), px = cx - r.left, py = cy - r.top, x = wx(px), y = wy(py), hit = pick(px, py), sl = hit ? null : pickSlot(x, y);
  if (hit && !sels().includes(hit)) { selectOnly(hit); S.selSlot = null; S.ksel.clear(); refreshUI(); }
  else if (hit && (S.selSlot || S.selIk)) { S.selSlot = null; S.selIk = null; refreshUI(); }
  else if (sl && sl !== S.selSlot) { S.selSlot = sl; selectOnly(sl.bone); S.ksel.clear(); refreshUI(); }
  showCtx(cx, cy, hit ? boneMenu(hit, { x, y }) : sl ? slotMenu(sl) : emptyMenu(x, y));
}
function treeMenu(row) {
  const d = row.dataset, setup = S.mode === 'setup', an = !setup;
  if (d.bone) { const b = S.bones.find(q => q.name === d.bone); if (!b) return []; if (!sels().includes(b)) { selectOnly(b); S.selSlot = null; refreshUI(); } return boneMenu(b, null); }
  if (d.slot) { const sl = S.slots.find(q => q.name === d.slot); if (!sl) return []; if (sl !== S.selSlot) { S.selSlot = sl; selectOnly(sl.bone); refreshUI(); } return slotMenu(sl); }
  if (d.ik) { const k = S.iks.find(q => q.name === d.ik); if (!k) return []; selectIk(k);
    return [{ header: 'IK ' + k.name }, mi('Key mix / bend', () => { S.selIk = k; setKey(); }, { key: 'K', disabled: !an }), mi('Delete constraint', () => { if (!needSetup('delete IK constraints')) return; S.iks = S.iks.filter(x => x !== k); for (const a of Object.values(S.anims)) delete a.tracks['ik:' + k.name]; S.selIk = null; refresh(); commit(); }, { disabled: !setup })]; }
  if (d.skin) return skinMenu(d.skin);
  if (d.event) return eventMenu(d.event);
  return [];
}
function skinMenu(n) { if (n !== S.skin) setSkin(n); const def = n === 'default'; return [{ header: 'Skin ' + n }, mi('New skin…', newSkin), mi('Duplicate…', dupSkin), mi('Rename…', renSkin, { disabled: def }), mi('Delete', delSkin, { disabled: def })]; }
function eventMenu(n) { const e = S.events.find(q => q.name === n); if (!e) return []; if (e !== S.selEvent) { S.selEvent = e; refreshUI(); } return [{ header: 'Event ' + n }, mi('Key at playhead', toggleEventKey, { disabled: S.mode !== 'animate' }), mi('New event…', newEvent), mi('Rename…', renEvent), mi('Delete', delEvent)]; }
function panelMenu(t) {
  const li = t.closest('li');
  if (li && li.dataset.img) { S.selImage = li.dataset.img; drawImages(); return [{ header: 'Image ' + li.dataset.img }, mi('Attach to the selected bone', attachSelectedImage, { disabled: S.mode !== 'setup' }), mi('Remove', removeImage, { disabled: S.mode !== 'setup' }), '-', mi('Import images…', () => imgIn.click())]; }
  if (li && li.dataset.anim) { if (li.dataset.anim !== S.anim) useAnim(li.dataset.anim); return [{ header: 'Animation ' + S.anim }, mi('New…', newAnim), mi('Duplicate…', dupAnim), mi('Rename…', renAnim), mi('Delete', delAnim), '-', mi('Loop', toggleLoop, { checked: curAnim().loop })]; }
  if (li && li.dataset.skin) return skinMenu(li.dataset.skin);
  if (li && li.dataset.event) return eventMenu(li.dataset.event);
  const p = t.closest('.rpane'); if (!p) return [];
  return { images: [mi('Import images…', () => imgIn.click())], anims: [mi('New animation…', newAnim)], skins: [mi('New skin…', newSkin)], events: [mi('New event…', newEvent)] }[p.dataset.p] || [];
}
function dopesheetMenu(e) {
  const keyEl = e.target.closest('.key'), row = e.target.closest('.row'), an = S.mode === 'animate'; if (!row) return [];
  const f = Math.round(clamp(frameAt(e, $('#tlbody .row')), 0, S.dur));
  if (keyEl) { const g = KREG[+keyEl.dataset.k]; if (g && !g.keys.every(k => S.ksel.has(k))) { S.ksel = new Set(g.keys); refreshUI(); }
    return [{ header: S.ksel.size + ' key' + (S.ksel.size === 1 ? '' : 's') + ' selected' }, { label: 'Interpolation', disabled: !an, items: curveItems() }, mi('Copy', copyKeys, { key: 'Ctrl+C' }), mi('Delete', () => deleteKeys(), { key: 'Del', disabled: !an })]; }
  if (row.dataset.r) return [{ header: 'Frame ' + f }, mi('Set playhead here', () => setTime(f)), mi('Loop', toggleLoop, { checked: curAnim().loop }), mi('Set duration to frame ' + f, () => { if (f < 1) return; S.dur = curAnim().duration = f; syncTimeInputs(); drawAnims(); drawTimeline(); commit(); })];
  const b = S.bones.find(x => x.name === row.dataset.b); if (b) { if (b !== S.sel) { selectOnly(b); S.selSlot = null; refreshUI(); } }
  return [{ header: b ? b.name + ' · frame ' + f : 'Frame ' + f }, mi('Set playhead here', () => setTime(f)), mi('Key all channels here', () => { setTime(f); setKey(); }, { disabled: !an || !b }), mi('Paste keys here', () => { setTime(f); pasteKeys(); }, { key: 'Ctrl+V', disabled: !an || !S.clip.length })];
}
function graphMenu(e) {
  const r = gcv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, hit = [...G.pts].reverse().find(p => Math.hypot(p.x - px, p.y - py) <= 7), an = S.mode === 'animate';
  if (hit) { if (!S.ksel.has(hit.key)) { S.ksel = new Set([hit.key]); drawGraph(); } return [{ header: 'Key' }, { label: 'Interpolation', disabled: !an, items: curveItems() }, mi('Copy', copyKeys), mi('Delete', () => deleteKeys(), { disabled: !an })]; }
  return [mi('Set playhead here', () => setTime(Math.round(clamp(gt(px), 0, S.dur)))), mi('Fit curves', () => { G.manual = false; G.x0 = 44; drawGraph(); })];
}
document.addEventListener('contextmenu', e => {
  const t = e.target; if (!(t instanceof Element)) return;
  if (t.closest('input:not([type=checkbox]):not([type=range]):not([type=color]):not([type=button]),textarea,[contenteditable=true]')) return; 
  if (e.shiftKey) return; 
  e.preventDefault();
  if (t.closest('#menubar,#toolbar,.rail,#toast,.ctx')) { return; }
  if (t.closest('#cv')) { if (performance.now() - lastCtx > 600) { lastCtx = performance.now(); openViewportMenu(e.clientX, e.clientY); } return; }
  let items = [];
  if (t.closest('#tree')) { const row = t.closest('.ti'); items = row ? treeMenu(row) : []; }
  else if (t.closest('#right')) items = panelMenu(t);
  else if (t.closest('#graph')) items = graphMenu(e);
  else if (t.closest('#tlbody')) items = dopesheetMenu(e);
  else if (t.closest('#viewport')) { const r = cv.getBoundingClientRect(); items = emptyMenu(wx(e.clientX - r.left), wy(e.clientY - r.top)); }
  showCtx(e.clientX, e.clientY, items);
});

const DEF = { lw: 208, rw: 208, th: 220, tp: 230, rtab: 'images', lc: false, rc: false, tc: false, trc: false, pc: false };
const RAIL = 26, SNAP_W = 80, SNAP_H = 70;
const LK = 'randabones.layout', PK = 'randabones.profiles', PK2 = 'randabones.profile';
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } } };
let L = { ...DEF, ...store.get(LK, {}) }, profile = store.get(PK2, 'Default');
const rs = document.documentElement.style;
function applyLayout(l, save = true) {
  if (l) L = { ...DEF, ...l };
  const aw = innerWidth, ah = innerHeight, minV = 340; 
  if (!L.lc) L.lw = clamp(L.lw, 120, Math.max(120, Math.min(560, aw - (L.rc ? RAIL : L.rw) - minV)));
  if (!L.rc) L.rw = clamp(L.rw, 120, Math.max(120, Math.min(560, aw - (L.lc ? RAIL : L.lw) - minV)));
  L.th = clamp(L.th, 90, Math.max(90, ah - 70 - 180)); L.tp = clamp(L.tp, 44, Math.max(44, ah - 70 - 70));
  rs.setProperty('--lw', (L.lc ? RAIL : L.lw) + 'px'); rs.setProperty('--rw', (L.rc ? RAIL : L.rw) + 'px'); rs.setProperty('--th', L.th + 'px'); rs.setProperty('--tp', L.tp + 'px');
  $('#left').classList.toggle('col', L.lc); $('#right').classList.toggle('col', L.rc); $('#timeline').classList.toggle('tcol', L.tc);
  $('#left').classList.toggle('trc', L.trc); $('#left').classList.toggle('pc', L.pc); $('#treep').classList.toggle('collapsed', L.trc); $('#propsp').classList.toggle('collapsed', L.pc);
  $('#trchev').setAttribute('aria-expanded', String(!L.trc)); $('#pchev').setAttribute('aria-expanded', String(!L.pc)); $('#tlcol').setAttribute('aria-expanded', String(!L.tc));
  $('#focus').classList.toggle('on', L.lc && L.rc && L.tc);
  setRTab(L.rtab); if (save) store.set(LK, L);
  requestAnimationFrame(() => { if (G.on) drawGraph(); });
}
function dragger(id, key, calc, ck, min) {
  const el = $(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('drag'); document.body.style.userSelect = 'none'; });
  el.addEventListener('pointermove', e => {
    if (!el.classList.contains('drag')) return; const v = calc(e, $('#app').getBoundingClientRect());
    if (ck && v < min) L[ck] = true; else { if (ck) L[ck] = false; L[key] = v; } applyLayout(null, false);
  });
  const end = () => { if (!el.classList.contains('drag')) return; el.classList.remove('drag'); document.body.style.userSelect = ''; store.set(LK, L); };
  el.addEventListener('pointerup', end); el.addEventListener('lostpointercapture', end);
  el.addEventListener('dblclick', () => { L[key] = DEF[key]; if (ck) L[ck] = false; applyLayout(null); });
}
dragger('#sp-l', 'lw', (e, a) => e.clientX - a.left, 'lc', SNAP_W);
dragger('#sp-r', 'rw', (e, a) => a.right - e.clientX, 'rc', SNAP_W);
dragger('#sp-t', 'th', (e, a) => a.bottom - e.clientY, 'tc', SNAP_H);
{ 
  const el = $('#sp-lp');
  el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('drag'); document.body.style.userSelect = 'none'; });
  el.addEventListener('pointermove', e => {
    if (!el.classList.contains('drag')) return; const v = e.clientY - $('#treep').getBoundingClientRect().top, h = $('#left').clientHeight;
    if (v < 44) { L.trc = true; L.pc = false; } else if (h - v - 26 < 44) { L.pc = true; L.trc = false; } else { L.trc = false; L.pc = false; L.tp = v; } applyLayout(null, false);
  });
  const end = () => { if (!el.classList.contains('drag')) return; el.classList.remove('drag'); document.body.style.userSelect = ''; store.set(LK, L); };
  el.addEventListener('pointerup', end); el.addEventListener('lostpointercapture', end);
  el.addEventListener('dblclick', () => { L.tp = DEF.tp; L.trc = L.pc = false; applyLayout(null); });
}
const tog = k => { L[k] = !L[k]; applyLayout(null); };
$('#lcol').onclick = () => tog('lc'); $('#rcol').onclick = () => tog('rc'); $('#tlcol').onclick = () => tog('tc'); $('#trchev').onclick = () => tog('trc'); $('#pchev').onclick = () => tog('pc');
$('#lexp').onclick = () => { L.lc = false; applyLayout(null); }; $('#rexp').onclick = () => { L.rc = false; applyLayout(null); };
$$('#lrail [data-sec]').forEach(b => b.onclick = () => { L.lc = false; if (b.dataset.sec === 'tree') L.trc = false; else L.pc = false; applyLayout(null); });
$$('#rrail [data-p]').forEach(b => b.onclick = () => { L.rc = false; L.rtab = b.dataset.p; applyLayout(null); });
let focusPrev = null;
function toggleFocus() { 
  if (!(L.lc && L.rc && L.tc)) { focusPrev = { lc: L.lc, rc: L.rc, tc: L.tc }; L.lc = L.rc = L.tc = true; } else { Object.assign(L, focusPrev || { lc: false, rc: false, tc: false }); focusPrev = null; }
  applyLayout(null);
}
$('#focus').onclick = toggleFocus;
const profiles = () => ({ Default: DEF, ...store.get(PK, {}) });
function fillProfiles() {
  const s = $('#lprof'), p = profiles(); s.innerHTML = '';
  Object.keys(p).forEach(n => { const o = document.createElement('option'); o.textContent = n; s.appendChild(o); });
  if (!p[profile]) profile = 'Default'; s.value = profile; $('#ldel').disabled = profile === 'Default';
}
function saveProfile() {
  const name = (prompt('Layout profile name:', profile === 'Default' ? '' : profile) || '').trim();
  if (!name) return; if (name === 'Default') return toast('"Default" is reserved');
  const p = store.get(PK, {}); p[name] = { ...L }; store.set(PK, p); profile = name; store.set(PK2, name); fillProfiles(); toast('Layout profile "' + name + '" saved');
}
$('#lsave').onclick = saveProfile;
$('#ldel').onclick = () => {
  if (profile === 'Default' || !confirm('Delete layout profile "' + profile + '"?')) return;
  const p = store.get(PK, {}); delete p[profile]; store.set(PK, p); profile = 'Default'; store.set(PK2, profile); applyLayout(DEF); fillProfiles();
};
$('#lprof').onchange = e => { profile = e.target.value; store.set(PK2, profile); applyLayout(profiles()[profile]); fillProfiles(); };
addEventListener('resize', () => applyLayout(null, false));

function refreshUI() { drawTree(); drawAnims(); drawSkins(); drawEvents(); drawImages(); syncProps(); syncSlotProps(); drawTimeline(); draw(); }
function refresh() { syncPose(); refreshUI(); }
new ResizeObserver(resize).observe(cv.parentElement);
window.__randabones = { fireEvents, curSkinAtt, ac, applyIK, sampIk, bez, splitCurve, samp, G, gx: t => gx(t), gy: v => gy(v), gt: p => gt(p), gv: p => gv(p), setView: v => setView(v), S, sels, world, solveRotation, poseAt, toData, attWorld, IMGSTORE }; 
fillProfiles(); applyLayout(null); buildProps(); setTool('select'); initSkeleton(); resize();
})();

