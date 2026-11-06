const S = { bones: [], sel: null, tool: 'select', mode: 'setup', v: { x: 0, y: 0, z: 1 }, t: 0, play: false, fps: 30, dur: 120, fw: 12, anims: {}, anim: '', ksel: new Set(), autoKey: false, clip: [], show: { bones: true, grid: true, axes: true, images: true, mesh: true }, images: {}, slots: [], selSlot: null, selAttachment: null, mselSlots: new Set(), msp: null, slotCollapsed: new Set(), boneCollapsed: new Set(), treeCollapsed: new Set(), boneLocked: new Set(), boneHidden: new Set(), slotLocked: new Set(), selImage: null, mselImages: new Set(), msel: new Set(), mp: null, snap: false, iks: [], selIk: null, ikPick: null, tcs: [], selTc: null, tcPick: null, editMesh: null, weightDisplay: 'smooth', skins: ['default'], skin: 'default', activeSkins: ['default'], events: [], selEvent: null, selDrawOrder: false, evlog: [], evPrev: -1, dirty: false };
const POSE = ['x', 'y', 'rotation', 'scaleX', 'scaleY', 'shearX', 'shearY'], RESERVED = /^(__proto__|constructor|prototype)$/;
const CHAN = ['rotate', 'translate', 'scale', 'shear'], CHLAB = { rotate: 'Rotate', translate: 'Translate', scale: 'Scale', shear: 'Shear' };
const TCH = [...CHAN, 'ik', 'ev', 'tc', 'attachment', 'color', 'drawOrder', 'deform']; 
const TRANSFORM = new Set(POSE), CH = { x: 'translate', y: 'translate', rotation: 'rotate', scaleX: 'scale', scaleY: 'scale', shearX: 'shear', shearY: 'shear' };
const REST = { rotate: { v: 0 }, translate: { x: 0, y: 0 }, scale: { x: 1, y: 1 }, shear: { x: 0, y: 0 } };
const BLEND_MODES = ['normal', 'additive', 'multiply', 'screen'];
const BLEND_TO_GCO = { normal: 'source-over', additive: 'lighter', multiply: 'multiply', screen: 'screen' };
const curAnim = () => S.anims[S.anim];
function initSlotAtt(sl) {
  sl.attachments = sl.attachments || {};
  if (sl.att && !sl.activeAttachment) {
    const a = sl.att, n = a.name || a.image || 'default';
    if (!a.name) a.name = n;
    if (!a.type) a.type = 'region';
    sl.attachments[n] = a;
    sl.activeAttachment = n;
  }
  Object.defineProperty(sl, 'att', {
    get() {
      const act = (S.mode === 'animate' && this.cAttachment !== undefined) ? this.cAttachment : this.activeAttachment;
      return (act && this.attachments && this.attachments[act]) || null;
    },
    set(a) {
      this.attachments = this.attachments || {};
      if (!a) { this.activeAttachment = null; this.cAttachment = null; return; }
      const n = a.name || a.image || 'default';
      const att = {
        name: n,
        type: a.type || 'region',
        image: a.image,
        x: a.x ?? 0,
        y: a.y ?? 0,
        rotation: a.rotation ?? 0,
        scaleX: a.scaleX ?? 1,
        scaleY: a.scaleY ?? 1,
        alpha: a.alpha ?? 1
      };
      if (att.type === 'mesh') {
        att.vertices = Array.isArray(a.vertices) ? a.vertices.slice() : [];
        att.uvs = Array.isArray(a.uvs) ? a.uvs.slice() : [];
        att.triangles = Array.isArray(a.triangles) ? a.triangles.slice() : [];
        att.hull = a.hull ?? 0;
        if (Array.isArray(a.edges)) att.edges = a.edges.slice();
        if (Array.isArray(a.bones)) att.bones = a.bones.slice();
        if (Array.isArray(a.weights)) att.weights = a.weights.slice();
      }
      this.attachments[n] = att;
      this.activeAttachment = n;
      this.cAttachment = n;
    },
    enumerable: true,
    configurable: true
  });
  return sl;
}

function isBoneLocked(b) {
  if (!b) return false;
  let cur = typeof b === 'string' ? (S.bones.find(x => x.name === b) || { name: b }) : b;
  const target = cur;
  while (cur) {
    if (S.boneLocked && S.boneLocked.has(cur.name)) {
      if (cur === target) return true;
      if (S.boneCollapsed && S.boneCollapsed.has(cur.name)) return true;
    }
    cur = cur.parent || (typeof cur.parent === 'string' ? S.bones.find(x => x.name === cur.parent) : null);
  }
  return false;
}
function isBoneHidden(b) {
  if (!b) return false;
  let cur = typeof b === 'string' ? (S.bones.find(x => x.name === b) || { name: b }) : b;
  const target = cur;
  while (cur) {
    if (S.boneHidden && S.boneHidden.has(cur.name)) {
      if (cur === target) return true;
      if (S.boneCollapsed && S.boneCollapsed.has(cur.name)) return true;
    }
    cur = cur.parent || (typeof cur.parent === 'string' ? S.bones.find(x => x.name === cur.parent) : null);
  }
  return false;
}
function isSlotLocked(sl) {
  if (!sl) return false;
  const s = typeof sl === 'string' ? S.slots.find(x => x.name === sl) : sl;
  const name = s ? s.name : sl;
  if (S.slotLocked && S.slotLocked.has(name)) return true;
  if (s && s.bone) {
    const b = s.bone;
    const bName = typeof b === 'string' ? b : b.name;
    if (S.boneLocked && S.boneLocked.has(bName) && S.boneCollapsed && S.boneCollapsed.has(bName)) return true;
    let cur = typeof b === 'string' ? (S.bones.find(x => x.name === b) || { name: b }) : b;
    while (cur) {
      if (S.boneLocked && S.boneLocked.has(cur.name) && S.boneCollapsed && S.boneCollapsed.has(cur.name)) return true;
      cur = cur.parent || (typeof cur.parent === 'string' ? S.bones.find(x => x.name === cur.parent) : null);
    }
  }
  return false;
}
function isSlotHidden(sl) {
  if (!sl) return false;
  const s = typeof sl === 'string' ? S.slots.find(x => x.name === sl) : sl;
  if (s && s.visible === false) return true;
  if (s && s.bone) {
    const b = s.bone;
    const bName = typeof b === 'string' ? b : b.name;
    if (S.boneHidden && S.boneHidden.has(bName) && S.boneCollapsed && S.boneCollapsed.has(bName)) return true;
    let cur = typeof b === 'string' ? (S.bones.find(x => x.name === b) || { name: b }) : b;
    while (cur) {
      if (S.boneHidden && S.boneHidden.has(cur.name) && S.boneCollapsed && S.boneCollapsed.has(cur.name)) return true;
      cur = cur.parent || (typeof cur.parent === 'string' ? S.bones.find(x => x.name === cur.parent) : null);
    }
  }
  return false;
}

