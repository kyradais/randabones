function sampIk(keys, t, base) { 
  if (!keys || !keys.length || t < keys[0].t) return { mix: base.mix, bend: base.bend };
  let i = keys.length - 1; while (keys[i].t > t) i--; const k = keys[i], n = keys[i + 1];
  if (!n || k.curve === 'stepped') return { mix: k.mix, bend: k.bend };
  let f = (t - k.t) / (n.t - k.t); if (Array.isArray(k.curve)) f = bez(k.curve, f);
  return { mix: k.mix + (n.mix - k.mix) * f, bend: k.bend };
}

function applyIK() {
  S.bones.forEach(b => { b.i = null; });
  for (const k of S.iks) {
    const mix = k.c.mix, bs = k.bones; if (mix <= 0 || !S.bones.includes(k.target) || bs.some(b => !S.bones.includes(b))) continue;
    const T = world(k.target);
    if (bs.length === 1) ik1(bs[0], T, k, mix);
    else if (bs.length === 2) ik2(bs[0], bs[1], T, k, mix, k.c.bend);
    else ikN(bs, T, k, mix);
  }
  if (typeof applyTC === 'function') applyTC();
}
function ik1(b, T, k, mix) {
  const w = world(b), rot = solveRotation(b, deg(Math.atan2(T.y - w.y, T.x - w.x))), ov = { rotation: b.c.rotation + wrap(rot - b.c.rotation) * mix };
  if (k.stretch || k.compress) {
    const lw = b.length * Math.hypot(w.a, w.c), dist = Math.hypot(T.x - w.x, T.y - w.y);
    if (lw > 1e-4 && ((k.compress && dist < lw) || (k.stretch && dist > lw))) { const s = (dist / lw - 1) * mix + 1; ov.scaleX = b.c.scaleX * s; if (k.uniform) ov.scaleY = b.c.scaleY * s; }
  }
  b.i = Object.assign(b.i || {}, ov);
}
function ik2(p, c, T, k, mix, bend) { 
  const wp = world(p), wc = world(c), vx = wc.x - wp.x, vy = wc.y - wp.y, l1 = Math.hypot(vx, vy), l2 = c.length * Math.hypot(wc.a, wc.c), dx = T.x - wp.x, dy = T.y - wp.y;
  let d = Math.hypot(dx, dy); if (l1 < 1e-4 || l2 < 1e-4 || d < 1e-4) return;
  const d0 = d, maxL = l1 + l2, soft = k.softness || 0;
  if (soft > 0 && d > maxL - soft) {
    const x = (d - (maxL - soft)) / soft;
    d = maxL - soft + soft * (1 - Math.exp(-x));
  }
  let s = 1;
  if (k.stretch && d0 > maxL) s = d0 / maxL;
  else if (k.compress && d0 < maxL) s = d0 / maxL;
  const L1 = l1 * s, L2 = l2 * s; d = clamp(d, Math.abs(L1 - L2) + 1e-4, L1 + L2);
  const a1 = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), phi1 = Math.atan2(dy, dx) - bend * a1, delta = Math.atan2(vy, vx) - rad(wp.r);
  const rotP = solveRotation(p, deg(phi1 - delta)); p.i = Object.assign(p.i || {}, { rotation: p.c.rotation + wrap(rotP - p.c.rotation) * mix });
  if (s !== 1) {
    p.i.scaleX = p.c.scaleX * ((s - 1) * mix + 1);
    if (k.uniform) p.i.scaleY = p.c.scaleY * ((s - 1) * mix + 1);
  }
  const w2 = world(c), rotC = solveRotation(c, deg(Math.atan2(T.y - w2.y, T.x - w2.x))); c.i = Object.assign(c.i || {}, { rotation: c.c.rotation + wrap(rotC - c.c.rotation) * mix });
  
  if (mix >= 1 - 1e-9 && d0 <= L1 + L2 + 1e-9) for (let n = 0; n < 24; n++) {
    const wc3 = world(c), tx = wc3.x + wc3.a * c.length, ty = wc3.y + wc3.c * c.length; if (Math.hypot(T.x - tx, T.y - ty) < 1e-6) break;
    const wp3 = world(p), dA = wrap(deg(Math.atan2(T.y - wp3.y, T.x - wp3.x) - Math.atan2(ty - wp3.y, tx - wp3.x)));
    p.i.rotation = solveRotation(p, wp3.r + dA); const w4 = world(c); c.i.rotation = solveRotation(c, deg(Math.atan2(T.y - w4.y, T.x - w4.x)));
  }
}
function ikN(bs, T, k, mix) { 
  const n = bs.length, tipBone = bs[n - 1];
  for (let b of bs) b.i = Object.assign(b.i || {}, { rotation: b.c.rotation });
  let totLen = 0;
  for (let i = 0; i < n; i++) {
    const b = bs[i], w = world(b);
    totLen += i < n - 1 ? Math.hypot(world(bs[i + 1]).x - w.x, world(bs[i + 1]).y - w.y) : b.length * Math.hypot(w.a, w.c);
  }
  const rootW = world(bs[0]);
  let targetDist = Math.hypot(T.x - rootW.x, T.y - rootW.y);
  let s = 1;
  if (totLen > 1e-4) {
    if (k.stretch && targetDist > totLen) s = (targetDist / totLen - 1) * mix + 1;
    else if (k.compress && targetDist < totLen) s = (targetDist / totLen - 1) * mix + 1;
    if (s !== 1) {
      const rootScale = bs[0].c.scaleX * s;
      bs[0].i.scaleX = rootScale;
      if (k.uniform) bs[0].i.scaleY = bs[0].c.scaleY * s;
    }
  }
  const effLen = totLen * s;
  const soft = k.softness || 0;
  let effT = T;
  if (soft > 0 && targetDist > effLen - soft && targetDist > 1e-4) {
    const x = (targetDist - (effLen - soft)) / soft;
    const softDist = effLen - soft + soft * (1 - Math.exp(-x));
    const factor = softDist / targetDist;
    effT = { x: rootW.x + (T.x - rootW.x) * factor, y: rootW.y + (T.y - rootW.y) * factor };
  }
  T = effT;
  const maxIters = 25;
  for (let it = 0; it < maxIters; it++) {
    const wt = world(tipBone), tipX = wt.x + wt.a * tipBone.length, tipY = wt.y + wt.c * tipBone.length;
    if (Math.hypot(T.x - tipX, T.y - tipY) < 1e-4) break;
    for (let i = n - 1; i >= 0; i--) {
      const b = bs[i], wb = world(b);
      const curWt = world(tipBone), curTipX = curWt.x + curWt.a * tipBone.length, curTipY = curWt.y + curWt.c * tipBone.length;
      const toTipAng = Math.atan2(curTipY - wb.y, curTipX - wb.x), toTgtAng = Math.atan2(T.y - wb.y, T.x - wb.x);
      const deltaDeg = wrap(deg(toTgtAng - toTipAng));
      if (Math.abs(deltaDeg) > 1e-5) {
        b.i.rotation = solveRotation(b, wb.r + deltaDeg);
      }
    }
  }
  if (mix < 1) {
    for (let b of bs) b.i.rotation = b.c.rotation + wrap(b.i.rotation - b.c.rotation) * mix;
  }
}

