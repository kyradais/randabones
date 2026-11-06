const uniqTc = base => { let n = base, i = 1; while (S.tcs.some(k => k.name === n)) n = base + (++i); return n; };
const tcTargets = tc => S.bones.filter(b => !tc.bones.some(c => isUnder(b, c)));
function selectTc(tc) { S.selSlot = null; S.selIk = null; selectOnly(null); S.selTc = tc; S.selImage = null; if (S.mselImages) S.mselImages.clear(); refreshUI(); }

function startTc() {
  if (!needSetup('create Transform constraints')) return;
  if (S.tcPick) { S.tcPick = null; setTool(S.tool); return toast('Transform constraint cancelled'); }
  const bs = sels();
  if (bs.length < 1) return toast('Select 1 or more bones to constrain first');
  S.tcPick = { bones: [...bs] };
  $('#hint').textContent = 'Transform: click the target bone — or empty space to create one (Esc cancels)';
  toast('Click the target bone, or empty space to create a new one');
}

function finishTc(target, x, y) {
  const bs = S.tcPick.bones; S.tcPick = null; setTool(S.tool);
  if (!target) {
    const root = S.bones[0], w = world(root), [lx, ly] = inv(w, x - w.x, y - w.y);
    let nm = 'tc_target', i = 1; while (S.bones.some(b => b.name === nm)) nm = 'tc_target' + (++i);
    target = mk(nm, root, rr(lx), rr(ly), 0, 40);
  }
  if (bs.some(b => isUnder(target, b))) return toast('The target cannot be a constrained bone or one of its children');
  const tc = {
    name: uniqTc('tc'), bones: bs, target,
    mixRotate: 1, mixX: 1, mixY: 1, mixScaleX: 1, mixScaleY: 1, mixShearY: 1,
    offsetRotation: 0, offsetX: 0, offsetY: 0, offsetScaleX: 0, offsetScaleY: 0, offsetShearY: 0,
    local: false, relative: false,
    c: { mixRotate: 1, mixX: 1, mixY: 1, mixScaleX: 1, mixScaleY: 1, mixShearY: 1 }
  };
  S.tcs.push(tc);
  selectTc(tc);
  refresh(); commit();
  toast('Transform constraint created: ' + tc.name);
}

function moveTc(tc, how) {
  const i = S.tcs.indexOf(tc); if (i < 0) return;
  S.tcs.splice(i, 1);
  S.tcs.splice(how === 'back' ? Math.max(0, i - 1) : how === 'fwd' ? Math.min(S.tcs.length, i + 1) : how === 'bottom' ? 0 : S.tcs.length, 0, tc);
}

function tcEdit(tc, f, v) {
  tc.c[f] = v;
  if (S.mode !== 'animate') tc[f] = v;
}

function setTcKey(tc, f) {
  const a = curAnim(), tr = a.tracks['tc:' + tc.name] || (a.tracks['tc:' + tc.name] = {}), arr = tr.tc || (tr.tc = []);
  const val = {
    mixRotate: Math.round(tc.c.mixRotate * 10000) / 10000,
    mixX: Math.round(tc.c.mixX * 10000) / 10000,
    mixY: Math.round(tc.c.mixY * 10000) / 10000,
    mixScaleX: Math.round(tc.c.mixScaleX * 10000) / 10000,
    mixScaleY: Math.round(tc.c.mixScaleY * 10000) / 10000,
    mixShearY: Math.round(tc.c.mixShearY * 10000) / 10000
  };
  const e = arr.find(q => q.t === f);
  if (e) Object.assign(e, val);
  else { arr.push({ t: f, ...val, curve: 'linear' }); arr.sort((p, q) => p.t - q.t); }
}

function toggleTcKey() {
  if (!needAnimate()) return; const tc = S.selTc; if (!tc) return; const f = Math.round(S.t), tr = curAnim().tracks['tc:' + tc.name];
  if (tr && tr.tc && tr.tc.some(q => q.t === f)) tr.tc = tr.tc.filter(q => q.t !== f); else setTcKey(tc, f);
  afterKeyEdit();
}

