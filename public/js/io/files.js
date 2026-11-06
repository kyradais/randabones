function newSkeleton() { showNewDialog(); }
function saveJson() { saveRbones(); }
function openFile() { openRbones(); }
function loadFile(f) {
  if (/\.rbones$/i.test(f.name)) {
    f.arrayBuffer().then(ab => {
      try { fromData(zipEntriesToProject(ab)); } catch (e) { return toast('Cannot open ' + f.name + ': ' + e.message); }
      fileHandle = null; S.fname = f.name; S.sel = S.bones[0]; syncTimeInputs(); setTime(0); refresh(); frameAll(); commit(); markClean(); stamp(); toast('Opened ' + f.name + ' (Ctrl+Z to undo)');
    }).catch(() => toast('Could not read ' + f.name));
    return;
  }
  if (!/\.json$/i.test(f.name)) return toast('Only .rbones and .json files can be opened');
  f.text().then(t => {
    try { fromData(JSON.parse(t)); } catch (e) { return toast('Cannot open ' + f.name + ': ' + e.message); }
    fileHandle = null; S.fname = f.name; S.sel = S.bones[0]; syncTimeInputs(); setTime(0); refresh(); frameAll(); commit(); markClean(); stamp(); toast('Opened ' + f.name + ' (Ctrl+Z to undo)');
  }).catch(() => toast('Could not read ' + f.name));
}
const vp = $('#viewport');
vp.addEventListener('dragover', e => e.preventDefault());
vp.addEventListener('drop', e => {
  e.preventDefault(); const dt = e.dataTransfer; if (!dt) return;
  const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, x = wx(px), y = wy(py);
  const namesStr = dt.types && [...dt.types].includes('text/x-randabones-images') ? dt.getData('text/x-randabones-images') : '';
  let names = [];
  if (namesStr) { try { names = JSON.parse(namesStr); } catch { } }
  if (!names.length) {
    const single = dt.types && [...dt.types].includes('text/x-randabones-image') ? dt.getData('text/x-randabones-image') : '';
    if (single) names = [single];
  }
  const validNames = names.filter(n => n && S.images[n]);
  if (validNames.length) {
    const targetBone = pick(px, py) || S.sel || S.bones[0];
    const step = 20;
    const startX = (x !== undefined && !isNaN(x)) ? (x - (validNames.length - 1) * step / 2) : undefined;
    validNames.forEach((n, idx) => {
      const curX = startX !== undefined ? (startX + idx * step) : undefined;
      attachImage(n, targetBone, curX, y);
    });
    return;
  }
  const files = dt.files ? [...dt.files] : []; if (!files.length) return;
  if (/\.(json|rbones)$/i.test(files[0].name)) return loadFile(files[0]);
  if (S.mode === 'animate') return toast('Switch to Setup mode to import and attach images');
  addImageFiles(files, { bone: pick(px, py) || S.sel || S.bones[0], x, y });
});
addEventListener('pagehide', () => { clearTimeout(saveT); try { localStorage.setItem(AK, fullJson()); localStorage.setItem(NK, S.fname || 'skeleton.json'); } catch { } });
function initSkeleton() {
  let restored = false;
  try { const a = localStorage.getItem(AK); if (a) { fromData(JSON.parse(a)); S.sel = S.bones[0]; S.fname = localStorage.getItem(NK) || 'skeleton.rbones'; restored = true; } } catch { }
  if (!restored) { S.sel = buildEmpty(); S.fname = 'skeleton.rbones'; }
  S.dirty = false; syncTimeInputs(); refresh(); resetHistory(); stamp(); markClean();
  if (restored) toast('Restored your autosaved skeleton');
  else if (typeof showWelcomeDialog === 'function' && localStorage.getItem('randabones.welcome_suppressed') !== '1') {
    showWelcomeDialog();
  }
}

