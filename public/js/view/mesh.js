function calcTriangleAffine(x0, y0, x1, y1, x2, y2, u0, v0, u1, v1, u2, v2) {
  const du1 = u1 - u0, dv1 = v1 - v0;
  const du2 = u2 - u0, dv2 = v2 - v0;
  const det = du1 * dv2 - du2 * dv1;
  if (Math.abs(det) < 1e-9) return null;
  const dx1 = x1 - x0, dy1 = y1 - y0;
  const dx2 = x2 - x0, dy2 = y2 - y0;
  const a = (dx1 * dv2 - dx2 * dv1) / det;
  const b = (dx2 * du1 - dx1 * du2) / det;
  const c = (dy1 * dv2 - dy2 * dv1) / det;
  const d = (dy2 * du1 - dy1 * du2) / det;
  const e = x0 - a * u0 - b * v0;
  const f = y0 - c * u0 - d * v0;
  return [a, c, b, d, e, f];
}

function drawMeshTriangles(ctx, img, vertices, uvs, triangles) {
  if (!img || !vertices || !uvs || !triangles) return;
  const iw = img.naturalWidth || img.width || 0;
  const ih = img.naturalHeight || img.height || 0;
  if (!iw || !ih) return;
  const triCount = Math.floor(triangles.length / 3);
  for (let t = 0; t < triCount; t++) {
    const i0 = triangles[t * 3], i1 = triangles[t * 3 + 1], i2 = triangles[t * 3 + 2];
    const x0 = vertices[i0 * 2], y0 = vertices[i0 * 2 + 1];
    const x1 = vertices[i1 * 2], y1 = vertices[i1 * 2 + 1];
    const x2 = vertices[i2 * 2], y2 = vertices[i2 * 2 + 1];

    const u0 = uvs[i0 * 2] * iw, v0 = uvs[i0 * 2 + 1] * ih;
    const u1 = uvs[i1 * 2] * iw, v1 = uvs[i1 * 2 + 1] * ih;
    const u2 = uvs[i2 * 2] * iw, v2 = uvs[i2 * 2 + 1] * ih;

    const m = calcTriangleAffine(x0, y0, x1, y1, x2, y2, u0, v0, u1, v1, u2, v2);
    if (!m) continue;

    const cx = (x0 + x1 + x2) / 3;
    const cy = (y0 + y1 + y2) / 3;
    const d0x = x0 - cx, d0y = y0 - cy, len0 = Math.hypot(d0x, d0y) || 1;
    const d1x = x1 - cx, d1y = y1 - cy, len1 = Math.hypot(d1x, d1y) || 1;
    const d2x = x2 - cx, d2y = y2 - cy, len2 = Math.hypot(d2x, d2y) || 1;
    const pad = 1.0;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0 + (d0x / len0) * pad, y0 + (d0y / len0) * pad);
    ctx.lineTo(x1 + (d1x / len1) * pad, y1 + (d1y / len1) * pad);
    ctx.lineTo(x2 + (d2x / len2) * pad, y2 + (d2y / len2) * pad);
    ctx.closePath();
    ctx.clip();

    ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }
}

function pointInTriangle(px, py, x0, y0, x1, y1, x2, y2) {
  const b0 = (x1 - x0) * (py - y0) - (y1 - y0) * (px - x0);
  const b1 = (x2 - x1) * (py - y1) - (y2 - y1) * (px - x1);
  const b2 = (x0 - x2) * (py - y2) - (y0 - y2) * (px - x2);
  return (b0 >= 0 && b1 >= 0 && b2 >= 0) || (b0 <= 0 && b1 <= 0 && b2 <= 0);
}

