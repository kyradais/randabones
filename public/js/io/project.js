const FORMAT_VERSION = 1;
const hasFSA = typeof window.showSaveFilePicker === 'function';
let fileHandle = null;

function markDirty() { if (!S.dirty) { S.dirty = true; _updateTitle(); } }
function markClean() { S.dirty = false; _updateTitle(); }
function _updateTitle() {
  const name = S.fname || 'untitled.rbones';
  $('#skname').textContent = (S.dirty ? '● ' : '') + name;
  document.title = (S.dirty ? '● ' : '') + name + ' — Randabones';
}
function confirmDiscard() { return !S.dirty || confirm('You have unsaved changes. Discard them and continue?'); }

function b64ToU8(b64) { const b = atob(b64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
function u8ToB64(u8) { let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); }

function projectToZipEntries() {
  const data = toData(false);
  const entries = [], imageFiles = {};
  for (const [name, img] of Object.entries(data.images || {})) {
    const store = IMGSTORE[img.ref]; if (!store || !store.src) continue;
    const m = store.src.match(/^data:image\/(png|jpeg|webp|gif);base64,(.+)$/);
    if (!m) continue;
    const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
    const fname = name.replace(/[^a-zA-Z0-9_.-]/g, '_') + '.' + ext;
    entries.push({ name: 'images/' + fname, data: b64ToU8(m[2]) });
    imageFiles[name] = { file: fname, width: img.width, height: img.height };
  }
  data.images = imageFiles;
  data.project = { formatVersion: FORMAT_VERSION, editorVersion: '0.1.0' };
  entries.unshift({ name: 'project.json', data: new TextEncoder().encode(JSON.stringify(data, null, 2)) });
  return entries;
}

function zipEntriesToProject(ab) {
  const files = readZip(ab);
  const je = files.find(f => f.name === 'project.json');
  if (!je) throw new Error('Not a valid .rbones file (missing project.json)');
  const data = JSON.parse(new TextDecoder().decode(je.data));
  if (data.project && data.project.formatVersion > FORMAT_VERSION)
    throw new Error('This file needs a newer Randabones (format v' + data.project.formatVersion + '). Please update.');
  const imageMap = new Map();
  for (const f of files) if (f.name.startsWith('images/') && f.name.length > 7) imageMap.set(f.name.slice(7), f.data);
  const rebuilt = {};
  for (const [name, info] of Object.entries(data.images && typeof data.images === 'object' ? data.images : {})) {
    if (!info) continue;
    if (info.src) { rebuilt[name] = info; continue; }
    if (!info.file) continue;
    const bin = imageMap.get(info.file); if (!bin) continue;
    const ext = info.file.split('.').pop().toLowerCase();
    const mime = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' }[ext] || 'image/png';
    rebuilt[name] = { src: 'data:' + mime + ';base64,' + u8ToB64(bin), width: info.width, height: info.height };
  }
  data.images = rebuilt;
  return data;
}

async function saveRbones() {
  const blob = writeZip(projectToZipEntries());
  if (hasFSA && fileHandle) {
    try {
      const w = await fileHandle.createWritable();
      await w.write(blob); await w.close();
      markClean(); stamp(); toast('Saved ' + S.fname); return;
    } catch (e) { if (e.name === 'AbortError') return; }
  }
  return saveRbonesAs();
}
async function saveRbonesAs() {
  const blob = writeZip(projectToZipEntries());
  const base = (S.fname || 'skeleton.rbones').replace(/\.(rbones|json)$/i, '') + '.rbones';
  if (hasFSA) {
    try {
      fileHandle = await window.showSaveFilePicker({ suggestedName: base, types: [{ description: 'Randabones project', accept: { 'application/zip': ['.rbones'] } }] });
      const w = await fileHandle.createWritable(); await w.write(blob); await w.close();
      S.fname = fileHandle.name; markClean(); stamp(); toast('Saved ' + S.fname); return;
    } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = base; a.click(); URL.revokeObjectURL(a.href);
  S.fname = base; markClean(); stamp(); toast(base + ' downloaded');
}

async function openRbones() {
  if (!confirmDiscard()) return;
  if (hasFSA) {
    try {
      const [handle] = await window.showOpenFilePicker({ types: [
        { description: 'Randabones project', accept: { 'application/zip': ['.rbones'] } },
        { description: 'JSON skeleton', accept: { 'application/json': ['.json'] } }
      ], multiple: false });
      const file = await handle.getFile();
      if (/\.json$/i.test(file.name)) {
        const text = await file.text();
        try { fromData(JSON.parse(text)); } catch (e) { return toast('Cannot open ' + file.name + ': ' + e.message); }
        fileHandle = null; S.fname = file.name;
      } else {
        const ab = await file.arrayBuffer();
        let data; try { data = zipEntriesToProject(ab); } catch (e) { return toast('Cannot open ' + file.name + ': ' + e.message); }
        try { fromData(data); } catch (e) { return toast('Cannot open ' + file.name + ': ' + e.message); }
        fileHandle = handle; S.fname = file.name;
      }
      S.sel = S.bones[0]; syncTimeInputs(); setTime(0); refresh(); frameAll(); commit(); markClean(); stamp();
      toast('Opened ' + S.fname + ' (Ctrl+Z to undo)'); return;
    } catch (e) { if (e.name === 'AbortError') return; }
  }
  _openFallback();
}
function _openFallback() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.rbones,.json';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      if (/\.rbones$/i.test(f.name)) { fromData(zipEntriesToProject(await f.arrayBuffer())); }
      else if (/\.json$/i.test(f.name)) { fromData(JSON.parse(await f.text())); }
      else return toast('Only .rbones and .json files can be opened');
      fileHandle = null; S.fname = f.name; S.sel = S.bones[0];
      syncTimeInputs(); setTime(0); refresh(); frameAll(); commit(); markClean(); stamp();
      toast('Opened ' + S.fname + ' (Ctrl+Z to undo)');
    } catch (e) { toast('Cannot open ' + f.name + ': ' + e.message); }
  };
  inp.click();
}

