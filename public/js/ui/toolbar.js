function setTool(t) {
  S.tool = t;
  $$('#tools button').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  cv.style.cursor = { pan: 'grab', create: 'crosshair' }[t] || 'default';
  if (S.editMesh) {
    $('#hint').textContent = 'Edit Mesh: Click vertex to select · Drag to move · Click inside mesh to add vertex · Del to delete vertex · Esc to exit';
  } else {
    $('#hint').textContent = { create: 'Click and drag to create a bone (parent: selected bone)', translate: 'Drag the selected bone to move it', rotate: 'Drag to rotate the selected bone', scale: 'Drag a bone to scale it · Shift = X only · Alt = Y only', shear: 'Drag a bone to shear its X axis · Shift = Y axis', pan: 'Drag to pan the canvas' }[t] || '';
  }
}
$$('#tools button').forEach(b => b.onclick = () => setTool(b.dataset.tool));
const bmeshBtn = $('#bmesh');
if (bmeshBtn) {
  bmeshBtn.onclick = () => {
    if (typeof toggleMeshEdit === 'function') {
      const sl = S.selSlot;
      const at = sl && ac(sl);
      if (S.editMesh) {
        exitMeshEdit();
      } else if (at && at.type === 'mesh') {
        enterMeshEdit(sl);
      } else {
        toast('Select a mesh attachment first');
      }
    }
  };
}
const bweightsBtn = $('#bweights');
if (bweightsBtn) {
  bweightsBtn.onclick = () => {
    const sl = S.selSlot || (S.editMesh && S.editMesh.slot);
    const at = sl && ac(sl);
    if (!at || at.type !== 'mesh') {
      toast('Select a mesh attachment to edit weights');
      return;
    }
    if (typeof toggleWeightEdit === 'function') {
      toggleWeightEdit(sl);
    } else if (typeof enterWeightEdit === 'function') {
      enterWeightEdit(sl);
    }
  };
}

$$('[data-todo]').forEach(b => b.onclick = () => todo(b.dataset.todo));
$$('[data-show]').forEach(b => b.onclick = () => { const k = b.dataset.show; S.show[k] = !S.show[k]; b.classList.toggle('on', S.show[k]); draw(); });
$$('#modes button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
function setRTab(n) { $$('#rtabs button,#rrail [data-p]').forEach(x => x.classList.toggle('on', x.dataset.p === n)); $$('.rpane').forEach(p => p.classList.toggle('on', p.dataset.p === n)); }
$$('#rtabs button').forEach(b => b.onclick = () => { setRTab(b.dataset.p); L.rtab = b.dataset.p; store.set(LK, L); });

function setDeckTab(n) {
  $$('#deck-setup-tabs button').forEach(x => x.classList.toggle('on', x.dataset.dp === n));
  $$('#deck-setup-body .dpane').forEach(p => p.classList.toggle('on', p.dataset.dp === n));
}
$$('#deck-setup-tabs button').forEach(b => b.onclick = () => {
  setDeckTab(b.dataset.dp);
  L.dtab = b.dataset.dp;
  store.set(LK, L);
});

function setBottomDeck(mode) {
  document.body.classList.remove('deck-override-animate', 'deck-override-setup');
  if (mode === 'animate' && S.mode !== 'animate') document.body.classList.add('deck-override-animate');
  if (mode === 'setup' && S.mode === 'animate') document.body.classList.add('deck-override-setup');
  const isAnim = (mode === 'animate') || (S.mode === 'animate' && mode !== 'setup');
  if ($('#tab-deck-setup')) $('#tab-deck-setup').classList.toggle('on', !isAnim);
  if ($('#tab-deck-animate')) $('#tab-deck-animate').classList.toggle('on', isAnim);
}
if ($('#tab-deck-setup')) $('#tab-deck-setup').onclick = () => setBottomDeck('setup');
if ($('#tab-deck-animate')) $('#tab-deck-animate').onclick = () => setBottomDeck('animate');
if ($('#vdeck')) $('#vdeck').onclick = () => setBottomDeck('setup');