function pointInPolygon(px, py, vertices, count) {
  if (!vertices) return false;
  let inside = false;
  const n = (typeof count === 'number' && count >= 3) ? count : Math.floor(vertices.length / 2);
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = vertices[i * 2], yi = vertices[i * 2 + 1];
    const xj = vertices[j * 2], yj = vertices[j * 2 + 1];
    const intersect = ((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / ((yj - yi) || 1e-9) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInMesh(px, py, vertices, triangles) {
  if (!vertices || !triangles) return false;
  const triCount = Math.floor(triangles.length / 3);
  for (let t = 0; t < triCount; t++) {
    const i0 = triangles[t * 3], i1 = triangles[t * 3 + 1], i2 = triangles[t * 3 + 2];
    if (pointInTriangle(px, py,
      vertices[i0 * 2], vertices[i0 * 2 + 1],
      vertices[i1 * 2], vertices[i1 * 2 + 1],
      vertices[i2 * 2], vertices[i2 * 2 + 1])) return true;
  }
  return false;
}

function circumcircle(ax, ay, bx, by, cx, cy) {
  const dx = bx - ax, dy = by - ay;
  const ex = cx - ax, ey = cy - ay;
  const d = 2 * (dx * ey - dy * ex);
  if (Math.abs(d) < 1e-9) return null;
  const ux = (ey * (dx * dx + dy * dy) - dy * (ex * ex + ey * ey)) / d;
  const uy = (dx * (ex * ex + ey * ey) - ex * (dx * dx + dy * dy)) / d;
  return { x: ax + ux, y: ay + uy, r2: ux * ux + uy * uy };
}

function triangulateMesh(vertices, hullCount) {
  if (!vertices || vertices.length < 6) return [];
  const n = Math.floor(vertices.length / 2);
  if (n === 3) return [0, 1, 2];

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = vertices[i * 2], y = vertices[i * 2 + 1];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  const deltaMax = Math.max(maxX - minX || 1, maxY - minY || 1) * 2;
  const midX = (minX + maxX) / 2, midY = (minY + maxY) / 2;

  const pts = [];
  for (let i = 0; i < n; i++) {
    pts.push({ x: vertices[i * 2], y: vertices[i * 2 + 1], i });
  }
  pts.push(
    { x: midX - 20 * deltaMax, y: midY - deltaMax, i: n },
    { x: midX, y: midY + 20 * deltaMax, i: n + 1 },
    { x: midX + 20 * deltaMax, y: midY - deltaMax, i: n + 2 }
  );

  let triangles = [[n, n + 1, n + 2]];

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const bad = [];
    for (let t = 0; t < triangles.length; t++) {
      const tri = triangles[t];
      const p0 = pts[tri[0]], p1 = pts[tri[1]], p2 = pts[tri[2]];
      const cc = circumcircle(p0.x, p0.y, p1.x, p1.y, p2.x, p2.y);
      if (!cc) continue;
      const dist2 = (p.x - cc.x) * (p.x - cc.x) + (p.y - cc.y) * (p.y - cc.y);
      if (dist2 <= cc.r2 + 1e-7) bad.push(tri);
    }

    const edgeCount = new Map();
    const edgeKey = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`);
    for (const tri of bad) {
      const edges = [[tri[0], tri[1]], [tri[1], tri[2]], [tri[2], tri[0]]];
      for (const [a, b] of edges) {
        const k = edgeKey(a, b);
        edgeCount.set(k, (edgeCount.get(k) || 0) + 1);
      }
    }

    const boundaryEdges = [];
    for (const tri of bad) {
      const edges = [[tri[0], tri[1]], [tri[1], tri[2]], [tri[2], tri[0]]];
      for (const [a, b] of edges) {
        if (edgeCount.get(edgeKey(a, b)) === 1) boundaryEdges.push([a, b]);
      }
    }

    triangles = triangles.filter(t => !bad.includes(t));
    for (const [a, b] of boundaryEdges) {
      triangles.push([a, b, p.i]);
    }
  }

  triangles = triangles.filter(t => t[0] < n && t[1] < n && t[2] < n);

  const hullN = (typeof hullCount === 'number' && hullCount >= 3) ? hullCount : n;
  const result = [];
  for (const tri of triangles) {
    const x0 = vertices[tri[0] * 2], y0 = vertices[tri[0] * 2 + 1];
    const x1 = vertices[tri[1] * 2], y1 = vertices[tri[1] * 2 + 1];
    const x2 = vertices[tri[2] * 2], y2 = vertices[tri[2] * 2 + 1];
    const cross = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
    if (Math.abs(cross) < 1e-7) continue;

    const cx = (x0 + x1 + x2) / 3, cy = (y0 + y1 + y2) / 3;
    if (hullN >= 3 && !pointInPolygon(cx, cy, vertices, hullN)) continue;

    if (cross < 0) {
      result.push(tri[0], tri[2], tri[1]);
    } else {
      result.push(tri[0], tri[1], tri[2]);
    }
  }
  return result;
}

function interpolateMeshUV(vertices, uvs, triangles, px, py, width = 100, height = 100) {
  if (triangles && triangles.length >= 3) {
    const triCount = Math.floor(triangles.length / 3);
    for (let t = 0; t < triCount; t++) {
      const i0 = triangles[t * 3], i1 = triangles[t * 3 + 1], i2 = triangles[t * 3 + 2];
      const x0 = vertices[i0 * 2], y0 = vertices[i0 * 2 + 1];
      const x1 = vertices[i1 * 2], y1 = vertices[i1 * 2 + 1];
      const x2 = vertices[i2 * 2], y2 = vertices[i2 * 2 + 1];
      if (pointInTriangle(px, py, x0, y0, x1, y1, x2, y2)) {
        const det = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
        if (Math.abs(det) > 1e-9) {
          const l0 = ((y1 - y2) * (px - x2) + (x2 - x1) * (py - y2)) / det;
          const l1 = ((y2 - y0) * (px - x2) + (x0 - x2) * (py - y2)) / det;
          const l2 = 1 - l0 - l1;
          const u0 = uvs[i0 * 2], v0 = uvs[i0 * 2 + 1];
          const u1 = uvs[i1 * 2], v1 = uvs[i1 * 2 + 1];
          const u2 = uvs[i2 * 2], v2 = uvs[i2 * 2 + 1];
          return [
            clamp(l0 * u0 + l1 * u1 + l2 * u2, 0, 1),
            clamp(l0 * v0 + l1 * v1 + l2 * v2, 0, 1)
          ];
        }
      }
    }
  }
  const hw = (width || 100) / 2, hh = (height || 100) / 2;
  return [
    clamp((px + hw) / (width || 100), 0, 1),
    clamp(0.5 - py / (height || 100), 0, 1)
  ];
}

function subdivideTriangleSmooth(ctx, p0, p1, p2, c0, c1, c2, depth, alpha) {
  if (depth <= 0) {
    const avgR = (c0[0] + c1[0] + c2[0]) / 3;
    const avgG = (c0[1] + c1[1] + c2[1]) / 3;
    const avgB = (c0[2] + c1[2] + c2[2]) / 3;
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.lineTo(p1[0], p1[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.closePath();
    ctx.fillStyle = `rgba(${Math.round(avgR)},${Math.round(avgG)},${Math.round(avgB)},${alpha !== undefined ? alpha : 1})`;
    ctx.fill();
    return;
  }
  const m01 = [(p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5];
  const m12 = [(p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5];
  const m20 = [(p2[0] + p0[0]) * 0.5, (p2[1] + p0[1]) * 0.5];
  const c01 = [(c0[0] + c1[0]) * 0.5, (c0[1] + c1[1]) * 0.5, (c0[2] + c1[2]) * 0.5];
  const c12 = [(c1[0] + c2[0]) * 0.5, (c1[1] + c2[1]) * 0.5, (c1[2] + c2[2]) * 0.5];
  const c20 = [(c2[0] + c0[0]) * 0.5, (c2[1] + c0[1]) * 0.5, (c2[2] + c0[2]) * 0.5];

  subdivideTriangleSmooth(ctx, p0, m01, m20, c0, c01, c20, depth - 1, alpha);
  subdivideTriangleSmooth(ctx, m01, p1, m12, c01, c1, c12, depth - 1, alpha);
  subdivideTriangleSmooth(ctx, m20, m12, p2, c20, c12, c2, depth - 1, alpha);
  subdivideTriangleSmooth(ctx, m01, m12, m20, c01, c12, c20, depth - 1, alpha);
}

function drawMeshWireframe(ctx, vertices, triangles, hull, scale = 1, isSelected = false, selectedVerts = null, weightAtt = null) {
  if (!ctx || !vertices) return;
  const invZ = 1 / (scale || 1);
  const triCount = triangles ? Math.floor(triangles.length / 3) : 0;
  const vertCount = Math.floor(vertices.length / 2);
  const dispMode = (typeof S !== 'undefined' && S && S.weightDisplay) || 'smooth';

  ctx.save();

  if (weightAtt && triCount > 0 && dispMode === 'smooth' && typeof getVertexBlendedColor === 'function') {
    const alpha = 1.0;
    for (let t = 0; t < triCount; t++) {
      const i0 = triangles[t * 3], i1 = triangles[t * 3 + 1], i2 = triangles[t * 3 + 2];
      const p0 = [vertices[i0 * 2], vertices[i0 * 2 + 1]];
      const p1 = [vertices[i1 * 2], vertices[i1 * 2 + 1]];
      const p2 = [vertices[i2 * 2], vertices[i2 * 2 + 1]];

      const rgb0 = hexToRgb(getVertexBlendedColor(weightAtt, i0));
      const rgb1 = hexToRgb(getVertexBlendedColor(weightAtt, i1));
      const rgb2 = hexToRgb(getVertexBlendedColor(weightAtt, i2));

      subdivideTriangleSmooth(ctx, p0, p1, p2, rgb0, rgb1, rgb2, 2, alpha);
    }
  }

  if (triCount > 0) {
    ctx.strokeStyle = weightAtt ? '#ffffff44' : (isSelected ? '#4cc9f088' : '#e6b23e77');
    ctx.lineWidth = 1 * invZ;
    ctx.setLineDash([]);
    ctx.beginPath();
    for (let t = 0; t < triCount; t++) {
      const i0 = triangles[t * 3], i1 = triangles[t * 3 + 1], i2 = triangles[t * 3 + 2];
      ctx.moveTo(vertices[i0 * 2], vertices[i0 * 2 + 1]);
      ctx.lineTo(vertices[i1 * 2], vertices[i1 * 2 + 1]);
      ctx.lineTo(vertices[i2 * 2], vertices[i2 * 2 + 1]);
      ctx.lineTo(vertices[i0 * 2], vertices[i0 * 2 + 1]);
    }
    ctx.stroke();
  }

  const hullCount = (typeof hull === 'number' && hull >= 3) ? hull : vertCount;
  if (hullCount >= 3) {
    ctx.strokeStyle = weightAtt ? '#ffffffaa' : (isSelected ? '#4cc9f0' : '#e6b23e');
    ctx.lineWidth = (isSelected ? 1.8 : 1.2) * invZ;
    ctx.beginPath();
    ctx.moveTo(vertices[0], vertices[1]);
    for (let vi = 1; vi < hullCount; vi++) {
      ctx.lineTo(vertices[vi * 2], vertices[vi * 2 + 1]);
    }
    ctx.closePath();
    ctx.stroke();
  }

  let scaleM = scale || 1;
  if (ctx.getTransform) {
    try {
      const curMat = ctx.getTransform();
      if (curMat && typeof curMat.a === 'number' && typeof curMat.d === 'number') {
        const sx2 = Math.hypot(curMat.a, curMat.b || 0);
        const sy2 = Math.hypot(curMat.c || 0, curMat.d);
        if (sx2 > 1e-6 && sy2 > 1e-6) scaleM = (sx2 + sy2) * 0.5;
      }
    } catch (_) {}
  }
  const invTotal = 1 / (scaleM || 1);
  const pxSize = isSelected ? 4 : 3;
  const rOuter = pxSize * invTotal;
  const rInner = Math.max(0.8 * invTotal, rOuter - 1.2 * invTotal);
  for (let vi = 0; vi < vertCount; vi++) {
    const vx = vertices[vi * 2], vy = vertices[vi * 2 + 1];
    const isHull = vi < hullCount;
    const isVertSel = selectedVerts && selectedVerts.has(vi);
    const ro = (weightAtt && dispMode === 'pie')
      ? (isVertSel ? 8 * invTotal : 6.5 * invTotal)
      : (isVertSel ? rOuter * 1.8 : rOuter);
    const ri = isVertSel ? (rInner * 1.6) : rInner;

    if (weightAtt && dispMode === 'pie' && typeof getVertexWeights === 'function' && typeof getBoneColor === 'function') {
      const infs = getVertexWeights(weightAtt, vi);
      if (infs && infs.length) {
        let startAngle = -Math.PI / 2;
        for (const inf of infs) {
          const sliceAngle = inf.weight * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(vx, vy);
          ctx.arc(vx, vy, ro, startAngle, startAngle + sliceAngle);
          ctx.closePath();
          ctx.fillStyle = getBoneColor(inf.boneIdx);
          ctx.fill();
          startAngle += sliceAngle;
        }
        ctx.beginPath();
        ctx.arc(vx, vy, ro, 0, Math.PI * 2);
        ctx.strokeStyle = isVertSel ? '#ffffff' : '#1a1c20bb';
        ctx.lineWidth = (isVertSel ? 1.8 : 1.0) * invTotal;
        ctx.stroke();
        continue;
      }
    }

    let fillColor = isVertSel ? '#ffbd59' : (isSelected ? '#4cc9f0' : (isHull ? '#e6b23e' : '#7fd8f5'));
    let innerColor = isVertSel ? '#ff3b30' : '#1a1c20';

    if (weightAtt && typeof getVertexBlendedColor === 'function') {
      const blended = getVertexBlendedColor(weightAtt, vi);
      fillColor = isVertSel ? '#ffffff' : blended;
      innerColor = isVertSel ? blended : '#1a1c20';
    }

    ctx.beginPath();
    ctx.arc(vx, vy, ro, 0, Math.PI * 2);
    ctx.fillStyle = fillColor;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(vx, vy, ri, 0, Math.PI * 2);
    ctx.fillStyle = innerColor;
    ctx.fill();
  }

  ctx.restore();
}

function hitTestMeshVertex(at, sl, screenX, screenY, threshold = 8) {
  if (!at || !at.vertices || !sl) return -1;
  const m = attWorld(sl);
  const verts = (typeof computeDeformedVertices === 'function') ? (computeDeformedVertices(at, sl) || at.vertices) : at.vertices;
  const n = Math.floor(verts.length / 2);
  let bestIdx = -1, bestDist = threshold;
  for (let i = 0; i < n; i++) {
    const vx = verts[i * 2], vy = -verts[i * 2 + 1];
    const wx = m.a * vx + m.b * vy + m.x;
    const wy = m.c * vx + m.d * vy + m.y;
    const sx_val = sx(wx), sy_val = sy(wy);
    const d = Math.hypot(screenX - sx_val, screenY - sy_val);
    if (d <= bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function hitTestMeshHullEdge(at, localX, localY, threshold = 12) {
  if (!at || !at.vertices) return -1;
  const vertCount = Math.floor(at.vertices.length / 2);
  const hullCount = (typeof at.hull === 'number' && at.hull >= 3) ? at.hull : vertCount;
  if (hullCount < 3) return -1;

  let bestEdge = -1, bestDist = threshold;
  for (let i = 0; i < hullCount; i++) {
    const next = (i + 1) % hullCount;
    const x0 = at.vertices[i * 2], y0 = at.vertices[i * 2 + 1];
    const x1 = at.vertices[next * 2], y1 = at.vertices[next * 2 + 1];
    const dx = x1 - x0, dy = y1 - y0;
    const len2 = dx * dx + dy * dy;
    let t = len2 > 1e-9 ? ((localX - x0) * dx + (localY - y0) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const projX = x0 + t * dx, projY = y0 + t * dy;
    const dist = Math.hypot(localX - projX, localY - projY);
    if (dist < bestDist) {
      bestDist = dist;
      bestEdge = i;
    }
  }
  return bestEdge;
}

function insertMeshVertex(at, localX, localY, hullEdgeIndex = -1) {
  if (!at || !at.vertices || !at.uvs) return -1;
  const uv = interpolateMeshUV(at.vertices, at.uvs, at.triangles, localX, localY, at.width, at.height);
  const u = Math.round(uv[0] * 1000) / 1000, v = Math.round(uv[1] * 1000) / 1000;
  const rx = r1(localX), ry = r1(localY);

  const vertCount = Math.floor(at.vertices.length / 2);
  const hullCount = (typeof at.hull === 'number' && at.hull >= 3) ? at.hull : vertCount;

  let insertIdx = -1;
  if (hullEdgeIndex >= 0 && hullEdgeIndex < hullCount) {
    
    insertIdx = hullEdgeIndex + 1;
    at.vertices.splice(insertIdx * 2, 0, rx, ry);
    at.uvs.splice(insertIdx * 2, 0, u, v);
    at.hull = hullCount + 1;
  } else {
    
    insertIdx = vertCount;
    at.vertices.push(rx, ry);
    at.uvs.push(u, v);
  }

  const tris = triangulateMesh(at.vertices, at.hull);
  if (tris && tris.length >= 3) {
    at.triangles = tris;
  }
  return insertIdx;
}

function computeConvexHullIndices(points) {
  
  const n = points.length;
  if (n <= 3) return points.map((_, i) => i);

  const indexed = points.map((p, i) => ({ x: p.x, y: p.y, i })).sort((a, b) => a.x === b.x ? a.y - b.y : a.x - b.x);

  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const lower = [];
  for (let i = 0; i < indexed.length; i++) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], indexed[i]) < -1e-9) {
      lower.pop();
    }
    lower.push(indexed[i]);
  }

  const upper = [];
  for (let i = indexed.length - 1; i >= 0; i--) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], indexed[i]) < -1e-9) {
      upper.pop();
    }
    upper.push(indexed[i]);
  }

  lower.pop();
  upper.pop();
  return lower.concat(upper).map(p => p.i);
}

function rebuildMeshBoundary(at) {
  if (!at || !at.vertices || at.vertices.length < 6) return;
  const vertCount = Math.floor(at.vertices.length / 2);
  const pts = [];
  for (let i = 0; i < vertCount; i++) {
    pts.push({ x: at.vertices[i * 2], y: at.vertices[i * 2 + 1] });
  }

  const hullOrder = computeConvexHullIndices(pts);
  if (hullOrder.length < 3) return;

  const hullSet = new Set(hullOrder);
  const interiorIndices = [];
  for (let i = 0; i < vertCount; i++) {
    if (!hullSet.has(i)) interiorIndices.push(i);
  }

  const finalOrder = hullOrder.concat(interiorIndices);
  const newVerts = [];
  const newUvs = [];
  for (const idx of finalOrder) {
    newVerts.push(at.vertices[idx * 2], at.vertices[idx * 2 + 1]);
    newUvs.push(at.uvs[idx * 2], at.uvs[idx * 2 + 1]);
  }

  at.vertices = newVerts;
  at.uvs = newUvs;
  at.hull = hullOrder.length;
  const tris = triangulateMesh(at.vertices, at.hull);
  if (tris && tris.length >= 3) {
    at.triangles = tris;
  }
}

function deleteMeshVertices(at, indicesToDelete) {
  if (!at || !at.vertices || !indicesToDelete) return 0;
  const toDel = indicesToDelete instanceof Set ? indicesToDelete : new Set(indicesToDelete);
  if (!toDel.size) return 0;
  const vertCount = Math.floor(at.vertices.length / 2);
  if (vertCount - toDel.size < 3) {
    if (typeof toast === 'function') toast('Mesh must have at least 3 vertices');
    return 0;
  }

  const hullCount = (typeof at.hull === 'number' && at.hull >= 3) ? at.hull : vertCount;
  let delHull = 0;
  for (const idx of toDel) {
    if (idx < hullCount) delHull++;
  }

  const newVerts = [];
  const newUvs = [];
  for (let i = 0; i < vertCount; i++) {
    if (toDel.has(i)) continue;
    newVerts.push(at.vertices[i * 2], at.vertices[i * 2 + 1]);
    newUvs.push(at.uvs[i * 2], at.uvs[i * 2 + 1]);
  }

  at.vertices = newVerts;
  at.uvs = newUvs;

  if (delHull > 0) {
    rebuildMeshBoundary(at);
  } else {
    at.hull = Math.min(hullCount, Math.floor(newVerts.length / 2));
    const tris = triangulateMesh(at.vertices, at.hull);
    if (tris && tris.length >= 3) {
      at.triangles = tris;
    }
  }

  return toDel.size;
}

function updateMeshPanel() {
  const meshPanel = $('#mesh-panel');
  const weightPanel = $('#weight-panel');
  const weightSidebar = $('#weight-sidebar');
  if (!S.editMesh || !S.editMesh.att) {
    if (meshPanel) meshPanel.hidden = true;
    if (weightPanel) weightPanel.hidden = true;
    if (weightSidebar) weightSidebar.hidden = true;
    return;
  }

  const at = S.editMesh.att;
  const isWeightMode = (S.editMesh.tool === 'weights');

  if (meshPanel) {
    meshPanel.hidden = isWeightMode;
    if (!isWeightMode) {
      const vertCount = Math.floor((at.vertices ? at.vertices.length : 0) / 2);
      const triCount = Math.floor((at.triangles ? at.triangles.length : 0) / 3);
      const selCount = S.editMesh.sel ? S.editMesh.sel.size : 0;
      const info = $('#mesh-panel-info');
      if (info) info.textContent = `${vertCount}v · ${triCount}t · ${selCount} sel`;
      const btnSel = $('#mesh-tool-select');
      const btnCre = $('#mesh-tool-create');
      if (btnSel) btnSel.classList.toggle('on', (S.editMesh.tool || 'modify') === 'modify');
      if (btnCre) btnCre.classList.toggle('on', S.editMesh.tool === 'create');
    }
  }

  if (weightPanel) {
    weightPanel.hidden = !isWeightMode;
    if (isWeightMode) {
      const selCount = S.editMesh.sel ? S.editMesh.sel.size : 0;
      const wInfo = $('#weight-panel-info');
      if (wInfo) wInfo.textContent = selCount ? `${selCount} vert(s) selected` : 'Select vertex to adjust weights';
      const dispMode = S.weightDisplay || 'smooth';
      const btnNone = $('#weight-disp-none');
      const btnPie = $('#weight-disp-pie');
      const btnSmooth = $('#weight-disp-smooth');
      if (btnNone) btnNone.classList.toggle('on', dispMode === 'none');
      if (btnPie) btnPie.classList.toggle('on', dispMode === 'pie');
      if (btnSmooth) btnSmooth.classList.toggle('on', dispMode === 'smooth');
    }
  }

  if (weightSidebar) {
    weightSidebar.hidden = !isWeightMode;
    if (isWeightMode) {
      const wInsp = $('#weight-inspector');
      if (wInsp) {
        const activeEl = document.activeElement;
        const isInteractingSlider = activeEl && wInsp.contains(activeEl) && activeEl.matches('input[type="range"]');
        if (!isInteractingSlider) {
          renderWeightInspector(wInsp, at, S.editMesh.slot, S.editMesh.sel);
        }
      }
    }
  }
}

function renderWeightInspector(container, att, slot, selectedVerts) {
  if (!container || !att || !slot) return;
  const bones = att.bones || [];
  if (!bones.length) {
    container.innerHTML = '<span style="color:var(--mut);font-size:11px">No bones assigned (click Auto)</span>';
    return;
  }
  const vertList = selectedVerts ? Array.from(selectedVerts) : [];
  if (!vertList.length) {
    container.innerHTML = '<span style="color:var(--mut);font-size:11px">Select vertex to inspect weights</span>';
    return;
  }

  const boneMap = new Map();
  bones.forEach((name, idx) => boneMap.set(name, { boneName: name, boneIdx: idx, weightSum: 0 }));

  for (const vi of vertList) {
    const infs = (typeof getVertexWeights === 'function') ? getVertexWeights(att, vi) : [];
    for (const inf of infs) {
      const entry = boneMap.get(inf.boneName) || { boneName: inf.boneName, boneIdx: inf.boneIdx, weightSum: 0 };
      entry.weightSum += inf.weight;
      boneMap.set(inf.boneName, entry);
    }
  }

  container.innerHTML = '';
  for (const [boneName, entry] of boneMap) {
    const avgW = entry.weightSum / vertList.length;
    const item = document.createElement('div');
    item.className = 'mesh-weight-item';
    const color = (typeof getBoneColor === 'function') ? getBoneColor(entry.boneIdx) : '#4cc9f0';

    item.dataset.bone = boneName;
    item.innerHTML = `
      <div class="mesh-weight-label" title="${boneName}">
        <span class="mesh-weight-badge" style="background:${color}"></span>
        <span>${boneName.length > 8 ? boneName.slice(0, 7) + '…' : boneName}</span>
      </div>
      <input type="range" class="mesh-weight-slider" min="0" max="100" value="${Math.round(avgW * 100)}">
      <span class="mesh-weight-val">${Math.round(avgW * 100)}%</span>
      <button class="mesh-weight-remove" title="Remove bone influence">✕</button>
    `;

    const slider = item.querySelector('input');
    const valText = item.querySelector('.mesh-weight-val');
    const removeBtn = item.querySelector('.mesh-weight-remove');

    let rafId = null;
    slider.oninput = e => {
      const newPct = parseInt(e.target.value, 10);
      valText.textContent = newPct + '%';
      const newWeight = newPct / 100;
      for (const vi of vertList) {
        if (typeof setVertexBoneWeight === 'function') {
          setVertexBoneWeight(att, slot, vi, boneName, newWeight);
        }
      }

      const otherTotals = new Map();
      for (const vi of vertList) {
        const infs = (typeof getVertexWeights === 'function') ? getVertexWeights(att, vi) : [];
        for (const inf of infs) {
          otherTotals.set(inf.boneName, (otherTotals.get(inf.boneName) || 0) + inf.weight);
        }
      }
      container.querySelectorAll('.mesh-weight-item').forEach(otherItem => {
        const otherBone = otherItem.dataset.bone;
        if (!otherBone || otherBone === boneName) return;
        const otherSum = otherTotals.get(otherBone) || 0;
        const otherAvg = Math.round((otherSum / vertList.length) * 100);
        const otherSlider = otherItem.querySelector('.mesh-weight-slider');
        const otherVal = otherItem.querySelector('.mesh-weight-val');
        if (otherSlider && otherSlider !== document.activeElement) otherSlider.value = otherAvg;
        if (otherVal) otherVal.textContent = otherAvg + '%';
      });

      if (typeof window !== 'undefined' && window.requestAnimationFrame) {
        if (!rafId) {
          rafId = window.requestAnimationFrame(() => {
            rafId = null;
            if (typeof draw === 'function') draw();
          });
        }
      } else {
        if (typeof draw === 'function') draw();
      }
    };
    slider.onchange = () => {
      if (rafId && typeof window !== 'undefined' && window.cancelAnimationFrame) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      refresh();
      commit();
      updateMeshPanel();
    };

    removeBtn.onclick = e => {
      e.stopPropagation();
      if (typeof removeBoneFromMeshWeights === 'function') {
        removeBoneFromMeshWeights(att, slot, boneName);
        refresh();
        commit();
        updateMeshPanel();
        toast('Removed influence of "' + boneName + '"');
      }
    };

    container.appendChild(item);
  }
}

function simplifyPolygonRDP(points, epsilon) {
  if (!points || points.length <= 2 || epsilon <= 0) return points ? points.slice() : [];
  let dmax = 0;
  let index = 0;
  const end = points.length - 1;
  const p1 = points[0], p2 = points[end];
  const dx = p2.x - p1.x, dy = p2.y - p1.y;
  const lsq = dx * dx + dy * dy;

  for (let i = 1; i < end; i++) {
    const p = points[i];
    let d = 0;
    if (lsq === 0) {
      d = Math.hypot(p.x - p1.x, p.y - p1.y);
    } else {
      const t = Math.max(0, Math.min(1, ((p.x - p1.x) * dx + (p.y - p1.y) * dy) / lsq));
      d = Math.hypot(p.x - (p1.x + t * dx), p.y - (p1.y + t * dy));
    }
    if (d > dmax) {
      index = i;
      dmax = d;
    }
  }

  if (dmax > epsilon) {
    const rec1 = simplifyPolygonRDP(points.slice(0, index + 1), epsilon);
    const rec2 = simplifyPolygonRDP(points.slice(index), epsilon);
    return rec1.slice(0, -1).concat(rec2);
  }
  return [points[0], points[end]];
}

function traceAlphaBoundary(imageData, width, height, alphaThreshold) {
  const thresh = typeof alphaThreshold === 'number' ? alphaThreshold : 10;
  if (!imageData || width < 2 || height < 2) return [];
  const rawData = imageData.data || imageData;
  if (!rawData || typeof rawData[0] === 'function' || (!Array.isArray(rawData) && typeof rawData.length !== 'number')) {
    return [];
  }
  const isSolid = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return false;
    const a = rawData[(y * width + x) * 4 + 3];
    return typeof a === 'number' && a >= thresh;
  };

  let startX = -1, startY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (isSolid(x, y)) {
        startX = x;
        startY = y;
        break;
      }
    }
    if (startX >= 0) break;
  }
  if (startX < 0) return [];

  const dirs = [
    { dx: 0, dy: -1 }, 
    { dx: 1, dy: -1 }, 
    { dx: 1, dy: 0 },  
    { dx: 1, dy: 1 },  
    { dx: 0, dy: 1 },  
    { dx: -1, dy: 1 }, 
    { dx: -1, dy: 0 }, 
    { dx: -1, dy: -1 } 
  ];

  const boundary = [];
  let cx = startX, cy = startY;
  let dir = 7; 

  const maxSteps = width * height * 2;
  let steps = 0;

  boundary.push({ x: cx, y: cy });

  while (steps++ < maxSteps) {
    let found = false;
    
    for (let i = 0; i < 8; i++) {
      const nd = (dir + i) % 8;
      const nx = cx + dirs[nd].dx;
      const ny = cy + dirs[nd].dy;
      if (isSolid(nx, ny)) {
        cx = nx;
        cy = ny;
        dir = (nd + 5) % 8; 
        found = true;
        break;
      }
    }
    if (!found) break;
    if (cx === startX && cy === startY) break;
    boundary.push({ x: cx, y: cy });
  }

  return boundary;
}

function generateMeshFromAlpha(sl, attName, options) {
  sl = sl || S.selSlot || (S.editMesh && S.editMesh.slot);
  if (!sl) return false;
  const at = (sl.attachments && attName && sl.attachments[attName]) || (curSkinAtt && curSkinAtt(sl, attName)) || ac(sl);
  if (!at) return false;
  if (at.type !== 'mesh') return false;

  const st = at.image && IMGSTORE[S.images[at.image]];
  const w = (st && (st.w || (st.el && st.el.naturalWidth))) || at.width || 100;
  const h = (st && (st.h || (st.el && st.el.naturalHeight))) || at.height || 100;
  const hw = w / 2, hh = h / 2;

  const opts = options || {};
  const epsilon = typeof opts.tolerance === 'number' ? opts.tolerance : 3.0;
  const thresh = typeof opts.threshold === 'number' ? opts.threshold : 10;
  const bw = (typeof opts.width === 'number' && opts.width > 0) ? opts.width : w;
  const bh = (typeof opts.height === 'number' && opts.height > 0) ? opts.height : h;

  let imgData = opts.imageData || (st && st.data) || null;
  if (!imgData && st && st.el && typeof document !== 'undefined') {
    try {
      const oc = document.createElement('canvas');
      oc.width = w; oc.height = h;
      const octx = oc.getContext('2d');
      if (octx) {
        octx.drawImage(st.el, 0, 0, w, h);
        imgData = octx.getImageData(0, 0, w, h);
      }
    } catch {
      imgData = null;
    }
  }

  let poly = [];
  if (imgData) {
    const rawContour = traceAlphaBoundary(imgData, bw, bh, thresh);
    if (rawContour.length >= 3) {
      poly = simplifyPolygonRDP(rawContour, epsilon);
    }
  }

  if (poly.length < 3) {
    poly = [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: h },
      { x: 0, y: h }
    ];
  } else if (bw !== w || bh !== h) {
    
    const sx = w / bw, sy = h / bh;
    poly = poly.map(pt => ({ x: pt.x * sx, y: pt.y * sy }));
  }

  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const j = (i + 1) % poly.length;
    area += (poly[j].x - poly[i].x) * (poly[j].y + poly[i].y);
  }
  if (area < 0) {
    poly.reverse();
  }

  const vertices = [];
  const uvs = [];
  const edges = [];
  const hullCount = poly.length;

  for (let i = 0; i < hullCount; i++) {
    const px = poly[i].x;
    const py = poly[i].y;
    
    vertices.push(px - hw, py - hh);
    uvs.push(w ? px / w : 0, h ? py / h : 0);
    edges.push(i, (i + 1) % hullCount);
  }

  at.vertices = vertices;
  at.uvs = uvs;
  at.hull = hullCount;
  at.edges = edges;
  at.width = w;
  at.height = h;

  const tris = triangulateMesh(vertices, hullCount);
  at.triangles = (tris && tris.length >= 3) ? tris : [];

  if (S.editMesh && S.editMesh.att === at) {
    S.editMesh.sel.clear();
  }

  refresh(); commit();
  if (typeof updateMeshPanel === 'function') updateMeshPanel();
  toast('Mesh outline generated (' + hullCount + ' hull verts, ' + Math.floor(at.triangles.length / 3) + ' tris)');
  return true;
}

function resetActiveMeshHull() {
  if (!S.editMesh || !S.editMesh.att) return false;
  const at = S.editMesh.att, sl = S.editMesh.slot;
  const st = at.image && IMGSTORE[S.images[at.image]];
  const w = (st && (st.w || (st.el && st.el.naturalWidth))) || at.width || 100;
  const h = (st && (st.h || (st.el && st.el.naturalHeight))) || at.height || 100;
  const hw = w / 2, hh = h / 2;
  at.vertices = [-hw, -hh, hw, -hh, hw, hh, -hw, hh];
  at.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
  at.triangles = [0, 1, 2, 0, 2, 3];
  at.hull = 4;
  at.edges = [0, 1, 1, 2, 2, 3, 3, 0];
  at.width = w;
  at.height = h;
  S.editMesh.sel.clear();
  commit(); refresh();
  toast('Mesh reset to 4 hull vertices');
  return true;
}

function enterMeshEdit(sl, attName) {
  sl = sl || S.selSlot;
  if (!sl) return false;
  const at = (sl.attachments && attName && sl.attachments[attName]) || (curSkinAtt && curSkinAtt(sl)) || ac(sl);
  if (!at || at.type !== 'mesh') return false;
  S.selSlot = sl;
  S.editMesh = {
    slot: sl,
    att: at,
    sel: new Set(),
    tool: 'modify',
    setupVertices: at.vertices ? at.vertices.slice() : null
  };
  const bMesh = $('#bmesh');
  if (bMesh) bMesh.classList.add('on');
  const hint = $('#hint');
  if (hint) hint.textContent = 'Mesh Editor: Select/Drag vertices · Click Create or click inside mesh to add · Esc or ✕ to exit';
  updateMeshPanel();
  refreshUI();
  return true;
}

function enterWeightEdit(sl, attName) {
  sl = sl || S.selSlot || (S.editMesh && S.editMesh.slot);
  if (!sl) return false;
  const at = (sl.attachments && attName && sl.attachments[attName]) || (curSkinAtt && curSkinAtt(sl)) || ac(sl);
  if (!at || at.type !== 'mesh') return false;

  S.selSlot = sl;
  S.editMesh = {
    slot: sl,
    att: at,
    sel: new Set(),
    tool: 'weights'
  };

  if (!at.weights || !at.weights.length) {
    autoWeightsActiveMesh(sl);
  }

  if (sl.bone) S.sel = sl.bone;

  const bWeights = $('#bweights');
  if (bWeights) bWeights.classList.add('on');
  const bMesh = $('#bmesh');
  if (bMesh) bMesh.classList.remove('on');

  const hint = $('#hint');
  if (hint) hint.textContent = 'Weight Editor: Select vertex to view/adjust bone influences · Esc or Done to exit';
  updateMeshPanel();
  refreshUI();
  return true;
}

function exitWeightEdit() {
  if (S.editMesh && S.editMesh.tool === 'weights') {
    exitMeshEdit();
  }
}

function toggleWeightEdit(sl, attName) {
  if (S.editMesh && S.editMesh.tool === 'weights') {
    exitWeightEdit();
  } else {
    enterWeightEdit(sl, attName);
  }
}

function exitMeshEdit() {
  if (!S.editMesh) return;
  S.editMesh = null;
  const bMesh = $('#bmesh');
  if (bMesh) bMesh.classList.remove('on');
  const bWeights = $('#bweights');
  if (bWeights) bWeights.classList.remove('on');
  const hint = $('#hint');
  if (hint) hint.textContent = '';
  updateMeshPanel();
  refreshUI();
}

function toggleMeshEdit(sl, attName) {
  if (S.editMesh) exitMeshEdit();
  else enterMeshEdit(sl, attName);
}

function autoTriangulateActiveMesh(sl, attName) {
  sl = sl || S.selSlot;
  if (!sl) return false;
  const at = (sl.attachments && attName && sl.attachments[attName]) || (curSkinAtt && curSkinAtt(sl)) || ac(sl);
  if (!at || at.type !== 'mesh') return false;
  const tris = triangulateMesh(at.vertices, at.hull);
  if (tris && tris.length >= 3) {
    at.triangles = tris;
    refresh(); commit();
    toast('Mesh re-triangulated (' + Math.floor(tris.length / 3) + ' triangles)');
    return true;
  }
  return false;
}
function autoWeightsActiveMesh(sl, attName) {
  sl = sl || S.selSlot || (S.editMesh && S.editMesh.slot);
  if (!sl) return false;
  const at = (sl.attachments && attName && sl.attachments[attName]) || (curSkinAtt && curSkinAtt(sl, attName)) || ac(sl);
  if (!at || at.type !== 'mesh') return false;
  const candidateBones = (typeof sels === 'function' && sels().length > 1) ? sels() : S.bones;
  const res = computeAutoWeights(at, sl, candidateBones);
  if (res) {
    refresh(); commit();
    toast('Calculated weights across ' + res.bones.length + ' bone(s)');
    return true;
  }
  return false;
}

function clearWeightsActiveMesh(sl, attName) {
  sl = sl || S.selSlot || (S.editMesh && S.editMesh.slot);
  if (!sl) return false;
  const at = (sl.attachments && attName && sl.attachments[attName]) || (curSkinAtt && curSkinAtt(sl, attName)) || ac(sl);
  if (!at || at.type !== 'mesh') return false;
  delete at.bones;
  delete at.weights;
  delete at.bindMatrices;
  refresh(); commit();
  if (typeof updateMeshPanel === 'function') updateMeshPanel();
  toast('Weights cleared from mesh');
  return true;
}

function initMeshPanelEvents() {
  const exitBtn = $('#mesh-exit-btn');
  if (exitBtn) exitBtn.onclick = exitMeshEdit;
  const toolSel = $('#mesh-tool-select');
  if (toolSel) toolSel.onclick = () => { if (S.editMesh) { S.editMesh.tool = 'modify'; updateMeshPanel(); refreshUI(); } };
  const toolCre = $('#mesh-tool-create');
  if (toolCre) toolCre.onclick = () => { if (S.editMesh) { S.editMesh.tool = 'create'; updateMeshPanel(); refreshUI(); } };
  const triBtn = $('#mesh-triangulate-btn');
  if (triBtn) triBtn.onclick = () => autoTriangulateActiveMesh();
  const traceBtn = $('#mesh-trace-btn');
  if (traceBtn) traceBtn.onclick = () => generateMeshFromAlpha();

  const delBtn = $('#mesh-del-btn');
  if (delBtn) delBtn.onclick = () => {
    if (S.editMesh && S.editMesh.att && S.editMesh.sel.size) {
      deleteMeshVertices(S.editMesh.att, S.editMesh.sel);
      S.editMesh.sel.clear();
      commit(); refresh();
    }
  };
  const resetBtn = $('#mesh-reset-btn');
  if (resetBtn) resetBtn.onclick = resetActiveMeshHull;

  const wExitBtn = $('#weight-exit-btn');
  if (wExitBtn) wExitBtn.onclick = exitWeightEdit;
  const btnDispNone = $('#weight-disp-none');
  if (btnDispNone) btnDispNone.onclick = () => { S.weightDisplay = 'none'; updateMeshPanel(); refreshUI(); };
  const btnDispPie = $('#weight-disp-pie');
  if (btnDispPie) btnDispPie.onclick = () => { S.weightDisplay = 'pie'; updateMeshPanel(); refreshUI(); };
  const btnDispSmooth = $('#weight-disp-smooth');
  if (btnDispSmooth) btnDispSmooth.onclick = () => { S.weightDisplay = 'smooth'; updateMeshPanel(); refreshUI(); };
  const wAutoBtn = $('#weight-auto-btn');
  if (wAutoBtn) wAutoBtn.onclick = () => autoWeightsActiveMesh();
  const wClearBtn = $('#weight-clear-btn');
  if (wClearBtn) wClearBtn.onclick = () => clearWeightsActiveMesh();
  const wSmoothBtn = $('#weight-smooth-btn');
  if (wSmoothBtn) wSmoothBtn.onclick = () => {
    if (S.editMesh && S.editMesh.att && typeof smoothMeshWeights === 'function') {
      smoothMeshWeights(S.editMesh.att, S.editMesh.slot, S.editMesh.sel);
      refresh(); commit(); updateMeshPanel();
      toast('Smoothed weights');
    }
  };
  const wPruneBtn = $('#weight-prune-btn');
  if (wPruneBtn) wPruneBtn.onclick = () => {
    if (S.editMesh && S.editMesh.att && typeof pruneMeshWeights === 'function') {
      const count = pruneMeshWeights(S.editMesh.att, 0.02);
      refresh(); commit(); updateMeshPanel();
      toast('Pruned ' + count + ' small weight influence(s)');
    }
  };

  const wSidebar = $('#weight-sidebar');
  if (wSidebar) {
    wSidebar.addEventListener('dragover', e => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('text/x-randabones-bone')) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        wSidebar.classList.add('drop-into');
      }
    });
    wSidebar.addEventListener('dragleave', e => {
      if (!wSidebar.contains(e.relatedTarget)) {
        wSidebar.classList.remove('drop-into');
      }
    });
    wSidebar.addEventListener('drop', e => {
      wSidebar.classList.remove('drop-into');
      const boneName = e.dataTransfer && e.dataTransfer.getData('text/x-randabones-bone');
      if (boneName && S.editMesh && S.editMesh.att && S.editMesh.slot) {
        e.preventDefault();
        if (typeof addBoneToMeshWeights === 'function') {
          const added = addBoneToMeshWeights(S.editMesh.att, S.editMesh.slot, boneName);
          if (added) {
            refresh();
            commit();
            updateMeshPanel();
            toast('Added bone "' + boneName + '" to mesh weights');
          } else {
            toast('Bone "' + boneName + '" is already assigned');
          }
        }
      }
    });
  }

}
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initMeshPanelEvents);
  else initMeshPanelEvents();
}

