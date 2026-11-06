function orderToOffsets(baseOrder, currentOrder) {
  if (!Array.isArray(baseOrder) || !Array.isArray(currentOrder)) return [];
  const items = [...baseOrder], offsets = [];
  for (let i = 0; i < currentOrder.length; i++) {
    const slot = currentOrder[i];
    const curIdx = items.indexOf(slot);
    if (curIdx >= 0 && curIdx !== i) {
      offsets.push({ slot, offset: i - curIdx });
      items.splice(curIdx, 1);
      items.splice(i, 0, slot);
    }
  }
  return offsets;
}
function offsetsToOrder(baseOrder, offsets) {
  const items = [...(baseOrder || [])];
  if (!Array.isArray(offsets)) return items;
  for (const o of offsets) {
    if (!o || typeof o.slot !== 'string') continue;
    const idx = items.indexOf(o.slot);
    if (idx < 0) continue;
    items.splice(idx, 1);
    const target = Math.max(0, Math.min(items.length, idx + (o.offset || 0)));
    items.splice(target, 0, o.slot);
  }
  return items;
}
function evalDrawOrder(a, t) {
  const base = S.slots.map(s => s.name);
  if (!a || !a.tracks || !a.tracks['drawOrder'] || !Array.isArray(a.tracks['drawOrder'].drawOrder)) {
    return base;
  }
  const keys = a.tracks['drawOrder'].drawOrder;
  if (!keys.length || t < keys[0].t) return base;
  let match = keys[0];
  for (let i = keys.length - 1; i >= 0; i--) {
    if (keys[i].t <= t) { match = keys[i]; break; }
  }
  if (!match) return base;
  let names = match.order;
  if (!Array.isArray(names) && Array.isArray(match.offsets)) {
    names = offsetsToOrder(base, match.offsets);
  }
  if (!Array.isArray(names)) return base;
  const valid = new Set(base), res = [];
  for (const n of names) if (valid.has(n) && !res.includes(n)) res.push(n);
  for (const n of base) if (!res.includes(n)) res.push(n);
  return res;
}
function curDrawSlots() {
  if (S.mode !== 'animate') return S.slots;
  const order = evalDrawOrder(curAnim(), S.t);
  const map = new Map(S.slots.map(s => [s.name, s]));
  const out = [];
  for (const n of order) {
    const sl = map.get(n);
    if (sl) out.push(sl);
  }
  for (const sl of S.slots) {
    if (!out.includes(sl)) out.push(sl);
  }
  return out;
}
function setDrawOrderKey(order, f) {
  if (!needAnimate()) return;
  const frame = f !== undefined ? f : Math.round(S.t);
  const a = curAnim();
  a.tracks['drawOrder'] = a.tracks['drawOrder'] || {};
  const tr = a.tracks['drawOrder'].drawOrder = a.tracks['drawOrder'].drawOrder || [];
  const base = S.slots.map(s => s.name);
  const normalized = Array.isArray(order) ? order.filter(n => base.includes(n)) : base.slice();
  for (const n of base) if (!normalized.includes(n)) normalized.push(n);
  const existing = tr.find(k => k.t === frame);
  if (existing) {
    existing.order = normalized;
  } else {
    tr.push({ t: frame, order: normalized, curve: 'stepped' });
    tr.sort((p, q) => p.t - q.t);
  }
  afterKeyEdit();
}
function toggleDrawOrderKey(f) {
  if (!needAnimate()) return;
  const frame = f !== undefined ? f : Math.round(S.t);
  const a = curAnim();
  const tr = (a.tracks['drawOrder'] && a.tracks['drawOrder'].drawOrder) || [];
  const has = tr.some(k => k.t === frame);
  if (has) {
    a.tracks['drawOrder'].drawOrder = tr.filter(k => k.t !== frame);
    afterKeyEdit();
  } else {
    setDrawOrderKey(curDrawSlots().map(s => s.name), frame);
  }
}
function moveSlotDrawOrder(sl, how) {
  if (S.mode !== 'animate') {
    if (!needSetup('reorder slots')) return;
    moveSlot(sl, how);
    refreshUI();
    commit();
    return;
  }
  const curSlots = curDrawSlots();
  const names = curSlots.map(s => s.name);
  const i = names.indexOf(sl.name);
  if (i < 0) return;
  names.splice(i, 1);
  const target = how === 'back' ? Math.max(0, i - 1) : how === 'fwd' ? Math.min(names.length, i + 1) : how === 'bottom' ? 0 : names.length;
  names.splice(target, 0, sl.name);
  setDrawOrderKey(names, Math.round(S.t));
  toast('Keyed draw order at frame ' + Math.round(S.t));
}
function drawDeckDrawOrder() {
  const ul = $('#draworderlist');
  if (!ul) return;
  const emp = $('#doempty');
  if (emp) emp.hidden = S.slots.length > 0;
  ul.innerHTML = '';
  S.slots.forEach((sl, idx) => {
    const li = document.createElement('li');
    li.dataset.slot = sl.name;
    if (sl === S.selSlot) li.className = 'on';
    li.innerHTML = `<span>#${idx + 1} · ${esc(sl.name)}</span><em>${esc(sl.bone ? sl.bone.name : '')}</em>`;
    li.onclick = () => {
      S.selSlot = sl;
      S.selAttachment = null;
      if (typeof selectOnly === 'function') selectOnly(sl.bone);
      refreshUI();
    };
    ul.appendChild(li);
  });
}
[['#do-up', 'fwd'], ['#do-down', 'back'], ['#do-top', 'top'], ['#do-bottom', 'bottom']].forEach(([id, dir]) => {
  if ($(id)) $(id).onclick = () => { if (S.selSlot) moveSlotDrawOrder(S.selSlot, dir); };
});

