function distToSegmentSquared(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0;
  const l2 = dx * dx + dy * dy;
  if (l2 < 1e-9) {
    const qx = px - x0, qy = py - y0;
    return qx * qx + qy * qy;
  }
  let t = ((px - x0) * dx + (py - y0) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  const qx = px - (x0 + t * dx);
  const qy = py - (y0 + t * dy);
  return qx * qx + qy * qy;
}

function distToBone(px, py, bone) {
  const w = world(bone);
  const tx = w.x + w.a * (bone.length || 0);
  const ty = w.y + w.c * (bone.length || 0);
  return Math.sqrt(distToSegmentSquared(px, py, w.x, w.y, tx, ty));
}

function boneIntersectsMeshHull(bone, att, slot) {
  if (!bone || !att || !att.vertices || !slot) return false;
  const vertCount = Math.floor(att.vertices.length / 2);
  const hullN = (typeof att.hull === 'number' && att.hull >= 3) ? att.hull : vertCount;
  if (hullN < 3) return false;

  const w = world(bone);
  const bx0 = w.x, by0 = w.y;
  const bx1 = w.x + w.a * (bone.length || 0);
  const by1 = w.y + w.c * (bone.length || 0);

  const mSlot = (typeof attWorld === 'function') ? attWorld(slot) : { a: 1, b: 0, c: 0, d: 1, x: 0, y: 0 };
  const hx = new Array(hullN);
  const hy = new Array(hullN);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

  for (let i = 0; i < hullN; i++) {
    const lx = att.vertices[i * 2], ly = -att.vertices[i * 2 + 1];
    const wx = mSlot.a * lx + mSlot.b * ly + mSlot.x;
    const wy = mSlot.c * lx + mSlot.d * ly + mSlot.y;
    hx[i] = wx; hy[i] = wy;
    if (wx < minX) minX = wx; if (wx > maxX) maxX = wx;
    if (wy < minY) minY = wy; if (wy > maxY) maxY = wy;
  }

  const bMinX = Math.min(bx0, bx1), bMaxX = Math.max(bx0, bx1);
  const bMinY = Math.min(by0, by1), bMaxY = Math.max(by0, by1);
  if (bMaxX < minX || bMinX > maxX || bMaxY < minY || bMinY > maxY) {
    return false;
  }

  const pointInHull = (px, py) => {
    let inside = false;
    for (let i = 0, j = hullN - 1; i < hullN; j = i++) {
      const xi = hx[i], yi = hy[i];
      const xj = hx[j], yj = hy[j];
      const intersect = ((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / ((yj - yi) || 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  };

  if (pointInHull(bx0, by0) || pointInHull(bx1, by1)) return true;

  const segsIntersect = (p0x, p0y, p1x, p1y, p2x, p2y, p3x, p3y) => {
    const d1x = p1x - p0x, d1y = p1y - p0y;
    const d2x = p3x - p2x, d2y = p3y - p2y;
    const det = d1x * d2y - d1y * d2x;
    if (Math.abs(det) < 1e-9) return false;
    const s = ((p2x - p0x) * d2y - (p2y - p0y) * d2x) / det;
    const t = ((p2x - p0x) * d1y - (p2y - p0y) * d1x) / det;
    return s >= 0 && s <= 1 && t >= 0 && t <= 1;
  };

  for (let i = 0, j = hullN - 1; i < hullN; j = i++) {
    if (segsIntersect(bx0, by0, bx1, by1, hx[j], hy[j], hx[i], hy[i])) return true;
  }

  return false;
}

function computeAutoWeights(att, slot, candidateBones = null) {
  if (!att || att.type !== 'mesh' || !att.vertices || !slot || !slot.bone) return null;
  let meshBones = (candidateBones && candidateBones.length)
    ? candidateBones.slice()
    : [slot.bone];

  const filteredBones = meshBones.filter(b => b === slot.bone || boneIntersectsMeshHull(b, att, slot));
  if (filteredBones.length > 0) {
    meshBones = filteredBones;
  }

  const boneNames = meshBones.map(b => b.name);
  const boneMatrices = meshBones.map(b => world(b));

  const mSlot = attWorld(slot);
  const vertCount = Math.floor(att.vertices.length / 2);
  const weights = [];

  for (let vi = 0; vi < vertCount; vi++) {
    const lx = att.vertices[vi * 2], ly = -att.vertices[vi * 2 + 1];
    const wx = mSlot.a * lx + mSlot.b * ly + mSlot.x;
    const wy = mSlot.c * lx + mSlot.d * ly + mSlot.y;

    const rawWeights = [];
    let sumWeight = 0;

    for (let bi = 0; bi < meshBones.length; bi++) {
      const b = meshBones[bi];
      const d = distToBone(wx, wy, b);
      const wVal = 1 / Math.pow(Math.max(d, 1), 2);
      rawWeights.push(wVal);
      sumWeight += wVal;
    }

    if (sumWeight < 1e-12) {
      weights.push(1, 0, lx, -ly, 1.0);
      continue;
    }

    let influences = rawWeights.map((wVal, bi) => ({
      boneIdx: bi,
      weight: wVal / sumWeight
    }));

    influences = influences.filter(inf => inf.weight >= 0.01);
    if (!influences.length) {
      influences = [{ boneIdx: 0, weight: 1.0 }];
    } else {
      let filteredSum = influences.reduce((s, inf) => s + inf.weight, 0);
      influences.forEach(inf => { inf.weight /= filteredSum; });
    }

    influences.sort((a, b) => b.weight - a.weight);
    if (influences.length > 4) {
      influences = influences.slice(0, 4);
      let topSum = influences.reduce((s, inf) => s + inf.weight, 0);
      influences.forEach(inf => { inf.weight /= topSum; });
    }

    weights.push(influences.length);
    for (const inf of influences) {
      const bMat = boneMatrices[inf.boneIdx];
      const [bx, by] = inv(bMat, wx - bMat.x, wy - bMat.y);
      weights.push(inf.boneIdx, bx, by, inf.weight);
    }
  }

  att.bones = boneNames;
  att.weights = weights;
  return { bones: boneNames, weights };
}

function getVertexWeights(att, vertIdx) {
  if (!att || !att.weights) return [];
  const w = att.weights;
  let p = 0;
  for (let vi = 0; vi < vertIdx; vi++) {
    if (p >= w.length) return [];
    const count = w[p++];
    p += count * 4;
  }
  if (p >= w.length) return [];
  const count = w[p++];
  const res = [];
  for (let i = 0; i < count; i++) {
    const boneIdx = w[p++];
    const bindX = w[p++];
    const bindY = w[p++];
    const weight = w[p++];
    res.push({ boneIdx, bindX, bindY, weight, boneName: (att.bones && att.bones[boneIdx]) || '' });
  }
  return res;
}

function setVertexBoneWeight(att, slot, vertIdx, boneName, newWeight) {
  if (!att || !att.weights || !slot) return false;
  if (!Array.isArray(att.bones)) att.bones = [slot.bone.name];
  let boneIdx = att.bones.indexOf(boneName);
  if (boneIdx < 0) {
    if (newWeight <= 1e-4) return false;
    att.bones.push(boneName);
    boneIdx = att.bones.length - 1;
  }

  const w = att.weights;
  const vertCount = Math.floor((att.vertices ? att.vertices.length : 0) / 2);
  let p = 0;
  const vertOffsets = [];
  for (let vi = 0; vi < vertCount; vi++) {
    vertOffsets.push(p);
    if (p >= w.length) break;
    const c = w[p++];
    p += c * 4;
  }
  if (vertIdx >= vertOffsets.length) return false;

  const startP = vertOffsets[vertIdx];
  const oldInfluences = getVertexWeights(att, vertIdx);

  const mSlot = attWorld(slot);
  const lx = att.vertices[vertIdx * 2], ly = -att.vertices[vertIdx * 2 + 1];
  const wx = mSlot.a * lx + mSlot.b * ly + mSlot.x;
  const wy = mSlot.c * lx + mSlot.d * ly + mSlot.y;

  const bTarget = S.bones.find(b => b.name === boneName) || slot.bone;
  const bMat = world(bTarget);
  const [targetBindX, targetBindY] = inv(bMat, wx - bMat.x, wy - bMat.y);

  let infMap = new Map();
  for (const inf of oldInfluences) infMap.set(inf.boneIdx, inf);

  const targetW = Math.max(0, Math.min(1, newWeight));
  if (targetW > 1e-4) {
    infMap.set(boneIdx, {
      boneIdx,
      bindX: targetBindX,
      bindY: targetBindY,
      weight: targetW
    });
  } else {
    infMap.delete(boneIdx);
  }

  let list = Array.from(infMap.values());
  if (!list.length) {
    list = [{
      boneIdx: 0,
      bindX: targetBindX,
      bindY: targetBindY,
      weight: 1.0
    }];
  } else {
    const otherBones = list.filter(inf => inf.boneIdx !== boneIdx);
    const sumOther = otherBones.reduce((s, inf) => s + inf.weight, 0);
    const remaining = Math.max(0, 1 - targetW);
    if (otherBones.length && sumOther > 1e-6) {
      for (const inf of otherBones) {
        inf.weight = (inf.weight / sumOther) * remaining;
      }
    } else if (otherBones.length) {
      const eq = remaining / otherBones.length;
      for (const inf of otherBones) inf.weight = eq;
    }
  }

  list = list.filter(inf => inf.weight > 1e-4);
  const totalW = list.reduce((s, inf) => s + inf.weight, 0);
  list.forEach(inf => { inf.weight = inf.weight / totalW; });

  const oldEntryCount = 1 + oldInfluences.length * 4;
  const newEntry = [list.length];
  for (const inf of list) {
    newEntry.push(inf.boneIdx, inf.bindX, inf.bindY, inf.weight);
  }

  att.weights.splice(startP, oldEntryCount, ...newEntry);
  return true;
}

function computeDeformedVertices(att, slot, bonesList = null) {
  if (!att || att.type !== 'mesh') return null;
  const isWeighted = Array.isArray(att.weights) && att.weights.length > 0 && Array.isArray(att.bones) && att.bones.length > 0;
  const numCoords = att.vertices ? att.vertices.length : (isWeighted ? att.uvs.length : 0);
  let deformDeltas = null;

  if (typeof S !== 'undefined' && S.mode === 'animate' && typeof curAnim === 'function') {
    const a = curAnim();
    if (a && a.tracks && slot && slot.name) {
      const activeList = (S.activeSkins && S.activeSkins.length) ? S.activeSkins : [S.skin || 'default'];
      const attName = att.name || (slot.activeAttachment || '');
      for (let si = activeList.length - 1; si >= 0; si--) {
        const skName = activeList[si];
        const trKey = 'deform:' + skName + ':' + slot.name + ':' + attName;
        const tr = a.tracks[trKey];
        if (tr && tr.deform && tr.deform.length && typeof sampDeform === 'function') {
          deformDeltas = sampDeform(tr.deform, S.t, numCoords);
          break;
        }
      }
    }
  }

  if (!isWeighted) {
    if (!att.vertices) return null;
    const base = att.vertices.slice();
    if (deformDeltas && deformDeltas.length) {
      for (let i = 0; i < base.length; i++) {
        base[i] += deformDeltas[i] || 0;
      }
    }
    return base;
  }

  const findBone = name => {
    if (bonesList) {
      const hit = bonesList.find(b => b.name === name);
      if (hit) return hit;
    }
    if (typeof S !== 'undefined' && S.bones) {
      return S.bones.find(b => b.name === name);
    }
    return null;
  };

  const matrices = att.bones.map(name => {
    const b = findBone(name);
    return b ? (b.m || world(b)) : null;
  });

  const mSlot = (typeof attWorld === 'function') ? attWorld(slot) : (slot.attachmentMatrix ? slot.attachmentMatrix() : { a: 1, b: 0, c: 0, d: 1, x: 0, y: 0 });

  const out = [];
  const w = att.weights;
  const len = w.length;
  let p = 0, vertIdx = 0;

  while (p < len) {
    const count = w[p++];
    let wx = 0, wy = 0;
    const dx = deformDeltas ? (deformDeltas[vertIdx * 2] || 0) : 0;
    const dy = deformDeltas ? (deformDeltas[vertIdx * 2 + 1] || 0) : 0;
    for (let i = 0; i < count; i++) {
      const boneIdx = w[p++];
      const bindX = w[p++];
      const bindY = w[p++];
      const weight = w[p++];
      const bMat = matrices[boneIdx];
      if (bMat) {
        const lx = bMat.a * bindX + bMat.b * bindY + bMat.x;
        const ly = bMat.c * bindX + bMat.d * bindY + bMat.y;
        wx += lx * weight;
        wy += ly * weight;
      }
    }
    const [u, v] = inv(mSlot, wx - mSlot.x, wy - mSlot.y);
    out.push(u + dx, -v + dy);
    vertIdx++;
  }

  return out;
}

const BONE_PALETTE = [
  '#4cc9f0', '#f72585', '#7209b7', '#4361ee', '#4895ef',
  '#4ade80', '#fbbf24', '#f87171', '#38bdf8', '#a78bfa',
  '#fb923c', '#e879f9', '#2dd4bf', '#facc15', '#60a5fa'
];

function getBoneColor(boneIdx) {
  return BONE_PALETTE[Math.abs(boneIdx) % BONE_PALETTE.length];
}

function hexToRgb(colorStr) {
  if (!colorStr) return [255, 255, 255];
  const rgbMatch = String(colorStr).match(/rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    return [parseInt(rgbMatch[1], 10), parseInt(rgbMatch[2], 10), parseInt(rgbMatch[3], 10)];
  }
  let s = String(colorStr).replace(/^#/, '');
  if (s.length === 3) s = s.split('').map(c => c + c).join('');
  if (s.length >= 6) {
    return [
      parseInt(s.slice(0, 2), 16),
      parseInt(s.slice(2, 4), 16),
      parseInt(s.slice(4, 6), 16)
    ];
  }
  return [255, 255, 255];
}

function getVertexBlendedColor(att, vertIdx) {
  const infs = getVertexWeights(att, vertIdx);
  if (!infs || !infs.length) return '#4cc9f0';
  let r = 0, g = 0, b = 0, totalW = 0;
  for (const inf of infs) {
    const c = hexToRgb(getBoneColor(inf.boneIdx));
    r += c[0] * inf.weight;
    g += c[1] * inf.weight;
    b += c[2] * inf.weight;
    totalW += inf.weight;
  }
  if (totalW < 1e-6) return '#4cc9f0';
  r = Math.round(r / totalW);
  g = Math.round(g / totalW);
  b = Math.round(b / totalW);
  return `rgb(${r},${g},${b})`;
}

function pruneMeshWeights(att, threshold = 0.02) {
  if (!att || !att.weights) return 0;
  const vertCount = Math.floor((att.vertices ? att.vertices.length : 0) / 2);
  let prunedCount = 0;
  const newWeights = [];

  for (let vi = 0; vi < vertCount; vi++) {
    let infs = getVertexWeights(att, vi);
    const beforeLen = infs.length;
    let filtered = infs.filter(inf => inf.weight >= threshold);
    if (!filtered.length && infs.length) {
      filtered = [infs.reduce((max, cur) => cur.weight > max.weight ? cur : max, infs[0])];
    }
    const sumW = filtered.reduce((s, inf) => s + inf.weight, 0);
    if (sumW > 1e-6) filtered.forEach(inf => { inf.weight /= sumW; });
    if (filtered.length < beforeLen) prunedCount += (beforeLen - filtered.length);

    newWeights.push(filtered.length);
    for (const inf of filtered) {
      newWeights.push(inf.boneIdx, inf.bindX, inf.bindY, inf.weight);
    }
  }

  att.weights = newWeights;
  return prunedCount;
}

function smoothMeshWeights(att, slot, selectedVerts = null) {
  if (!att || !att.weights || !att.triangles || !slot) return false;
  const vertCount = Math.floor((att.vertices ? att.vertices.length : 0) / 2);
  const targets = (selectedVerts && selectedVerts.size)
    ? Array.from(selectedVerts)
    : Array.from({ length: vertCount }, (_, i) => i);

  const neighbors = Array.from({ length: vertCount }, () => new Set());
  const tris = att.triangles;
  const triCount = Math.floor(tris.length / 3);
  for (let t = 0; t < triCount; t++) {
    const a = tris[t * 3], b = tris[t * 3 + 1], c = tris[t * 3 + 2];
    neighbors[a].add(b); neighbors[a].add(c);
    neighbors[b].add(a); neighbors[b].add(c);
    neighbors[c].add(a); neighbors[c].add(b);
  }

  const boneNames = att.bones || [];
  const blendedWeights = new Map();

  for (const vi of targets) {
    const nbrs = Array.from(neighbors[vi]);
    if (!nbrs.length) continue;

    const selfInfs = getVertexWeights(att, vi);
    const accum = new Map();
    
    for (const inf of selfInfs) accum.set(inf.boneIdx, inf.weight * 0.5);

    const nbrShare = 0.5 / nbrs.length;
    for (const n of nbrs) {
      const nInfs = getVertexWeights(att, n);
      for (const inf of nInfs) {
        accum.set(inf.boneIdx, (accum.get(inf.boneIdx) || 0) + inf.weight * nbrShare);
      }
    }

    let list = Array.from(accum.entries()).map(([boneIdx, weight]) => ({ boneIdx, weight }));
    list = list.filter(inf => inf.weight > 0.01);
    const sumW = list.reduce((s, inf) => s + inf.weight, 0);
    if (sumW > 1e-6) list.forEach(inf => { inf.weight /= sumW; });
    blendedWeights.set(vi, list);
  }

  for (const [vi, list] of blendedWeights) {
    for (const inf of list) {
      const boneName = boneNames[inf.boneIdx];
      if (boneName) setVertexBoneWeight(att, slot, vi, boneName, inf.weight);
    }
  }

  return true;
}

function removeBoneFromMeshWeights(att, slot, boneName) {
  if (!att || !att.weights || !Array.isArray(att.bones)) return false;
  const boneIdx = att.bones.indexOf(boneName);
  if (boneIdx < 0) return false;

  const vertCount = Math.floor((att.vertices ? att.vertices.length : 0) / 2);
  const remainingBones = att.bones.filter(n => n !== boneName);
  if (!remainingBones.length) {
    if (slot && slot.bone) remainingBones.push(slot.bone.name);
  }

  const oldBones = att.bones.slice();
  const newWeights = [];

  for (let vi = 0; vi < vertCount; vi++) {
    const infs = getVertexWeights(att, vi);
    let filtered = infs.filter(inf => inf.boneIdx !== boneIdx);

    const mapped = [];
    for (const inf of filtered) {
      const name = oldBones[inf.boneIdx];
      const newIdx = remainingBones.indexOf(name);
      if (newIdx >= 0) {
        mapped.push({ boneIdx: newIdx, bindX: inf.bindX, bindY: inf.bindY, weight: inf.weight });
      }
    }

    if (!mapped.length) {
      
      const fallbackBone = S.bones.find(b => b.name === remainingBones[0]) || (slot && slot.bone);
      const bMat = world(fallbackBone);
      const mSlot = (typeof attWorld === 'function') ? attWorld(slot) : { a: 1, b: 0, c: 0, d: 1, x: 0, y: 0 };
      const lx = att.vertices[vi * 2], ly = -att.vertices[vi * 2 + 1];
      const wx = mSlot.a * lx + mSlot.b * ly + mSlot.x;
      const wy = mSlot.c * lx + mSlot.d * ly + mSlot.y;
      const [bx, by] = inv(bMat, wx - bMat.x, wy - bMat.y);
      mapped.push({ boneIdx: 0, bindX: bx, bindY: by, weight: 1.0 });
    } else {
      const sumW = mapped.reduce((s, inf) => s + inf.weight, 0);
      if (sumW > 1e-6) mapped.forEach(inf => { inf.weight /= sumW; });
    }

    newWeights.push(mapped.length);
    for (const inf of mapped) {
      newWeights.push(inf.boneIdx, inf.bindX, inf.bindY, inf.weight);
    }
  }

  att.bones = remainingBones;
  att.weights = newWeights;
  return true;
}

function addBoneToMeshWeights(att, slot, boneName) {
  if (!att || !slot) return false;
  if (!Array.isArray(att.bones)) {
    att.bones = slot.bone ? [slot.bone.name] : [];
  }
  if (att.bones.includes(boneName)) return false;
  att.bones.push(boneName);
  return true;
}

