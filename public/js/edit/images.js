const IMGSTORE = {}, SRC2ID = new Map(), IMG_RE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/=]+$/;
let imgSeq = 0;

function regImage(src, w, h) {
  if (SRC2ID.has(src)) { const id = SRC2ID.get(src), st = IMGSTORE[id]; if (w && !st.w) { st.w = w; st.h = h; } return id; }
  const id = 'i' + (++imgSeq), el = new Image(), st = { src, w, h, el }; IMGSTORE[id] = st; SRC2ID.set(src, id);
  el.onload = () => { if (!st.w) { st.w = el.naturalWidth; st.h = el.naturalHeight; } refreshUI(); };
  el.src = src; return id;
}
function readImage(f) {
  return new Promise(res => {
    if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) return res(null);
    const fr = new FileReader(); fr.onerror = () => res(null);
    fr.onload = () => { const src = String(fr.result), im = new Image(); im.onload = () => res({ name: f.name.replace(/\.[^.]+$/, '') || 'image', src, w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => { toast('Could not decode ' + f.name); res(null); }; im.src = src; };
    fr.readAsDataURL(f);
  });
}
function addImageFiles(files, at) {
  const list = [...files]; if (!list.some(f => /^image\//.test(f.type))) return toast('Only PNG, JPEG, WebP or GIF images can be imported');
  Promise.all(list.map(readImage)).then(res => {
    const done = res.filter(Boolean); if (!done.length) return; const names = [];
    for (const r of done) { let n = r.name.replace(/[^\w .-]/g, '_').slice(0, 60) || 'image'; if (RESERVED.test(n)) n = 'image'; let u = n, i = 1; while (S.images[u]) u = n + (++i); S.images[u] = regImage(r.src, r.w, r.h); names.push(u); }
    S.selImage = names[names.length - 1];
    if (at) { names.forEach(n => { S.selSlot = makeSlot(n, at.bone, at.x, at.y); }); S.sel = at.bone; }
    refreshUI(); commit(); toast('Imported ' + names.length + ' image(s)');
  });
}
function removeImage() {
  const n = S.selImage; if (!n || !S.images[n]) return toast('Select an image first'); if (!needSetup('remove images')) return;
  const used = S.slots.filter(s => (s.att && s.att.image === n) || (s.attachments && Object.values(s.attachments).some(a => a.image === n)));
  const ovr = S.slots.filter(s => s.skinAtts && Object.values(s.skinAtts).some(sk => sk.image === n || (sk.attachments && Object.values(sk.attachments).some(a => a.image === n))));
  if ((used.length || ovr.length) && !confirm(used.length + ' slot(s) and ' + ovr.length + ' skin override(s) use "' + n + '" and will be removed. Continue?')) return;
  ovr.forEach(s => {
    for (const [k, sk] of Object.entries(s.skinAtts)) {
      if (sk.attachments) {
        for (const [ph, a] of Object.entries(sk.attachments)) if (a.image === n) delete sk.attachments[ph];
        const rem = Object.keys(sk.attachments);
        if (!rem.length) delete s.skinAtts[k];
        else Object.assign(sk, sk.attachments[rem[0]]);
      } else if (sk.image === n) {
        delete s.skinAtts[k];
      }
    }
    if (s.skinAtts && !Object.keys(s.skinAtts).length) delete s.skinAtts;
  });
  S.slots = S.slots.filter(s => !used.includes(s)); if (used.includes(S.selSlot)) S.selSlot = null; delete S.images[n]; S.selImage = null; refreshUI(); commit();
}
function renameImage() {
  const old = S.selImage; if (!old || !S.images[old]) return toast('Select an image first');
  const taken = Object.keys(S.images);
  const n = askText('Rename image "' + old + '" to:', old, taken.filter(x => x !== old));
  if (!n || n === old) return;
  S.images[n] = S.images[old]; delete S.images[old];
  
  for (const sl of S.slots) {
    if (sl.att && sl.att.image === old) sl.att.image = n;
    if (sl.attachments) for (const a of Object.values(sl.attachments)) if (a.image === old) a.image = n;
    if (sl.skinAtts) for (const sk of Object.values(sl.skinAtts)) {
      if (sk.image === old) sk.image = n;
      if (sk.attachments) for (const a of Object.values(sk.attachments)) if (a.image === old) a.image = n;
    }
  }
  S.selImage = n; imgSig = ''; refreshUI(); commit();
}
let imgSig = '';
function drawImages() {
  const names = Object.keys(S.images);
  const curMsel = typeof selsImages === 'function' ? selsImages() : (S.selImage ? [S.selImage] : []);
  const sig = names.map(n => n + S.images[n] + IMGSTORE[S.images[n]].w).join('|') + '#' + curMsel.sort().join(',');
  const e1 = $('#imgempty'), e2 = $('#d-imgempty');
  if (e1) e1.hidden = names.length > 0;
  if (e2) e2.hidden = names.length > 0;
  if (sig === imgSig) return; imgSig = sig;
  const mselSet = new Set(curMsel);
  const uls = [$('#imglist'), $('#d-imglist')].filter(Boolean);
  uls.forEach(ul => {
    ul.innerHTML = '';
    names.forEach(n => {
      const st = IMGSTORE[S.images[n]], li = document.createElement('li');
      if (mselSet.has(n)) li.className = 'on';
      li.draggable = true;
      li.dataset.img = n;
      li.innerHTML = `<img alt="" src="${st.src}"><span>${esc(n)}</span><em>${st.w}×${st.h}</em>`;
      li.onclick = e => {
        if (e && (e.ctrlKey || e.metaKey)) {
          if (typeof toggleSelImage === 'function') toggleSelImage(n);
          else S.selImage = n;
        } else if (e && e.shiftKey && S.selImage) {
          if (typeof rangeSelImage === 'function') rangeSelImage(n);
          else S.selImage = n;
        } else {
          if (typeof selectOnlyImage === 'function') selectOnlyImage(n);
          else S.selImage = n;
        }
        drawImages();
        syncImageProps();
      };
      li.ondblclick = () => attachImage(n, S.sel);
      li.ondragstart = e => {
        const dragList = (mselSet.has(n) && curMsel.length > 1) ? curMsel : [n];
        e.dataTransfer.setData('text/x-randabones-images', JSON.stringify(dragList));
        e.dataTransfer.setData('text/x-randabones-image', n);
        e.dataTransfer.effectAllowed = 'copy';
      };
      ul.appendChild(li);
    });
  });
}
const imgIn = document.createElement('input');
imgIn.type = 'file';
imgIn.multiple = true;
imgIn.accept = 'image/png,image/jpeg,image/webp,image/gif';
imgIn.onchange = () => { const f = [...imgIn.files]; imgIn.value = ''; addImageFiles(f); };
if ($('#imp')) $('#imp').onclick = () => imgIn.click();
function buildImageProps() {
  const sec = document.createElement('div');
  sec.id = 'imgsec';
  sec.hidden = true;
  sec.innerHTML = '<div class="ph">Image Inspector</div>'
    + '<div class="pr img-prev-row"><span>Preview</span><div class="w2 img-prev-wrap"><img id="imgsec-preview" alt="" src=""></div></div>'
    + '<div class="pr"><span>Name</span><div class="w2"><input id="imgsec-name" type="text" readonly></div></div>'
    + '<div class="pr"><span>Dimensions</span><div class="w2 mut" id="imgsec-dim"></div></div>'
    + '<div class="pr"><span>Aspect</span><div class="w2 mut" id="imgsec-aspect"></div></div>'
    + '<div class="pr"><span>Memory</span><div class="w2 mut" id="imgsec-size"></div></div>'
    + '<div class="pr"><span>Used In</span><div class="w2 mut" id="imgsec-usage"></div></div>'
    + '<div class="pr"><span></span><div class="w2 btns"><button id="imgsec-attach" title="Attach to selected bone">Attach</button><button id="imgsec-ren" title="Rename image">Rename</button><button id="imgsec-del" title="Remove image">Remove</button></div></div>';
  $('#props').appendChild(sec);
  $('#imgsec-attach').onclick = attachSelectedImage;
  $('#imgsec-ren').onclick = renameImage;
  $('#imgsec-del').onclick = removeImage;
}
function syncImageProps() {
  const sec = $('#imgsec');
  if (!sec) return;
  const n = S.selImage;
  sec.hidden = !n || !S.images[n];
  if (!n || !S.images[n]) return;
  const st = IMGSTORE[S.images[n]];
  if (!st) return;
  const prevEl = $('#imgsec-preview');
  if (prevEl) prevEl.src = st.src || '';
  const nameEl = $('#imgsec-name');
  if (nameEl) nameEl.value = n;
  const dimEl = $('#imgsec-dim');
  if (dimEl) dimEl.textContent = `${st.w} × ${st.h} px`;
  const aspectEl = $('#imgsec-aspect');
  if (aspectEl) {
    const gcd = (a, b) => b === 0 ? a : gcd(b, a % b);
    const d = gcd(st.w, st.h);
    const rW = d ? Math.round(st.w / d) : st.w, rH = d ? Math.round(st.h / d) : st.h;
    aspectEl.textContent = `${(st.w / (st.h || 1)).toFixed(2)}:1 (${rW}:${rH})`;
  }
  const sizeEl = $('#imgsec-size');
  if (sizeEl) {
    const rawLen = st.src ? st.src.length : 0;
    const approxBytes = Math.round(rawLen * 0.75);
    sizeEl.textContent = approxBytes > 1048576
      ? `${(approxBytes / 1048576).toFixed(2)} MB`
      : `${(approxBytes / 1024).toFixed(1)} KB`;
  }
  const usageEl = $('#imgsec-usage');
  if (usageEl) {
    let slotCount = 0, skinCount = 0;
    S.slots.forEach(s => {
      const usesSlot = (s.att && s.att.image === n) || (s.attachments && Object.values(s.attachments).some(a => a.image === n));
      if (usesSlot) slotCount++;
      if (s.skinAtts) {
        for (const sk of Object.values(s.skinAtts)) {
          if (sk.image === n || (sk.attachments && Object.values(sk.attachments).some(a => a.image === n))) {
            skinCount++;
            break;
          }
        }
      }
    });
    usageEl.textContent = `${slotCount} slot(s), ${skinCount} skin override(s)`;
  }
  if (typeof setRTab === 'function') setRTab('props');
  try {
    sec.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch {
    const parent = sec.closest('.scroll') || $('#props');
    if (parent) parent.scrollTop = parent.scrollHeight;
  }
}

if ($('#iadd')) $('#iadd').onclick = attachSelectedImage;
if ($('#iren')) $('#iren').onclick = renameImage;
if ($('#irem')) $('#irem').onclick = removeImage;
if ($('#d-imp')) $('#d-imp').onclick = () => imgIn.click();
if ($('#d-iadd')) $('#d-iadd').onclick = attachSelectedImage;
if ($('#d-iren')) $('#d-iren').onclick = renameImage;
if ($('#d-irem')) $('#d-irem').onclick = removeImage;
const ips = [$('[data-p=images]'), $('[data-dp=images]')].filter(Boolean);
ips.forEach(ip => {
  ip.addEventListener('dragover', e => e.preventDefault());
  ip.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer && e.dataTransfer.files ? [...e.dataTransfer.files] : []; if (f.length) addImageFiles(f); });
});
function setImagesView(mode) {
  const gBtn = $('#d-iview-grid'), lBtn = $('#d-iview-list'), ul = $('#d-imglist');
  const isGrid = mode === 'grid';
  if (gBtn) gBtn.classList.toggle('on', isGrid);
  if (lBtn) lBtn.classList.toggle('on', !isGrid);
  if (ul) ul.classList.toggle('grid-view', isGrid);
  try { localStorage.setItem('randabones_img_view', mode); } catch { }
}
if ($('#d-iview-grid')) $('#d-iview-grid').onclick = () => setImagesView('grid');
if ($('#d-iview-list')) $('#d-iview-list').onclick = () => setImagesView('list');
try {
  const savedView = localStorage.getItem('randabones_img_view');
  if (savedView) setImagesView(savedView);
} catch { }

