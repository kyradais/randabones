const MENUS = {
  File: [
    ['New…', '', newSkeleton],
    ['Open…', 'Ctrl+O', () => openFile()],
    ['Save', 'Ctrl+S', saveJson],
    ['Save As…', 'Ctrl+Shift+S', () => saveRbonesAs()],
    '-',
    ['Import images…', '', () => imgIn.click()],
    ['Import…', '', () => showImportDialog()],
    '-',
    ['Export…', 'Ctrl+E', () => showExportDialog()]
  ],
  Edit: [['Undo', 'Ctrl+Z', () => undo()], ['Redo', 'Ctrl+Y', () => redo()], ['Delete bone / slot / keys', 'Del', () => delSel()], ['Copy keys', 'Ctrl+C', () => copyKeys()], ['Paste keys', 'Ctrl+V', () => pasteKeys()], ['Duplicate', 'Ctrl+D', () => duplicateBones()], ['Select all bones', 'Ctrl+A', () => selectAll()], ['Reset pose (Animate)', '', () => resetPose()], ['Preferences…']],
  Create: [['Bone', 'B', () => setTool('create')], ['Slot', '', newSlot], ['Region attachment (selected image)', '', attachSelectedImage], ['Mesh', '', () => { if (typeof toggleMeshEdit === 'function') { if (S.editMesh) exitMeshEdit(); else if (S.selSlot && ac(S.selSlot) && ac(S.selSlot).type === 'mesh') enterMeshEdit(S.selSlot); else toast('Select a mesh attachment first'); } }], ['IK constraint', '', () => startIk()], ['Transform constraint', '', () => startTc()], ['Path constraint']],
  Animate: [['New animation', '', newAnim], ['Duplicate animation', '', dupAnim], ['Rename animation', '', renAnim], ['Delete animation', '', delAnim], ['Set key', 'K', setKey], ['Set setup pose from current', '', () => setSetupPose()], ['Auto key', '', toggleAuto], ['Loop', '', toggleLoop], ['Set speed…']],
  View: [['Frame all', 'Home', frameAll], ['Reset view (100%)', '', resetView], ['Zoom in', '', () => zoomBy(1.25)], ['Zoom out', '', () => zoomBy(.8)], ['Left column (Tree, Properties)', '', () => tog('lc'), () => !L.lc], ['Right column', '', () => tog('rc'), () => !L.rc], ['Timeline', '', () => tog('tc'), () => !L.tc], ['Focus mode', 'F', () => toggleFocus(), () => L.lc && L.rc && L.tc], ['Snap to grid', 'G', () => toggleSnap(), () => S.snap]],
  Window: [['Save layout profile…', '', saveProfile], ['Reset layout', '', () => { profile = 'Default'; store.set(PK2, profile); focusPrev = null; applyLayout(DEF); fillProfiles(); }], ['Show atlas'], ['Graph editor']],
  Help: [['Welcome / Getting started', '', () => showWelcomeDialog()], ['Keyboard shortcuts'], ['About Randabones']]
};
const mw = $('#menus');
for (const [name, items] of Object.entries(MENUS)) {
  const m = document.createElement('div'); m.className = 'mn'; m.innerHTML = `<button>${name}</button><div class="dd"></div>`;
  items.forEach(it => { if (it === '-') { const s = document.createElement('div'); s.className = 'msep'; $('.dd', m).appendChild(s); return; } const [l, k, fn, ck] = it; const d = document.createElement('div'); if (!fn) d.className = 'stub'; d.innerHTML = `${ck ? '<span class="ck"></span>' : ''}${l}<em>${k || ''}</em>`; if (ck) d._ck = ck; d.onclick = () => { m.classList.remove('open'); fn ? fn() : todo(l); }; $('.dd', m).appendChild(d); });
  m.firstChild.onclick = e => { e.stopPropagation(); closeCtx(); const o = m.classList.contains('open'); $$('.mn').forEach(x => x.classList.remove('open')); if (!o) { $$('.dd div', m).forEach(d => { if (d._ck) d.firstChild.textContent = d._ck() ? '✓' : ''; }); m.classList.add('open'); } };
  m.firstChild.onmouseenter = () => { if ($('.mn.open') && !m.classList.contains('open')) m.firstChild.click(); };
  mw.appendChild(m);
}
document.addEventListener('click', () => $$('.mn').forEach(x => x.classList.remove('open')));

