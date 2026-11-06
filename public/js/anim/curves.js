function bez(c, f) {
  if (f <= 0) return 0; if (f >= 1) return 1;
  let lo = 0, hi = 1, u = f; const [x1, y1, x2, y2] = c;
  for (let i = 0; i < 40; i++) { const m = 1 - u, x = 3 * m * m * u * x1 + 3 * m * u * u * x2 + u * u * u; if (Math.abs(x - f) < 1e-8) break; if (x < f) lo = u; else hi = u; u = (lo + hi) / 2; }
  const n = 1 - u; return 3 * n * n * u * y1 + 3 * n * u * u * y2 + u * u * u;
}

function splitCurve(c, f) {
  const [x1, y1, x2, y2] = c; let lo = 0, hi = 1, u = f;
  for (let i = 0; i < 40; i++) { u = (lo + hi) / 2; const m = 1 - u; if (3 * m * m * u * x1 + 3 * m * u * u * x2 + u * u * u < f) lo = u; else hi = u; }
  const L = (a, b) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], P1 = [x1, y1], P2 = [x2, y2], Q0 = [u * x1, u * y1], Q1 = L(P1, P2), Q2 = L(P2, [1, 1]), R0 = L(Q0, Q1), R1 = L(Q1, Q2), S = L(R0, R1);
  if (S[0] < 1e-4 || S[0] > 1 - 1e-4 || Math.abs(S[1]) < 1e-4 || Math.abs(1 - S[1]) < 1e-4) return null;
  const r = v => Math.round(v * 10000) / 10000;
  return [[r(Q0[0] / S[0]), r(Q0[1] / S[1]), r(R0[0] / S[0]), r(R0[1] / S[1])], [r((R1[0] - S[0]) / (1 - S[0])), r((R1[1] - S[1]) / (1 - S[1])), r((Q2[0] - S[0]) / (1 - S[0])), r((Q2[1] - S[1]) / (1 - S[1]))]];
}

function samp(keys, t, rest) {
  if (!keys || !keys.length || t < keys[0].t) return rest;
  let i = keys.length - 1; while (keys[i].t > t) i--;
  const k = keys[i], n = keys[i + 1];
  if (!n || k.curve === 'stepped') return k;
  let f = (t - k.t) / (n.t - k.t); if (Array.isArray(k.curve)) f = bez(k.curve, f);
  return 'v' in rest ? { v: k.v + (n.v - k.v) * f } : { x: k.x + (n.x - k.x) * f, y: k.y + (n.y - k.y) * f };
}
function hexToRgba(hex) {
  let s = (hex || '').replace(/^#/, '');
  if (s.length === 6) s += 'ff';
  if (s.length !== 8) return [1, 1, 1, 1];
  return [parseInt(s.slice(0, 2), 16) / 255, parseInt(s.slice(2, 4), 16) / 255, parseInt(s.slice(4, 6), 16) / 255, parseInt(s.slice(6, 8), 16) / 255];
}
function rgbaToHex(c) {
  const h = x => { const v = Math.round(Math.max(0, Math.min(255, x * 255))).toString(16); return v.length === 1 ? '0' + v : v; };
  return '#' + h(c[0]) + h(c[1]) + h(c[2]) + h(c[3]);
}
function sampColor(keys, t, rest) {
  const def = typeof rest === 'string' ? (rest.length === 7 ? rest + 'ff' : rest) : '#ffffffff';
  if (!keys || !keys.length || t < keys[0].t) return def;
  let i = keys.length - 1; while (keys[i].t > t) i--;
  const k = keys[i], n = keys[i + 1];
  if (!n || k.curve === 'stepped') return k.color;
  let f = (t - k.t) / (n.t - k.t); if (Array.isArray(k.curve)) f = bez(k.curve, f);
  const c1 = hexToRgba(k.color), c2 = hexToRgba(n.color);
  return rgbaToHex([c1[0] + (c2[0] - c1[0]) * f, c1[1] + (c2[1] - c1[1]) * f, c1[2] + (c2[2] - c1[2]) * f, c1[3] + (c2[3] - c1[3]) * f]);
}
function sampDeform(keys, t, vertexCount) {
  const count = typeof vertexCount === 'number' && vertexCount > 0 ? vertexCount : 0;
  if (!keys || !keys.length) return count ? new Array(count).fill(0) : [];
  if (t < keys[0].t) {
    const first = keys[0];
    const out = count ? new Array(count).fill(0) : [];
    if (first.vertices && first.vertices.length) {
      const off = first.offset || 0;
      for (let j = 0; j < first.vertices.length; j++) {
        if (off + j < out.length) out[off + j] = 0;
      }
    }
    return out;
  }
  let i = keys.length - 1; while (keys[i].t > t) i--;
  const k = keys[i], n = keys[i + 1];
  const maxLen = Math.max(
    count,
    (k.offset || 0) + (k.vertices ? k.vertices.length : 0),
    n ? (n.offset || 0) + (n.vertices ? n.vertices.length : 0) : 0
  );
  const out = new Array(maxLen).fill(0);
  const kOff = k.offset || 0, kVerts = k.vertices || [];
  for (let j = 0; j < kVerts.length; j++) out[kOff + j] = kVerts[j];
  if (!n || k.curve === 'stepped') return out;
  let f = (t - k.t) / (n.t - k.t);
  if (Array.isArray(k.curve)) f = bez(k.curve, f);
  const nOff = n.offset || 0, nVerts = n.vertices || [];
  const nDense = new Array(maxLen).fill(0);
  for (let j = 0; j < nVerts.length; j++) nDense[nOff + j] = nVerts[j];
  for (let j = 0; j < maxLen; j++) {
    const v1 = out[j], v2 = nDense[j];
    out[j] = v1 + (v2 - v1) * f;
  }
  return out;
}

