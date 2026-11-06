function _packAtlasForDb() {
  const imgNames = Object.keys(S.images || {});
  const items = [];
  for (const name of imgNames) {
    const id = S.images[name];
    const st = typeof IMGSTORE !== 'undefined' ? IMGSTORE[id] : null;
    if (!st || !st.w || !st.h || !st.el) continue;
    items.push({ name, w: st.w, h: st.h, el: st.el });
  }

  items.sort((a, b) => b.h - a.h);
  const pad = 2, maxWidth = 2048;
  let curX = pad, curY = pad, rowH = 0;
  const packedMap = {};

  for (const it of items) {
    if (curX + it.w + pad > maxWidth) {
      curX = pad; curY += rowH + pad; rowH = 0;
    }
    packedMap[it.name] = { name: it.name, x: curX, y: curY, width: it.w, height: it.h, el: it.el };
    curX += it.w + pad;
    if (it.h > rowH) rowH = it.h;
  }

  const packedList = Object.values(packedMap);
  const sheetW = packedList.length ? Math.min(maxWidth, Math.max(...packedList.map(p => p.x + p.width + pad), 64)) : 64;
  const sheetH = packedList.length ? Math.max(...packedList.map(p => p.y + p.height + pad), 64) : 64;
  return { packedMap, packedList, sheetW, sheetH };
}

function _buildDbSke(data) {
  const invertY = v => (v === 0 ? 0 : -v);

  const armature = {
    type: 'Armature',
    frameRate: data.skeleton && data.skeleton.fps ? data.skeleton.fps : 30,
    name: 'Armature',
    aabb: { x: -1024, y: -1024, width: 2048, height: 2048 },
    bone: [], slot: [], skin: [{ slot: [] }], animation: []
  };

  data.bones.forEach(b => {
    const tf = {};
    if (b.x) tf.x = b.x;
    if (b.y) tf.y = invertY(b.y);
    const rot = invertY(b.rotation || 0);
    const skx = rot + (b.shearX || 0);
    const sky = rot + (b.shearY || 0);
    if (skx) tf.skX = skx;
    if (sky) tf.skY = sky;
    if (b.scaleX !== undefined && b.scaleX !== 1) tf.scX = b.scaleX;
    if (b.scaleY !== undefined && b.scaleY !== 1) tf.scY = b.scaleY;

    const bone = { name: b.name };
    if (b.parent) bone.parent = b.parent;
    if (b.length) bone.length = b.length;
    if (Object.keys(tf).length) bone.transform = tf;
    armature.bone.push(bone);
  });

  data.slots.forEach(sl => {
    armature.slot.push({
      name: sl.name,
      parent: sl.origParent || sl.bone
    });
  });

  const skinSlotList = armature.skin[0].slot;
  data.slots.forEach(sl => {
    const att = sl.attachment || sl.att;
    if (!att || !att.image) return;
    let displayObj;
    if (att.type === 'mesh') {
      displayObj = _buildDbMeshDisplay(att, invertY, sl, data.bones);
    } else {
      const tf = {};
      if (att.x) tf.x = att.x;
      if (att.y) tf.y = invertY(att.y);
      const aRot = invertY(att.rotation || 0);
      if (aRot) { tf.skX = aRot; tf.skY = aRot; }
      if (att.scaleX !== undefined && att.scaleX !== 1) tf.scX = att.scaleX;
      if (att.scaleY !== undefined && att.scaleY !== 1) tf.scY = att.scaleY;

      displayObj = { name: att.image };
      if (Object.keys(tf).length) displayObj.transform = tf;
    }

    skinSlotList.push({
      name: sl.name,
      display: [displayObj]
    });
  });

  _buildDbAnims(data, armature, invertY);

  if (armature.animation.length) {
    armature.defaultActions = [{ gotoAndPlay: armature.animation[0].name }];
  }

  const base = (data.skeleton && data.skeleton.name) || 'skeleton';
  return {
    frameRate: data.skeleton && data.skeleton.fps ? data.skeleton.fps : 30,
    name: base, version: '5.5', compatibleVersion: '5.5', armature: [armature]
  };
}

