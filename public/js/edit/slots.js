const curSkinAtt = (sl, ph) => {
  if (!sl || ph === null) return null;
  const explicitPh = (ph !== undefined) ? ph : (S.selSlot === sl && S.selAttachment !== undefined ? S.selAttachment : (S.mode === 'animate' && sl.cAttachment !== undefined ? sl.cAttachment : sl.activeAttachment));
  if (S.mode === 'animate' && explicitPh === null) return null;
  const targetPh = explicitPh || (sl.att && sl.att.name) || (sl.attachments && Object.keys(sl.attachments)[0]);
  const activeList = (S.activeSkins && S.activeSkins.length && S.activeSkins.includes(S.skin)) ? S.activeSkins : [S.skin];
  for (let i = activeList.length - 1; i >= 0; i--) {
    const sn = activeList[i]; if (sn === 'default') continue;
    const sk = sl.skinAtts && sl.skinAtts[sn]; if (!sk) continue;
    if (sk.attachments && Object.keys(sk.attachments).length) {
      if (targetPh && sk.attachments[targetPh]) return sk.attachments[targetPh];
      if (!targetPh) return sk.attachments[Object.keys(sk.attachments)[0]];
    } else if (sk.image) return sk;
  }
  return (S.skin === 'default' && (!S.activeSkins || S.activeSkins.length <= 1)) ? ((targetPh && sl.attachments && sl.attachments[targetPh]) || sl.att) : null;
};
const ac = (sl, ph) => {
  if (!sl || ph === null) return null;
  if (S.mode === 'animate' && ph === undefined && sl.cAttachment === null) return null;
  const explicitPh = (ph !== undefined) ? ph : (S.mode === 'animate' && sl.cAttachment !== undefined ? sl.cAttachment : sl.activeAttachment);
  const targetPh = explicitPh || (sl.att && sl.att.name) || (sl.attachments && Object.keys(sl.attachments)[0]);
  return curSkinAtt(sl, targetPh) || (targetPh && sl.attachments && sl.attachments[targetPh]) || sl.att;
};
const setSkinOverride = (sl, skin, ph, att) => {
  if (!sl || !skin || skin === 'default' || !ph) return;
  sl.skinAtts = sl.skinAtts || {};
  let sk = sl.skinAtts[skin];
  if (!sk) sk = sl.skinAtts[skin] = { ...att, name: ph, attachments: {} };
  else if (!sk.attachments) sk.attachments = { [sk.name || sl.activeAttachment || (sl.att && sl.att.name) || 'default']: { ...sk } };
  sk.attachments[ph] = { ...att, name: ph };
  Object.assign(sk, sk.attachments[ph]);
};
const removeSkinOverride = (sl, skin, ph) => {
  if (!sl || !skin || !sl.skinAtts || !sl.skinAtts[skin]) return;
  const sk = sl.skinAtts[skin];
  if (sk.attachments) {
    delete sk.attachments[ph];
    const rem = Object.keys(sk.attachments);
    if (!rem.length) { delete sl.skinAtts[skin]; if (!Object.keys(sl.skinAtts).length) delete sl.skinAtts; }
    else { for (const k of ['name', 'image', 'x', 'y', 'rotation', 'scaleX', 'scaleY', 'alpha']) delete sk[k]; Object.assign(sk, sk.attachments[rem[0]]); }
  } else {
    delete sl.skinAtts[skin];
    if (!Object.keys(sl.skinAtts).length) delete sl.skinAtts;
  }
};
function attWorld(sl) { 
  const W = world(sl.bone), at = ac(sl), r = rad(at.rotation), la = Math.cos(r) * at.scaleX, lb = -Math.sin(r) * at.scaleY, lc = Math.sin(r) * at.scaleX, ld = Math.cos(r) * at.scaleY;
  return { a: W.a * la + W.b * lc, b: W.a * lb + W.b * ld, c: W.c * la + W.d * lc, d: W.c * lb + W.d * ld, x: W.a * at.x + W.b * at.y + W.x, y: W.c * at.x + W.d * at.y + W.y };
}
function pickSlot(x, y) {
  const list = (typeof curDrawSlots === 'function') ? curDrawSlots() : S.slots;
  for (let i = list.length - 1; i >= 0; i--) {
    const sl = list[i];
    if (isSlotLocked(sl)) continue;
    const at0 = ac(sl); if (!at0 || !sl.visible || isSlotHidden(sl)) continue; const st = IMGSTORE[S.images[at0.image]]; if (!st || !st.w) continue;
    const m = attWorld(sl), [u, v] = inv(m, x - m.x, y - m.y);
    if (at0.type === 'mesh' && at0.vertices && at0.triangles && typeof pointInMesh === 'function') {
      const pVerts = (typeof computeDeformedVertices === 'function') ? (computeDeformedVertices(at0, sl) || at0.vertices) : at0.vertices;
      if (pointInMesh(u, -v, pVerts, at0.triangles)) return sl;
    } else {
      if (Math.abs(u) <= st.w / 2 && Math.abs(v) <= st.h / 2) return sl;
    }
  }
  return null;
}
const uniqSlot = base => { let n = base, i = 1; while (S.slots.some(s => s.name === n)) n = base + (++i); return n; };
const uniqAttName = (sl, base) => { let n = base || 'attachment', i = 1; while (sl.attachments && sl.attachments[n]) n = (base || 'attachment') + (++i); return n; };
const defaultAtt = (bone, image, name) => ({ name: name || image, type: 'region', image, x: r1(bone.length / 2), y: 0, rotation: r1(wrap(-world(bone).r)), scaleX: 1, scaleY: 1, alpha: 1 });
function makeSlot(name, bone, x, y) { 
  const att = defaultAtt(bone, name);
  if (x !== undefined) { const w = world(bone), [lx, ly] = inv(w, x - w.x, y - w.y); att.x = r1(lx); att.y = r1(ly); }
  const sl = S.skin === 'default'
    ? initSlotAtt({ name: uniqSlot(name), bone, visible: true, color: '#ffffff', blendMode: 'normal', attachments: { [att.name]: att }, activeAttachment: att.name })
    : initSlotAtt({ name: uniqSlot(name), bone, visible: true, color: '#ffffff', blendMode: 'normal', attachments: {}, activeAttachment: null, skinAtts: { [S.skin]: Object.assign({ ...att }, { attachments: { [att.name]: att } }) } });
  S.slots.push(sl); return sl;
}
function attachImage(name, bone, x, y) {
  if (!needSetup('attach images') || !S.images[name]) return; bone = bone || S.sel || S.bones[0];
  const sl = makeSlot(name, bone, x, y); S.selSlot = sl; S.sel = bone; refreshUI(); commit();
}
function attachSelectedImage() { if (!S.selImage || !S.images[S.selImage]) return toast('Select an image in the Images panel first'); attachImage(S.selImage, S.sel); }
function newSlot() { if (!needSetup('create slots')) return; const bone = S.sel || S.bones[0], sl = initSlotAtt({ name: uniqSlot('slot'), bone, visible: true, color: '#ffffff', blendMode: 'normal', attachments: {}, activeAttachment: null }); S.slots.push(sl); S.selSlot = sl; S.sel = bone; refreshUI(); commit(); }
function removeSlot(sl) {
  if (!needSetup('delete slots')) return;
  S.slots = S.slots.filter(x => x !== sl);
  if (S.mselSlots) S.mselSlots.delete(sl);
  if (S.selSlot === sl) { S.selSlot = null; S.selAttachment = null; }
  if (S.slotLocked) S.slotLocked.delete(sl.name);
  if (S.slotCollapsed) S.slotCollapsed.delete(sl.name);
  for (const a of Object.values(S.anims)) delete a.tracks['slot:' + sl.name];
  refreshUI(); commit();
}
function removeSlots(list) {
  if (!needSetup('delete slots')) return;
  const targets = (list || []).filter(sl => sl && S.slots.includes(sl));
  if (!targets.length) return;
  const set = new Set(targets);
  S.slots = S.slots.filter(x => !set.has(x));
  if (S.mselSlots) targets.forEach(sl => S.mselSlots.delete(sl));
  if (S.selSlot && set.has(S.selSlot)) {
    const rest = S.mselSlots ? [...S.mselSlots] : [];
    S.selSlot = rest[rest.length - 1] || null;
    S.selAttachment = null;
  }
  targets.forEach(sl => {
    if (S.slotLocked) S.slotLocked.delete(sl.name);
    if (S.slotCollapsed) S.slotCollapsed.delete(sl.name);
    for (const a of Object.values(S.anims)) delete a.tracks['slot:' + sl.name];
  });
  refreshUI(); commit();
}
function moveSlot(sl, how) {
  const i = S.slots.indexOf(sl); S.slots.splice(i, 1);
  S.slots.splice(how === 'back' ? Math.max(0, i - 1) : how === 'fwd' ? Math.min(S.slots.length, i + 1) : how === 'bottom' ? 0 : S.slots.length, 0, sl);
}
function addAttachment(sl, name, img) {
  if (!needSetup('add attachments')) return null;
  sl = sl || S.selSlot; if (!sl) return null;
  name = (name || '').trim();
  if (!name) name = uniqAttName(sl, 'attachment');
  if (RESERVED.test(name)) { toast('Invalid attachment name'); return null; }
  sl.attachments = sl.attachments || {};
  if (sl.attachments[name]) { toast('Attachment name already exists'); return null; }
  img = img !== undefined ? img : (S.selImage || Object.keys(S.images)[0] || '');
  const att = defaultAtt(sl.bone, img, name);
  sl.attachments[name] = att;
  if (!sl.activeAttachment) sl.activeAttachment = name;
  S.selAttachment = name;
  refresh(); commit();
  return att;
}
function renameAttachment(sl, oldName, newName) {
  if (!needSetup('rename attachments')) return false;
  sl = sl || S.selSlot; if (!sl || !sl.attachments || !sl.attachments[oldName]) return false;
  newName = (newName || '').trim();
  if (!newName || newName === oldName) return false;
  if (RESERVED.test(newName)) { toast('Invalid attachment name'); return false; }
  if (sl.attachments[newName]) { toast('Attachment name already exists'); return false; }
  const att = sl.attachments[oldName]; delete sl.attachments[oldName]; att.name = newName; sl.attachments[newName] = att;
  if (sl.activeAttachment === oldName) sl.activeAttachment = newName;
  if (S.selAttachment === oldName) S.selAttachment = newName;
  if (sl.skinAtts) for (const sk of Object.values(sl.skinAtts)) {
    if (sk.attachments && sk.attachments[oldName]) { sk.attachments[newName] = sk.attachments[oldName]; sk.attachments[newName].name = newName; delete sk.attachments[oldName]; }
  }
  refresh(); commit(); return true;
}
function removeAttachment(sl, name) {
  if (!needSetup('delete attachments')) return false;
  sl = sl || S.selSlot; if (!sl || !sl.attachments || !sl.attachments[name]) return false;
  delete sl.attachments[name];
  if (sl.activeAttachment === name) sl.activeAttachment = Object.keys(sl.attachments)[0] || null;
  if (S.selAttachment === name) S.selAttachment = sl.activeAttachment || Object.keys(sl.attachments)[0] || null;
  if (sl.skinAtts) for (const [sn, sk] of Object.entries(sl.skinAtts)) {
    if (sk.attachments) {
      delete sk.attachments[name];
      const remKeys = Object.keys(sk.attachments);
      if (!remKeys.length) delete sl.skinAtts[sn];
      else Object.assign(sk, sk.attachments[remKeys[0]]);
    }
  }
  refresh(); commit(); return true;
}
function convertAttachmentToMesh(sl, name) {
  if (!needSetup('convert to mesh')) return null;
  sl = sl || S.selSlot; if (!sl) return null;
  const an = name || S.selAttachment || sl.activeAttachment || (curSkinAtt(sl) && curSkinAtt(sl).name);
  if (!an) return null;
  const target = (sl.attachments && sl.attachments[an]) || curSkinAtt(sl, an) || (sl.att && sl.att.name === an ? sl.att : null);
  if (!target) return null;
  if (target.type === 'mesh') return target; 
  const st = target.image && IMGSTORE[S.images[target.image]];
  const w = (st && (st.w || (st.el && st.el.naturalWidth))) || 100;
  const h = (st && (st.h || (st.el && st.el.naturalHeight))) || 100;
  const hw = w / 2, hh = h / 2;
  const vertices = [-hw, -hh, hw, -hh, hw, hh, -hw, hh];
  
  const uvs = [0, 0, 1, 0, 1, 1, 0, 1];
  const triangles = [0, 1, 2, 0, 2, 3];
  const hull = 4;
  const edges = [0, 1, 1, 2, 2, 3, 3, 0];

  target.type = 'mesh';
  target.vertices = vertices;
  target.uvs = uvs;
  target.triangles = triangles;
  target.hull = hull;
  target.edges = edges;
  target.width = w;
  target.height = h;

  if (sl.attachments && sl.attachments[an]) {
    sl.attachments[an] = target;
  }
  if (sl.att && sl.att.name === an) {
    sl.att = target;
  }
  if (sl.skinAtts) {
    for (const sk of Object.values(sl.skinAtts)) {
      if (sk.attachments && sk.attachments[an]) sk.attachments[an] = target;
    }
  }

  refresh(); commit();
  return target;
}
function convertMeshToRegion(sl, name) {
  if (!needSetup('convert mesh to region')) return null;
  sl = sl || S.selSlot; if (!sl) return null;
  const an = name || S.selAttachment || sl.activeAttachment || (curSkinAtt(sl) && curSkinAtt(sl).name);
  if (!an) return null;
  const target = (sl.attachments && sl.attachments[an]) || curSkinAtt(sl, an) || (sl.att && sl.att.name === an ? sl.att : null);
  if (!target || target.type !== 'mesh') return null;

  if (S.editMesh && (S.editMesh.att === target || S.editMesh.slot === sl)) {
    if (typeof exitMeshEdit === 'function') exitMeshEdit();
    else S.editMesh = null;
  }

  delete target.type;
  delete target.vertices;
  delete target.uvs;
  delete target.triangles;
  delete target.hull;
  delete target.edges;
  delete target.bones;
  delete target.weights;

  if (sl.attachments && sl.attachments[an]) {
    sl.attachments[an] = target;
  }
  if (sl.att && sl.att.name === an) {
    sl.att = target;
  }
  if (sl.skinAtts) {
    for (const sk of Object.values(sl.skinAtts)) {
      if (sk.attachments && sk.attachments[an]) sk.attachments[an] = target;
    }
  }

  refresh(); commit();
  return target;
}
function setSlotAttachmentKey(sl, attName, f) {
  const a = curAnim(); if (!a) return;
  const tr = a.tracks['slot:' + sl.name] || (a.tracks['slot:' + sl.name] = {});
  const arr = tr.attachment || (tr.attachment = []);
  const key = { t: f, name: attName || null, curve: 'stepped' };
  const k = arr.find(q => q.t === f);
  if (k) Object.assign(k, key);
  else { arr.push(key); arr.sort((p, q) => p.t - q.t); }
  sl.cAttachment = attName || null;
}
function setSlotColorKey(sl, col, f) {
  if (!needAnimate()) return; sl = sl || S.selSlot; if (!sl) return;
  f = f ?? Math.round(S.t); const a = curAnim(), tr = a.tracks['slot:' + sl.name] || (a.tracks['slot:' + sl.name] = {}), arr = tr.color || (tr.color = []);
  col = col || (sl.cColor !== undefined ? sl.cColor : (sl.color || '#ffffffff'));
  if (!col.startsWith('#')) col = '#' + col;
  if (col.length === 7) col += 'ff';
  const k = arr.find(q => q.t === f);
  if (k) k.color = col; else { arr.push({ t: f, color: col, curve: 'linear' }); arr.sort((p, q) => p.t - q.t); }
  sl.cColor = col;
}
function toggleSlotColorKey(sl, f) {
  if (!needAnimate()) return; sl = sl || S.selSlot; if (!sl) return;
  f = f ?? Math.round(S.t); const a = curAnim(), tr = a && a.tracks['slot:' + sl.name];
  if (tr && tr.color && tr.color.some(q => q.t === f)) tr.color = tr.color.filter(q => q.t !== f); else setSlotColorKey(sl, null, f);
  afterKeyEdit();
}
function setSlotKey(sl, f) {
  sl = sl || S.selSlot; if (!sl) return; f = f ?? Math.round(S.t);
  const targetName = S.selAttachment !== undefined && S.selAttachment !== null ? S.selAttachment : (sl.cAttachment !== undefined ? sl.cAttachment : sl.activeAttachment);
  setSlotAttachmentKey(sl, targetName, f);
}
function toggleSlotKey(sl) {
  if (!needAnimate()) return; sl = sl || S.selSlot; if (!sl) return;
  const f = Math.round(S.t), a = curAnim(), tr = a && a.tracks['slot:' + sl.name];
  if (tr && tr.attachment && tr.attachment.some(q => q.t === f)) tr.attachment = tr.attachment.filter(q => q.t !== f); else setSlotKey(sl, f);
  afterKeyEdit();
}
function setActiveAttachment(sl, name) {
  sl = sl || S.selSlot; if (!sl) return false;
  const hasAtt = !name || (sl.attachments && sl.attachments[name]) || (sl.skinAtts && sl.skinAtts[S.skin] && sl.skinAtts[S.skin].attachments && sl.skinAtts[S.skin].attachments[name]);
  if (!hasAtt) return false;
  if (S.mode === 'animate') {
    setSlotAttachmentKey(sl, name, Math.round(S.t));
    if (name) S.selAttachment = name;
    afterKeyEdit();
    return true;
  }
  sl.activeAttachment = name || null;
  if (name) S.selAttachment = name;
  refresh(); commit();
  return true;
}
const SLOTF = [['name', 'Name', 'text'], ['x', 'Position', 'number', 'y'], ['rotation', 'Rotation', 'number'], ['scaleX', 'Scale', 'number', 'scaleY'], ['alpha', 'Alpha', 'number'], ['visible', 'Visible', 'checkbox'], ['color', 'Color', 'color'], ['blendMode', 'Blend', 'select']];
function buildSlotProps() {
  const sec = document.createElement('div'); sec.id = 'slotsec'; sec.hidden = true;
  let h = '<div class="ph">Slot</div>';
  h += '<div class="pr"><span>Name</span><div class="w2"><input data-s="name" type="text"></div></div>';
  h += '<div class="pr"><span>Bone</span><div class="w2"><select id="slotbonesel" title="Bone this slot is attached to"></select></div></div>';
  h += '<div class="pr"><span>Visible</span><div class="w2"><input data-s="visible" type="checkbox"></div></div>';
  h += '<div class="pr"><span>Color</span><div class="fld"><input data-s="color" type="color"></div><button class="kb" id="slotcolorkey" title="Key slot color at current frame">◆</button></div>';
  h += '<div class="pr"><span>Color Alpha</span><div class="w2"><div class="fld"><input data-s="colorAlpha" type="number" step="0.05" min="0" max="1"></div></div></div>';
  h += '<div class="pr"><span>Blend</span><div class="w2"><select data-s="blendMode"><option value="normal">Normal</option><option value="additive">Additive</option><option value="multiply">Multiply</option><option value="screen">Screen</option></select></div></div>';
  h += '<div class="pr"><span>Draw order</span><div class="w2 btns"><button data-o="back" title="Draw earlier (behind the previous slot)">◀</button><button data-o="fwd" title="Draw later (in front of the next slot)">▶</button><button data-o="bottom" title="Send to back">⇤</button><button data-o="top" title="Bring to front">⇥</button></div></div>';
  h += '<div class="pr"><span></span><div class="w2"><button data-o="del">Delete slot</button></div></div>';
  h += '<div class="ph">Attachment</div>';
  h += '<div class="pr"><span>Attachment</span><div class="w2 btns"><select id="slot-att-sel" style="flex:1;min-width:0"></select><button id="slot-att-add" title="Add attachment">+</button><button id="slot-att-ren" title="Rename attachment">✎</button><button id="slot-att-del" title="Remove attachment">✕</button></div></div>';
  h += '<div class="pr"><span>Active</span><div class="w2 btns"><input id="slot-att-act" type="checkbox"><button id="slotkey" title="Key active attachment on current frame (K)">Key</button></div></div>';
  h += '<div class="pr"><span>Image</span><div class="w2"><select data-s="image"></select></div></div><div class="pr"><span></span><div class="w2 mut" id="skinhint"></div></div>';
  const ATTF = [['x', 'Position', 'number', 'y'], ['rotation', 'Rotation', 'number'], ['scaleX', 'Scale', 'number', 'scaleY'], ['alpha', 'Alpha', 'number']];
  for (const [k, label, type, k2] of ATTF) {
    const i = (key, axis) => !axis ? `<div class="fld"><input data-s="${key}" type="${type}" ${type === 'number' ? 'step="any"' : ''}></div>` : `<div class="fld has-axis axis-${axis}"><span class="axis-badge">${axis.toUpperCase()}</span><input data-s="${key}" type="${type}" ${type === 'number' ? 'step="any"' : ''}></div>`;
    h += `<div class="pr"><span>${label}</span>${k2 ? i(k, 'x') + i(k2, 'y') : `<div class="w2">${i(k, null)}</div>`}</div>`;
  }
  h += '<div class="pr"><span></span><div class="w2"><button id="slot-att-mesh" title="Convert region attachment to deformable mesh">Convert to Mesh</button></div></div>';
  h += '<div class="pr" id="slot-mesh-props" hidden><span>Weights</span><div class="w2"><button id="slot-mesh-weights" title="Auto calculate bone weights">Weights</button></div></div>';

  sec.innerHTML = h; $('#props').appendChild(sec);
  $$('#slotsec input[data-s]').forEach(i => { if (i.type === 'number') scrubInput(i, i, (i.dataset.s === 'scaleX' || i.dataset.s === 'scaleY' || i.dataset.s === 'alpha' || i.dataset.s === 'colorAlpha') ? 0.05 : 1); });
  const slotBoneSel = $('#slotbonesel', sec); if (slotBoneSel) slotBoneSel.addEventListener('change', e => { const sl = S.selSlot, b = S.bones.find(x => x.name === e.target.value); if (sl && b) setSlotBone(sl, b, true); });
  const attSel = $('#slot-att-sel', sec); if (attSel) attSel.addEventListener('change', () => { S.selAttachment = attSel.value || null; syncSlotProps(); drawTree(); draw(); });
  const attAct = $('#slot-att-act', sec); if (attAct) attAct.addEventListener('change', () => { const sl = S.selSlot, tn = sl && (S.selAttachment || (curSkinAtt(sl) && curSkinAtt(sl).name)); if (tn) setActiveAttachment(sl, attAct.checked ? tn : null); });
  const attAdd = $('#slot-att-add', sec); if (attAdd) attAdd.addEventListener('click', () => { const sl = S.selSlot, n = sl && prompt('New attachment name:', uniqAttName(sl, 'attachment')); if (n) addAttachment(sl, n); });
  const attRen = $('#slot-att-ren', sec); if (attRen) attRen.addEventListener('click', () => { const sl = S.selSlot, o = sl && (S.selAttachment || (curSkinAtt(sl) && curSkinAtt(sl).name)), n = o && prompt('Rename attachment:', o); if (n) renameAttachment(sl, o, n); });
  const attDel = $('#slot-att-del', sec); if (attDel) attDel.addEventListener('click', () => { const sl = S.selSlot, o = sl && (S.selAttachment || (curSkinAtt(sl) && curSkinAtt(sl).name)); if (o) removeAttachment(sl, o); });
  const attMesh = $('#slot-att-mesh', sec); if (attMesh) attMesh.addEventListener('click', () => {
    const sl = S.selSlot, o = sl && (S.selAttachment || (curSkinAtt(sl) && curSkinAtt(sl).name));
    const target = sl && ((sl.attachments && sl.attachments[o]) || curSkinAtt(sl, o) || (sl.att && sl.att.name === o ? sl.att : null));
    if (target && target.type === 'mesh') convertMeshToRegion(sl, o);
    else if (target) convertAttachmentToMesh(sl, o);
  });
  const bMeshEdit = $('#slot-mesh-edit', sec); if (bMeshEdit) bMeshEdit.addEventListener('click', () => { const sl = S.selSlot, o = sl && (S.selAttachment || (curSkinAtt(sl) && curSkinAtt(sl).name)); if (o && typeof toggleMeshEdit === 'function') toggleMeshEdit(sl, o); });
  const bMeshTri = $('#slot-mesh-triangulate', sec); if (bMeshTri) bMeshTri.addEventListener('click', () => { const sl = S.selSlot, o = sl && (S.selAttachment || (curSkinAtt(sl) && curSkinAtt(sl).name)); if (o && typeof autoTriangulateActiveMesh === 'function') autoTriangulateActiveMesh(sl, o); });
  const bMeshWgt = $('#slot-mesh-weights', sec); if (bMeshWgt) bMeshWgt.addEventListener('click', () => {
    const sl = S.selSlot, o = sl && (S.selAttachment || (curSkinAtt(sl) && curSkinAtt(sl).name));
    const target = sl && ((sl.attachments && sl.attachments[o]) || curSkinAtt(sl, o) || (sl.att && sl.att.name === o ? sl.att : null));
    const hasWeights = Boolean(target && Array.isArray(target.weights) && target.weights.length > 0);
    if (hasWeights) {
      if (typeof clearWeightsActiveMesh === 'function') clearWeightsActiveMesh(sl, o);
    } else {
      if (typeof autoWeightsActiveMesh === 'function') autoWeightsActiveMesh(sl, o);
    }
  });

  sec.addEventListener('input', e => {
    const i = e.target, k = i.dataset.s, sl = S.selSlot; if (!k || !sl) return;
    if (k === 'color' || k === 'colorAlpha') {
      const curCol = (S.mode === 'animate' && sl.cColor !== undefined) ? sl.cColor : (sl.color || '#ffffffff');
      const rgba = hexToRgba(curCol);
      let next;
      if (k === 'color') {
        next = rgba[3] < 0.999 ? i.value + Math.round(rgba[3] * 255).toString(16).padStart(2, '0') : i.value;
      } else {
        const aVal = clamp(parseFloat(i.value) || 0, 0, 1);
        next = aVal >= 0.999 ? curCol.slice(0, 7) : curCol.slice(0, 7) + Math.round(aVal * 255).toString(16).padStart(2, '0');
      }
      if (S.mode === 'animate') {
        sl.cColor = next;
        if (S.autoKey) setSlotColorKey(sl, next, Math.round(S.t));
      } else {
        sl.color = next;
      }
      draw();
      return;
    }
    if (S.mode === 'animate') return;
    if (k === 'name') {
      const v = i.value.trim();
      if (v && !RESERVED.test(v) && !S.slots.some(o => o !== sl && o.name === v)) {
        for (const a of Object.values(S.anims)) {
          if (a.tracks['slot:' + sl.name]) {
            a.tracks['slot:' + v] = a.tracks['slot:' + sl.name];
            delete a.tracks['slot:' + sl.name];
          }
        }
        sl.name = v;
      }
      drawTree(); return;
    }
    if (k === 'visible') { sl.visible = i.checked; draw(); return; }
    if (k === 'blendMode') { sl.blendMode = i.value; draw(); return; }
    if (k === 'image') {
      const at = curSkinAtt(sl);
      if (S.skin === 'default') {
        if (!i.value) { if (at) at.image = ''; sl.att = null; }
        else if (sl.attachments && sl.attachments[i.value]) { sl.activeAttachment = i.value; S.selAttachment = i.value; }
        else if (at) { at.image = i.value; }
        else { sl.att = defaultAtt(sl.bone, i.value); S.selAttachment = sl.activeAttachment; }
      } else {
        const ph = S.selAttachment || sl.activeAttachment || (sl.att && sl.att.name) || (sl.attachments && Object.keys(sl.attachments)[0]) || 'default';
        if (!i.value) {
          removeSkinOverride(sl, S.skin, ph);
        } else {
          const def = (sl.attachments && sl.attachments[ph]) || sl.att;
          const newAtt = def ? { ...def, name: ph, image: i.value } : defaultAtt(sl.bone, i.value, ph);
          setSkinOverride(sl, S.skin, ph, newAtt);
        }
      }
      syncSlotProps(); draw(); return;
    }
    const at2 = curSkinAtt(sl); if (!at2) return; const v = parseFloat(i.value); if (isNaN(v)) return; at2[k] = k === 'alpha' ? clamp(v, 0, 1) : v;
    if (S.skin !== 'default' && sl.skinAtts && sl.skinAtts[S.skin]) Object.assign(sl.skinAtts[S.skin], at2);
    draw();
  });
  sec.addEventListener('change', e => {
    const k = e.target.dataset.s, sl = S.selSlot;
    if (k && sl) {
      if (S.mode === 'animate' && (k === 'color' || k === 'colorAlpha')) {
        if (S.autoKey) cleanTracks();
        syncSlotProps();
        commit();
        return;
      }
      if (S.mode !== 'animate') { syncSlotProps(); commit(); }
    }
  });
  sec.addEventListener('click', e => {
    if (e.target.closest('#slotkey')) return toggleSlotKey(S.selSlot);
    if (e.target.closest('#slotcolorkey')) return toggleSlotColorKey(S.selSlot);
    const b = e.target.closest('button[data-o]'), sl = S.selSlot; if (!b || !sl) return;
    if (b.dataset.o === 'del') { if (!needSetup('delete slots')) return; return removeSlot(sl); }
    moveSlotDrawOrder(sl, b.dataset.o);
  });
}
function syncSlotProps() {
  const sec = $('#slotsec'); if (!sec) return; const sl = S.selSlot; sec.hidden = !sl; if (!sl) return;
  const an = S.mode === 'animate';
  const boneSel = $('#slotbonesel', sec);
  if (boneSel) {
    const opts = S.bones.map(b => `<option value="${esc(b.name)}">${esc(b.name)}</option>`).join('');
    if (boneSel.innerHTML !== opts) boneSel.innerHTML = opts;
    boneSel.value = sl.bone ? sl.bone.name : '';
    boneSel.disabled = an;
  }
  const attKeys = Object.keys(sl.attachments || {});
  if (S.selAttachment && (!sl.attachments || !sl.attachments[S.selAttachment])) S.selAttachment = null;
  if (!S.selAttachment && sl.activeAttachment && sl.attachments && sl.attachments[sl.activeAttachment]) S.selAttachment = sl.activeAttachment;
  if (!S.selAttachment && attKeys.length > 0) S.selAttachment = attKeys[0];

  const at = curSkinAtt(sl);
  const curAttName = S.selAttachment || (at ? at.name : null) || sl.activeAttachment || (sl.att && sl.att.name);

  const attSel = $('#slot-att-sel', sec);
  if (attSel) {
    if (attKeys.length === 0) {
      attSel.innerHTML = '<option value="">(no attachments)</option>';
      attSel.value = '';
      attSel.disabled = true;
    } else {
      attSel.innerHTML = attKeys.map(k => `<option value="${esc(k)}">${esc(k)}${sl.activeAttachment === k ? ' (active)' : ''}</option>`).join('');
      attSel.value = S.selAttachment || '';
      attSel.disabled = an;
    }
  }

  const attAct = $('#slot-att-act', sec);
  if (attAct) {
    attAct.checked = !!(curAttName && sl.activeAttachment === curAttName);
    attAct.disabled = an || !curAttName;
  }

  const slotKeyBtn = $('#slotkey', sec);
  if (slotKeyBtn) {
    const sltr = an && curAnim() && curAnim().tracks['slot:' + sl.name], f = Math.round(S.t);
    slotKeyBtn.classList.toggle('on', Boolean(sltr && sltr.attachment && sltr.attachment.some(q => q.t === f)));
    slotKeyBtn.disabled = !an;
  }
  const slotColorKeyBtn = $('#slotcolorkey', sec);
  if (slotColorKeyBtn) {
    const sltr = an && curAnim() && curAnim().tracks['slot:' + sl.name], f = Math.round(S.t);
    slotColorKeyBtn.classList.toggle('on', Boolean(sltr && sltr.color && sltr.color.some(q => q.t === f)));
    slotColorKeyBtn.disabled = !an;
  }

  const bAdd = $('#slot-att-add', sec); if (bAdd) bAdd.disabled = an;
  const bRen = $('#slot-att-ren', sec); if (bRen) bRen.disabled = an || !curAttName;
  const bDel = $('#slot-att-del', sec); if (bDel) bDel.disabled = an || !curAttName;

  const bMesh = $('#slot-att-mesh', sec);
  if (bMesh) {
    const isMesh = at && at.type === 'mesh';
    bMesh.disabled = an || !curAttName;
    bMesh.textContent = isMesh ? 'Convert to Region' : 'Convert to Mesh';
  }

  const pMesh = $('#slot-mesh-props', sec);
  if (pMesh) {
    const isMesh = at && at.type === 'mesh';
    pMesh.hidden = !isMesh;
    const bMeshEdit = $('#slot-mesh-edit', sec);
    if (bMeshEdit) {
      const isEditing = Boolean(S.editMesh && S.editMesh.att === at);
      bMeshEdit.classList.toggle('on', isEditing);
      bMeshEdit.textContent = isEditing ? 'Exit Mesh' : 'Edit Mesh';
    }
    const bMeshWgt = $('#slot-mesh-weights', sec);
    if (bMeshWgt) {
      const hasWeights = Boolean(isMesh && Array.isArray(at.weights) && at.weights.length > 0);
      bMeshWgt.textContent = hasWeights ? 'Clear Weight' : 'Distribute Weight';
      bMeshWgt.title = hasWeights ? 'Clear all bone weights from mesh' : 'Auto calculate bone weights';
    }
  }

  const sel = $('[data-s=image]', sec);
  const sig = S.skin + '|' + Object.keys(S.images).join('|');
  if (sel.dataset.sig !== sig) {
    sel.innerHTML = '<option value="">' + (S.skin === 'default' ? '(none)' : '(use default skin)') + '</option>' + Object.keys(S.images).map(n => `<option>${esc(n)}</option>`).join('');
    sel.dataset.sig = sig;
  }
  sel.value = at ? at.image : '';
  sel.disabled = an;
  $('#skinhint').textContent = S.skin === 'default' ? '' : at ? 'Own attachment in skin "' + S.skin + '"' : 'Skin "' + S.skin + '" shows the default skin\'s attachment — choose an image to override it';

  const blendSel = $('select[data-s=blendMode]', sec);
  if (blendSel) { blendSel.value = sl.blendMode || 'normal'; blendSel.disabled = an; }

  $$('input[data-s]', sec).forEach(i => {
    const k = i.dataset.s;
    i.disabled = (an && k !== 'color' && k !== 'colorAlpha') || (!an && !at && k !== 'name' && k !== 'visible' && k !== 'color' && k !== 'colorAlpha');
    if (document.activeElement === i) return;
    const curCol = (an && sl.cColor !== undefined) ? sl.cColor : (sl.color || '#ffffffff');
    const curRgba = hexToRgba(curCol);
    const v = k === 'name' ? sl.name : k === 'visible' ? sl.visible : k === 'color' ? curCol.slice(0, 7) : k === 'colorAlpha' ? curRgba[3] : at ? at[k] : '';
    if (i.type === 'checkbox') i.checked = !!v; else i.value = typeof v === 'number' ? +v.toFixed(3) : (v ?? '');
    if (an && (k === 'color' || k === 'colorAlpha')) {
      const sltr = curAnim() && curAnim().tracks['slot:' + sl.name];
      const refCol = sltr && sltr.color ? sampColor(sltr.color, S.t, sl.color || '#ffffffff') : (sl.color || '#ffffffff');
      const refRgba = hexToRgba(refCol);
      i.classList.toggle('dirty', k === 'color' ? curCol.slice(0, 7) !== refCol.slice(0, 7) : Math.abs(curRgba[3] - refRgba[3]) > 1e-4);
    } else { i.classList.remove('dirty'); }
  });
  $$('button[data-o]', sec).forEach(b => b.disabled = an);
}
$('#bslot').onclick = newSlot; $('#bimg').onclick = attachSelectedImage;