function exportRuntimeJson() {
  const data = toData(true); delete data.project;
  const base = (S.fname || 'skeleton').replace(/\.(rbones|json)$/i, '') + '.json';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.download = base; a.click(); URL.revokeObjectURL(a.href);
  toast(base + ' downloaded (runtime JSON)');
}

const WELCOME_SUPPRESS_KEY = 'randabones.welcome_suppressed';
let _welcomeRigPending = 'empty';

function setWelcomeStep(step, rigType = 'empty') {
  const stepChoices = $('#wel-step-choices'), stepSetup = $('#wel-step-setup');
  const rigInput = $('#wel-rig-type'), desc = $('#wel-setup-rig-desc'), nameInput = $('#wel-name');
  if (step === 'setup') {
    _welcomeRigPending = rigType;
    if (rigInput) rigInput.value = rigType;
    if (desc) desc.textContent = rigType === 'sample' ? 'Sample Rig Demo Configuration' : 'Empty Project Configuration';
    if (nameInput) nameInput.value = rigType === 'sample' ? 'demo-rig' : 'skeleton';
    if (stepChoices) stepChoices.classList.remove('act');
    if (stepSetup) stepSetup.classList.add('act');
  } else {
    if (stepChoices) stepChoices.classList.add('act');
    if (stepSetup) stepSetup.classList.remove('act');
  }
}

function showWelcomeDialog(openSetup = false, rigType = 'empty') {
  const dlg = $('#welcomedlg');
  if (!dlg) return;
  const noShow = $('#wel-dont-show');
  if (noShow) noShow.checked = localStorage.getItem(WELCOME_SUPPRESS_KEY) === '1';
  setWelcomeStep(openSetup ? 'setup' : 'choices', rigType);
  dlg.showModal();
}
function hideWelcomeDialog() {
  const dlg = $('#welcomedlg');
  if (dlg && dlg.open) dlg.close();
}
function showNewDialog() {
  if (!confirmDiscard()) return;
  showWelcomeDialog(false);
}
function _newQuick(rig, name, fps, dur) {
  if (rig === 'empty') {
    S.sel = buildEmpty(); S.fps = fps; S.dur = dur;
    for (const a of Object.values(S.anims)) a.duration = dur;
  } else {
    S.sel = buildDefault(); S.fps = fps; S.dur = dur;
    for (const a of Object.values(S.anims)) a.duration = dur;
  }
  S.fname = (name || 'skeleton') + '.rbones'; fileHandle = null;
  setTime(0); refresh(); frameAll(); commit(); markClean(); resetHistory(); stamp();
  toast('New project "' + (name || 'skeleton') + '" created');
}
{
  const dlg = $('#welcomedlg');
  if (dlg) {
    const noShow = $('#wel-dont-show');
    if (noShow) noShow.addEventListener('change', () => {
      try {
        if (noShow.checked) localStorage.setItem(WELCOME_SUPPRESS_KEY, '1');
        else localStorage.removeItem(WELCOME_SUPPRESS_KEY);
      } catch { }
    });

    const bBack = $('#wel-btn-back');
    if (bBack) bBack.addEventListener('click', () => setWelcomeStep('choices'));

    dlg.querySelectorAll('.wel-step-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-step-for');
        const dir = parseInt(btn.getAttribute('data-dir') || '0', 10);
        const inp = $('#' + id);
        if (inp) {
          const min = parseInt(inp.min || '1', 10);
          const max = parseInt(inp.max || '9999', 10);
          const cur = parseInt(inp.value, 10) || min;
          inp.value = Math.min(max, Math.max(min, cur + dir));
        }
      });
    });

    const bEmpty = $('#wel-act-empty');
    if (bEmpty) {
      const chooseEmpty = () => setWelcomeStep('setup', 'empty');
      bEmpty.addEventListener('click', chooseEmpty);
      bEmpty.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); chooseEmpty(); } });
    }
    
    const bDemo = $('#wel-demo') || $('#wel-act-sample');
    if (bDemo) {
      const chooseSample = () => setWelcomeStep('setup', 'sample');
      bDemo.addEventListener('click', chooseSample);
      bDemo.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); chooseSample(); } });
    }
    
    const bOpen = $('#wel-open');
    if (bOpen) {
      const triggerOpen = () => {
        hideWelcomeDialog();
        openRbones();
      };
      bOpen.addEventListener('click', triggerOpen);
      bOpen.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); triggerOpen(); } });
    }
    
    const bCreate = $('#wel-custom-create');
    if (bCreate) bCreate.addEventListener('click', () => {
      const name = ($('#wel-name') ? $('#wel-name').value : '').trim() || (_welcomeRigPending === 'sample' ? 'demo-rig' : 'skeleton');
      const fps = Math.max(1, parseInt($('#wel-fps') ? $('#wel-fps').value : 30, 10) || 30);
      const dur = Math.max(1, parseInt($('#wel-dur') ? $('#wel-dur').value : 60, 10) || 60);
      const rig = $('#wel-rig-type') ? $('#wel-rig-type').value : _welcomeRigPending;
      hideWelcomeDialog();
      _newQuick(rig, name, fps, dur);
    });
    const bClose = $('#wel-close');
    if (bClose) bClose.addEventListener('click', () => hideWelcomeDialog());
  }
}