function exportDragonBones() {
  const base = (S.fname || 'skeleton').replace(/\.(rbones|json)$/i, '');
  const skeJsonName = `${base}_ske.json`;
  const texJsonName = `${base}_tex.json`;
  const texPngName = `${base}_tex.png`;

  const { packedMap, packedList, sheetW, sheetH } = _packAtlasForDb();

  const texData = {
    width: sheetW, height: sheetH, name: base, imagePath: texPngName,
    SubTexture: packedList.map(p => ({ name: p.name, x: p.x, y: p.y, width: p.width, height: p.height }))
  };

  const data = toData(true);
  const ske = _buildDbSke(data);
  ske.name = base;
  if (ske.armature && ske.armature[0]) {
    ske.armature[0].aabb = { x: -sheetW, y: -sheetH, width: sheetW * 2, height: sheetH * 2 };
  }

  _triggerDbDownloads(ske, texData, packedList, sheetW, sheetH, skeJsonName, texJsonName, texPngName);
}
function _buildDbFrames(keys, dur, mapVal) {
  if (!keys || !keys.length) return [];
  const sorted = [...keys].sort((a, b) => a.time - b.time);
  const frames = [];
  let curT = 0;

  for (let i = 0; i < sorted.length; i++) {
    const k = sorted[i];
    const nxt = sorted[i + 1];
    const kTime = Math.max(0, Math.round(k.time));

    if (i === 0 && kTime > 0) {
      frames.push({ duration: kTime, tweenEasing: 0 });
      curT = kTime;
    }

    const nxtT = nxt ? Math.round(nxt.time) : Math.round(dur);
    const fDur = Math.max(0, nxtT - kTime);
    const f = { duration: fDur, ...mapVal(k) };

    if (fDur > 0) {
      if (k.curve === 'stepped') f.tweenEasing = null;
      else if (Array.isArray(k.curve)) f.curve = k.curve;
      else f.tweenEasing = 0;
    }

    frames.push(f);
    curT = nxtT;
  }
  return frames;
}
function _computeDbBoneWorldMatrices(bones) {
  const matMap = new Map();
  if (!Array.isArray(bones)) return matMap;
  for (const b of bones) {
    const x = b.x || 0, y = b.y || 0;
    const rot = b.rotation || 0;
    const scx = b.scaleX !== undefined ? b.scaleX : 1;
    const scy = b.scaleY !== undefined ? b.scaleY : 1;
    const shx = b.shearX || 0;
    const shy = b.shearY || 0;
    const loc = r => [cd(r + shx) * scx, cd(r + 90 + shy) * scy, sd(r + shx) * scx, sd(r + 90 + shy) * scy];

    let m;
    const parentName = typeof b.parent === 'string' ? b.parent : (b.parent && b.parent.name);
    const parentM = parentName ? matMap.get(parentName) : null;
    if (!parentM) {
      const [la, lb, lc, ld] = loc(rot);
      m = { a: la, b: lb, c: lc, d: ld, x, y };
    } else {
      const p = parentM;
      const wx = p.a * x + p.b * y + p.x;
      const wy = p.c * x + p.d * y + p.y;
      const ir = b.inheritRotation !== false;
      const is = b.inheritScale !== false;
      if (ir && is) {
        const [la, lb, lc, ld] = loc(rot);
        m = { a: p.a * la + p.b * lc, b: p.a * lb + p.b * ld, c: p.c * la + p.d * lc, d: p.c * lb + p.d * ld, x: wx, y: wy };
      } else if (!ir && !is) {
        const [la, lb, lc, ld] = loc(rot);
        m = { a: la, b: lb, c: lc, d: ld, x: wx, y: wy };
      } else if (ir) {
        let za = p.a * cd(rot) + p.b * sd(rot), zc = p.c * cd(rot) + p.d * sd(rot), s = Math.hypot(za, zc);
        if (s > 1e-5) s = 1 / s; za *= s; zc *= s; s = Math.hypot(za, zc);
        const q = Math.PI / 2 + Math.atan2(zc, za), zb = Math.cos(q) * s, zd = Math.sin(q) * s, [la, lb, lc, ld] = loc(0);
        m = { a: za * la + zb * lc, b: za * lb + zb * ld, c: zc * la + zd * lc, d: zc * lb + zd * ld, x: wx, y: wy };
      } else {
        let pa = p.a, pb = p.b, pc = p.c, pd = p.d, prx, s = pa * pa + pc * pc;
        if (s > 1e-4) { s = Math.abs(p.a * p.d - p.b * p.c) / s; pb = -pc * s; pd = pa * s; prx = deg(Math.atan2(pc, pa)); }
        else { pa = 0; pc = 0; prx = 90 - deg(Math.atan2(pd, pb)); }
        const rx = rot + shx - prx, ry = rot + shy - prx + 90, la = cd(rx) * scx, lb = cd(ry) * scy, lc = sd(rx) * scx, ld = sd(ry) * scy;
        m = { a: pa * la + pb * lc, b: pa * lb + pb * ld, c: pc * la + pd * lc, d: pc * lb + pd * ld, x: wx, y: wy };
      }
    }
    m.r = deg(Math.atan2(m.c, m.a));
    matMap.set(b.name, m);
  }
  return matMap;
}

