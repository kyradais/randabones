const uniqIk = base => { let n = base, i = 1; while (S.iks.some(k => k.name === n)) n = base + (++i); return n; };
const ikTargets = k => S.bones.filter(b => !k.bones.some(c => isUnder(b, c)));
function selectIk(k) { S.selSlot = null; selectOnly(null); S.selIk = k; S.selImage = null; if (S.mselImages) S.mselImages.clear(); refreshUI(); }
function startIk() { 
  if (!needSetup('create IK constraints')) return; if (S.ikPick) { S.ikPick = null; setTool(S.tool); return toast('IK constraint cancelled'); }
  let bs = sels(); if (bs.length < 1) return toast('Select 1 or more bones to constrain first (connected chain for multi-bone)');
  if (bs.length > 1) {
    
    const sorted = [];
    const set = new Set(bs);
    
    const roots = bs.filter(b => !set.has(b.parent));
    if (roots.length !== 1) return toast('Constrained bones must form a single connected hierarchy chain');
    let curr = roots[0];
    while (curr) {
      sorted.push(curr);
      const childInSet = kids(curr).filter(c => set.has(c));
      if (childInSet.length > 1) return toast('Constrained bones must form a single unbranched chain');
      curr = childInSet[0] || null;
    }
    if (sorted.length !== bs.length) return toast('Constrained bones must be directly connected in a continuous chain');
    bs = sorted;
  }
  S.ikPick = { bones: bs }; $('#hint').textContent = 'IK: click the target bone — or empty space to create one (Esc cancels)'; toast('Click the target bone, or empty space to create a new one');
}
function finishIk(target, x, y) {
  const bs = S.ikPick.bones; S.ikPick = null; setTool(S.tool);
  if (!target) { const root = S.bones[0], w = world(root), [lx, ly] = inv(w, x - w.x, y - w.y); let nm = 'ik_target', i = 1; while (S.bones.some(b => b.name === nm)) nm = 'ik_target' + (++i); target = mk(nm, root, rr(lx), rr(ly), 0, 40); }
  if (bs.some(b => isUnder(target, b))) return toast('The target cannot be a constrained bone or one of its children');
  const k = { name: uniqIk('ik'), bones: bs, target, mix: 1, bend: 1, stretch: false, compress: false, uniform: false, softness: 0, c: { mix: 1, bend: 1 } }; S.iks.push(k);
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
function moveIk(k, how) {
  const i = S.iks.indexOf(k); if (i < 0) return;
  S.iks.splice(i, 1);
  S.iks.splice(how === 'back' ? Math.max(0, i - 1) : how === 'fwd' ? Math.min(S.iks.length, i + 1) : how === 'bottom' ? 0 : S.iks.length, 0, k);
}
function buildIkProps() {
  const sec = document.createElement('div'); sec.id = 'iksec'; sec.hidden = true;
  const chk = (k, l) => `<div class="pr"><span>${l}</span><div class="w2"><input data-i="${k}" type="checkbox"></div></div>`;
  sec.innerHTML = '<div class="ph">IK constraint</div><div class="pr"><span>Name</span><div class="w2"><input data-i="name" type="text"></div></div>'
    + '<div class="pr"><span>Target</span><div class="w2"><select data-i="target"></select></div></div><div class="pr"><span>Bones</span><div class="w2 mut" id="ikbones"></div></div>'
    + '<div class="pr"><span>Mix</span><div class="fld"><input data-i="mix" type="number" step="0.05" min="0" max="1"></div><span></span><button class="kb" id="ikkey" title="Set / remove the IK key (mix + bend) at the current frame">◆</button></div>'
    + '<div class="pr"><span>Bend</span><div class="w2"><select data-i="bend"><option value="1">Positive</option><option value="-1">Negative</option></select></div></div>'
    + '<div class="pr"><span>Softness</span><div class="w2"><div class="fld"><input data-i="softness" type="number" step="1" min="0"></div></div></div>'
    + chk('stretch', 'Stretch') + chk('compress', 'Compress') + chk('uniform', 'Uniform')
    + '<div class="pr"><span>Order</span><div class="w2 btns"><button data-iko="back" title="Evaluate earlier (move up)">▲</button><button data-iko="fwd" title="Evaluate later (move down)">▼</button><button data-iko="bottom" title="Evaluate first (move to top)">⇤</button><button data-iko="top" title="Evaluate last (move to bottom)">⇥</button></div></div>'
    + '<div class="pr"><span></span><div class="w2"><button data-ikdel>Delete constraint</button></div></div>';
  $('#props').appendChild(sec);
  $$('#iksec input[type=number]').forEach(i => scrubInput(i, i, parseFloat(i.step) || 1));
  sec.addEventListener('input', e => {
    const i = e.target, f = i.dataset.i, k = S.selIk; if (!f || !k) return;
    if (f === 'mix') { const v = parseFloat(i.value); if (!isNaN(v)) ikEdit(k, 'mix', clamp(v, 0, 1)); }
    else if (f === 'bend') ikEdit(k, 'bend', +i.value < 0 ? -1 : 1);
    else if (S.mode === 'animate') return;
    else if (f === 'name') { const v = i.value.trim(); if (v && !RESERVED.test(v) && !S.iks.some(o => o !== k && o.name === v)) { for (const a of Object.values(S.anims)) if (a.tracks['ik:' + k.name]) { a.tracks['ik:' + v] = a.tracks['ik:' + k.name]; delete a.tracks['ik:' + k.name]; } k.name = v; } drawTree(); }
    else if (f === 'target') { const t = S.bones.find(b => b.name === i.value); if (t && ikTargets(k).includes(t)) k.target = t; }
    else if (f === 'softness') { const v = parseFloat(i.value); k.softness = isNaN(v) ? 0 : Math.max(0, v); }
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
    const ob = e.target.closest('button[data-iko]'), k = S.selIk;
    if (ob && k) {
      if (!needSetup('reorder constraints')) return;
      moveIk(k, ob.dataset.iko); refresh(); commit();
      return;
    }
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
  $$('button[data-iko]', sec).forEach(b => b.disabled = an);
  $('#ikkey', sec).classList.toggle('on', !!(an && tr && tr.ik && tr.ik.some(q => q.t === f)));
}
$('#bik').onclick = () => startIk();

