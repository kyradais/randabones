let D = null, panKey = false;
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, x = wx(px), y = wy(py);
  cv.setPointerCapture(e.pointerId);
  if (e.button === 1 || e.button === 2 || S.tool === 'pan' || panKey) { D = { type: 'pan', px, py, rc: e.button === 2, moved: 0 }; return; }
  if (S.ikPick) { finishIk(pick(px, py), x, y); return; }
  if (S.tcPick) { finishTc(pick(px, py), x, y); return; }
  if (S.editMesh && S.editMesh.att) {
    const sl = S.editMesh.slot, at = S.editMesh.att;
    const vHit = typeof hitTestMeshVertex === 'function' ? hitTestMeshVertex(at, sl, px, py, 9) : -1;
    if (vHit >= 0) {
      if (e.shiftKey || e.ctrlKey || e.metaKey) {
        if (S.editMesh.sel.has(vHit)) S.editMesh.sel.delete(vHit);
        else S.editMesh.sel.add(vHit);
      } else {
        if (!S.editMesh.sel.has(vHit)) {
          S.editMesh.sel.clear();
          S.editMesh.sel.add(vHit);
        }
      }
      D = { type: 'mesh_vert', sl, at, px0: px, py0: py, wx0: x, wy0: y, moved: false, items: [...S.editMesh.sel].map(vi => ({ i: vi, x0: at.vertices[vi * 2], y0: at.vertices[vi * 2 + 1] })) };
      refreshUI();
      return;
    }
    const m = attWorld(sl), [lx, rawLy] = inv(m, x - m.x, y - m.y), ly = -rawLy;
    if (S.editMesh.tool === 'create') {
      const nearEdge = typeof hitTestMeshHullEdge === 'function' ? hitTestMeshHullEdge(at, lx, ly, 14 / S.v.z) : -1;
      const isInside = typeof pointInPolygon === 'function' && pointInPolygon(lx, ly, at.vertices, at.hull || Math.floor(at.vertices.length / 2));
      if (nearEdge >= 0 || isInside) {
        const newIdx = insertMeshVertex(at, lx, ly, nearEdge);
        if (newIdx >= 0) {
          S.editMesh.sel.clear();
          S.editMesh.sel.add(newIdx);
          commit();
          refresh();
          return;
        }
      }
    }
    if (!e.shiftKey && !e.ctrlKey) {
      S.editMesh.sel.clear();
    }
    D = { type: 'box', x0: px, y0: py, x1: px, y1: py, add: e.shiftKey || e.ctrlKey };
    refreshUI();
    return;
  }
  if (S.tool === 'create') { if (S.mode === 'animate') return toast('Switch to Setup mode to create bones'); D = { type: 'create', x0: sp(x), y0: sp(y), x1: sp(x), y1: sp(y) }; return; }
  const hit = pick(px, py), sl = hit ? null : pickSlot(x, y), add = e.ctrlKey || e.metaKey || (S.tool === 'select' && e.shiftKey);
  if (hit && add) { toggleSel(hit); S.selSlot = null; S.ksel.clear(); refreshUI(); return; }
  if (hit) {
    if (sels().includes(hit)) { if (hit !== S.sel || S.selSlot || S.selIk || S.selTc) { S.sel = hit; S.mp = hit; S.selSlot = null; S.selIk = null; S.selTc = null; S.ksel.clear(); refreshUI(); } }
    else { selectOnly(hit); S.selSlot = null; S.ksel.clear(); refreshUI(); }
  }
  else if (sl) {
    if (add) {
      if (typeof toggleSelSlot === 'function') toggleSelSlot(sl);
      else { S.selSlot = sl; selectOnly(sl.bone); }
      S.ksel.clear(); refreshUI();
    } else {
      const curSelected = typeof selsSlots === 'function' ? selsSlots() : (S.selSlot ? [S.selSlot] : []);
      if (curSelected.includes(sl)) {
        if (sl !== S.selSlot) {
          S.selSlot = sl;
          S.msp = sl;
          S.selAttachment = null;
          selectOnly(sl.bone);
          S.ksel.clear(); refreshUI();
        }
      } else {
        if (typeof selectOnlySlot === 'function') selectOnlySlot(sl);
        else { S.selSlot = sl; selectOnly(sl.bone); }
        S.ksel.clear(); refreshUI();
      }
    }
  }
  else if (S.tool === 'select') { D = { type: 'box', x0: px, y0: py, x1: px, y1: py, add }; return; } 
  else if (S.sel || S.selSlot || S.selImage || (S.mselImages && S.mselImages.size)) {
    selectOnly(null); S.selSlot = null; S.selAttachment = null;
    if (S.mselSlots) S.mselSlots.clear();
    S.selImage = null; if (S.mselImages) S.mselImages.clear();
    S.ksel.clear(); refreshUI();
  }
  if (hit && S.tool === 'translate') D = { type: 'move', x, y, p0: { ...world(hit) }, items: tops().map(b => ({ b, lx: b.c.x, ly: b.c.y })) };
  if (hit && S.tool === 'rotate') { const w = world(hit); D = { type: 'rot', a0: deg(Math.atan2(y - w.y, x - w.x)), items: tops().map(b => ({ b, r0: world(b).r })) }; }
  if (hit && S.tool === 'scale') { const w = world(hit); D = { type: 'scale', d0: Math.max(Math.hypot(x - w.x, y - w.y), 10 / S.v.z), items: tops().map(b => ({ b, sx0: b.c.scaleX, sy0: b.c.scaleY })) }; }
  if (sl && ['translate', 'rotate', 'scale'].includes(S.tool)) {
    if (S.mode === 'animate') return toast('Switch to Setup mode to edit attachments');
    const at = curSkinAtt(sl); if (!at) return toast("This slot shows the default skin's image — choose an image for it in Properties to edit it in this skin");
    const m = attWorld(sl);
    const targetSlots = (typeof selsSlots === 'function' && selsSlots().includes(sl)) ? selsSlots() : [sl];
    const items = targetSlots.map(s => {
      const a = curSkinAtt(s);
      return a ? { sl: s, at: a, ax: a.x, ay: a.y, r0: a.rotation, sx0: a.scaleX, sy0: a.scaleY } : null;
    }).filter(Boolean);
    if (S.tool === 'translate') D = { type: 'atrans', x, y, ax: at.x, ay: at.y, items };
    if (S.tool === 'rotate') D = { type: 'arot', a0: deg(Math.atan2(y - m.y, x - m.x)), r0: at.rotation, items };
    if (S.tool === 'scale') D = { type: 'ascale', sx0: at.scaleX, sy0: at.scaleY, d0: Math.max(Math.hypot(x - m.x, y - m.y), 10 / S.v.z), items };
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
  else if (D.type === 'mesh_vert') {
    if (!D.moved) {
      if (Math.hypot(px - D.px0, py - D.py0) < 4) return;
      D.moved = true;
    }
    const m = attWorld(D.sl);
    const [lx, rawLy] = inv(m, x - m.x, y - m.y), ly = -rawLy;
    const [lx0, rawLy0] = inv(m, D.wx0 - m.x, D.wy0 - m.y), ly0 = -rawLy0;
    const dx = lx - lx0, dy = ly - ly0;
    for (const it of D.items) {
      D.at.vertices[it.i * 2] = r1(it.x0 + dx);
      D.at.vertices[it.i * 2 + 1] = r1(it.y0 + dy);
    }
  } else if (D.type === 'move') {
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
  } else if (D.type === 'atrans' && D.items && D.items.length) {
    for (const it of D.items) {
      const [dx, dy] = toLocalVec(it.sl.bone, x - D.x, y - D.y);
      it.at.x = r1(it.ax + dx);
      it.at.y = r1(it.ay + dy);
    }
    syncSlotProps();
  } else if (D.type === 'arot' && D.items && D.items.length && S.selSlot) {
    const m = attWorld(S.selSlot), da = deg(Math.atan2(y - m.y, x - m.x)) - D.a0;
    for (const it of D.items) {
      it.at.rotation = r1(wrap(it.r0 + da));
    }
    syncSlotProps();
  } else if (D.type === 'ascale' && D.items && D.items.length && S.selSlot) {
    const m = attWorld(S.selSlot), f = Math.max(Math.hypot(x - m.x, y - m.y) / D.d0, .01), r3 = n => Math.round(n * 1000) / 1000;
    for (const it of D.items) {
      if (!e.altKey) it.at.scaleX = r3(it.sx0 * f);
      if (!e.shiftKey) it.at.scaleY = r3(it.sy0 * f);
    }
    syncSlotProps();
  }
  draw();
});
cv.addEventListener('pointerup', e => {
  if (D && D.type === 'mesh_vert') {
    const wasMoved = D.moved, sl = D.sl, at = D.at;
    D = null;
    if (wasMoved) {
      if (S.mode === 'animate') {
        if (typeof setDeformKey === 'function') {
          if (S.autoKey) {
            setDeformKey(sl, at, Math.round(S.t));
            cleanTracks();
          }
        }
      }
      commit();
    }
    if (typeof updateMeshPanel === 'function') updateMeshPanel();
    refreshUI();
    return;
  }
  if (D && D.type === 'pan' && D.rc && D.moved < 4) { D = null; lastCtx = performance.now(); openViewportMenu(e.clientX, e.clientY); return; }
  if (D && D.type === 'box') {
    const bx = D; D = null;
    if (S.editMesh && S.editMesh.att) {
      if (Math.hypot(bx.x1 - bx.x0, bx.y1 - bx.y0) <= 4) {
        if (!bx.add) S.editMesh.sel.clear();
      } else {
        const x0 = Math.min(bx.x0, bx.x1), x1 = Math.max(bx.x0, bx.x1), y0 = Math.min(bx.y0, bx.y1), y1 = Math.max(bx.y0, bx.y1);
        const inR = (a, b) => a >= x0 && a <= x1 && b >= y0 && b <= y1;
        const sl = S.editMesh.slot, at = S.editMesh.att, m = attWorld(sl);
        const verts = (typeof computeDeformedVertices === 'function') ? (computeDeformedVertices(at, sl) || at.vertices) : at.vertices;
        const n = Math.floor(verts.length / 2);
        if (!bx.add) S.editMesh.sel.clear();
        for (let i = 0; i < n; i++) {
          const vx = verts[i * 2], vy = -verts[i * 2 + 1];
          const wx = m.a * vx + m.b * vy + m.x, wy = m.c * vx + m.d * vy + m.y;
          if (inR(sx(wx), sy(wy))) S.editMesh.sel.add(i);
        }
      }
      if (typeof updateMeshPanel === 'function') updateMeshPanel();
      refreshUI();
      return;
    }
    if (Math.hypot(bx.x1 - bx.x0, bx.y1 - bx.y0) <= 4) {
      if (!bx.add && (S.sel || S.selSlot || (S.mselSlots && S.mselSlots.size) || S.selImage || (S.mselImages && S.mselImages.size))) {
        selectOnly(null); S.selSlot = null; S.selAttachment = null; if (S.mselSlots) S.mselSlots.clear();
        S.selImage = null; if (S.mselImages) S.mselImages.clear(); S.ksel.clear(); refreshUI();
      } else draw();
      return;
    }
    const x0 = Math.min(bx.x0, bx.x1), x1 = Math.max(bx.x0, bx.x1), y0 = Math.min(bx.y0, bx.y1), y1 = Math.max(bx.y0, bx.y1), inR = (a, b) => a >= x0 && a <= x1 && b >= y0 && b <= y1;
    const hits = S.bones.filter(b => {
      if (typeof isBoneLocked === 'function' && isBoneLocked(b)) return false;
      if (typeof isBoneHidden === 'function' && isBoneHidden(b)) return false;
      const w = world(b), t = tip(b);
      return [[w.x, w.y], [(w.x + t.x) / 2, (w.y + t.y) / 2], [t.x, t.y]].some(([a, b2]) => inR(sx(a), sy(b2)));
    });
    const curSlots = (typeof curDrawSlots === 'function') ? curDrawSlots() : S.slots;
    const hitSlots = curSlots.filter(sl => {
      if (typeof isSlotLocked === 'function' && isSlotLocked(sl)) return false;
      if (typeof isSlotHidden === 'function' && isSlotHidden(sl)) return false;
      if (!sl.visible) return false;
      const at0 = (typeof ac === 'function') ? ac(sl) : null;
      if (!at0) return false;
      const imgId = S.images && S.images[at0.image];
      const st = imgId && typeof IMGSTORE !== 'undefined' ? IMGSTORE[imgId] : null;
      if (!st || !st.w) return false;
      const m = attWorld(sl);
      const hw = st.w / 2, hh = st.h / 2;
      const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([u, v]) => [
        sx(m.a * u + m.b * v + m.x),
        sy(m.c * u + m.d * v + m.y)
      ]);
      const minX = Math.min(...pts.map(p => p[0])), maxX = Math.max(...pts.map(p => p[0]));
      const minY = Math.min(...pts.map(p => p[1])), maxY = Math.max(...pts.map(p => p[1]));
      return !(maxX < x0 || minX > x1 || maxY < y0 || minY > y1);
    });

    const prevBones = bx.add ? sels() : [];
    const allBones = [...new Set([...prevBones, ...hits])];
    const prevSlots = bx.add ? (typeof selsSlots === 'function' ? selsSlots() : (S.selSlot ? [S.selSlot] : [])) : [];
    const allSlots = [...new Set([...prevSlots, ...hitSlots])];

    if (allBones.length || allSlots.length) {
      if (allBones.length) {
        S.msel = new Set(allBones);
        S.sel = hits.length ? hits[hits.length - 1] : allBones[allBones.length - 1];
        S.mp = S.sel;
      } else {
        selectOnly(allSlots.length ? allSlots[allSlots.length - 1].bone : null);
      }
      if (allSlots.length) {
        S.mselSlots = new Set(allSlots);
        S.selSlot = hitSlots.length ? hitSlots[hitSlots.length - 1] : allSlots[allSlots.length - 1];
        S.msp = S.selSlot;
        S.selAttachment = null;
      } else {
        S.selSlot = null;
        S.msp = null;
        S.selAttachment = null;
        if (S.mselSlots) S.mselSlots.clear();
      }
    } else {
      selectOnly(null);
      S.selSlot = null;
      S.selAttachment = null;
      if (S.mselSlots) S.mselSlots.clear();
    }
    S.ksel.clear();
    refreshUI();
    const parts = [];
    if (allBones.length) parts.push(allBones.length + ' bone' + (allBones.length > 1 ? 's' : ''));
    if (allSlots.length) parts.push(allSlots.length + ' slot' + (allSlots.length > 1 ? 's' : ''));
    if (allBones.length + allSlots.length > 1) toast(parts.join(', ') + ' selected');
    return;
  }
  if (D && D.type === 'create') {
    const par = S.sel || S.bones[0], p = world(par), [lx, ly] = inv(p, D.x0 - p.x, D.y0 - p.y);
    let len = Math.hypot(D.x1 - D.x0, D.y1 - D.y0), ang = deg(Math.atan2(D.y1 - D.y0, D.x1 - D.x0));
    const clickOnly = len < 5;
    if (clickOnly) { len = 80; ang = 0; }
    const nb = mk(uniq('bone'), par, rr(lx), rr(ly), 0, 1); nb.rotation = nb.c.rotation = rr(wrap(solveRotation(nb, ang)));
    const nw = world(nb); { const L = len / (Math.hypot(nw.a, nw.c) || 1); nb.length = Math.max(1, S.snap ? Math.round(L * 1000) / 1000 : Math.round(L)); }
    S.sel = nb;
    autoBindSlot(nb, D.x0, D.y0, clickOnly ? D.x0 + 80 : D.x1, clickOnly ? D.y0 : D.y1);
    refresh();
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

