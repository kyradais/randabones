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
function reprojectAtt(at, oldBone, newBone) {
  if (!at) return;
  const W = world(oldBone), P = world(newBone);
  const r = rad(at.rotation || 0), sx = at.scaleX ?? 1, sy = at.scaleY ?? 1;
  const la = Math.cos(r) * sx, lb = -Math.sin(r) * sy, lc = Math.sin(r) * sx, ld = Math.cos(r) * sy;
  const xw = W.a * (at.x || 0) + W.b * (at.y || 0) + W.x, yw = W.c * (at.x || 0) + W.d * (at.y || 0) + W.y;
  const aw = W.a * la + W.b * lc, cw = W.c * la + W.d * lc, bw = W.a * lb + W.b * ld, dw = W.c * lb + W.d * ld;
  const [nlx, nly] = inv(P, xw - P.x, yw - P.y), [nla, nlc] = inv(P, aw, cw), [nlb, nld] = inv(P, bw, dw);
  const gx = sx < 0 ? -1 : 1, gy = sy < 0 ? -1 : 1;
  const rot = deg(Math.atan2(nlc * gx, nla * gx));
  const r3 = n => Math.round(n * 1000) / 1000, r2 = n => Math.round(n * 100) / 100;
  at.x = r3(nlx); at.y = r3(nly); at.rotation = r2(wrap(rot));
  at.scaleX = r3(Math.hypot(nla, nlc) * gx); at.scaleY = r3(Math.hypot(nlb, nld) * gy);
}
function setSlotBone(sl, newBone, keepWorld = true, doCommit = true) {
  if (!sl || !newBone || !needSetup('change slot bone')) return false;
  const oldBone = sl.bone;
  if (oldBone === newBone) return true;
  if (keepWorld) {
    const seen = new Set();
    const fix = at => { if (at && !seen.has(at)) { seen.add(at); reprojectAtt(at, oldBone, newBone); } };
    if (sl.attachments) Object.values(sl.attachments).forEach(fix);
    if (sl.att) fix(sl.att);
    if (sl.skinAtts) {
      Object.values(sl.skinAtts).forEach(sk => {
        if (sk.attachments) Object.values(sk.attachments).forEach(fix);
        else if (sk.image) fix(sk);
      });
    }
  }
  sl.bone = newBone;
  S.selSlot = sl;
  selectOnly(newBone);
  refresh();
  if (doCommit) commit();
  toast('Slot "' + sl.name + '" attached to bone "' + newBone.name + '"');
  return true;
}
function slotHitSegment(sl, x0, y0, x1, y1) {
  const at0 = (typeof ac === 'function') ? ac(sl) : null;
  if (!at0 || !sl.visible) return false;
  const imgId = S.images && S.images[at0.image];
  const st = imgId && typeof IMGSTORE !== 'undefined' ? IMGSTORE[imgId] : null;
  if (!st || !st.w) return false;
  const m = attWorld(sl);
  const [u0, v0] = inv(m, x0 - m.x, y0 - m.y);
  const [u1, v1] = inv(m, x1 - m.x, y1 - m.y);
  const hw = st.w / 2, hh = st.h / 2;
  let t0 = 0, t1 = 1;
  const du = u1 - u0, dv = v1 - v0;
  for (const [p, q] of [[-du, u0 + hw], [du, hw - u0], [-dv, v0 + hh], [dv, hh - v0]]) {
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
      else { if (r < t0) return false; if (r < t1) t1 = r; }
    }
  }
  return t0 <= t1;
}
function autoBindSlot(nb, x0, y0, x1, y1) {
  if (!nb || S.mode === 'animate') return null;
  const list = (typeof curDrawSlots === 'function') ? curDrawSlots() : S.slots;
  let target = null;
  if (S.selSlot && slotHitSegment(S.selSlot, x0, y0, x1, y1)) {
    target = S.selSlot;
  } else {
    for (let i = list.length - 1; i >= 0; i--) {
      if (slotHitSegment(list[i], x0, y0, x1, y1)) {
        target = list[i];
        break;
      }
    }
  }
  if (target && target.bone !== nb) {
    setSlotBone(target, nb, true, false);
    return target;
  }
  return null;
}
let dragBone = null, dragIk = null, dragTc = null, dragSlot = null;
const treeEl = $('#tree'), clearMarks = () => $$('#tree .ti').forEach(r => r.classList.remove('drop-into', 'drop-before', 'drop-after'));
function dropInfo(e) {
  if (dragBone) {
    const row = e.target.closest && e.target.closest('.ti[data-bone]'); if (!row) return null;
    const t = S.bones.find(x => x.name === row.dataset.bone); if (!t) return null;
    const rc = row.getBoundingClientRect(), f = (e.clientY - rc.top) / (rc.height || 1); let zone = f < .28 ? 'before' : f > .72 ? 'after' : 'into';
    if (!t.parent) zone = 'into'; 
    const np = zone === 'into' ? t : t.parent;
    if (!canReparent(dragBone, np) || (zone !== 'into' && t === dragBone)) return null;
    let before = null; if (zone === 'before') before = t; else if (zone === 'after') { const sib = kids(np).filter(x => x !== dragBone); before = sib[sib.indexOf(t) + 1] || null; }
    return { type: 'bone', row, zone, np, before };
  }
  if (dragIk) {
    const row = e.target.closest && e.target.closest('[data-ik]'); if (!row) return null;
    const t = S.iks.find(x => x.name === row.dataset.ik); if (!t || t === dragIk) return null;
    const rc = row.getBoundingClientRect ? row.getBoundingClientRect() : { top: 0, height: 20 }, f = (e.clientY - (rc.top || 0)) / (rc.height || 20);
    const zone = f <= .5 ? 'before' : 'after';
    return { type: 'ik', row, zone, target: t };
  }
  if (dragTc) {
    const row = e.target.closest && e.target.closest('[data-tc]'); if (!row) return null;
    const t = S.tcs.find(x => x.name === row.dataset.tc); if (!t || t === dragTc) return null;
    const rc = row.getBoundingClientRect ? row.getBoundingClientRect() : { top: 0, height: 20 }, f = (e.clientY - (rc.top || 0)) / (rc.height || 20);
    const zone = f <= .5 ? 'before' : 'after';
    return { type: 'tc', row, zone, target: t };
  }
  if (dragSlot) {
    const row = e.target.closest && e.target.closest('.ti[data-bone]'); if (!row) return null;
    const t = S.bones.find(x => x.name === row.dataset.bone); if (!t) return null;
    return { type: 'slot', row, zone: 'into', targetBone: t };
  }
  return null;
}
treeEl.addEventListener('dragstart', e => {
  const rowIk = e.target.closest && e.target.closest('[data-ik]'), k = rowIk && S.iks.find(x => x.name === rowIk.dataset.ik);
  if (rowIk && k) {
    if (S.mode === 'animate') { e.preventDefault(); toast('Switch to Setup mode to reorder constraints'); return; }
    dragIk = k; rowIk.classList.add('dragging'); if (e.dataTransfer) { e.dataTransfer.setData('text/x-randabones-ik', k.name); e.dataTransfer.effectAllowed = 'move'; }
    return;
  }
  const rowTc = e.target.closest && e.target.closest('[data-tc]'), tc = rowTc && S.tcs.find(x => x.name === rowTc.dataset.tc);
  if (rowTc && tc) {
    if (S.mode === 'animate') { e.preventDefault(); toast('Switch to Setup mode to reorder constraints'); return; }
    dragTc = tc; rowTc.classList.add('dragging'); if (e.dataTransfer) { e.dataTransfer.setData('text/x-randabones-tc', tc.name); e.dataTransfer.effectAllowed = 'move'; }
    return;
  }
  const rowSlot = e.target.closest && e.target.closest('.ti[data-slot]'), sl = rowSlot && S.slots.find(x => x.name === rowSlot.dataset.slot);
  if (rowSlot && sl) {
    if (S.mode === 'animate') { e.preventDefault(); toast('Switch to Setup mode to re-parent slots'); return; }
    dragSlot = sl; rowSlot.classList.add('dragging'); if (e.dataTransfer) { e.dataTransfer.setData('text/x-randabones-slot', sl.name); e.dataTransfer.effectAllowed = 'move'; }
    return;
  }
  const rowBone = e.target.closest && e.target.closest('.ti[data-bone]'), b = rowBone && S.bones.find(x => x.name === rowBone.dataset.bone);
  if (rowBone && b) {
    if (!b.parent || S.mode === 'animate') { e.preventDefault(); if (b.parent) toast('Switch to Setup mode to re-parent bones'); return; }
    dragBone = b; rowBone.classList.add('dragging'); if (e.dataTransfer) { e.dataTransfer.setData('text/x-randabones-bone', b.name); e.dataTransfer.effectAllowed = 'move'; }
    return;
  }
});
treeEl.addEventListener('dragover', e => { clearMarks(); const d = dropInfo(e); if (!d) return; e.preventDefault(); d.row.classList.add('drop-' + d.zone); if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'; });
treeEl.addEventListener('dragleave', e => { if (!treeEl.contains(e.relatedTarget)) clearMarks(); });
treeEl.addEventListener('drop', e => {
  const d = dropInfo(e), b = dragBone, k = dragIk, tc = dragTc, sl = dragSlot;
  clearMarks(); dragBone = null; dragIk = null; dragTc = null; dragSlot = null; if (!d) return;
  e.preventDefault();
  if (d.type === 'bone' && b) reparent(b, d.np, d.before, !e.shiftKey);
  else if (d.type === 'slot' && sl) setSlotBone(sl, d.targetBone, !e.shiftKey);
  else if (d.type === 'ik' && k) {
    const curIdx = S.iks.indexOf(k); if (curIdx < 0) return;
    S.iks.splice(curIdx, 1);
    const tgtIdx = S.iks.indexOf(d.target);
    const insIdx = d.zone === 'before' ? tgtIdx : tgtIdx + 1;
    S.iks.splice(insIdx, 0, k);
    refresh(); commit();
  }
  else if (d.type === 'tc' && tc) {
    const curIdx = S.tcs.indexOf(tc); if (curIdx < 0) return;
    S.tcs.splice(curIdx, 1);
    const tgtIdx = S.tcs.indexOf(d.target);
    const insIdx = d.zone === 'before' ? tgtIdx : tgtIdx + 1;
    S.tcs.splice(insIdx, 0, tc);
    refresh(); commit();
  }
});
treeEl.addEventListener('dragend', () => { clearMarks(); $$('#tree .dragging').forEach(r => r.classList.remove('dragging')); dragBone = null; dragIk = null; dragTc = null; dragSlot = null; });