function _computeAttWorldMatrix(att, boneWorldM) {
  const atRot = (att && att.rotation) || 0;
  const atScx = (att && att.scaleX !== undefined) ? att.scaleX : 1;
  const atScy = (att && att.scaleY !== undefined) ? att.scaleY : 1;
  const atX = (att && att.x) || 0;
  const atY = (att && att.y) || 0;
  const la = cd(atRot) * atScx, lb = -sd(atRot) * atScy, lc = sd(atRot) * atScx, ld = cd(atRot) * atScy;
  const W = boneWorldM || { a: 1, b: 0, c: 0, d: 1, x: 0, y: 0 };
  return {
    a: W.a * la + W.b * lc,
    b: W.a * lb + W.b * ld,
    c: W.c * la + W.d * lc,
    d: W.c * lb + W.d * ld,
    x: W.a * atX + W.b * atY + W.x,
    y: W.c * atX + W.d * atY + W.y
  };
}

function _buildDbMeshDisplay(att, invertY, slot = null, bonesSource = null) {
  const meshObj = {
    type: 'mesh',
    name: att.image || att.name
  };

  const rawVerts = att.vertices || [];
  const rawUvs = att.uvs || [];
  const rawTris = att.triangles || [];

  meshObj.vertices = rawVerts.slice();
  meshObj.uvs = rawUvs.slice();
  meshObj.triangles = rawTris.slice();

  if (Array.isArray(att.bones) && att.bones.length && Array.isArray(att.weights) && att.weights.length) {
    const weightsArr = [];
    const boneIndices = [];
    const boneList = Array.isArray(bonesSource) ? bonesSource : ((typeof S !== 'undefined' && S.bones) ? S.bones : []);
    for (const bName of att.bones) {
      const idx = boneList.findIndex(b => b.name === bName);
      boneIndices.push(idx >= 0 ? idx : 0);
    }

    let p = 0;
    const vertCount = Math.floor(rawVerts.length / 2);
    for (let vi = 0; vi < vertCount; vi++) {
      if (p >= att.weights.length) break;
      const count = att.weights[p++];
      weightsArr.push(count);
      for (let j = 0; j < count; j++) {
        const infBoneIdx = att.weights[p++];
        p++; p++;
        const weightVal = att.weights[p++];
        const actualBoneIdx = boneIndices[infBoneIdx] !== undefined ? boneIndices[infBoneIdx] : 0;
        weightsArr.push(actualBoneIdx, weightVal);
      }
    }

    meshObj.weights = weightsArr;

    const boneWorldMap = _computeDbBoneWorldMatrices(boneList);

    if (Array.isArray(att.slotPose) && att.slotPose.length >= 6) {
      meshObj.slotPose = att.slotPose.slice();
    } else {
      const parentBoneName = (slot && (slot.origParent || (typeof slot.bone === 'object' ? slot.bone.name : slot.bone))) || (att.bones && att.bones[0]);
      const parentM = boneWorldMap.get(parentBoneName);
      const sMat = _computeAttWorldMatrix(att, parentM);
      meshObj.slotPose = [sMat.a, invertY(sMat.c), invertY(sMat.b), sMat.d, sMat.x, invertY(sMat.y)];
    }

    const bonePose = [];
    for (let i = 0; i < att.bones.length; i++) {
      const bName = att.bones[i];
      const bIdx = boneIndices[i];
      if (att.bonePose && att.bonePose[bName]) {
        const bp = att.bonePose[bName];
        bonePose.push(bIdx, bp[0], bp[1], bp[2], bp[3], bp[4], bp[5]);
      } else {
        const wMat = boneWorldMap.get(bName) || { a: 1, b: 0, c: 0, d: 1, x: 0, y: 0 };
        bonePose.push(bIdx, wMat.a, invertY(wMat.c), invertY(wMat.b), wMat.d, wMat.x, invertY(wMat.y));
      }
    }
    meshObj.bonePose = bonePose;
  }

  return meshObj;
}