function showExportDialog() {
  const dlg = $('#exportdlg');
  if (!dlg) return;
  dlg.showModal();
}
function hideExportDialog() {
  const dlg = $('#exportdlg');
  if (dlg && dlg.open) dlg.close();
}
{
  const dlg = $('#exportdlg');
  if (dlg) {
    const bindAction = (id, fn) => {
      const el = $('#' + id);
      if (!el) return;
      const act = () => {
        hideExportDialog();
        fn();
      };
      el.addEventListener('click', act);
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
    };

    bindAction('exp-act-json', () => exportRuntimeJson());
    bindAction('exp-act-html', () => exportPlayer());
    bindAction('exp-act-pack', () => packAndExport());
    bindAction('exp-act-dragonbones', () => exportDragonBones());

    const bClose = $('#export-close');
    if (bClose) bClose.addEventListener('click', () => hideExportDialog());
  }
}

function showImportDialog() {
  const dlg = $('#importdlg');
  if (!dlg) return;
  dlg.showModal();
}
function hideImportDialog() {
  const dlg = $('#importdlg');
  if (dlg && dlg.open) dlg.close();
}
function importProjectJson() {
  openRbones();
}
function importDragonBonesFiles() {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.multiple = true;
  inp.accept = '.json,.png';
  inp.onchange = async () => {
    const files = [...(inp.files || [])];
    if (!files.length) return;
    const skeFile = files.find(f => /_ske\.json$/i.test(f.name)) || files.find(f => /\.json$/i.test(f.name) && !/_tex\.json$/i.test(f.name));
    const texFile = files.find(f => /_tex\.json$/i.test(f.name));
    const pngFile = files.find(f => /\.(png|webp)$/i.test(f.name));

    if (!skeFile) return toast('DragonBones skeleton JSON file (_ske.json) not found in selection');

    try {
      const skeData = JSON.parse(await skeFile.text());
      let texData = null;
      if (texFile) {
        try { texData = JSON.parse(await texFile.text()); } catch {}
      }

      let atlasImg = null;
      if (pngFile) {
        atlasImg = await new Promise(res => {
          const fr = new FileReader();
          fr.onload = () => {
            const im = new Image();
            im.onload = () => res(im);
            im.onerror = () => res(null);
            im.src = String(fr.result);
          };
          fr.onerror = () => res(null);
          fr.readAsDataURL(pngFile);
        });
      }

      const projectData = parseDragonBones(skeData, texData, atlasImg);
      fromData(projectData);
      fileHandle = null;
      S.fname = skeFile.name.replace(/_ske\.json$/i, '.rbones');
      S.sel = S.bones[0];
      syncTimeInputs();
      setTime(0);
      refresh();
      frameAll();
      commit();
      markClean();
      stamp();
      toast('Imported DragonBones skeleton: ' + (projectData.skeleton && projectData.skeleton.name || 'skeleton'));
    } catch (e) {
      toast('Cannot import DragonBones: ' + e.message);
    }
  };
  inp.click();
}
{
  const dlg = $('#importdlg');
  if (dlg) {
    const bindAction = (id, fn) => {
      const el = $('#' + id);
      if (!el) return;
      const act = () => {
        hideImportDialog();
        fn();
      };
      el.addEventListener('click', act);
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
    };

    bindAction('imp-act-json', () => importProjectJson());
    bindAction('imp-act-dragonbones', () => importDragonBonesFiles());

    const bClose = $('#import-close');
    if (bClose) bClose.addEventListener('click', () => hideImportDialog());
  }
}

addEventListener('beforeunload', e => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });

