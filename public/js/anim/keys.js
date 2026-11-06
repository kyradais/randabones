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
function setDeformKey(sl, att, f, deltas) {
  if (!needAnimate()) return;
  sl = sl || (S.editMesh && S.editMesh.slot) || S.selSlot;
  if (!sl) return;
  att = att || (S.editMesh && S.editMesh.att) || curSkinAtt(sl) || ac(sl);
  if (!att || att.type !== 'mesh') return;
  const a = curAnim(); if (!a) return;
  const fTime = f !== undefined ? f : Math.round(S.t);
  const skinName = S.skin || 'default';
  const attName = att.name || (sl.att && sl.att.name) || sl.activeAttachment;
  const trackKey = 'deform:' + skinName + ':' + sl.name + ':' + attName;
  a.tracks[trackKey] = a.tracks[trackKey] || {};
  const tr = a.tracks[trackKey].deform = a.tracks[trackKey].deform || [];
  const coordsLen = att.vertices ? att.vertices.length : (att.uvs ? att.uvs.length : 0);
  let vDeltas = deltas;
  if (!vDeltas) {
    
    if (S.editMesh && S.editMesh.att === att && S.editMesh.setupVertices) {
      vDeltas = new Array(coordsLen).fill(0);
      for (let i = 0; i < coordsLen; i++) {
        vDeltas[i] = r1((att.vertices[i] || 0) - (S.editMesh.setupVertices[i] || 0));
      }
    } else {
      vDeltas = sampDeform(tr, fTime, coordsLen);
    }
  }
  
  let firstNonZero = -1, lastNonZero = -1;
  for (let i = 0; i < vDeltas.length; i++) {
    if (Math.abs(vDeltas[i]) > 1e-5) {
      if (firstNonZero < 0) firstNonZero = i;
      lastNonZero = i;
    }
  }
  const offset = firstNonZero >= 0 ? firstNonZero : 0;
  const vertices = firstNonZero >= 0 ? vDeltas.slice(firstNonZero, lastNonZero + 1) : [];
  const existingIdx = tr.findIndex(k => k.t === fTime);
  const existingCurve = existingIdx >= 0 ? tr[existingIdx].curve : 'linear';
  const newKey = { t: fTime, offset, vertices, curve: existingCurve };
  if (existingIdx >= 0) tr[existingIdx] = newKey;
  else { tr.push(newKey); tr.sort((p, q) => p.t - q.t); }
  return newKey;
}

