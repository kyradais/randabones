let KREG = [];
function drawTimeline() {
  if (G.on) return drawGraph();
  const a = curAnim(), w = S.dur * S.fw, box = $('#tlbody'), top = box.scrollTop, left = box.scrollLeft; KREG = [];
  const keyEls = (groups, kc = '') => groups.map(g => { const i = KREG.push(g) - 1; return `<i class="key${kc}${g.keys.every(k => k.curve === 'stepped') ? ' stepped' : g.keys.every(k => Array.isArray(k.curve)) ? ' bezier' : ''}${g.keys.every(k => S.ksel.has(k)) ? ' sel' : ''}" data-k="${i}" style="left:${g.keys[0].t * S.fw}px"></i>`; }).join('');
  let h = `<div class="tlw" style="width:${170 + w}px"><div class="row ruler" data-r="1"><div class="nm">${esc(S.anim)}</div><div class="cells" style="width:${w}px">`;
  for (let f = 0; f <= S.dur; f += 5) h += `<span class="tick${f % 10 ? '' : ' big'}" style="left:${f * S.fw}px">${f % 10 ? '' : f}</span>`;
  h += '</div></div>';
  const rowH = (bone, label, cls, d, groups, kc = '') => `<div class="row ${cls}" data-b="${esc(bone)}"><div class="nm" style="padding-left:${8 + d * 12}px">${esc(label)}</div><div class="cells" style="width:${w}px">${keyEls(groups, kc)}</div></div>`;
  S.bones.forEach(b => {
    const tr = a.tracks[b.name] || {}, byT = new Map();
    for (const ch of CHAN) for (const k of tr[ch] || []) { if (!byT.has(k.t)) byT.set(k.t, []); byT.get(k.t).push(k); }
    h += rowH(b.name, b.name, b === S.sel ? 'sel' : '', depth(b), [...byT.values()].map(keys => ({ keys })));
    if (b === S.sel) CHAN.forEach(ch => h += rowH(b.name, CHLAB[ch], 'sub', depth(b) + 1, (tr[ch] || []).map(k => ({ keys: [k] }))));
  });
  S.iks.forEach(k => { const tr = a.tracks['ik:' + k.name] || {}; h += rowH('ik:' + k.name, '⛓ ' + k.name, k === S.selIk ? 'sel' : '', 0, (tr.ik || []).map(q => ({ keys: [q] }))); });
  S.tcs.forEach(tc => { const tr = a.tracks['tc:' + tc.name] || {}; h += rowH('tc:' + tc.name, '⇄ ' + tc.name, tc === S.selTc ? 'sel' : '', 0, (tr.tc || []).map(q => ({ keys: [q] }))); });
  S.events.forEach(e => { const tr = a.tracks['ev:' + e.name] || {}; h += rowH('ev:' + e.name, '✦ ' + e.name, e === S.selEvent ? 'sel' : '', 0, (tr.ev || []).map(q => ({ keys: [q] })), ' event'); });
  const doTr = a.tracks['drawOrder'] || {};
  h += rowH('drawOrder', '↕ Draw order', S.selDrawOrder ? 'sel' : '', 0, (doTr.drawOrder || []).map(q => ({ keys: [q] })));
  S.slots.forEach(sl => {
    const tr = a.tracks['slot:' + sl.name] || {};
    const byT = new Map();
    for (const ch of ['attachment', 'color']) {
      for (const k of tr[ch] || []) {
        if (!byT.has(k.t)) byT.set(k.t, []);
        byT.get(k.t).push(k);
      }
    }
    h += rowH('slot:' + sl.name, '▣ ' + sl.name, sl === S.selSlot ? 'sel' : '', 0, [...byT.values()].map(keys => ({ keys })));
    if (sl === S.selSlot) {
      h += rowH('slot:' + sl.name, 'Attachment', 'sub', 1, (tr.attachment || []).map(k => ({ keys: [k] })));
      h += rowH('slot:' + sl.name, 'Color', 'sub', 1, (tr.color || []).map(k => ({ keys: [k] })));
    }
  });
  
  for (const [trKey, trVal] of Object.entries(a.tracks)) {
    if (trKey.startsWith('deform:') && trVal && trVal.deform && trVal.deform.length) {
      const parts = trKey.split(':');
      const sk = parts[1] || 'default', slName = parts[2] || '', meshName = parts[3] || '';
      const isSel = (S.editMesh && S.editMesh.att && S.editMesh.att.name === meshName && S.editMesh.slot && S.editMesh.slot.name === slName) || (S.selSlot && S.selSlot.name === slName && S.selAttachment === meshName);
      const label = `⬡ ${meshName || slName}`;
      h += rowH(trKey, label, isSel ? 'sel' : '', 0, trVal.deform.map(q => ({ keys: [q] })), ' deform');
    }
  }
  h += `<div id="ph" style="left:${170 + S.t * S.fw}px"></div></div>`;
  box.innerHTML = h; box.scrollTop = top; box.scrollLeft = left;
}
function setTime(t) {
  S.t = clamp(t, 0, S.dur); const ph = $('#ph'); if (ph) ph.style.left = 170 + S.t * S.fw + 'px';
  if (document.activeElement !== $('#tcur')) $('#tcur').value = Math.round(S.t);
  syncPose(); syncProps(); draw(); if (G.on) drawGraph();
}
let scrub = false, tdrag = null;
const tlb = $('#tlbody'), frameAt = (e, row) => Math.round((e.clientX - row.querySelector('.cells').getBoundingClientRect().left) / S.fw);
tlb.addEventListener('pointerdown', e => {
  if (e.button !== 0) return; 
  const row = e.target.closest('.row'); if (!row) return; tlb.setPointerCapture(e.pointerId);
  const ke = e.target.closest('.key');
  if (ke) {
    const g = KREG[+ke.dataset.k]; if (!g) return;
    if (e.shiftKey) { const all = g.keys.every(k => S.ksel.has(k)); g.keys.forEach(k => all ? S.ksel.delete(k) : S.ksel.add(k)); }
    else if (!g.keys.every(k => S.ksel.has(k))) S.ksel = new Set(g.keys);
    if (row.dataset.b === 'drawOrder') {
      S.selDrawOrder = true; S.sel = null; S.selSlot = null; S.selIk = null; S.selTc = null; S.selEvent = null; S.selImage = null; if (S.mselImages) S.mselImages.clear();
    } else {
      S.selDrawOrder = false;
      const b = S.bones.find(x => x.name === row.dataset.b);
      if (b) { S.sel = b; S.selSlot = null; S.selIk = null; S.selTc = null; S.selImage = null; if (S.mselImages) S.mselImages.clear(); }
      else {
        const ik = S.iks.find(x => 'ik:' + x.name === row.dataset.b);
        if (ik) { S.selIk = ik; S.selSlot = null; S.selTc = null; S.selImage = null; if (S.mselImages) S.mselImages.clear(); }
        else {
          const tc = S.tcs.find(x => 'tc:' + x.name === row.dataset.b);
          if (tc) { S.selTc = tc; S.selSlot = null; S.selIk = null; S.selImage = null; if (S.mselImages) S.mselImages.clear(); }
          else {
            const sl = S.slots.find(x => 'slot:' + x.name === row.dataset.b);
            if (sl) { S.selSlot = sl; S.sel = null; S.selIk = null; S.selTc = null; S.selEvent = null; S.selImage = null; if (S.mselImages) S.mselImages.clear(); }
            else {
              const ev = S.events.find(x => 'ev:' + x.name === row.dataset.b);
              if (ev) { S.selEvent = ev; S.selImage = null; if (S.mselImages) S.mselImages.clear(); }
              else if (row.dataset.b.startsWith('deform:')) {
                const parts = row.dataset.b.split(':');
                const slName = parts[2], attName = parts[3];
                const targetSl = S.slots.find(x => x.name === slName);
                if (targetSl) {
                  S.selSlot = targetSl; S.selAttachment = attName; S.sel = null; S.selIk = null; S.selTc = null; S.selEvent = null; S.selImage = null; if (S.mselImages) S.mselImages.clear();
                }
              }
            }
          }
        }
      }
    }
    tdrag = S.mode === 'animate' && !e.shiftKey ? { x0: e.clientX, orig: [...S.ksel].map(k => [k, k.t]), moved: false } : null;
    refreshUI(); return;
  }
  if (row.dataset.r) { scrub = true; setTime(frameAt(e, row)); return; }
  if (!e.shiftKey) S.ksel = new Set();
  if (row.dataset.b === 'drawOrder') {
    S.selDrawOrder = true; S.sel = null; S.selSlot = null; S.selIk = null; S.selTc = null; S.selEvent = null; S.selImage = null; if (S.mselImages) S.mselImages.clear();
  } else {
    S.selDrawOrder = false;
    const b = S.bones.find(x => x.name === row.dataset.b);
    if (b) { S.sel = b; S.selSlot = null; S.selIk = null; S.selTc = null; S.selImage = null; if (S.mselImages) S.mselImages.clear(); }
    else {
      const ik = S.iks.find(x => 'ik:' + x.name === row.dataset.b);
      if (ik) { S.selIk = ik; S.selSlot = null; S.selTc = null; S.selImage = null; if (S.mselImages) S.mselImages.clear(); }
      else {
        const tc = S.tcs.find(x => 'tc:' + x.name === row.dataset.b);
        if (tc) { S.selTc = tc; S.selSlot = null; S.selIk = null; S.selImage = null; if (S.mselImages) S.mselImages.clear(); }
        else {
          const sl = S.slots.find(x => 'slot:' + x.name === row.dataset.b);
          if (sl) { S.selSlot = sl; S.sel = null; S.selIk = null; S.selTc = null; S.selEvent = null; S.selImage = null; if (S.mselImages) S.mselImages.clear(); }
          else {
            const ev = S.events.find(x => 'ev:' + x.name === row.dataset.b);
            if (ev) { S.selEvent = ev; S.selImage = null; if (S.mselImages) S.mselImages.clear(); }
            else if (row.dataset.b.startsWith('deform:')) {
              const parts = row.dataset.b.split(':');
              const slName = parts[2], attName = parts[3];
              const targetSl = S.slots.find(x => x.name === slName);
              if (targetSl) {
                S.selSlot = targetSl; S.selAttachment = attName; S.sel = null; S.selIk = null; S.selTc = null; S.selEvent = null; S.selImage = null; if (S.mselImages) S.mselImages.clear();
              }
            }
          }
        }
      }
    }
  }
  setTime(frameAt(e, $('#tlbody .row'))); refreshUI();
});
tlb.addEventListener('pointermove', e => {
  if (scrub) return setTime(frameAt(e, $('#tlbody .row')));
  if (!tdrag) return;
  const d = Math.round((e.clientX - tdrag.x0) / S.fw); if (d === 0 && !tdrag.moved) return; tdrag.moved = true;
  const lo = Math.min(...tdrag.orig.map(o => o[1])), hi = Math.max(...tdrag.orig.map(o => o[1])), dd = clamp(d, -lo, S.dur - hi);
  tdrag.orig.forEach(([k, t0]) => k.t = t0 + dd); sortTracks(); syncPose(); syncProps(); draw(); drawTimeline();
});
tlb.addEventListener('pointerup', () => { scrub = false; const m = tdrag && tdrag.moved; tdrag = null; if (m) afterKeyEdit(); });
let last = 0;
function loop(ts) {
  if (!S.play) return; const dt = (ts - last) / 1000; last = ts; let t = S.t + dt * S.fps, wrapped = false; const prev = S.evPrev;
  if (t >= S.dur) { if (curAnim().loop) { t = S.dur > 0 ? t % S.dur : 0; wrapped = true; } else { fireEvents(prev, S.dur, false); setTime(S.dur); togglePlay(); return; } }
  fireEvents(prev, t, wrapped); S.evPrev = t; setTime(t); requestAnimationFrame(loop);
}
function togglePlay() {
  if (!S.play && S.mode !== 'animate') return toast('Switch to Animate mode to play animations');
  S.play = !S.play; $('#tplay').textContent = S.play ? '⏸' : '▶'; if (S.play) { S.evPrev = S.t === 0 ? -1 : S.t; last = performance.now(); requestAnimationFrame(loop); }
}
function setMode(m) {
  if (S.play) togglePlay();
  S.mode = m;
  document.body.className = m;
  if (typeof setBottomDeck === 'function') setBottomDeck(m);
  $$('#modes button').forEach(x => x.classList.toggle('on', x.dataset.mode === m));
  refresh();
}
$('#tplay').onclick = togglePlay;
$('#tfirst').onclick = () => setTime(0);
$('#tlast').onclick = () => setTime(S.dur);
$('#tprev').onclick = () => setTime(Math.round(S.t) - 1);
$('#tnext').onclick = () => setTime(Math.round(S.t) + 1);
$('#tkey').onclick = setKey;
$('#tcur').onchange = e => setTime(+e.target.value || 0);
$('#tfps').onchange = e => { S.fps = Math.max(1, +e.target.value || 30); drawAnims(); commit(); };
$('#tdur').onchange = e => { S.dur = curAnim().duration = Math.max(1, Math.round(+e.target.value || 60)); setTime(S.t); drawAnims(); drawTimeline(); commit(); };
$('#tzoom').oninput = e => { S.fw = +e.target.value; drawTimeline(); };

function zoomTimeline(deltaY, pivotX) {
  const zInp = $('#tzoom');
  const minZ = zInp ? +zInp.min || 4 : 4;
  const maxZ = zInp ? +zInp.max || 30 : 30;
  const oldFw = S.fw;
  const step = deltaY < 0 ? (oldFw < 10 ? 1 : 2) : (oldFw <= 10 ? -1 : -2);
  const newFw = clamp(oldFw + step, minZ, maxZ);
  if (newFw === oldFw) return;
  const box = $('#tlbody');
  const left = box.scrollLeft;
  S.fw = newFw;
  if (zInp) zInp.value = newFw;
  drawTimeline();
  if (pivotX != null && box) {
    const rx = pivotX - 170;
    if (rx > 0) {
      box.scrollLeft = Math.max(0, (left + rx) * (newFw / oldFw) - rx);
    }
  }
}
tlb.addEventListener('wheel', e => {
  if (e.altKey) {
    e.preventDefault();
    const r = tlb.getBoundingClientRect();
    zoomTimeline(e.deltaY, e.clientX - r.left + tlb.scrollLeft);
  }
}, { passive: false });

