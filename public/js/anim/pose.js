function poseAt(b, a, t) {
  const p = {}; POSE.forEach(k => p[k] = b[k]);
  const tr = a && a.tracks[b.name]; if (!tr) return p;
  if (tr.rotate) p.rotation += samp(tr.rotate, t, REST.rotate).v;
  if (tr.translate) { const s = samp(tr.translate, t, REST.translate); p.x += s.x; p.y += s.y; }
  if (tr.scale) { const s = samp(tr.scale, t, REST.scale); p.scaleX *= s.x; p.scaleY *= s.y; }
  if (tr.shear) { const s = samp(tr.shear, t, REST.shear); p.shearX += s.x; p.shearY += s.y; }
  return p;
}
function syncPose() {
  const a = S.mode === 'animate' ? curAnim() : null;
  for (const b of S.bones) Object.assign(b.c, poseAt(b, a, S.t));
  for (const k of S.iks) { const tr = a && a.tracks['ik:' + k.name], q = tr && tr.ik ? sampIk(tr.ik, S.t, k) : k; k.c = { mix: q.mix, bend: q.bend }; }
  for (const tc of S.tcs) {
    const tr = a && a.tracks['tc:' + tc.name], q = tr && tr.tc ? sampTc(tr.tc, S.t, tc) : tc;
    tc.c = {
      mixRotate: q.mixRotate, mixX: q.mixX, mixY: q.mixY,
      mixScaleX: q.mixScaleX, mixScaleY: q.mixScaleY, mixShearY: q.mixShearY
    };
  }
  for (const sl of S.slots) {
    if (a) {
      const tr = a.tracks['slot:' + sl.name];
      if (tr && tr.attachment && tr.attachment.length) {
        let match = null;
        for (let i = tr.attachment.length - 1; i >= 0; i--) {
          if (tr.attachment[i].t <= S.t) { match = tr.attachment[i]; break; }
        }
        sl.cAttachment = match ? match.name : sl.activeAttachment;
      } else {
        sl.cAttachment = sl.activeAttachment;
      }
      sl.cColor = (tr && tr.color && tr.color.length) ? sampColor(tr.color, S.t, sl.color || '#ffffffff') : (sl.color || '#ffffffff');
    } else {
      sl.cAttachment = undefined;
      sl.cColor = sl.color || '#ffffffff';
    }
  }
  applyIK();
}

