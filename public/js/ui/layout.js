const DEF = { lw: 208, rw: 208, th: 220, rtab: 'props', dtab: 'images', lc: false, rc: false, tc: false, trc: false };
const PRESETS = {
  Default: { lw: 208, rw: 208, th: 220, rtab: 'props', dtab: 'images', lc: false, rc: false, tc: false, trc: false },
  Rigging: { lw: 260, rw: 260, th: 140, rtab: 'props', dtab: 'images', lc: false, rc: false, tc: false, trc: false },
  Animate: { lw: 200, rw: 240, th: 280, rtab: 'props', dtab: 'images', lc: false, rc: false, tc: false, trc: false },
  Focus: { lw: 208, rw: 208, th: 220, rtab: 'props', dtab: 'images', lc: true, rc: true, tc: true, trc: false }
};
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
  L.th = clamp(L.th, 90, Math.max(90, ah - 70 - 180));
  rs.setProperty('--lw', (L.lc ? RAIL : L.lw) + 'px'); rs.setProperty('--rw', (L.rc ? RAIL : L.rw) + 'px'); rs.setProperty('--th', L.th + 'px');
  $('#left').classList.toggle('col', L.lc); $('#right').classList.toggle('col', L.rc); $('#timeline').classList.toggle('tcol', L.tc);
  $('#left').classList.toggle('trc', L.trc); $('#treep').classList.toggle('collapsed', L.trc);
  $('#trchev').setAttribute('aria-expanded', String(!L.trc)); $('#tlcol').setAttribute('aria-expanded', String(!L.tc));
  $('#focus').classList.toggle('on', L.lc && L.rc && L.tc);
  setRTab(L.rtab || 'props');
  if (typeof setDeckTab === 'function') setDeckTab(L.dtab || 'images');
  if (save) store.set(LK, L);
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
const tog = k => { L[k] = !L[k]; applyLayout(null); };
$('#lcol').onclick = () => tog('lc');
$('#rcol').onclick = () => tog('rc');
$('#tlcol').onclick = () => tog('tc');
$('#trchev').onclick = () => tog('trc');
if ($('#pchev')) $('#pchev').onclick = () => tog('pc');
$('#lexp').onclick = () => { L.lc = false; applyLayout(null); };
$('#rexp').onclick = () => { L.rc = false; applyLayout(null); };
$$('#lrail [data-sec]').forEach(b => b.onclick = () => { L.lc = false; if (b.dataset.sec === 'tree') L.trc = false; applyLayout(null); });
$$('#rrail [data-p]').forEach(b => b.onclick = () => { L.rc = false; L.rtab = b.dataset.p; applyLayout(null); });
let focusPrev = null;
function toggleFocus() { 
  if (!(L.lc && L.rc && L.tc)) { focusPrev = { lc: L.lc, rc: L.rc, tc: L.tc }; L.lc = L.rc = L.tc = true; } else { Object.assign(L, focusPrev || { lc: false, rc: false, tc: false }); focusPrev = null; }
  applyLayout(null);
}
$('#focus').onclick = toggleFocus;
const profiles = () => ({ ...PRESETS, ...store.get(PK, {}) });
function fillProfiles() {
  const s = $('#lprof'), p = profiles(); s.innerHTML = '';
  Object.keys(p).forEach(n => { const o = document.createElement('option'); o.textContent = n; s.appendChild(o); });
  if (!p[profile]) profile = 'Default'; s.value = profile; $('#ldel').disabled = profile in PRESETS;
}
function saveProfile() {
  const name = (prompt('Layout profile name:', profile in PRESETS ? '' : profile) || '').trim();
  if (!name) return; if (name in PRESETS) return toast('"' + name + '" is a built-in preset');
  const p = store.get(PK, {}); p[name] = { ...L }; store.set(PK, p); profile = name; store.set(PK2, name); fillProfiles(); toast('Layout profile "' + name + '" saved');
}
$('#lsave').onclick = saveProfile;
$('#ldel').onclick = () => {
  if (profile in PRESETS || !confirm('Delete layout profile "' + profile + '"?')) return;
  const p = store.get(PK, {}); delete p[profile]; store.set(PK, p); profile = 'Default'; store.set(PK2, profile); applyLayout(DEF); fillProfiles();
};
$('#lprof').onchange = e => { profile = e.target.value; store.set(PK2, profile); applyLayout(profiles()[profile]); fillProfiles(); };
addEventListener('resize', () => applyLayout(null, false));