function _buildDbAnims(data, armature, invertY) {
  Object.entries(data.animations || {}).forEach(([animName, anim]) => {
    const dragonAnim = {
      name: animName,
      duration: anim.duration || 1,
      playTimes: anim.loop ? 0 : 1,
      bone: []
    };

    if (anim.bones) {
      Object.entries(anim.bones).forEach(([boneName, tr]) => {
        const boneAnim = { name: boneName };
        if (tr.translate && tr.translate.length) {
          boneAnim.translateFrame = _buildDbFrames(tr.translate, anim.duration, k => ({ x: k.x || 0, y: invertY(k.y || 0) }));
        }
        if (tr.rotate && tr.rotate.length) {
          boneAnim.rotateFrame = _buildDbFrames(tr.rotate, anim.duration, k => ({ rotate: invertY(k.value || 0) }));
        }
        if (tr.scale && tr.scale.length) {
          boneAnim.scaleFrame = _buildDbFrames(tr.scale, anim.duration, k => ({ x: k.x !== undefined ? k.x : 1, y: k.y !== undefined ? k.y : 1 }));
        }
        if (tr.shear && tr.shear.length) {
          boneAnim.shearFrame = _buildDbFrames(tr.shear, anim.duration, k => ({ x: k.x || 0, y: k.y || 0 }));
        }
        dragonAnim.bone.push(boneAnim);
      });
    }

    if (Array.isArray(anim.events) && anim.events.length) {
      dragonAnim.frame = anim.events.map(ev => ({
        duration: 1,
        events: [{
          name: ev.name,
          ints: ev.int !== undefined ? [ev.int] : [],
          floats: ev.float !== undefined ? [ev.float] : [],
          strings: ev.string ? [ev.string] : []
        }]
      }));
    }

    if (anim.deform) {
      const ffdTimelines = [];
      Object.entries(anim.deform).forEach(([skinName, skinObj]) => {
        Object.entries(skinObj || {}).forEach(([slotName, slotObj]) => {
          const slRef = (data.slots || []).find(s => s.name === slotName);
          const attRef = slRef && (slRef.attachments && slRef.attachments[Object.keys(slotObj)[0]] || slRef.attachment || slRef.att);
          const displayName = (attRef && (attRef.image || attRef.name)) || Object.keys(slotObj)[0];

          Object.entries(slotObj || {}).forEach(([meshName, keys]) => {
            if (!keys || !keys.length) return;
            const ffdFrames = _buildDbFrames(keys, anim.duration, k => {
              const frameObj = {};
              if (k.offset) frameObj.offset = k.offset;
              if (Array.isArray(k.vertices)) {
                frameObj.vertices = k.vertices.slice();
              }
              return frameObj;
            });
            if (ffdFrames.length) {
              ffdTimelines.push({
                skin: skinName,
                slot: slotName,
                name: displayName,
                frame: ffdFrames
              });
            }
          });
        });
      });
      if (ffdTimelines.length) {
        dragonAnim.ffd = ffdTimelines;
      }
    }

    armature.animation.push(dragonAnim);
  });
}

