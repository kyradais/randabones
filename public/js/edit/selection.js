function sels() {
  if (!S.sel) return []; if (S.mp !== S.sel) { S.msel = new Set([S.sel]); S.mp = S.sel; }
  S.msel.forEach(b => { if (!S.bones.includes(b)) S.msel.delete(b); }); S.msel.add(S.sel); return [...S.msel];
}
function tops() { const set = new Set(sels()); return [...set].filter(b => { for (let p = b.parent; p; p = p.parent) if (set.has(p)) return false; return true; }); } 
function selectOnly(b) {
  S.sel = b;
  S.msel = new Set(b ? [b] : []);
  S.mp = b;
  S.selIk = null;
  S.selTc = null;
  if (b) {
    S.selImage = null;
    if (S.mselImages) S.mselImages.clear();
  }
}
function toggleSel(b) {
  const cur = sels();
  if (cur.includes(b)) { S.msel.delete(b); if (S.sel === b) { const rest = [...S.msel]; S.sel = rest[rest.length - 1] || null; } } else { S.msel.add(b); S.sel = b; }
  S.mp = S.sel; if (!S.sel) S.msel = new Set();
  if (S.sel) {
    S.selImage = null;
    if (S.mselImages) S.mselImages.clear();
  }
}
function rangeSel(b) {
  const i = S.bones.indexOf(S.sel), j = S.bones.indexOf(b);
  if (i < 0 || j < 0) return selectOnly(b);
  const set = new Set(sels());
  S.bones.slice(Math.min(i, j), Math.max(i, j) + 1).forEach(x => set.add(x));
  S.msel = set; S.sel = b; S.mp = b;
  if (S.sel) {
    S.selImage = null;
    if (S.mselImages) S.mselImages.clear();
  }
}
function selectAll() {
  if (!S.bones.length) return;
  S.msel = new Set(S.bones);
  S.sel = S.sel || S.bones[0];
  S.mp = S.sel;
  S.selSlot = null;
  if (S.mselSlots) S.mselSlots.clear();
  S.selImage = null;
  if (S.mselImages) S.mselImages.clear();
  refreshUI();
  toast(S.bones.length + ' bones selected');
}
function selectChildren(b) {
  const set = new Set(sels());
  (function walk(x) { set.add(x); kids(x).forEach(walk); })(b);
  S.msel = set; S.sel = b; S.mp = b;
  S.selSlot = null;
  if (S.mselSlots) S.mselSlots.clear();
  S.selImage = null;
  if (S.mselImages) S.mselImages.clear();
  refreshUI();
}

function selsSlots() {
  if (!S.selSlot) return [];
  if (S.msp !== S.selSlot) { S.mselSlots = new Set([S.selSlot]); S.msp = S.selSlot; }
  if (!S.mselSlots) S.mselSlots = new Set();
  S.mselSlots.forEach(sl => { if (!S.slots.includes(sl)) S.mselSlots.delete(sl); });
  S.mselSlots.add(S.selSlot);
  return [...S.mselSlots];
}
function rangeSelSlot(sl) {
  const i = S.slots.indexOf(S.selSlot), j = S.slots.indexOf(sl);
  if (i < 0 || j < 0) return selectOnlySlot(sl);
  const set = new Set(selsSlots());
  S.slots.slice(Math.min(i, j), Math.max(i, j) + 1).forEach(x => set.add(x));
  S.mselSlots = set;
  S.selSlot = sl;
  S.msp = sl;
  S.selAttachment = null;
  S.selImage = null;
  if (S.mselImages) S.mselImages.clear();
  selectOnly(sl.bone);
}
function selectOnlySlot(sl) {
  S.selSlot = sl;
  S.mselSlots = new Set(sl ? [sl] : []);
  S.msp = sl;
  S.selAttachment = null;
  if (sl) {
    S.selImage = null;
    if (S.mselImages) S.mselImages.clear();
  }
  selectOnly(sl ? sl.bone : null);
}
function toggleSelSlot(sl) {
  const cur = selsSlots();
  if (cur.includes(sl)) {
    S.mselSlots.delete(sl);
    if (S.selSlot === sl) {
      const rest = [...S.mselSlots];
      S.selSlot = rest[rest.length - 1] || null;
      S.selAttachment = null;
    }
  } else {
    S.mselSlots.add(sl);
    S.selSlot = sl;
    S.selAttachment = null;
  }
  S.msp = S.selSlot;
  if (!S.selSlot) S.mselSlots = new Set();
  if (S.selSlot) {
    S.selImage = null;
    if (S.mselImages) S.mselImages.clear();
    selectOnly(S.selSlot.bone);
  }
}
function selsImages() {
  if (!S.selImage) return [];
  if (!S.mselImages) S.mselImages = new Set();
  S.mselImages.forEach(n => { if (!S.images[n]) S.mselImages.delete(n); });
  if (S.images[S.selImage]) S.mselImages.add(S.selImage);
  return [...S.mselImages];
}
function selectOnlyImage(n) {
  S.selImage = n && S.images[n] ? n : null;
  S.mselImages = new Set(S.selImage ? [S.selImage] : []);
}
function toggleSelImage(n) {
  if (!n || !S.images[n]) return;
  const cur = selsImages();
  if (cur.includes(n)) {
    S.mselImages.delete(n);
    if (S.selImage === n) {
      const rest = [...S.mselImages];
      S.selImage = rest[rest.length - 1] || null;
    }
  } else {
    S.mselImages.add(n);
    S.selImage = n;
  }
}
function rangeSelImage(n) {
  if (!n || !S.images[n]) return selectOnlyImage(n);
  const names = Object.keys(S.images);
  const i = names.indexOf(S.selImage), j = names.indexOf(n);
  if (i < 0 || j < 0) return selectOnlyImage(n);
  const set = new Set(selsImages());
  names.slice(Math.min(i, j), Math.max(i, j) + 1).forEach(x => set.add(x));
  S.mselImages = set;
  S.selImage = n;
}

