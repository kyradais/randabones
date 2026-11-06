function buildDefault() {
  S.bones = []; S.ksel = new Set(); S.skins = ['default']; S.skin = 'default'; S.events = []; S.selEvent = null; S.iks = []; S.selIk = null; S.ikPick = null; S.tcs = []; S.selTc = null; S.images = {}; S.slots = []; S.selSlot = null; S.selAttachment = null; S.mselSlots = new Set(); S.slotCollapsed = new Set(); S.boneCollapsed = new Set(); S.treeCollapsed = new Set(); S.boneLocked = new Set(); S.boneHidden = new Set(); S.slotLocked = new Set(); S.selImage = null; S.mselImages = new Set();
  const root = mk('root', null, 0, -150, 0, 40);
  const spine = mk('spine', root, 40, 0, 90, 120);
  mk('head', spine, 120, 0, 0, 70);
  mk('arm_l', spine, 95, 0, 70, 85);
  mk('arm_r', spine, 95, 0, -70, 85);
  const K = (t, o) => ({ t, ...o, curve: 'linear' });
  S.anims = { animation1: { duration: 60, loop: true, tracks: {
    arm_l: { rotate: [K(0, { v: 0 }), K(30, { v: -55 }), K(60, { v: 0 })] },
    head: { rotate: [K(0, { v: 0 }), K(15, { v: 12 }), K(45, { v: -12 }), K(60, { v: 0 })] },
    spine: { translate: [K(0, { x: 0, y: 0 }), K(30, { x: 0, y: 8 }), K(60, { x: 0, y: 0 })] }
  } } };
  S.anim = 'animation1'; S.dur = 60;
  return spine;
}
function buildEmpty() {
  S.bones = []; S.ksel = new Set(); S.skins = ['default']; S.skin = 'default';
  S.events = []; S.selEvent = null; S.iks = []; S.selIk = null; S.ikPick = null;
  S.tcs = []; S.selTc = null;
  S.images = {}; S.slots = []; S.selSlot = null; S.selAttachment = null;
  S.mselSlots = new Set(); S.slotCollapsed = new Set(); S.boneCollapsed = new Set();
  S.treeCollapsed = new Set(); S.boneLocked = new Set(); S.boneHidden = new Set();
  S.slotLocked = new Set(); S.selImage = null; S.mselImages = new Set();
  const root = mk('root', null, 0, 0, 0, 40);
  S.anims = { animation1: { duration: 60, loop: true, tracks: {} } };
  S.anim = 'animation1'; S.dur = 60;
  return root;
}

