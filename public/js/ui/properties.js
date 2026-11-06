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
      const inp = (key, axis) => {
        if (!axis) return `<div class="fld"><input data-k="${key}" type="${type}" ${type === 'number' ? 'step="any"' : ''}></div>`;
        return `<div class="fld has-axis axis-${axis}"><span class="axis-badge">${axis.toUpperCase()}</span><input data-k="${key}" type="${type}" ${type === 'number' ? 'step="any"' : ''}></div>`;
      };
      r.innerHTML = `<span>${label}</span>` + (k2 ? inp(k, 'x') + inp(k2, 'y') : `<div class="w2">${inp(k, null)}</div>`) + (ch ? `<button class="kb" data-ch="${ch}" title="Set / remove the ${ch} key at the current frame">◆</button>` : '');
      el.appendChild(r);
    }
  }
  $$('#props input[data-k]').forEach(i => {
    if (i.type === 'number') {
      const step = (i.dataset.k === 'scaleX' || i.dataset.k === 'scaleY') ? 0.05 : 1;
      scrubInput(i, i, step);
    }
    i.addEventListener('input', () => {
      const b = S.sel; if (!b) return; const k = i.dataset.k;
      if (i.type === 'checkbox') b[k] = i.checked;
      else if (i.type === 'number') { const v = parseFloat(i.value); if (!isNaN(v)) { if (TRANSFORM.has(k)) edit(b, k, v); else b[k] = v; } }
      else if (k === 'name') {
        const v = i.value.trim();
        if (v && !RESERVED.test(v) && !S.bones.some(o => o !== b && o.name === v)) { for (const a of Object.values(S.anims)) if (a.tracks[b.name]) { a.tracks[v] = a.tracks[b.name]; delete a.tracks[b.name]; } b.name = v; }
      } else b[k] = i.value;
      if (k === 'name') { drawTree(); drawTimeline(); } syncProps(); draw();
    });
    i.addEventListener('change', () => {
      const k = i.dataset.k;
      if (S.mode === 'animate' && S.autoKey && S.sel && TRANSFORM.has(k)) { setKeyCh(S.sel, CH[k], Math.round(S.t)); cleanTracks(); drawTimeline(); }
      syncProps(); commit();
    });
  });
  $$('#props .kb').forEach(btn => btn.onclick = () => toggleKey(btn.dataset.ch));
  $('#parentsel').onchange = e => { const b = S.sel, p = S.bones.find(x => x.name === e.target.value); if (b && p && p !== b.parent) reparent(b, p, null, true); else syncParentSel(); };
  buildSlotProps(); buildIkProps(); buildTcProps(); if (typeof buildImageProps === 'function') buildImageProps();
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
  syncParentSel(); syncIkProps(); syncTcProps(); if (typeof syncImageProps === 'function') syncImageProps(); if ($('#evkey')) drawEvents();
}