function toggleDeformKey(sl, att, f) {
  if (!needAnimate()) return;
  sl = sl || (S.editMesh && S.editMesh.slot) || S.selSlot;
  if (!sl) return;
  att = att || (S.editMesh && S.editMesh.att) || curSkinAtt(sl) || ac(sl);
  if (!att || att.type !== 'mesh') return;
  const fTime = f !== undefined ? f : Math.round(S.t);
  const skinName = S.skin || 'default';
  const attName = att.name || (sl.att && sl.att.name) || sl.activeAttachment;
  const trackKey = 'deform:' + skinName + ':' + sl.name + ':' + attName;
  const a = curAnim(), tr = a && a.tracks[trackKey] && a.tracks[trackKey].deform;
  if (tr && tr.some(k => k.t === fTime)) {
    a.tracks[trackKey].deform = tr.filter(k => k.t !== fTime);
    if (!a.tracks[trackKey].deform.length) delete a.tracks[trackKey];
    afterKeyEdit();
  } else {
    setDeformKey(sl, att, fTime);
    afterKeyEdit();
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
function setKey() {
  if (!needAnimate()) return;
  if (S.editMesh && S.editMesh.att) { setDeformKey(S.editMesh.slot, S.editMesh.att, Math.round(S.t)); return afterKeyEdit(); }
  if (S.selDrawOrder) { setDrawOrderKey(curDrawSlots().map(s => s.name), Math.round(S.t)); return; }
  if (S.selIk) { setIkKey(S.selIk, Math.round(S.t)); return afterKeyEdit(); }
  if (S.selTc) { setTcKey(S.selTc, Math.round(S.t)); return afterKeyEdit(); }
  if (S.selSlot && !S.sel) {
    const at = curSkinAtt(S.selSlot) || ac(S.selSlot);
    if (at && at.type === 'mesh') setDeformKey(S.selSlot, at, Math.round(S.t));
    setSlotKey(S.selSlot, Math.round(S.t));
    setSlotColorKey(S.selSlot, null, Math.round(S.t));
    return afterKeyEdit();
  }
  const bs = sels(); if (!bs.length) {
    if (S.selSlot) {
      const at = curSkinAtt(S.selSlot) || ac(S.selSlot);
      if (at && at.type === 'mesh') setDeformKey(S.selSlot, at, Math.round(S.t));
      setSlotKey(S.selSlot, Math.round(S.t));
      setSlotColorKey(S.selSlot, null, Math.round(S.t));
      return afterKeyEdit();
    }
    return toast('Select a bone first');
  }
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
function delSel() {
  if (S.editMesh && S.editMesh.sel && S.editMesh.sel.size > 0 && typeof deleteMeshVertices === 'function') {
    const at = S.editMesh.att;
    const count = deleteMeshVertices(at, S.editMesh.sel);
    if (count > 0) {
      S.editMesh.sel.clear();
      if (typeof updateMeshPanel === 'function') updateMeshPanel();
      refresh(); commit();
      toast('Deleted ' + count + ' mesh vertex/vertices');
      return;
    }
  }
  if (!deleteKeys()) {
    if (S.selSlot) {
      const targets = (typeof selsSlots === 'function' && S.mselSlots && S.mselSlots.has(S.selSlot) && S.mselSlots.size > 1) ? selsSlots() : [S.selSlot];
      if (targets.length > 1 && typeof removeSlots === 'function') removeSlots(targets);
      else removeSlot(S.selSlot);
    }
    else if (S.selTc) {
      if (!needSetup('delete Transform constraints')) return;
      const tc = S.selTc;
      S.tcs = S.tcs.filter(x => x !== tc);
      for (const a of Object.values(S.anims)) delete a.tracks['tc:' + tc.name];
      S.selTc = null; refresh(); commit();
    }
    else removeBones(sels());
  }
}
function copyKeys() {
  const items = []; for (const [bn, tr] of Object.entries(curAnim().tracks)) for (const ch of TCH) for (const k of tr[ch] || []) if (S.ksel.has(k)) items.push({ bn, ch, k: { ...k } });
  if (!items.length) return toast('Select keys in the dopesheet first');
  const t0 = Math.min(...items.map(i => i.k.t)); S.clip = items.map(i => ({ bn: i.bn, ch: i.ch, dt: i.k.t - t0, k: i.k })); toast('Copied ' + items.length + ' key(s)');
}
function pasteKeys() {
  if (!S.clip.length) return toast('Nothing to paste — copy keys first (Ctrl+C)'); if (!needAnimate()) return;
  const a = curAnim(), f = Math.round(S.t), added = new Set(); let skipped = 0;
  for (const it of S.clip) {
    const isDeform = it.bn.startsWith('deform:');
    const t = f + it.dt; if (t > S.dur || !(it.bn === 'drawOrder' || isDeform || S.bones.some(b => b.name === it.bn) || S.iks.some(k => 'ik:' + k.name === it.bn) || S.tcs.some(tc => 'tc:' + tc.name === it.bn) || S.events.some(e => 'ev:' + e.name === it.bn) || S.slots.some(s => 'slot:' + s.name === it.bn))) { skipped++; continue; }
    const tr = a.tracks[it.bn] || (a.tracks[it.bn] = {}), arr = tr[it.ch] || (tr[it.ch] = []), i = arr.findIndex(k => k.t === t); if (i >= 0) arr.splice(i, 1);
    const nk = { ...it.k, t }; arr.push(nk); added.add(nk);
  }
  S.ksel = added; afterKeyEdit(); toast('Pasted ' + added.size + ' key(s)' + (skipped ? ', skipped ' + skipped : ''));
}
function setCurve(c) { if (!needAnimate()) return; if (!S.ksel.size) return toast('Select keys in the dopesheet first'); S.ksel.forEach(k => k.curve = Array.isArray(c) ? [...c] : c); afterKeyEdit(); }

