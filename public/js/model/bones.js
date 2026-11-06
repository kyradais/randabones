function mk(name, parent, x, y, rotation, length) {
  const b = { name, parent, x, y, rotation, length, scaleX: 1, scaleY: 1, shearX: 0, shearY: 0, inheritRotation: true, inheritScale: true, color: '#e6b23e' };
  b.c = {}; POSE.forEach(k => b.c[k] = b[k]); S.bones.push(b); return b;
}
const uniq = base => { let n = base, i = 1; while (S.bones.some(b => b.name === n)) n = base + (++i); return n; };
const kids = b => S.bones.filter(c => c.parent === b);
const depth = b => b.parent ? 1 + depth(b.parent) : 0;
function world(b) {
  const u = b.i ? Object.assign({}, b.c, b.i) : b.c, rot = u.rotation, shx = u.shearX, shy = u.shearY, scx = u.scaleX, scy = u.scaleY;
  const loc = r => [cd(r + shx) * scx, cd(r + 90 + shy) * scy, sd(r + shx) * scx, sd(r + 90 + shy) * scy]; 
  let m;
  if (!b.parent) { const [la, lb, lc, ld] = loc(rot); m = { a: la, b: lb, c: lc, d: ld, x: u.x, y: u.y }; }
  else {
    const p = world(b.parent), x = p.a * u.x + p.b * u.y + p.x, y = p.c * u.x + p.d * u.y + p.y;
    const ir = b.inheritRotation !== false, is = b.inheritScale !== false;
    if (ir && is) { const [la, lb, lc, ld] = loc(rot); m = { a: p.a * la + p.b * lc, b: p.a * lb + p.b * ld, c: p.c * la + p.d * lc, d: p.c * lb + p.d * ld, x, y }; }
    else if (!ir && !is) { const [la, lb, lc, ld] = loc(rot); m = { a: la, b: lb, c: lc, d: ld, x, y }; }
    else if (ir) { 
      let za = p.a * cd(rot) + p.b * sd(rot), zc = p.c * cd(rot) + p.d * sd(rot), s = Math.hypot(za, zc);
      if (s > 1e-5) s = 1 / s; za *= s; zc *= s; s = Math.hypot(za, zc);
      const q = Math.PI / 2 + Math.atan2(zc, za), zb = Math.cos(q) * s, zd = Math.sin(q) * s, [la, lb, lc, ld] = loc(0);
      m = { a: za * la + zb * lc, b: za * lb + zb * ld, c: zc * la + zd * lc, d: zc * lb + zd * ld, x, y };
    } else { 
      let pa = p.a, pb = p.b, pc = p.c, pd = p.d, prx, s = pa * pa + pc * pc;
      if (s > 1e-4) { s = Math.abs(p.a * p.d - p.b * p.c) / s; pb = -pc * s; pd = pa * s; prx = deg(Math.atan2(pc, pa)); }
      else { pa = 0; pc = 0; prx = 90 - deg(Math.atan2(pd, pb)); }
      const rx = rot + shx - prx, ry = rot + shy - prx + 90, la = cd(rx) * scx, lb = cd(ry) * scy, lc = sd(rx) * scx, ld = sd(ry) * scy;
      m = { a: pa * la + pb * lc, b: pa * lb + pb * ld, c: pc * la + pd * lc, d: pc * lb + pd * ld, x, y };
    }
  }
  m.r = deg(Math.atan2(m.c, m.a)); return m;
}
function worldFk(b) { 
  const u = b.c, rot = u.rotation, shx = u.shearX, shy = u.shearY, scx = u.scaleX, scy = u.scaleY;
  const loc = r => [cd(r + shx) * scx, cd(r + 90 + shy) * scy, sd(r + shx) * scx, sd(r + 90 + shy) * scy];
  let m;
  if (!b.parent) { const [la, lb, lc, ld] = loc(rot); m = { a: la, b: lb, c: lc, d: ld, x: u.x, y: u.y }; }
  else {
    const p = worldFk(b.parent), x = p.a * u.x + p.b * u.y + p.x, y = p.c * u.x + p.d * u.y + p.y;
    const ir = b.inheritRotation !== false, is = b.inheritScale !== false;
    if (ir && is) { const [la, lb, lc, ld] = loc(rot); m = { a: p.a * la + p.b * lc, b: p.a * lb + p.b * ld, c: p.c * la + p.d * lc, d: p.c * lb + p.d * ld, x, y }; }
    else if (!ir && !is) { const [la, lb, lc, ld] = loc(rot); m = { a: la, b: lb, c: lc, d: ld, x, y }; }
    else if (ir) {
      let za = p.a * cd(rot) + p.b * sd(rot), zc = p.c * cd(rot) + p.d * sd(rot), s = Math.hypot(za, zc);
      if (s > 1e-5) s = 1 / s; za *= s; zc *= s; s = Math.hypot(za, zc);
      const q = Math.PI / 2 + Math.atan2(zc, za), zb = Math.cos(q) * s, zd = Math.sin(q) * s, [la, lb, lc, ld] = loc(0);
      m = { a: za * la + zb * lc, b: za * lb + zb * ld, c: zc * la + zd * lc, d: zc * lb + zd * ld, x, y };
    } else {
      let pa = p.a, pb = p.b, pc = p.c, pd = p.d, prx, s = pa * pa + pc * pc;
      if (s > 1e-4) { s = Math.abs(p.a * p.d - p.b * p.c) / s; pb = -pc * s; pd = pa * s; prx = deg(Math.atan2(pc, pa)); }
      else { pa = 0; pc = 0; prx = 90 - deg(Math.atan2(pd, pb)); }
      const rx = rot + shx - prx, ry = rot + shy - prx + 90, la = cd(rx) * scx, lb = cd(ry) * scy, lc = sd(rx) * scx, ld = sd(ry) * scy;
      m = { a: pa * la + pb * lc, b: pa * lb + pb * ld, c: pc * la + pd * lc, d: pc * lb + pd * ld, x, y };
    }
  }
  m.r = deg(Math.atan2(m.c, m.a)); return m;
}
function tipFk(b) { const w = worldFk(b); return { x: w.x + w.a * b.length, y: w.y + w.c * b.length }; }

function inv(p, dx, dy) { const det = p.a * p.d - p.b * p.c; return Math.abs(det) < 1e-9 ? [dx, dy] : [(p.d * dx - p.b * dy) / det, (-p.c * dx + p.a * dy) / det]; }
const toLocalVec = (par, dx, dy) => par ? inv(world(par), dx, dy) : [dx, dy];

function solveRotation(b, theta) {
  const u = b.c, p = b.parent && b.inheritRotation !== false ? world(b.parent) : null, flip = u.scaleX < 0 ? 180 : 0;
  if (!p) return theta - u.shearX + flip;
  const [lx, ly] = inv(p, cd(theta), sd(theta));
  return deg(Math.atan2(ly, lx)) - u.shearX + flip;
}
function tip(b) { const w = world(b); return { x: w.x + w.a * b.length, y: w.y + w.c * b.length }; }
function uniqBone(base) { const b0 = base.replace(/\d+$/, '') || 'bone'; let i = 2, n = b0 + i; while (S.bones.some(x => x.name === n)) n = b0 + (++i); return n; }
const isUnder = (x, anc) => { for (let p = x; p; p = p.parent) if (p === anc) return true; return false; };
const canReparent = (b, p) => !!b.parent && !!p && !isUnder(p, b); 