function buildTcProps() {
  const sec = document.createElement('div'); sec.id = 'tcsec'; sec.hidden = true;
  const chk = (k, l) => `<div class="pr"><span>${l}</span><div class="w2"><input data-t="${k}" type="checkbox"></div></div>`;
  const fld = (k, axis, step = 0.05, min = '', max = '') => {
    const axCls = axis ? ` has-axis axis-${axis}` : '';
    const badge = axis ? `<span class="axis-badge">${axis.toUpperCase()}</span>` : '';
    return `<div class="fld${axCls}">${badge}<input data-t="${k}" type="number" step="${step}" ${min !== '' ? 'min="' + min + '"' : ''} ${max !== '' ? 'max="' + max + '"' : ''}></div>`;
  };
  const pairRow = (label, k1, k2, axis1, axis2, step = 0.05, min = '', max = '') =>
    `<div class="pr"><span>${label}</span>${fld(k1, axis1, step, min, max)}${fld(k2, axis2, step, min, max)}</div>`;
  const singleRow = (label, k, axis = null, step = 0.05, min = '', max = '') =>
    `<div class="pr"><span>${label}</span><div class="w2">${fld(k, axis, step, min, max)}</div></div>`;

  sec.innerHTML = '<div class="hdr"><span>Transform Constraint</span><button class="kb" id="tckey" title="Set / remove the Transform Constraint key at the current frame">◆</button></div>'
    + '<div class="pr"><span>Name</span><div class="w2"><input data-t="name" type="text"></div></div>'
    + '<div class="pr"><span>Target</span><div class="w2"><select data-t="target"></select></div></div>'
    + '<div class="pr"><span>Bones</span><div class="w2 bname" id="tcbones"></div></div>'
    + singleRow('Mix Rot', 'mixRotate', null, 0.05, 0, 1)
    + pairRow('Mix Pos', 'mixX', 'mixY', 'x', 'y', 0.05, 0, 1)
    + pairRow('Mix Scale', 'mixScaleX', 'mixScaleY', 'x', 'y', 0.05, 0, 1)
    + singleRow('Mix Shear', 'mixShearY', 'y', 0.05, 0, 1)
    + singleRow('Offset Rot', 'offsetRotation', null, 1)
    + pairRow('Offset Pos', 'offsetX', 'offsetY', 'x', 'y', 1)
    + pairRow('Offset Sc', 'offsetScaleX', 'offsetScaleY', 'x', 'y', 0.05)
    + singleRow('Offset Sh', 'offsetShearY', 'y', 1)
    + chk('local', 'Local') + chk('relative', 'Relative')
    + '<div class="pr"><span>Order</span><div class="w2 btns"><button data-tco="back" title="Evaluate earlier (move up)">▲</button><button data-tco="fwd" title="Evaluate later (move down)">▼</button><button data-tco="bottom" title="Evaluate first (move to top)">⇤</button><button data-tco="top" title="Evaluate last (move to bottom)">⇥</button></div></div>'
    + '<div class="pr"><span></span><div class="w2"><button data-tcdel>Delete constraint</button></div></div>';
  $('#props').appendChild(sec);
  $$('#tcsec input[type=number]').forEach(i => scrubInput(i, i, parseFloat(i.step) || 1));

  sec.addEventListener('input', e => {
    const i = e.target, f = i.dataset.t, tc = S.selTc; if (!f || !tc) return;
    if (f.startsWith('mix')) {
      const v = parseFloat(i.value);
      if (!isNaN(v)) tcEdit(tc, f, clamp(v, 0, 1));
    } else if (S.mode === 'animate') {
      return;
    } else if (f === 'name') {
      const v = i.value.trim();
      if (v && !RESERVED.test(v) && !S.tcs.some(o => o !== tc && o.name === v)) {
        for (const a of Object.values(S.anims)) if (a.tracks['tc:' + tc.name]) { a.tracks['tc:' + v] = a.tracks['tc:' + tc.name]; delete a.tracks['tc:' + tc.name]; }
        tc.name = v;
      }
      drawTree();
    } else if (f === 'target') {
      const t = S.bones.find(b => b.name === i.value);
      if (t && tcTargets(tc).includes(t)) tc.target = t;
    } else if (i.type === 'checkbox') {
      tc[f] = i.checked;
    } else {
      const v = parseFloat(i.value);
      if (!isNaN(v)) tc[f] = v;
    }
    syncTcProps(); draw();
  });

  sec.addEventListener('change', e => {
    const f = e.target.dataset.t, tc = S.selTc; if (!f || !tc) return;
    if (S.mode === 'animate' && S.autoKey && f.startsWith('mix')) {
      setTcKey(tc, Math.round(S.t)); cleanTracks(); drawTimeline();
    }
    syncTcProps(); drawTree(); commit();
  });

  sec.addEventListener('click', e => {
    if (e.target.closest('#tckey')) return toggleTcKey();
    const ob = e.target.closest('button[data-tco]'), tc = S.selTc;
    if (ob && tc) {
      if (!needSetup('reorder constraints')) return;
      moveTc(tc, ob.dataset.tco); refresh(); commit();
      return;
    }
    if (e.target.closest('[data-tcdel]') && S.selTc && needSetup('delete Transform constraints')) {
      const tc = S.selTc;
      S.tcs = S.tcs.filter(x => x !== tc);
      for (const a of Object.values(S.anims)) delete a.tracks['tc:' + tc.name];
      S.selTc = null; refresh(); commit();
    }
  });
}

function syncTcProps() {
  const sec = $('#tcsec'); if (!sec) return; const tc = S.selTc; sec.hidden = !tc; if (!tc) return;
  const an = S.mode === 'animate', a = curAnim(), tr = a && a.tracks['tc:' + tc.name];
  const ref = an ? (tr && tr.tc ? sampTc(tr.tc, S.t, tc) : tc) : null, f = Math.round(S.t);
  const tsel = $('[data-t=target]', sec), opts = tcTargets(tc), sig = opts.map(b => b.name).join('|');
  if (tsel.dataset.sig !== sig) { tsel.innerHTML = opts.map(b => `<option>${esc(b.name)}</option>`).join(''); tsel.dataset.sig = sig; }
  tsel.value = tc.target.name;
  $('#tcbones', sec).textContent = tc.bones.map(b => b.name).join(', ');
  const kb = $('#tckey', sec);
  if (kb) kb.classList.toggle('on', !!(an && tr && tr.tc && tr.tc.some(k => k.t === f)));
  $$('[data-t]', sec).forEach(i => {
    const fld = i.dataset.t, keyed = fld.startsWith('mix');
    i.disabled = an && !keyed;
    i.classList.toggle('dirty', !!(ref && keyed && Math.abs(tc.c[fld] - ref[fld]) > 1e-6));
    if (document.activeElement === i) return;
    const v = fld === 'name' ? tc.name : fld === 'target' ? tc.target.name : keyed ? tc.c[fld] : tc[fld];
    if (i.type === 'checkbox') i.checked = !!v;
    else if (fld !== 'target') i.value = typeof v === 'number' ? +v.toFixed(3) : (v ?? '');
  });
  $$('button[data-tco]', sec).forEach(b => b.disabled = an);
}
const btcEl = $('#btc');
if (btcEl) btcEl.onclick = () => startTc();