function _triggerDbDownloads(ske, texData, packedList, sheetW, sheetH, skeJsonName, texJsonName, texPngName) {
  const trigger = (blob, filename) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  };

  trigger(new Blob([JSON.stringify(ske, null, 2)], { type: 'application/json' }), skeJsonName);

  setTimeout(() => {
    trigger(new Blob([JSON.stringify(texData, null, 2)], { type: 'application/json' }), texJsonName);
  }, 150);

  setTimeout(() => {
    const canvas = document.createElement('canvas');
    canvas.width = sheetW; canvas.height = sheetH;
    const ctx = canvas.getContext('2d');
    for (const p of packedList) ctx.drawImage(p.el, p.x, p.y, p.width, p.height);
    canvas.toBlob(blob => {
      if (blob) trigger(blob, texPngName);
      toast(`Exported 3 files: ${skeJsonName}, ${texJsonName}, ${texPngName}`);
    }, 'image/png');
  }, 300);
}
function _parseDbAnims(animList) {
  const animations = {};
  animList.forEach(anim => {
    const duration = Math.max(1, Math.round(Number(anim.duration) || 1));
    const animObj = { duration: duration, loop: Number(anim.playTimes) === 0, bones: {} };

    (anim.bone || []).forEach(ba => {
      const bObj = {};
      const mapFrames = (frames, mapper) => {
        if (!frames || !frames.length) return [];
        const res = [];
        let t = 0;
        frames.forEach(f => {
          const k = { time: t, ...mapper(f) };
          if (f.tweenEasing === null) k.curve = 'stepped';
          else if (Array.isArray(f.curve)) k.curve = f.curve;
          else k.curve = 'linear';
          res.push(k);
          t += Math.round(Number(f.duration) || 1);
        });
        return res;
      };

      if (ba.translateFrame && ba.translateFrame.length) {
        bObj.translate = mapFrames(ba.translateFrame, f => ({ x: Number(f.x) || 0, y: -(Number(f.y) || 0) }));
      }
      if (ba.rotateFrame && ba.rotateFrame.length) {
        bObj.rotate = mapFrames(ba.rotateFrame, f => ({ value: -(Number(f.rotate) || 0) }));
      }
      if (ba.scaleFrame && ba.scaleFrame.length) {
        bObj.scale = mapFrames(ba.scaleFrame, f => ({ x: f.x !== undefined ? Number(f.x) : 1, y: f.y !== undefined ? Number(f.y) : 1 }));
      }
      if (ba.shearFrame && ba.shearFrame.length) {
        bObj.shear = mapFrames(ba.shearFrame, f => ({ x: Number(f.x) || 0, y: -(Number(f.y) || 0) }));
      }
      if (Object.keys(bObj).length) animObj.bones[ba.name] = bObj;
    });

    if (Array.isArray(anim.ffd) && anim.ffd.length) {
      animObj.deform = {};
      anim.ffd.forEach(ft => {
        const skinName = ft.skin || 'default', slotName = ft.slot, meshName = ft.name;
        if (!slotName || !meshName) return;
        if (!animObj.deform[skinName]) animObj.deform[skinName] = {};
        if (!animObj.deform[skinName][slotName]) animObj.deform[skinName][slotName] = {};

        const defKeys = [];
        let t = 0;
        (ft.frame || []).forEach(ff => {
          const k = { time: t };
          if (ff.offset) k.offset = ff.offset;
          if (Array.isArray(ff.vertices)) {
            k.vertices = ff.vertices.slice();
          }
          if (ff.tweenEasing === null) k.curve = 'stepped';
          else if (Array.isArray(ff.curve)) k.curve = ff.curve;
          else k.curve = 'linear';
          defKeys.push(k);
          t += Math.round(Number(ff.duration) || 1);
        });
        if (defKeys.length) animObj.deform[skinName][slotName][meshName] = defKeys;
      });
    }

    animations[anim.name] = animObj;
  });
  return animations;
}
function parseDragonBones(skeData, texData, atlasImg) {
  if (!skeData || !Array.isArray(skeData.armature) || !skeData.armature.length) {
    throw new Error('No armature found in DragonBones data');
  }
  const arm = skeData.armature[0];
  const fps = Number(skeData.frameRate || arm.frameRate) || 30;

  const imagesMap = {};
  if (texData && Array.isArray(texData.SubTexture) && atlasImg) {
    texData.SubTexture.forEach(sub => {
      const sw = Math.max(1, Math.round(sub.width || 0));
      const sh = Math.max(1, Math.round(sub.height || 0));
      const sx = Math.max(0, Math.round(sub.x || 0));
      const sy = Math.max(0, Math.round(sub.y || 0));
      const fw = Math.max(sw, Math.round(sub.frameWidth || sw));
      const fh = Math.max(sh, Math.round(sub.frameHeight || sh));
      const fx = Math.round(sub.frameX !== undefined ? -sub.frameX : 0);
      const fy = Math.round(sub.frameY !== undefined ? -sub.frameY : 0);
      const cvs = document.createElement('canvas');
      cvs.width = fw; cvs.height = fh;
      const ctx = cvs.getContext('2d');
      if (ctx) {
        ctx.drawImage(atlasImg, sx, sy, sw, sh, fx, fy, sw, sh);
        const dataUrl = cvs.toDataURL('image/png');
        imagesMap[sub.name] = { src: dataUrl, width: fw, height: fh };
        if (typeof regImage === 'function') {
          const id = regImage(dataUrl, fw, fh);
          if (typeof S !== 'undefined' && S.images) {
            S.images[sub.name] = id;
          }
        }
      }
    });
  }

  const bones = (arm.bone || []).map(b => {
    const tf = b.transform || {};
    const bx = Number(tf.x) || 0;
    const by = -(Number(tf.y) || 0);
    const bRot = -(Number(tf.skX !== undefined ? tf.skX : tf.rotate) || 0);
    const bScx = tf.scX !== undefined ? Number(tf.scX) : 1;
    const bScy = tf.scY !== undefined ? Number(tf.scY) : 1;
    const bLen = Number(b.length) || 40;
    const boneObj = { name: b.name, x: bx, y: by, rotation: bRot, scaleX: bScx, scaleY: bScy, length: bLen };
    if (b.parent) boneObj.parent = b.parent;
    return boneObj;
  });
  if (!bones.length) bones.push({ name: 'root', x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, length: 50 });

  const skin0 = (arm.skin && arm.skin[0]) || { slot: [] };
  const skinSlotMap = new Map();
  (skin0.slot || []).forEach(ssl => skinSlotMap.set(ssl.name, ssl));

  const slots = (arm.slot || []).map(sl => {
    let parentBone = sl.parent || bones[0].name;
    const skinSlot = skinSlotMap.get(sl.name);
    const displays = (skinSlot && skinSlot.display) || [];
    const hasWeightedMesh = displays.some(d => d.type === 'mesh' && Array.isArray(d.weights) && d.weights.length);
    if (hasWeightedMesh) {
      const rootBone = bones.find(b => !b.parent) || bones[0];
      if (rootBone) parentBone = rootBone.name;
    }
    const attachments = {};
    let activeAttachment = null;

    displays.forEach((disp, idx) => {
      const attName = disp.name || `${sl.name}_att_${idx}`;
      if (idx === 0) activeAttachment = attName;

      if (disp.type === 'mesh') {
        const rawVerts = disp.vertices || [];
        const rawUvs = disp.uvs || [];
        const verts = rawVerts.slice();
        const uvs = rawUvs.slice();
        const meshAtt = {
          name: attName,
          type: 'mesh',
          image: disp.name,
          vertices: verts,
          uvs: uvs,
          triangles: (disp.triangles || []).slice()
        };
        if (disp.width) meshAtt.width = disp.width;
        if (disp.height) meshAtt.height = disp.height;
        if (Array.isArray(disp.edges)) meshAtt.edges = disp.edges.slice();
        if (disp.hull) meshAtt.hull = disp.hull;

        if (Array.isArray(disp.weights) && disp.weights.length) {
          const rawWeights = disp.weights, rawBonePoses = Array.isArray(disp.bonePose) ? disp.bonePose : [];
          const weightBoneIndices = [];
          const boneBindMats = new Map();

          const rawSlotPose = Array.isArray(disp.slotPose) && disp.slotPose.length >= 6
            ? disp.slotPose
            : [1, 0, 0, 1, 0, 0];

          const weightBoneCount = Math.floor(rawBonePoses.length / 7);
          for (let i = 0; i < weightBoneCount; i++) {
            const rawBoneIdx = rawBonePoses[i * 7];
            const targetBone = bones[rawBoneIdx];
            weightBoneIndices.push(targetBone ? targetBone.name : (bones[0] ? bones[0].name : 'root'));
            boneBindMats.set(rawBoneIdx, {
              a:  rawBonePoses[i * 7 + 1],
              b: -rawBonePoses[i * 7 + 3],
              c: -rawBonePoses[i * 7 + 2],
              d:  rawBonePoses[i * 7 + 4],
              x:  rawBonePoses[i * 7 + 5],
              y: -rawBonePoses[i * 7 + 6]
            });
          }

          const rWeights = [];
          let iW = 0, vertCount = Math.floor(verts.length / 2);
          for (let vi = 0; vi < vertCount; vi++) {
            if (iW >= rawWeights.length) break;
            const infCount = rawWeights[iW++];
            rWeights.push(infCount);
            const vx = verts[vi * 2];
            const vy = verts[vi * 2 + 1];
            
            const wx = rawSlotPose[0] * vx + rawSlotPose[2] * vy + rawSlotPose[4];
            const wy = -(rawSlotPose[1] * vx + rawSlotPose[3] * vy + rawSlotPose[5]);
            for (let j = 0; j < infCount; j++) {
              const infRawBoneIdx = rawWeights[iW++];
              const bWeight = rawWeights[iW++];
              let bIdx = weightBoneIndices.findIndex((name, idx) => rawBonePoses[idx * 7] === infRawBoneIdx);
              if (bIdx < 0) {
                const targetBone = bones[infRawBoneIdx];
                const bName = targetBone ? targetBone.name : (bones[0] ? bones[0].name : 'root');
                bIdx = weightBoneIndices.indexOf(bName);
                if (bIdx < 0) {
                  bIdx = weightBoneIndices.length;
                  weightBoneIndices.push(bName);
                }
              }
              const bMat = boneBindMats.get(infRawBoneIdx);
              const [bx, by] = (bMat && typeof inv === 'function')
                ? inv(bMat, wx - bMat.x, wy - bMat.y)
                : [vx, vy];
              rWeights.push(bIdx, bx, by, bWeight);
            }
          }
          meshAtt.bones = weightBoneIndices;
          meshAtt.weights = rWeights;
          meshAtt.slotPose = rawSlotPose.slice();
          const dbBonePoseMap = {};
          for (let i = 0; i < weightBoneCount; i++) {
            const rawBoneIdx = rawBonePoses[i * 7];
            const targetBone = bones[rawBoneIdx];
            const bName = targetBone ? targetBone.name : (bones[0] ? bones[0].name : 'root');
            dbBonePoseMap[bName] = rawBonePoses.slice(i * 7 + 1, i * 7 + 7);
          }
          meshAtt.bonePose = dbBonePoseMap;
        }
        attachments[attName] = meshAtt;
      } else {
        const tf = disp.transform || {};
        attachments[attName] = {
          name: attName,
          type: 'region',
          image: disp.name,
          x: Number(tf.x) || 0,
          y: -(Number(tf.y) || 0),
          rotation: -(Number(tf.skX !== undefined ? tf.skX : tf.rotate) || 0),
          scaleX: tf.scX !== undefined ? Number(tf.scX) : 1,
          scaleY: tf.scY !== undefined ? Number(tf.scY) : 1
        };
      }
    });

    const activeAttObj = activeAttachment ? attachments[activeAttachment] : null;
    const slotRes = {
      name: sl.name,
      bone: parentBone,
      visible: true,
      color: '#ffffffff',
      blendMode: 'normal',
      attachments: attachments,
      activeAttachment: activeAttachment,
      attachment: activeAttObj ? { ...activeAttObj } : null
    };
    if (sl.parent && sl.parent !== parentBone) {
      slotRes.origParent = sl.parent;
    }
    return slotRes;
  });

  const animations = _parseDbAnims(arm.animation || []);
  return {
    skeleton: { name: arm.name || 'skeleton', fps: fps, activeAnimation: Object.keys(animations)[0] || 'animation' },
    bones: bones,
    slots: slots,
    animations: animations,
    images: imagesMap,
    skins: {},
    events: {},
    ik: [],
    transform: []
  };
}

