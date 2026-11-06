const cv = $('#cv'), g = cv.getContext('2d');
let tintCv = null, tintG = null;

let W = 1, H = 1;
const sx = x => W / 2 + S.v.x + x * S.v.z, sy = y => H / 2 + S.v.y - y * S.v.z;
const wx = x => (x - W / 2 - S.v.x) / S.v.z, wy = y => -(y - H / 2 - S.v.y) / S.v.z;
function resize() {
  const r = cv.parentElement.getBoundingClientRect(), d = devicePixelRatio || 1; W = r.width; H = r.height;
  cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px'; g.setTransform(d, 0, 0, d, 0, 0); if (!framedOnce && W > 120) { framedOnce = true; frameAll(); } draw();
}
function drawBone(b, col, a) {
  const w = world(b), t = tip(b), x0 = sx(w.x), y0 = sy(w.y), x1 = sx(t.x), y1 = sy(t.y);
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, k = clamp(L * .13, 4, 11) * clamp(Math.hypot(w.b, w.d), .5, 2);
  g.globalAlpha = a; g.fillStyle = col; g.strokeStyle = '#000a'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + dx * .15 + nx * k, y0 + dy * .15 + ny * k); g.lineTo(x1, y1); g.lineTo(x0 + dx * .15 - nx * k, y0 + dy * .15 - ny * k); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.arc(x0, y0, 4.5, 0, 7); g.fillStyle = '#1a1c20'; g.fill(); g.strokeStyle = col; g.lineWidth = 1.5; g.stroke(); g.globalAlpha = 1;
}
function drawBoneGhost(b) {
  const w = worldFk(b), t = tipFk(b), x0 = sx(w.x), y0 = sy(w.y), x1 = sx(t.x), y1 = sy(t.y);
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, k = clamp(L * .13, 4, 11) * clamp(Math.hypot(w.b, w.d), .5, 2);
  g.save(); g.globalAlpha = 0.4; g.strokeStyle = '#9ca3af'; g.lineWidth = 1; g.setLineDash([3, 3]);
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + dx * .15 + nx * k, y0 + dy * .15 + ny * k); g.lineTo(x1, y1); g.lineTo(x0 + dx * .15 - nx * k, y0 + dy * .15 - ny * k); g.closePath(); g.stroke();
  g.beginPath(); g.arc(x0, y0, 3.5, 0, 7); g.stroke(); g.restore();
}
function draw() {
  applyIK(); g.clearRect(0, 0, W, H);
  if (S.show.grid) {
    const base = (typeof snapP === 'function') ? snapP() : 50;
    let step = base;
    while (step * S.v.z < 20) step *= 2;
    g.lineWidth = 1; g.strokeStyle = S.snap ? '#4cc9f018' : '#ffffff0d'; g.beginPath();
    for (let x = Math.floor(wx(0) / step) * step; sx(x) < W; x += step) { g.moveTo(Math.round(sx(x)) + .5, 0); g.lineTo(Math.round(sx(x)) + .5, H); }
    for (let y = Math.floor(wy(H) / step) * step; sy(y) > 0; y += step) { g.moveTo(0, Math.round(sy(y)) + .5); g.lineTo(W, Math.round(sy(y)) + .5); }
    g.stroke();
  }
  if (S.show.axes) {
    g.lineWidth = 1; g.strokeStyle = '#e5484d99'; g.beginPath(); g.moveTo(0, sy(0)); g.lineTo(W, sy(0)); g.stroke();
    g.strokeStyle = '#46b86a99'; g.beginPath(); g.moveTo(sx(0), 0); g.lineTo(sx(0), H); g.stroke();
  }
  const isWeightMode = Boolean(S.editMesh && S.editMesh.att && S.editMesh.tool === 'weights');
  const isEditingMeshGeometry = Boolean(S.editMesh && S.editMesh.att && S.editMesh.tool !== 'weights');
  const isEditingMeshMode = Boolean(S.editMesh && S.editMesh.att);
  if (S.show.images) for (const sl of ((typeof curDrawSlots === 'function') ? curDrawSlots() : S.slots)) {
    const at0 = ac(sl); if (!at0 || !sl.visible || isSlotHidden(sl)) continue; const st = IMGSTORE[S.images[at0.image]]; if (!st || !st.el || !st.el.complete || !st.el.naturalWidth) continue;
    const isEditMeshThis = Boolean(S.editMesh && S.editMesh.att === at0);
    if (isEditingMeshMode && !isEditMeshThis) continue;
    const m = attWorld(sl), iw = st.w || st.el.naturalWidth, ih = st.h || st.el.naturalHeight;
    const gco = (BLEND_TO_GCO && BLEND_TO_GCO[sl.blendMode]) || 'source-over';
    const col = (S.mode === 'animate' && sl.cColor !== undefined) ? sl.cColor : (sl.color || '#ffffff');
    const r = parseInt(col.slice(1, 3), 16), g0 = parseInt(col.slice(3, 5), 16), b0 = parseInt(col.slice(5, 7), 16);
    const a0 = col.length === 9 ? parseInt(col.slice(7, 9), 16) / 255 : 1;
    g.save(); g.translate(W / 2 + S.v.x, H / 2 + S.v.y); g.scale(S.v.z, -S.v.z); g.transform(m.a, m.c, m.b, m.d, m.x, m.y); g.scale(1, -1);
    g.globalCompositeOperation = gco;
    g.globalAlpha = at0.alpha * a0;
    const isMesh = at0.type === 'mesh' && at0.vertices && at0.triangles && typeof drawMeshTriangles === 'function';
    const meshVertices = (isMesh && typeof computeDeformedVertices === 'function')
      ? (computeDeformedVertices(at0, sl) || at0.vertices)
      : (at0 ? at0.vertices : null);
    let renderSource = st.el;
    if (r !== 255 || g0 !== 255 || b0 !== 255) {
      if (!tintCv) { tintCv = document.createElement('canvas'); tintG = tintCv.getContext('2d'); }
      if (tintCv.width < iw || tintCv.height < ih) { tintCv.width = Math.max(tintCv.width, iw); tintCv.height = Math.max(tintCv.height, ih); }
      tintG.clearRect(0, 0, iw, ih);
      tintG.globalCompositeOperation = 'source-over';
      tintG.drawImage(st.el, 0, 0, iw, ih);
      tintG.globalCompositeOperation = 'multiply';
      tintG.fillStyle = `rgb(${r},${g0},${b0})`;
      tintG.fillRect(0, 0, iw, ih);
      tintG.globalCompositeOperation = 'destination-in';
      tintG.drawImage(st.el, 0, 0, iw, ih);
      renderSource = tintCv;
    }
    if (isMesh) {
      drawMeshTriangles(g, renderSource, meshVertices, at0.uvs, at0.triangles);
    } else {
      if (renderSource === st.el) {
        g.drawImage(st.el, -iw / 2, -ih / 2, iw, ih);
      } else {
        g.drawImage(tintCv, 0, 0, iw, ih, -iw / 2, -ih / 2, iw, ih);
      }
    }
    const isSlSel = (typeof selsSlots === 'function') ? selsSlots().includes(sl) : (sl === S.selSlot);
    if (isMesh && (isEditMeshThis || (S.show && S.show.mesh)) && typeof drawMeshWireframe === 'function') {
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      const selVerts = isEditMeshThis ? S.editMesh.sel : null;
      const attWeightMode = Boolean(isEditMeshThis && S.editMesh && S.editMesh.tool === 'weights');
      drawMeshWireframe(g, meshVertices, at0.triangles, at0.hull, S.v.z, isSlSel || isEditMeshThis, selVerts, attWeightMode ? at0 : null);
    }
    if (isSlSel && !isEditingMeshMode) {
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.strokeStyle = '#4cc9f0'; g.lineWidth = 1.5 / S.v.z; g.setLineDash([6 / S.v.z, 4 / S.v.z]);
      if (isMesh && at0.hull && at0.hull >= 3 && meshVertices) {
        g.beginPath();
        g.moveTo(meshVertices[0], meshVertices[1]);
        for (let vi = 1; vi < at0.hull; vi++) g.lineTo(meshVertices[vi * 2], meshVertices[vi * 2 + 1]);
        g.closePath();
        g.stroke();
      } else {
        g.strokeRect(-iw / 2, -ih / 2, iw, ih);
      }
    }
    g.restore();
  }
  if (S.show.bones && !isEditingMeshMode) {
    for (const k of S.iks) {
      if (k.c && k.c.mix > 0) {
        for (const b of k.bones) drawBoneGhost(b);
      }
    }
  }
  if (S.show.bones && !isEditingMeshMode) { const ms = new Set(sels()); S.bones.forEach(b => { if (b !== S.sel && !isBoneHidden(b)) drawBone(b, ms.has(b) ? '#7fd8f5' : (b.color || '#e6b23e'), ms.has(b) ? 1 : .85); }); }
  if (S.show.bones && S.sel && !isBoneHidden(S.sel) && !isEditingMeshMode) drawBone(S.sel, '#4cc9f0', 1);
  if (S.show.bones && isWeightMode) {
    const at = S.editMesh.att;
    const assignedBones = Array.isArray(at.bones) ? at.bones : [];
    assignedBones.forEach((name, boneIdx) => {
      const b = S.bones.find(x => x.name === name);
      if (b && !isBoneHidden(b)) {
        const col = (typeof getBoneColor === 'function') ? getBoneColor(boneIdx) : '#4cc9f0';
        drawBone(b, col, b === S.sel ? 1 : 0.85);
      }
    });
  }
  if (S.show.bones && S.sel && !isBoneHidden(S.sel) && !isEditingMeshGeometry) { 
    const w = world(S.sel), ox = sx(w.x), oy = sy(w.y);
    [[w.a, w.c, '#e5484d'], [w.b, w.d, '#46b86a']].forEach(([vx, vy, col]) => {
      const l = Math.hypot(vx, vy) || 1, ex = ox + vx / l * 38, ey = oy - vy / l * 38;
      g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 1.5; g.beginPath(); g.moveTo(ox, oy); g.lineTo(ex, ey); g.stroke(); g.beginPath(); g.arc(ex, ey, 3, 0, 7); g.fill();
    });
  }
  if (S.show.bones && !isEditingMeshMode) for (const k of S.iks) { 
    const last = k.bones[k.bones.length - 1], t = tip(last), tw = world(k.target); g.save(); g.strokeStyle = '#6fd16f'; g.lineWidth = k === S.selIk ? 2.2 : 1.2; g.setLineDash([5, 4]);
    g.beginPath(); g.moveTo(sx(t.x), sy(t.y)); g.lineTo(sx(tw.x), sy(tw.y)); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(sx(tw.x), sy(tw.y), 8, 0, 7); g.stroke(); g.restore();
  }
  if (D && D.type === 'box') { g.save(); g.fillStyle = '#4cc9f01f'; g.strokeStyle = '#4cc9f0'; g.lineWidth = 1; g.setLineDash([4, 3]); g.fillRect(D.x0, D.y0, D.x1 - D.x0, D.y1 - D.y0); g.strokeRect(D.x0, D.y0, D.x1 - D.x0, D.y1 - D.y0); g.restore(); }
  if (D && D.type === 'create') {
    g.strokeStyle = '#4cc9f0'; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(sx(D.x0), sy(D.y0)); g.lineTo(sx(D.x1), sy(D.y1)); g.stroke(); g.setLineDash([]);
  }
}
function pick(px, py) {
  for (let i = S.bones.length - 1; i >= 0; i--) {
    const b = S.bones[i];
    if (isBoneLocked(b)) continue;
    const w = world(b), t = tip(b), ax = sx(w.x), ay = sy(w.y), bx = sx(t.x), by = sy(t.y);
    const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1, u = clamp(((px - ax) * vx + (py - ay) * vy) / l2, 0, 1);
    if (Math.hypot(px - (ax + u * vx), py - (ay + u * vy)) < 9) return b;
  }
  return null;
}
const zoomLabel = () => $('#zoom').textContent = Math.round(S.v.z * 100) + '%';
function zoomBy(f) { S.v.z = clamp(S.v.z * f, .15, 8); S.v.x *= f; S.v.y *= f; zoomLabel(); draw(); }
function resetView() { S.v = { x: 0, y: 0, z: 1 }; zoomLabel(); draw(); }

