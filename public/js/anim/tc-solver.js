function solveTC(tc) {
  const target = tc.target;
  if (!S.bones.includes(target)) return;
  const mixR = tc.c ? tc.c.mixRotate : tc.mixRotate;
  const mixX = tc.c ? tc.c.mixX : tc.mixX;
  const mixY = tc.c ? tc.c.mixY : tc.mixY;
  const mixSx = tc.c ? tc.c.mixScaleX : tc.mixScaleX;
  const mixSy = tc.c ? tc.c.mixScaleY : tc.mixScaleY;
  const mixSh = tc.c ? tc.c.mixShearY : tc.mixShearY;

  for (const b of tc.bones) {
    if (!S.bones.includes(b)) continue;
    if (tc.local) {
      const tb = target.i ? Object.assign({}, target.c, target.i) : target.c;
      const bCur = b.i ? Object.assign({}, b.c, b.i) : b.c;
      const ov = {};
      if (mixR > 0) {
        const targetR = tc.relative ? bCur.rotation + tb.rotation + tc.offsetRotation : tb.rotation + tc.offsetRotation;
        ov.rotation = bCur.rotation + wrap(targetR - bCur.rotation) * mixR;
      }
      if (mixX > 0) {
        const targetX = tc.relative ? bCur.x + tb.x + tc.offsetX : tb.x + tc.offsetX;
        ov.x = bCur.x + (targetX - bCur.x) * mixX;
      }
      if (mixY > 0) {
        const targetY = tc.relative ? bCur.y + tb.y + tc.offsetY : tb.y + tc.offsetY;
        ov.y = bCur.y + (targetY - bCur.y) * mixY;
      }
      if (mixSx > 0) {
        const targetSx = tc.relative ? bCur.scaleX * (tb.scaleX * (1 + tc.offsetScaleX)) : tb.scaleX * (1 + tc.offsetScaleX);
        ov.scaleX = bCur.scaleX + (targetSx - bCur.scaleX) * mixSx;
      }
      if (mixSy > 0) {
        const targetSy = tc.relative ? bCur.scaleY * (tb.scaleY * (1 + tc.offsetScaleY)) : tb.scaleY * (1 + tc.offsetScaleY);
        ov.scaleY = bCur.scaleY + (targetSy - bCur.scaleY) * mixSy;
      }
      if (mixSh > 0) {
        const targetSh = tc.relative ? bCur.shearY + tb.shearY + tc.offsetShearY : tb.shearY + tc.offsetShearY;
        ov.shearY = bCur.shearY + wrap(targetSh - bCur.shearY) * mixSh;
      }
      b.i = Object.assign(b.i || {}, ov);
    } else {
      
      const wt = world(target);
      const wb = world(b);
      const bCur = b.i ? Object.assign({}, b.c, b.i) : b.c;
      const ov = {};

      if (mixR > 0) {
        let targetWorldR = wt.r + tc.offsetRotation;
        if (tc.relative) targetWorldR += wb.r;
        const curLocalR = bCur.rotation;
        const desiredLocalR = solveRotation(b, targetWorldR);
        ov.rotation = curLocalR + wrap(desiredLocalR - curLocalR) * mixR;
      }

      if (mixX > 0 || mixY > 0) {
        let twx = wt.x + tc.offsetX, twy = wt.y + tc.offsetY;
        if (tc.relative) { twx = wb.x + wt.x + tc.offsetX; twy = wb.y + wt.y + tc.offsetY; }
        const pMat = b.parent ? world(b.parent) : null;
        const [tlx, tly] = pMat ? inv(pMat, twx - pMat.x, twy - pMat.y) : [twx, twy];
        if (mixX > 0) ov.x = bCur.x + (tlx - bCur.x) * mixX;
        if (mixY > 0) ov.y = bCur.y + (tly - bCur.y) * mixY;
      }

      if (mixSx > 0 || mixSy > 0) {
        const targetLenX = Math.hypot(wt.a, wt.c) * (1 + tc.offsetScaleX);
        const targetLenY = Math.hypot(wt.b, wt.d) * (1 + tc.offsetScaleY);
        const curLenX = Math.hypot(wb.a, wb.c);
        const curLenY = Math.hypot(wb.b, wb.d);
        if (mixSx > 0 && curLenX > 1e-6) {
          const sRatio = tc.relative ? targetLenX : targetLenX / curLenX;
          const s = (sRatio - 1) * mixSx + 1;
          ov.scaleX = bCur.scaleX * s;
        }
        if (mixSy > 0 && curLenY > 1e-6) {
          const sRatio = tc.relative ? targetLenY : targetLenY / curLenY;
          const s = (sRatio - 1) * mixSy + 1;
          ov.scaleY = bCur.scaleY * s;
        }
      }

      if (mixSh > 0) {
        const wtShearY = deg(Math.atan2(wt.d, wt.b)) - wt.r - 90;
        const wbShearY = deg(Math.atan2(wb.d, wb.b)) - wb.r - 90;
        let targetShear = wtShearY + tc.offsetShearY;
        if (tc.relative) targetShear += wbShearY;
        ov.shearY = bCur.shearY + wrap(targetShear - bCur.shearY) * mixSh;
      }

      b.i = Object.assign(b.i || {}, ov);
    }
  }
}

function sampTc(keys, t, base) {
  if (!keys || !keys.length || t < keys[0].t) {
    return {
      mixRotate: base.mixRotate, mixX: base.mixX, mixY: base.mixY,
      mixScaleX: base.mixScaleX, mixScaleY: base.mixScaleY, mixShearY: base.mixShearY
    };
  }
  let i = keys.length - 1; while (keys[i].t > t) i--;
  const k = keys[i], n = keys[i + 1];
  if (!n) {
    return {
      mixRotate: k.mixRotate, mixX: k.mixX, mixY: k.mixY,
      mixScaleX: k.mixScaleX, mixScaleY: k.mixScaleY, mixShearY: k.mixShearY
    };
  }
  let u = (t - k.t) / (n.t - k.t);
  if (k.curve === 'stepped') u = 0;
  else if (Array.isArray(k.curve)) u = bez(k.curve, u);
  const lerp = (a, b) => a + (b - a) * u;
  return {
    mixRotate: lerp(k.mixRotate, n.mixRotate),
    mixX: lerp(k.mixX, n.mixX),
    mixY: lerp(k.mixY, n.mixY),
    mixScaleX: lerp(k.mixScaleX, n.mixScaleX),
    mixScaleY: lerp(k.mixScaleY, n.mixScaleY),
    mixShearY: lerp(k.mixShearY, n.mixShearY)
  };
}

function applyTC() {
  for (const tc of S.tcs) {
    solveTC(tc);
  }
}

