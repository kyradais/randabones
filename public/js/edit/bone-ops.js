function removeBone(b) { return removeBones(b ? [b] : []); }
function removeBones(list) {
  if (S.mode === 'animate') return toast('Switch to Setup mode to delete bones');
  const targets = list.filter(b => b && b.parent); if (!targets.length) return toast('The root bone cannot be deleted');
  const del = new Set(); targets.forEach(function walk(x) { del.add(x); kids(x).forEach(walk); });
  const par = targets[0].parent; S.bones = S.bones.filter(x => !del.has(x)); selectOnly(del.has(par) ? S.bones[0] : par);
  for (const a of Object.values(S.anims)) del.forEach(x => delete a.tracks[x.name]);
  S.slots = S.slots.filter(sl => !del.has(sl.bone)); if (S.selSlot && !S.slots.includes(S.selSlot)) S.selSlot = null;
  const gone = S.iks.filter(k => k.bones.some(b => del.has(b)) || del.has(k.target)); S.iks = S.iks.filter(k => !gone.includes(k)); gone.forEach(k => { for (const a of Object.values(S.anims)) delete a.tracks['ik:' + k.name]; });
  const goneTc = S.tcs.filter(k => k.bones.some(b => del.has(b)) || del.has(k.target)); S.tcs = S.tcs.filter(k => !goneTc.includes(k)); goneTc.forEach(k => { for (const a of Object.values(S.anims)) delete a.tracks['tc:' + k.name]; });
  if (S.selTc && !S.tcs.includes(S.selTc)) S.selTc = null;
  refresh(); commit();
}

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
  for (const [o, n] of map) for (const sl of S.slots.filter(q => q.bone === o)) {
    const dupAtts = {};
    if (sl.attachments) for (const [k, v] of Object.entries(sl.attachments)) dupAtts[k] = { ...v };
    const dupSl = initSlotAtt({
      name: uniqSlot(sl.name), bone: n, visible: sl.visible,
      color: sl.color || '#ffffff', blendMode: sl.blendMode || 'normal',
      attachments: dupAtts, activeAttachment: sl.activeAttachment || null,
      skinAtts: sl.skinAtts ? JSON.parse(JSON.stringify(sl.skinAtts)) : {}
    });
    S.slots.splice(S.slots.indexOf(sl) + 1, 0, dupSl);
  }
  for (const a of Object.values(S.anims)) for (const [o, n] of map) if (a.tracks[o.name]) a.tracks[n.name] = JSON.parse(JSON.stringify(a.tracks[o.name]));
  const ikClones = [];
  for (const k of S.iks) {
    if (k.bones.every(b => map.has(b)) && map.has(k.target)) {
      const clonedBones = k.bones.map(b => map.get(b));
      const clonedTarget = map.get(k.target);
      const nk = { name: uniqIk(k.name), bones: clonedBones, target: clonedTarget, mix: k.mix, bend: k.bend, stretch: k.stretch, compress: k.compress, uniform: k.uniform, softness: k.softness || 0, c: { mix: k.mix, bend: k.bend } };
      ikClones.push(nk);
      for (const a of Object.values(S.anims)) {
        if (a.tracks['ik:' + k.name]) a.tracks['ik:' + nk.name] = JSON.parse(JSON.stringify(a.tracks['ik:' + k.name]));
      }
    }
  }
  ikClones.forEach(k => S.iks.push(k));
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
function createBoneAt(x, y) { 
  if (!needSetup('create bones')) return; const par = S.sel || S.bones[0], p = world(par), [lx, ly] = inv(p, x - p.x, y - p.y), nb = mk(uniq('bone'), par, rr(lx), rr(ly), 0, 1);
  nb.rotation = nb.c.rotation = rr(wrap(solveRotation(nb, 0))); const nw = world(nb); nb.length = Math.max(1, Math.round(80 / (Math.hypot(nw.a, nw.c) || 1))); selectOnly(nb); S.selSlot = null; refresh(); commit();
}