function frameAll() {
  if (W < 120 || H < 120 || !S.bones.length) return; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const b of S.bones) { const w = world(b), t = tip(b); add(w.x, w.y); add(t.x, t.y); }
  for (const sl of S.slots) {
    const at = ac(sl), st = at && IMGSTORE[S.images[at.image]]; if (!st || !st.w) continue;
    const m = attWorld(sl);
    if (at.type === 'mesh' && at.vertices && at.vertices.length >= 6) {
      const fVerts = (typeof computeDeformedVertices === 'function') ? (computeDeformedVertices(at, sl) || at.vertices) : at.vertices;
      for (let vi = 0; vi < fVerts.length; vi += 2) {
        const u = fVerts[vi], v = fVerts[vi + 1];
        add(m.a * u + m.b * v + m.x, m.c * u + m.d * v + m.y);
      }
    } else {
      const hw = st.w / 2, hh = st.h / 2;
      [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].forEach(([u, v]) => add(m.a * u + m.b * v + m.x, m.c * u + m.d * v + m.y));
    }
  }
  const bw = Math.max(x1 - x0, 60), bh = Math.max(y1 - y0, 60), z = clamp(Math.min((W - 170) / bw, (H - 90) / bh), .15, 2);
  S.v.z = z; S.v.x = -(x0 + x1) / 2 * z + 26; S.v.y = (y0 + y1) / 2 * z; zoomLabel(); draw();
}
let framedOnce = false;
$('#zin').onclick = () => zoomBy(1.25);
$('#zout').onclick = () => zoomBy(.8);
$('#zfit').onclick = frameAll;
$('#zfit').title = 'Frame all (Home)';

