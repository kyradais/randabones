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
const reparentItems = b => { const ps = S.bones.filter(p => p !== b.parent && canReparent(b, p)).slice(0, 40).map(p => mi(p.name, () => reparent(b, p, null, true))); return ps.length ? ps : [mi('(no other parent)', null, { disabled: true })]; };
const curveItems = () => [mi('Linear', () => setCurve('linear')), mi('Stepped', () => setCurve('stepped')), mi('Bezier', () => setCurve([0.25, 0, 0.75, 1])), '-',
  { label: 'Easing', items: [['Ease in-out', [0.42, 0, 0.58, 1]], ['Ease in', [0.42, 0, 1, 1]], ['Ease out', [0, 0, 0.58, 1]], ['Back out (overshoot)', [0.34, 1.56, 0.64, 1]], ['Back in', [0.36, 0, 0.66, -0.56]]].map(([l, c]) => mi(l, () => setCurve(c))) }];
const showItems = () => ['bones', 'images', 'mesh', 'grid', 'axes'].map(k => mi(k[0].toUpperCase() + k.slice(1), () => { S.show[k] = !S.show[k]; $(`[data-show=${k}]`).classList.toggle('on', S.show[k]); draw(); }, { checked: S.show[k] }));
function boneMenu(b, at) { 
  const setup = S.mode === 'setup', an = !setup, many = sels().length > 1, items = [{ header: many ? sels().length + ' bones selected' : b.name }];
  items.push(mi('Rename…', () => {
    if (!needSetup('rename bones')) return;
    const n = askText('Rename bone "' + b.name + '" to:', b.name, S.bones.map(x => x.name).filter(x => x !== b.name));
    if (n) renameBone(b, n);
  }, { disabled: !setup || many }));
  items.push(mi(at ? 'Create child bone here' : 'Create child bone', () => { selectOnly(b); const t = at || tip(b); createBoneAt(t.x, t.y); }, { disabled: !setup }));
  items.push(mi(many ? 'Duplicate bones' : 'Duplicate', () => duplicateBones(), { key: 'Ctrl+D', disabled: !setup || tops().every(q => !q.parent) }), mi('Delete', () => removeBones(sels()), { key: 'Del', disabled: !setup || sels().every(q => !q.parent) }), '-');
  items.push(mi('IK constraint…', () => startIk(), { disabled: !setup || sels().length > 2 }), mi('Transform constraint…', () => startTc(), { disabled: !setup }), { label: 'Re-parent to', items: reparentItems(b), disabled: !setup || !b.parent }, '-');
  items.push({ label: 'Key', disabled: !an, items: [mi('All channels', () => setKey(), { key: 'K' }), '-', ...CHAN.map(ch => mi(CHLAB[ch], () => toggleKey(ch)))] }, mi('Reset pose', () => resetPose(), { disabled: !an }), '-');
  items.push(mi('Select children', () => selectChildren(b)), mi('Select all', () => selectAll(), { key: 'Ctrl+A' })); return items;
}
function slotMenu(sl) {
  const setup = S.mode === 'setup', i = S.slots.indexOf(sl), mv = how => () => { moveSlot(sl, how); refreshUI(); commit(); };
  const curAtt = curSkinAtt(sl) || (sl.activeAttachment && sl.attachments && sl.attachments[sl.activeAttachment]) || sl.att;
  const isMesh = Boolean(curAtt && curAtt.type === 'mesh');
  const hasWeights = Boolean(isMesh && Array.isArray(curAtt.weights) && curAtt.weights.length > 0);
  const items = [{ header: 'Slot ' + sl.name },
    mi('Rename…', () => {
      if (!needSetup('rename slots')) return;
      const n = askText('Rename slot "' + sl.name + '" to:', sl.name, S.slots.map(x => x.name).filter(x => x !== sl.name));
      if (n) renameSlot(sl, n);
    }, { disabled: !setup })
  ];

  if (!isMesh) {
    items.push(mi('Convert to Mesh', () => convertAttachmentToMesh(sl), { disabled: !setup || !curAtt }));
  } else {
    items.push(mi('Convert to Region', () => convertMeshToRegion(sl), { disabled: !setup || !curAtt }));
    if (!hasWeights) {
      items.push(mi('Distribute Weight', () => autoWeightsActiveMesh(sl), { disabled: !setup }));
    } else {
      items.push(mi('Clear Weight', () => clearWeightsActiveMesh(sl), { disabled: !setup }));
    }
  }

  items.push(
    mi('Bring to front', mv('top'), { disabled: !setup || i === S.slots.length - 1 }),
    mi('Bring forward', mv('fwd'), { disabled: !setup || i === S.slots.length - 1 }),
    mi('Send backward', mv('back'), { disabled: !setup || i === 0 }),
    mi('Send to back', mv('bottom'), { disabled: !setup || i === 0 }),
    '-',
    mi(sl.visible ? 'Hide' : 'Show', () => { sl.visible = !sl.visible; refreshUI(); commit(); }, { disabled: !setup }),
    mi('Delete slot', () => removeSlot(sl), { key: 'Del', disabled: !setup })
  );
  return items;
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
  if (d.bone) { const b = S.bones.find(q => q.name === d.bone); if (!b) return []; if (!sels().includes(b)) { selectOnly(b); S.selSlot = null; S.selAttachment = null; refreshUI(); } return boneMenu(b, null); }
  if (d.slot && d.att) {
    const sl = S.slots.find(q => q.name === d.slot); if (!sl) return [];
    const anName = d.att, a = (sl.attachments && sl.attachments[anName]) || (curSkinAtt && curSkinAtt(sl, anName)) || (sl.att && sl.att.name === anName ? sl.att : null); if (!a) return [];
    if (sl !== S.selSlot || S.selAttachment !== anName) { S.selSlot = sl; S.selAttachment = anName; selectOnly(sl.bone); refreshUI(); }
    const isActive = sl.activeAttachment === anName;
    const isMesh = a.type === 'mesh';
    const hasWeights = Boolean(isMesh && Array.isArray(a.weights) && a.weights.length > 0);

    const items = [
      { header: 'Attachment ' + anName },
      mi('Rename…', () => {
        if (!needSetup('rename attachments')) return;
        const n = askText('Rename attachment "' + anName + '" to:', anName, Object.keys(sl.attachments || {}).filter(x => x !== anName));
        if (n) renameAttachment(sl, anName, n);
      }, { disabled: !setup }),
      mi(isActive ? 'Deactivate' : 'Set as active', () => { sl.activeAttachment = isActive ? null : anName; refresh(); commit(); })
    ];

    if (!isMesh) {
      items.push(mi('Convert to Mesh', () => convertAttachmentToMesh(sl, anName), { disabled: !setup }));
    } else {
      items.push(mi('Convert to Region', () => convertMeshToRegion(sl, anName), { disabled: !setup }));
      items.push(mi(S.editMesh && S.editMesh.att === a ? 'Exit Mesh Edit' : 'Edit Mesh', () => toggleMeshEdit(sl, anName)));
      items.push(mi('Triangulate Mesh', () => autoTriangulateActiveMesh(sl, anName)));
      items.push(mi('Auto Trace Outline', () => generateMeshFromAlpha(sl, anName)));
      if (!hasWeights) {
        items.push(mi('Distribute Weight', () => autoWeightsActiveMesh(sl, anName), { disabled: !setup }));
      } else {
        items.push(mi('Clear Weight', () => clearWeightsActiveMesh(sl, anName), { disabled: !setup }));
      }
    }

    items.push(mi('Delete attachment', () => {
      if (!needSetup('delete attachments')) return;
      delete sl.attachments[anName];
      if (sl.activeAttachment === anName) sl.activeAttachment = Object.keys(sl.attachments)[0] || null;
      if (S.selAttachment === anName) S.selAttachment = sl.activeAttachment;
      refresh(); commit();
    }, { disabled: !setup }));

    return items;
  }
  if (d.slot) { const sl = S.slots.find(q => q.name === d.slot); if (!sl) return []; if (sl !== S.selSlot) { S.selSlot = sl; S.selAttachment = null; selectOnly(sl.bone); refreshUI(); } return slotMenu(sl); }
  if (d.ik) { const k = S.iks.find(q => q.name === d.ik); if (!k) return []; selectIk(k);
    const i = S.iks.indexOf(k), mv = how => () => { moveIk(k, how); refresh(); commit(); };
    return [{ header: 'IK ' + k.name },
      mi('Rename…', () => {
        if (!needSetup('rename IK constraints')) return;
        const n = askText('Rename IK constraint "' + k.name + '" to:', k.name, S.iks.map(x => x.name).filter(x => x !== k.name));
        if (n) renameConstraint('ik', k, n);
      }, { disabled: !setup }),
      mi('Bring to front', mv('top'), { disabled: !setup || i === S.iks.length - 1 }),
      mi('Bring forward', mv('fwd'), { disabled: !setup || i === S.iks.length - 1 }),
      mi('Send backward', mv('back'), { disabled: !setup || i === 0 }),
      mi('Send to back', mv('bottom'), { disabled: !setup || i === 0 }), '-',
      mi('Key mix / bend', () => { S.selIk = k; setKey(); }, { key: 'K', disabled: !an }),
      mi('Delete constraint', () => { if (!needSetup('delete IK constraints')) return; S.iks = S.iks.filter(x => x !== k); for (const a of Object.values(S.anims)) delete a.tracks['ik:' + k.name]; S.selIk = null; refresh(); commit(); }, { disabled: !setup })]; }
  if (d.tc) { const tc = S.tcs.find(q => q.name === d.tc); if (!tc) return []; selectTc(tc);
    const i = S.tcs.indexOf(tc), mv = how => () => { moveTc(tc, how); refresh(); commit(); };
    return [{ header: 'Transform ' + tc.name },
      mi('Rename…', () => {
        if (!needSetup('rename Transform constraints')) return;
        const n = askText('Rename Transform constraint "' + tc.name + '" to:', tc.name, S.tcs.map(x => x.name).filter(x => x !== tc.name));
        if (n) renameConstraint('tc', tc, n);
      }, { disabled: !setup }),
      mi('Bring to front', mv('top'), { disabled: !setup || i === S.tcs.length - 1 }),
      mi('Bring forward', mv('fwd'), { disabled: !setup || i === S.tcs.length - 1 }),
      mi('Send backward', mv('back'), { disabled: !setup || i === 0 }),
      mi('Send to back', mv('bottom'), { disabled: !setup || i === 0 }), '-',
      mi('Delete constraint', () => { if (!needSetup('delete Transform constraints')) return; S.tcs = S.tcs.filter(x => x !== tc); for (const a of Object.values(S.anims)) delete a.tracks['tc:' + tc.name]; S.selTc = null; refresh(); commit(); }, { disabled: !setup })]; }
  if (d.skin) return skinMenu(d.skin);
  if (d.event) return eventMenu(d.event);
  return [];
}
function skinMenu(n) { if (n !== S.skin) setSkin(n); const def = n === 'default'; return [{ header: 'Skin ' + n }, mi('New skin…', newSkin), mi('Duplicate…', dupSkin), mi('Rename…', renSkin, { disabled: def }), mi('Delete', delSkin, { disabled: def })]; }
function eventMenu(n) { const e = S.events.find(q => q.name === n); if (!e) return []; if (e !== S.selEvent) { S.selEvent = e; refreshUI(); } return [{ header: 'Event ' + n }, mi('Key at playhead', toggleEventKey, { disabled: S.mode !== 'animate' }), mi('New event…', newEvent), mi('Rename…', renEvent), mi('Delete', delEvent)]; }
function panelMenu(t) {
  const li = t.closest('li');
  if (li && li.dataset.img) { S.selImage = li.dataset.img; drawImages(); return [{ header: 'Image ' + li.dataset.img }, mi('Attach to the selected bone', attachSelectedImage, { disabled: S.mode !== 'setup' }), mi('Rename…', renameImage), mi('Remove', removeImage, { disabled: S.mode !== 'setup' }), '-', mi('Import images…', () => imgIn.click())]; }
  if (li && li.dataset.anim) { if (li.dataset.anim !== S.anim) useAnim(li.dataset.anim); return [{ header: 'Animation ' + S.anim }, mi('New…', newAnim), mi('Duplicate…', dupAnim), mi('Rename…', renAnim), mi('Delete', delAnim), '-', mi('Loop', toggleLoop, { checked: curAnim().loop })]; }
  if (li && li.dataset.skin) return skinMenu(li.dataset.skin);
  if (li && li.dataset.event) return eventMenu(li.dataset.event);
  if (li && li.dataset.slot) {
    const sl = S.slots.find(q => q.name === li.dataset.slot);
    if (sl) {
      if (sl !== S.selSlot) { S.selSlot = sl; S.selAttachment = null; selectOnly(sl.bone); refreshUI(); }
      return slotMenu(sl);
    }
  }
  const p = t.closest('.rpane, .dpane'); if (!p) return [];
  return { images: [mi('Import images…', () => imgIn.click())], anims: [mi('New animation…', newAnim)], skins: [mi('New skin…', newSkin)], events: [mi('New event…', newEvent)], drawOrder: [] }[p.dataset.p || p.dataset.dp] || [];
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
  if (t.closest('#tree, #treep')) {
    const row = t.closest('.ti');
    items = row ? treeMenu(row) : [
      mi('Collapse all', collapseAllTree),
      mi('Expand all', expandAllTree)
    ];
  }
  else if (t.closest('#right, #deck-setup')) items = panelMenu(t);
  else if (t.closest('#graph')) items = graphMenu(e);
  else if (t.closest('#tlbody')) items = dopesheetMenu(e);
  else if (t.closest('#viewport')) { const r = cv.getBoundingClientRect(); items = emptyMenu(wx(e.clientX - r.left), wy(e.clientY - r.top)); }
  showCtx(e.clientX, e.clientY, items);
});

