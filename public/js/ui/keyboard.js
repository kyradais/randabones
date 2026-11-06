addEventListener('keydown', e => {
  const inField = /INPUT|SELECT|TEXTAREA/.test(e.target.tagName);
  if (e.ctrlKey || e.metaKey) {
    const c = e.key.toLowerCase();
    if (c === 's') { e.preventDefault(); e.shiftKey ? saveRbonesAs() : saveJson(); }
    else if (c === 'e') { e.preventDefault(); (typeof showExportDialog === 'function') ? showExportDialog() : exportPlayer(); }
    else if (!inField && c === 'd') { e.preventDefault(); duplicateBones(); }
    else if (!inField && c === 'a') { e.preventDefault(); selectAll(); }
    else if (c === 'o') { e.preventDefault(); openFile(); }
    else if (!inField && c === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (!inField && c === 'y') { e.preventDefault(); redo(); }
    else if (!inField && c === 'c') { e.preventDefault(); copyKeys(); }
    else if (!inField && c === 'v') { e.preventDefault(); pasteKeys(); }
    return;
  }
  if (inField) return;
  const k = e.key.toLowerCase();
  if (k === ' ') { e.preventDefault(); togglePlay(); }
  else if (k === 'v') setTool('select'); else if (k === 'h') setTool('pan'); else if (k === 'b') setTool('create');
  else if (k === 't') setTool('translate'); else if (k === 'r') setTool('rotate'); else if (k === 's') setTool('scale'); else if (k === 'd') setTool('shear'); else if (k === 'k') setKey(); else if (k === 'g') toggleSnap(); else if (k === 'f') toggleFocus(); else if (k === 'home') frameAll();
  else if (k === 'escape') {
    if (S.editMesh && typeof exitMeshEdit === 'function') { exitMeshEdit(); toast('Exited mesh edit mode'); }
    else if (S.ikPick) { S.ikPick = null; setTool(S.tool); toast('IK constraint cancelled'); }
    else if (S.tcPick) { S.tcPick = null; setTool(S.tool); toast('Transform constraint cancelled'); }
  }
  else if (k === 'delete' || k === 'backspace') delSel();
  else if (k === 'arrowleft') setTime(Math.round(S.t) - 1); else if (k === 'arrowright') setTime(Math.round(S.t) + 1);
});

