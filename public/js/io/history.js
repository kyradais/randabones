const AK = 'randabones.autosave', NK = 'randabones.fname', MAXH = 100;
let hist = [], hi = -1, applying = false, saveT = 0, lastSaved = '';
const snap = () => JSON.stringify(toData(false));
const syncTimeInputs = () => { $('#tfps').value = S.fps; $('#tdur').value = S.dur; };
function stamp() { $('#skname').textContent = (S.fname || 'skeleton.json') + (lastSaved ? ' · autosaved ' + lastSaved : ''); }
function updHist() { $('#undo').disabled = hi <= 0; $('#redo').disabled = hi >= hist.length - 1; }
function resetHistory() { hist = [snap()]; hi = 0; updHist(); }
const fullJson = () => JSON.stringify(toData(true));
let autoWarned = false;
function writeAutosave() {
  try { localStorage.setItem(AK, fullJson()); localStorage.setItem(NK, S.fname || 'skeleton.json'); lastSaved = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }); autoWarned = false; stamp(); }
  catch { if (!autoWarned) toast('Autosave failed — the project may be too large for browser storage. Use File > Save JSON.'); autoWarned = true; }
}
function autosave() { clearTimeout(saveT); saveT = setTimeout(writeAutosave, 400); }
function commit() {
  if (applying) return; const str = snap(); if (str === hist[hi]) return;
  hist = hist.slice(0, hi + 1); hist.push(str); if (hist.length > MAXH) hist.shift(); hi = hist.length - 1; updHist(); autosave(str);
  if (typeof markDirty === 'function') markDirty();
}
function restore(str) {
  const keep = S.sel && S.sel.name, keepSlot = S.selSlot && S.selSlot.name, keepAtt = S.selAttachment, keepMulti = sels().map(b => b.name), keepMultiSlots = (typeof selsSlots === 'function' && S.mselSlots && S.mselSlots.size) ? [...S.mselSlots].map(s => s.name) : (S.selSlot ? [S.selSlot.name] : []), keepIk = S.selIk && S.selIk.name;
  const keepEditMesh = S.editMesh ? {
    slotName: S.editMesh.slot ? S.editMesh.slot.name : null,
    attName: S.editMesh.att ? S.editMesh.att.name : null,
    tool: S.editMesh.tool || 'modify',
    sel: S.editMesh.sel ? new Set(S.editMesh.sel) : new Set()
  } : null;
  applying = true;
  try { fromData(JSON.parse(str)); } finally { applying = false; }
  S.sel = S.bones.find(b => b.name === keep) || S.bones[0]; S.msel = new Set(keepMulti.map(n => S.bones.find(b => b.name === n)).filter(Boolean)); S.msel.add(S.sel); S.mp = S.sel; S.selSlot = S.slots.find(x => x.name === keepSlot) || null; S.mselSlots = new Set(keepMultiSlots.map(n => S.slots.find(x => x.name === n)).filter(Boolean)); if (S.selSlot) S.mselSlots.add(S.selSlot); S.selAttachment = (S.selSlot && S.selSlot.attachments && S.selSlot.attachments[keepAtt]) ? keepAtt : (S.selSlot ? S.selSlot.activeAttachment : null); S.selIk = S.iks.find(x => x.name === keepIk) || null;
  if (keepEditMesh && keepEditMesh.slotName) {
    const editSl = S.slots.find(x => x.name === keepEditMesh.slotName);
    const editAt = editSl && editSl.attachments && (editSl.attachments[keepEditMesh.attName] || editSl.att);
    if (editSl && editAt && editAt.type === 'mesh') {
      const maxIdx = Math.floor((editAt.vertices ? editAt.vertices.length : 0) / 2);
      const validSel = new Set([...keepEditMesh.sel].filter(i => i < maxIdx));
      S.editMesh = { slot: editSl, att: editAt, tool: keepEditMesh.tool, sel: validSel };
    } else {
      S.editMesh = null;
    }
  } else {
    S.editMesh = null;
  }
  syncTimeInputs(); setTime(S.t); refresh(); autosave(str);
}
function undo() { if (hi <= 0) return toast('Nothing to undo'); restore(hist[--hi]); updHist(); }
function redo() { if (hi >= hist.length - 1) return toast('Nothing to redo'); restore(hist[++hi]); updHist(); }
$('#undo').onclick = undo;
$('#redo').onclick = redo;

