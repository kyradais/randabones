const parseCurve = c => c === 'stepped' ? 'stepped' : Array.isArray(c) && c.length === 4 && c.every(v => typeof v === 'number' && isFinite(v)) ? [clamp(c[0], 0, 1), c[1], clamp(c[2], 0, 1), c[3]] : 'linear';
const exKey = k => { const { t, v, ...r } = k; return v !== undefined ? { time: t, value: v, ...r } : { time: t, ...r }; };
function toData(full) {
  const animations = {};
  for (const [n, a] of Object.entries(S.anims)) {
    const bones = {};
    for (const [bn, tr] of Object.entries(a.tracks)) { const o = {}; for (const ch of CHAN) if (tr[ch] && tr[ch].length) o[ch] = tr[ch].map(exKey); if (Object.keys(o).length) bones[bn] = o; }
    const ikA = {}; for (const [bn, tr] of Object.entries(a.tracks)) if (bn.startsWith('ik:') && tr.ik && tr.ik.length) ikA[bn.slice(3)] = tr.ik.map(q => ({ time: q.t, mix: q.mix, bendPositive: q.bend > 0, curve: q.curve }));
    const tcA = {}; for (const [bn, tr] of Object.entries(a.tracks)) if (bn.startsWith('tc:') && tr.tc && tr.tc.length) tcA[bn.slice(3)] = tr.tc.map(q => ({
      time: q.t,
      mixRotate: q.mixRotate, mixX: q.mixX, mixY: q.mixY,
      mixScaleX: q.mixScaleX, mixScaleY: q.mixScaleY, mixShearY: q.mixShearY,
      curve: q.curve
    }));
    const evA = []; for (const [bn, tr] of Object.entries(a.tracks)) if (bn.startsWith('ev:') && tr.ev) for (const q of tr.ev) { const o = { time: q.t, name: bn.slice(3) }; ['int', 'float', 'string'].forEach(f => { if (q[f] !== undefined) o[f] = q[f]; }); evA.push(o); }
    evA.sort((p, q) => p.time - q.time || (p.name < q.name ? -1 : 1));
    const slotsA = {};
    for (const [bn, tr] of Object.entries(a.tracks)) {
      if (bn.startsWith('slot:')) {
        const slotName = bn.slice(5), sObj = {};
        if (tr.attachment && tr.attachment.length) {
          sObj.attachment = tr.attachment.map(q => ({ time: q.t, name: q.name || null }));
        }
        if (tr.color && tr.color.length) {
          sObj.color = tr.color.map(q => {
            const hex = (q.color || 'ffffffff').replace(/^#/, '');
            const o = { time: q.t, color: hex.length === 6 ? hex + 'ff' : hex };
            if (q.curve && q.curve !== 'linear') o.curve = q.curve;
            return o;
          });
        }
        if (Object.keys(sObj).length) slotsA[slotName] = sObj;
      }
    }
    const doKeys = a.tracks['drawOrder'] && a.tracks['drawOrder'].drawOrder;
    const baseSlotNames = S.slots.map(s => s.name);
    const drawOrderA = (doKeys && doKeys.length) ? doKeys.map(k => {
      const o = { time: k.t };
      const offsets = (typeof orderToOffsets === 'function') ? orderToOffsets(baseSlotNames, k.order || baseSlotNames) : [];
      if (offsets && offsets.length) o.offsets = offsets;
      return o;
    }) : null;
    const deformA = {};
    for (const [bn, tr] of Object.entries(a.tracks)) {
      if (bn.startsWith('deform:') && tr.deform && tr.deform.length) {
        const parts = bn.split(':');
        const skinName = parts[1] || 'default';
        const slotName = parts[2] || '';
        const meshName = parts.slice(3).join(':') || '';
        if (!slotName || !meshName) continue;
        if (!deformA[skinName]) deformA[skinName] = {};
        if (!deformA[skinName][slotName]) deformA[skinName][slotName] = {};
        deformA[skinName][slotName][meshName] = tr.deform.map(q => {
          const o = { time: q.t };
          if (q.offset) o.offset = q.offset;
          if (Array.isArray(q.vertices) && q.vertices.length) o.vertices = q.vertices.map(v => Math.round(v * 10000) / 10000);
          if (q.curve && q.curve !== 'linear') o.curve = q.curve;
          return o;
        });
      }
    }
    animations[n] = {
      duration: a.duration, loop: a.loop, bones,
      ...(Object.keys(slotsA).length ? { slots: slotsA } : {}),
      ...(Object.keys(ikA).length ? { ik: ikA } : {}),
      ...(Object.keys(tcA).length ? { transform: tcA } : {}),
      ...(evA.length ? { events: evA } : {}),
      ...(drawOrderA && drawOrderA.length ? { drawOrder: drawOrderA } : {}),
      ...(Object.keys(deformA).length ? { deform: deformA } : {})
    };
  }
  return {
    skeleton: { name: 'skeleton', fps: S.fps, activeAnimation: S.anim, activeSkin: S.skin },
    bones: S.bones.map(b => { const o = { ...b }; delete o.c; if (b.parent) o.parent = b.parent.name; else delete o.parent; return o; }),
    skins: Object.fromEntries(S.skins.filter(n => n !== 'default').map(n => [n, Object.fromEntries(S.slots.filter(sl => sl.skinAtts && sl.skinAtts[n]).map(sl => {
      const sk = sl.skinAtts[n], res = { ...sk };
      if (sk.attachments && Object.keys(sk.attachments).length) res.attachments = Object.fromEntries(Object.entries(sk.attachments).map(([k, v]) => [k, { ...v }]));
      return [sl.name, res];
    }))])),
    events: Object.fromEntries(S.events.map(e => [e.name, { int: e.int, float: e.float, string: e.string }])),
    transform: S.tcs.map(k => ({
      name: k.name,
      bones: k.bones.map(b => b.name),
      target: k.target.name,
      mixRotate: k.mixRotate,
      mixX: k.mixX,
      mixY: k.mixY,
      mixScaleX: k.mixScaleX,
      mixScaleY: k.mixScaleY,
      mixShearY: k.mixShearY,
      offsetRotation: k.offsetRotation,
      offsetX: k.offsetX,
      offsetY: k.offsetY,
      offsetScaleX: k.offsetScaleX,
      offsetScaleY: k.offsetScaleY,
      offsetShearY: k.offsetShearY,
      local: k.local === true,
      relative: k.relative === true
    })),

    ik: S.iks.map(k => ({ name: k.name, bones: k.bones.map(b => b.name), target: k.target.name, mix: k.mix, bendPositive: k.bend > 0, stretch: k.stretch, compress: k.compress, uniform: k.uniform, softness: k.softness || 0 })),
    images: Object.fromEntries(Object.entries(S.images).map(([n, id]) => { const st = IMGSTORE[id]; return [n, full ? { src: st.src, width: st.w, height: st.h } : { ref: id, width: st.w, height: st.h }]; })),
    slots: S.slots.map(sl => {
      const atts = {};
      if (sl.attachments) for (const [an, a] of Object.entries(sl.attachments)) atts[an] = { ...a };
      const slObj = {
        name: sl.name,
        bone: sl.bone.name,
        visible: sl.visible,
        color: sl.color || '#ffffff',
        blendMode: sl.blendMode || 'normal',
        attachments: atts,
        activeAttachment: sl.activeAttachment || null,
        attachment: sl.att ? { ...sl.att } : null
      };
      if (sl.origParent) slObj.origParent = sl.origParent;
      return slObj;
    }),
    animations,
    boneLocked: Array.from(S.boneLocked || []),
    boneHidden: Array.from(S.boneHidden || []),
    slotLocked: Array.from(S.slotLocked || [])
  };
}

function fromData(d) {
  const num = (v, def) => typeof v === 'number' && isFinite(v) ? v : def;
  if (!d || !Array.isArray(d.bones) || !d.bones.length) throw new Error('no bones found');
  const raw = new Map();
  for (const o of d.bones) {
    if (!o || typeof o.name !== 'string' || !o.name.trim() || RESERVED.test(o.name) || o.name.startsWith('ik:') || o.name.startsWith('ev:')) throw new Error('a bone has a missing or reserved name');
    if (raw.has(o.name)) throw new Error('duplicate bone name "' + o.name + '"');
    raw.set(o.name, o);
  }
  const roots = d.bones.filter(o => o.parent == null);
  if (roots.length !== 1) throw new Error('expected exactly one root bone');
  for (const o of d.bones) if (o.parent != null && !raw.has(o.parent)) throw new Error('unknown parent "' + o.parent + '"');
  const out = [];
  (function walk(o, parent) {
    const b = { name: o.name, parent, x: num(o.x, 0), y: num(o.y, 0), rotation: num(o.rotation, 0), length: Math.max(0, num(o.length, 50)),
      scaleX: num(o.scaleX, 1), scaleY: num(o.scaleY, 1), shearX: num(o.shearX, 0), shearY: num(o.shearY, 0),
      inheritRotation: o.inheritRotation !== false, inheritScale: o.inheritScale !== false,
      color: /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : '#e6b23e' };
    b.c = {}; POSE.forEach(k => b.c[k] = b[k]); out.push(b); d.bones.filter(c => c.parent === o.name).forEach(c => walk(c, b));
  })(roots[0], null);
  if (out.length !== raw.size) throw new Error('the bone hierarchy contains a cycle');
  const images = {}, srcI = d.images && typeof d.images === 'object' ? d.images : {};
  for (const [n, im] of Object.entries(srcI)) {
    if (RESERVED.test(n) || !im || typeof im !== 'object') continue; let id = null;
    if (typeof im.ref === 'string' && IMGSTORE[im.ref]) id = im.ref;
    else if (typeof im.src === 'string' && im.src.length < 8e6 && IMG_RE.test(im.src)) id = regImage(im.src, num(im.width, 0), num(im.height, 0));
    if (id) images[n] = id;
  }
  const parseAtt = (a, defName) => {
    const type = (typeof a.type === 'string' && a.type) ? a.type : 'region';
    const base = {
      name: typeof a.name === 'string' && a.name ? a.name : defName,
      type,
      image: a.image,
      x: num(a.x, 0),
      y: num(a.y, 0),
      rotation: num(a.rotation, 0),
      scaleX: num(a.scaleX, 1),
      scaleY: num(a.scaleY, 1),
      alpha: clamp(num(a.alpha, 1), 0, 1)
    };
    if (type === 'mesh') {
      base.vertices = Array.isArray(a.vertices) ? a.vertices.map(v => num(v, 0)) : [];
      base.uvs = Array.isArray(a.uvs) ? a.uvs.map(v => num(v, 0)) : [];
      base.triangles = Array.isArray(a.triangles) ? a.triangles.map(v => Math.max(0, Math.floor(num(v, 0)))) : [];
      base.hull = Math.max(0, Math.floor(num(a.hull, 0)));
      if (Array.isArray(a.edges)) base.edges = a.edges.map(v => Math.max(0, Math.floor(num(v, 0))));
      if (Array.isArray(a.bones)) base.bones = a.bones.filter(b => typeof b === 'string' && b);
      if (Array.isArray(a.weights)) base.weights = a.weights.map(w => num(w, 0));
      if (Array.isArray(a.slotPose) && a.slotPose.length >= 6) base.slotPose = a.slotPose.map(v => num(v, 0));
      if (a.bonePose && typeof a.bonePose === 'object') {
        const bpMap = {};
        for (const [bn, mats] of Object.entries(a.bonePose)) {
          if (Array.isArray(mats) && mats.length >= 6) bpMap[bn] = mats.map(v => num(v, 0));
        }
        if (Object.keys(bpMap).length) base.bonePose = bpMap;
      }
    }
    return base;
  };
  const slotsOut = [], seenSlots = new Set();
  for (const o of Array.isArray(d.slots) ? d.slots : []) {
    if (!o || typeof o.name !== 'string' || !o.name || RESERVED.test(o.name) || seenSlots.has(o.name)) continue;
    const bone = out.find(b => b.name === o.bone); if (!bone) continue; seenSlots.add(o.name);
    const color = typeof o.color === 'string' && /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(o.color) ? o.color : '#ffffff';
    const blendMode = typeof o.blendMode === 'string' && BLEND_MODES.includes(o.blendMode) ? o.blendMode : 'normal';
    const attachments = {};
    if (o.attachments && typeof o.attachments === 'object') {
      const attEntries = Array.isArray(o.attachments)
        ? o.attachments.map(a => [a && (a.name || a.image), a])
        : Object.entries(o.attachments);
      for (const [an, a] of attEntries) {
        if (!a || typeof a !== 'object' || !an || RESERVED.test(an) || !images[a.image]) continue;
        attachments[an] = parseAtt(a, an);
      }
    }
    const legA = (o.attachment || o.att) && typeof (o.attachment || o.att) === 'object' && images[(o.attachment || o.att).image] ? (o.attachment || o.att) : null;
    let activeAttachment = (typeof o.activeAttachment === 'string' && attachments[o.activeAttachment]) ? o.activeAttachment : null;
    if (legA) {
      const legName = legA.name || legA.image || 'default';
      if (!attachments[legName]) attachments[legName] = parseAtt(legA, legName);
      if (!activeAttachment && o.activeAttachment === undefined) activeAttachment = legName;
    }
    if (!activeAttachment && o.activeAttachment === undefined && Object.keys(attachments).length > 0) {
      activeAttachment = Object.keys(attachments)[0];
    }
    const slotObj = initSlotAtt({
      name: o.name,
      bone,
      visible: o.visible !== false,
      color,
      blendMode,
      attachments,
      activeAttachment
    });
    if (typeof o.origParent === 'string') slotObj.origParent = o.origParent;
    slotsOut.push(slotObj);
  }
  const skinNames = ['default'], srcSk = d.skins && typeof d.skins === 'object' ? d.skins : {};
  for (const [sn, map] of Object.entries(srcSk)) {
    if (sn === 'default' || RESERVED.test(sn) || !sn || sn.length > 60 || !map || typeof map !== 'object') continue; skinNames.push(sn);
    for (const [slName, a] of Object.entries(map)) {
      const sl = slotsOut.find(x => x.name === slName);
      if (!sl || !a || typeof a !== 'object') continue;
      let validSkinAtt = null;
      if (a.attachments && typeof a.attachments === 'object') {
        const parsedAtts = {};
        for (const [ph, raw] of Object.entries(a.attachments)) {
          if (raw && typeof raw === 'object' && images[raw.image]) parsedAtts[ph] = parseAtt(raw, ph);
        }
        if (Object.keys(parsedAtts).length > 0) {
          const firstPh = (sl.activeAttachment && parsedAtts[sl.activeAttachment]) ? sl.activeAttachment : Object.keys(parsedAtts)[0];
          validSkinAtt = { ...parsedAtts[firstPh], attachments: parsedAtts };
        }
      }
      if (!validSkinAtt && images[a.image]) {
        validSkinAtt = parseAtt(a, a.name || a.image || 'default');
        validSkinAtt.attachments = { [validSkinAtt.name]: { ...validSkinAtt } };
      }
      if (validSkinAtt) (sl.skinAtts = sl.skinAtts || {})[sn] = validSkinAtt;
    }
  }
  const events = [], evNames = new Set(), srcEv = d.events && typeof d.events === 'object' ? d.events : {};
  for (const [en, o] of Object.entries(srcEv)) { if (RESERVED.test(en) || !en || en.length > 60 || !o || typeof o !== 'object') continue; evNames.add(en); events.push({ name: en, int: Number.isInteger(o.int) ? o.int : 0, float: num(o.float, 0), string: typeof o.string === 'string' ? o.string.slice(0, 200) : '' }); }
  const iks = [], seenIk = new Set(), boneObj = n => out.find(b => b.name === n);
  for (const o of Array.isArray(d.ik) ? d.ik : []) {
    if (!o || typeof o.name !== 'string' || !o.name || RESERVED.test(o.name) || seenIk.has(o.name) || !Array.isArray(o.bones) || o.bones.length < 1) continue;
    const bs = o.bones.map(boneObj), tg = boneObj(o.target);
    if (bs.some(b => !b) || !tg || bs.some(b => isUnder(tg, b))) continue;
    let chainValid = true;
    for (let i = 1; i < bs.length; i++) {
      if (bs[i].parent !== bs[i - 1]) { chainValid = false; break; }
    }
    if (!chainValid) continue;
    seenIk.add(o.name); const mix = clamp(num(o.mix, 1), 0, 1), bend = o.bendPositive === false ? -1 : 1, softness = Math.max(0, num(o.softness, 0));
    iks.push({ name: o.name, bones: bs, target: tg, mix, bend, stretch: o.stretch === true, compress: o.compress === true, uniform: o.uniform === true, softness, c: { mix, bend } });
  }
  const tcs = [], seenTc = new Set();
  const srcTc = Array.isArray(d.transform) ? d.transform : (Array.isArray(d.tcs) ? d.tcs : []);
  for (const o of srcTc) {
    if (!o || typeof o.name !== 'string' || !o.name || RESERVED.test(o.name) || seenTc.has(o.name) || !Array.isArray(o.bones) || o.bones.length < 1) continue;
    const bs = o.bones.map(boneObj), tg = boneObj(o.target);
    if (bs.some(b => !b) || !tg || bs.some(b => isUnder(tg, b))) continue;
    seenTc.add(o.name);
    const mixRotate = clamp(num(o.mixRotate, 1), 0, 1);
    const mixX = clamp(num(o.mixX, 1), 0, 1);
    const mixY = clamp(num(o.mixY, mixX), 0, 1);
    const mixScaleX = clamp(num(o.mixScaleX, 1), 0, 1);
    const mixScaleY = clamp(num(o.mixScaleY, mixScaleX), 0, 1);
    const mixShearY = clamp(num(o.mixShearY, 1), 0, 1);
    const offsetRotation = num(o.offsetRotation, 0);
    const offsetX = num(o.offsetX, 0);
    const offsetY = num(o.offsetY, 0);
    const offsetScaleX = num(o.offsetScaleX, 0);
    const offsetScaleY = num(o.offsetScaleY, 0);
    const offsetShearY = num(o.offsetShearY, 0);
    const local = o.local === true;
    const relative = o.relative === true;
    tcs.push({
      name: o.name,
      bones: bs,
      target: tg,
      mixRotate, mixX, mixY, mixScaleX, mixScaleY, mixShearY,
      offsetRotation, offsetX, offsetY, offsetScaleX, offsetScaleY, offsetShearY,
      local, relative,
      c: { mixRotate, mixX, mixY, mixScaleX, mixScaleY, mixShearY }
    });
  }
  const anims = {}, srcA = d.animations && typeof d.animations === 'object' ? d.animations : {};
  const dflt = Math.max(1, Math.round(num(d.skeleton && d.skeleton.duration, 120)));
  for (const [an, a] of Object.entries(srcA)) {
    if (!a || typeof a !== 'object' || RESERVED.test(an)) continue;
    const tracks = {}, src = a.bones && typeof a.bones === 'object' ? a.bones : {};
    for (const [bn, tr] of Object.entries(src)) {
      if (!raw.has(bn) || !tr || typeof tr !== 'object') continue; const o = {};
      for (const ch of CHAN) {
        if (!Array.isArray(tr[ch])) continue; const mp = new Map();
        for (const k of tr[ch]) {
          if (!k || typeof k.time !== 'number' || !isFinite(k.time) || k.time < 0) continue;
          const key = { t: Math.round(k.time * 1000) / 1000, curve: parseCurve(k.curve) };
          if (ch === 'rotate') key.v = num(k.value, 0); else { const rest = ch === 'scale' ? 1 : 0; key.x = num(k.x, rest); key.y = num(k.y, rest); }
          mp.set(key.t, key);
        }
        if (mp.size) o[ch] = [...mp.values()].sort((p, q) => p.t - q.t);
      }
      if (Object.keys(o).length) tracks[bn] = o;
    }
    for (const [kn, arr] of Object.entries(a.ik && typeof a.ik === 'object' ? a.ik : {})) {
      if (!seenIk.has(kn) || !Array.isArray(arr)) continue; const mp = new Map();
      for (const q of arr) { if (!q || typeof q.time !== 'number' || !isFinite(q.time) || q.time < 0) continue; const t = Math.round(q.time * 1000) / 1000; mp.set(t, { t, mix: clamp(num(q.mix, 1), 0, 1), bend: q.bendPositive === false ? -1 : 1, curve: parseCurve(q.curve) }); }
      if (mp.size) tracks['ik:' + kn] = { ik: [...mp.values()].sort((p, q) => p.t - q.t) };
    }
    for (const [sn, sData] of Object.entries(a.slots && typeof a.slots === 'object' ? a.slots : {})) {
      if (!seenSlots.has(sn) || !sData || typeof sData !== 'object') continue;
      const sObj = {};
      if (Array.isArray(sData.attachment)) {
        const mp = new Map();
        for (const q of sData.attachment) {
          if (!q || typeof q.time !== 'number' || !isFinite(q.time) || q.time < 0) continue;
          const t = Math.round(q.time * 1000) / 1000;
          const name = typeof q.name === 'string' && q.name.trim() ? q.name.trim() : null;
          mp.set(t, { t, name, curve: 'stepped' });
        }
        if (mp.size) sObj.attachment = [...mp.values()].sort((p, q) => p.t - q.t);
      }
      if (Array.isArray(sData.color)) {
        const mp = new Map();
        for (const q of sData.color) {
          if (!q || typeof q.time !== 'number' || !isFinite(q.time) || q.time < 0) continue;
          const t = Math.round(q.time * 1000) / 1000;
          let col = typeof q.color === 'string' ? q.color.replace(/^#/, '') : 'ffffffff';
          if (col.length === 6) col += 'ff';
          if (col.length !== 8) col = 'ffffffff';
          mp.set(t, { t, color: '#' + col, curve: parseCurve(q.curve) });
        }
        if (mp.size) sObj.color = [...mp.values()].sort((p, q) => p.t - q.t);
      }
      if (Object.keys(sObj).length) tracks['slot:' + sn] = sObj;
    }
    for (const [tcn, arr] of Object.entries(a.transform && typeof a.transform === 'object' ? a.transform : {})) {
      if (!seenTc.has(tcn) || !Array.isArray(arr)) continue; const mp = new Map();
      for (const q of arr) {
        if (!q || typeof q.time !== 'number' || !isFinite(q.time) || q.time < 0) continue;
        const t = Math.round(q.time * 1000) / 1000;
        const mixRotate = clamp(num(q.mixRotate, 1), 0, 1);
        const mixX = clamp(num(q.mixX, 1), 0, 1);
        const mixY = clamp(num(q.mixY, mixX), 0, 1);
        const mixScaleX = clamp(num(q.mixScaleX, 1), 0, 1);
        const mixScaleY = clamp(num(q.mixScaleY, mixScaleX), 0, 1);
        const mixShearY = clamp(num(q.mixShearY, 1), 0, 1);
        mp.set(t, { t, mixRotate, mixX, mixY, mixScaleX, mixScaleY, mixShearY, curve: parseCurve(q.curve) });
      }
      if (mp.size) tracks['tc:' + tcn] = { tc: [...mp.values()].sort((p, q) => p.t - q.t) };
    }
    for (const q of Array.isArray(a.events) ? a.events : []) {
      if (!q || typeof q.time !== 'number' || !isFinite(q.time) || q.time < 0 || !evNames.has(q.name)) continue; const t = Math.round(q.time * 1000) / 1000, key = { t, curve: 'linear' };
      if (Number.isInteger(q.int)) key.int = q.int; if (typeof q.float === 'number' && isFinite(q.float)) key.float = q.float; if (typeof q.string === 'string') key.string = q.string.slice(0, 200);
      const tr = tracks['ev:' + q.name] || (tracks['ev:' + q.name] = { ev: [] }); const i = tr.ev.findIndex(x => x.t === t); if (i >= 0) tr.ev.splice(i, 1); tr.ev.push(key);
    }
    const doRaw = Array.isArray(a.drawOrder) ? a.drawOrder : (Array.isArray(a.draw_order) ? a.draw_order : []);
    if (doRaw.length) {
      const baseNames = slotsOut.map(s => s.name);
      const mp = new Map();
      for (const q of doRaw) {
        if (!q || typeof q.time !== 'number' || !isFinite(q.time) || q.time < 0) continue;
        const t = Math.round(q.time * 1000) / 1000;
        let order;
        if (Array.isArray(q.order)) {
          order = q.order.filter(n => baseNames.includes(n));
          for (const n of baseNames) if (!order.includes(n)) order.push(n);
        } else if (typeof offsetsToOrder === 'function') {
          order = offsetsToOrder(baseNames, q.offsets);
        } else {
          order = baseNames.slice();
        }
        mp.set(t, { t, order, curve: 'stepped' });
      }
      if (mp.size) tracks['drawOrder'] = { drawOrder: [...mp.values()].sort((p, q) => p.t - q.t) };
    }
    const defRaw = a.deform && typeof a.deform === 'object' ? a.deform : {};
    for (const [skinName, slotObj] of Object.entries(defRaw)) {
      if (!slotObj || typeof slotObj !== 'object') continue;
      for (const [slotName, meshObj] of Object.entries(slotObj)) {
        if (!meshObj || typeof meshObj !== 'object') continue;
        for (const [meshName, keyList] of Object.entries(meshObj)) {
          if (!Array.isArray(keyList)) continue;
          const mp = new Map();
          for (const q of keyList) {
            if (!q || typeof q.time !== 'number' || !isFinite(q.time) || q.time < 0) continue;
            const t = Math.round(q.time * 1000) / 1000;
            const key = { t, curve: parseCurve(q.curve) };
            if (Number.isInteger(q.offset) && q.offset > 0) key.offset = q.offset;
            if (Array.isArray(q.vertices)) {
              key.vertices = q.vertices.map(v => (typeof v === 'number' && isFinite(v)) ? v : 0);
            } else {
              key.vertices = [];
            }
            mp.set(t, key);
          }
          if (mp.size) {
            const trackKey = 'deform:' + skinName + ':' + slotName + ':' + meshName;
            tracks[trackKey] = { deform: [...mp.values()].sort((p, q) => p.t - q.t) };
          }
        }
      }
    }
    for (const tr of Object.values(tracks)) if (tr.ev) tr.ev.sort((p, q) => p.t - q.t);
    anims[an] = { duration: Math.max(1, Math.round(num(a.duration, dflt))), loop: a.loop !== false, tracks };
  }
  if (!Object.keys(anims).length) anims.animation1 = { duration: dflt, loop: true, tracks: {} };
  const want = d.skeleton && d.skeleton.activeAnimation;
  S.skins = skinNames; S.skin = skinNames.includes(d.skeleton && d.skeleton.activeSkin) ? d.skeleton.activeSkin : 'default'; S.activeSkins = [S.skin]; S.events = events; S.selEvent = null; S.selDrawOrder = false;
  S.iks = iks; S.selIk = null; S.ikPick = null; S.tcs = tcs; S.selTc = null; S.bones = out; S.images = images; S.slots = slotsOut; S.selSlot = null; S.selAttachment = null; S.slotCollapsed = new Set(); S.boneCollapsed = new Set(); S.treeCollapsed = new Set(); S.boneLocked = new Set(Array.isArray(d.boneLocked) ? d.boneLocked.filter(n => out.some(b => b.name === n)) : []); S.boneHidden = new Set(Array.isArray(d.boneHidden) ? d.boneHidden.filter(n => out.some(b => b.name === n)) : []); S.slotLocked = new Set(Array.isArray(d.slotLocked) ? d.slotLocked.filter(n => slotsOut.some(sl => sl.name === n)) : []); S.selImage = S.images[S.selImage] ? S.selImage : null; S.mselImages = new Set(S.selImage ? [S.selImage] : []); S.anims = anims; S.anim = anims[want] ? want : Object.keys(anims)[0]; S.dur = anims[S.anim].duration; S.ksel = new Set();
  S.fps = Math.max(1, num(d.skeleton && d.skeleton.fps, 30));
}

