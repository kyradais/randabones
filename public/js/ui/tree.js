function renameBone(b, newName) {
  if (!needSetup('rename bones')) return false;
  if (!b) return false;
  newName = (newName || '').trim();
  if (!newName || newName === b.name) return false;
  if (RESERVED.test(newName) || newName.startsWith('ik:') || newName.startsWith('ev:') || newName.startsWith('slot:')) {
    toast('Invalid bone name');
    return false;
  }
  if (S.bones.some(o => o !== b && o.name === newName)) {
    toast('Bone name already exists');
    return false;
  }
  const oldName = b.name;
  for (const a of Object.values(S.anims)) {
    if (a.tracks && a.tracks[oldName]) {
      a.tracks[newName] = a.tracks[oldName];
      delete a.tracks[oldName];
    }
  }
  b.name = newName;
  if (S.boneCollapsed && S.boneCollapsed.has(oldName)) {
    S.boneCollapsed.delete(oldName);
    S.boneCollapsed.add(newName);
  }
  if (S.boneLocked && S.boneLocked.has(oldName)) {
    S.boneLocked.delete(oldName);
    S.boneLocked.add(newName);
  }
  if (S.boneHidden && S.boneHidden.has(oldName)) {
    S.boneHidden.delete(oldName);
    S.boneHidden.add(newName);
  }
  refresh();
  commit();
  return true;
}

function renameSlot(sl, newName) {
  if (!needSetup('rename slots')) return false;
  if (!sl) return false;
  newName = (newName || '').trim();
  if (!newName || newName === sl.name) return false;
  if (RESERVED.test(newName)) {
    toast('Invalid slot name');
    return false;
  }
  if (S.slots.some(o => o !== sl && o.name === newName)) {
    toast('Slot name already exists');
    return false;
  }
  const oldName = sl.name;
  for (const a of Object.values(S.anims)) {
    if (a.tracks && a.tracks['slot:' + oldName]) {
      a.tracks['slot:' + newName] = a.tracks['slot:' + oldName];
      delete a.tracks['slot:' + oldName];
    }
  }
  sl.name = newName;
  if (S.slotCollapsed && S.slotCollapsed.has(oldName)) {
    S.slotCollapsed.delete(oldName);
    S.slotCollapsed.add(newName);
  }
  if (S.slotLocked && S.slotLocked.has(oldName)) {
    S.slotLocked.delete(oldName);
    S.slotLocked.add(newName);
  }
  refresh();
  commit();
  return true;
}

function renameConstraint(type, c, newName) {
  const label = type === 'ik' ? 'IK' : 'Transform';
  if (!needSetup(`rename ${label} constraints`)) return false;
  if (!c) return false;
  newName = (newName || '').trim();
  if (!newName || newName === c.name) return false;
  if (RESERVED.test(newName)) {
    toast(`Invalid ${label} constraint name`);
    return false;
  }
  const list = type === 'ik' ? S.iks : (S.tcs || []);
  if (list.some(o => o !== c && o.name === newName)) {
    toast(`${label} constraint name already exists`);
    return false;
  }
  const oldName = c.name;
  const prefix = type + ':';
  for (const a of Object.values(S.anims)) {
    if (a.tracks && a.tracks[prefix + oldName]) {
      a.tracks[prefix + newName] = a.tracks[prefix + oldName];
      delete a.tracks[prefix + oldName];
    }
  }
  c.name = newName;
  refresh();
  commit();
  return true;
}

function startInlineRename(rowEl, labelEl, initialValue, onCommit) {
  if (!rowEl || !labelEl) return;
  const row = labelEl.closest ? labelEl.closest('.ti') : rowEl;
  if (row && row.querySelector('.ti-rename-input')) return;
  const wasDraggable = row ? row.draggable : rowEl.draggable;
  if (row) row.draggable = false;
  rowEl.draggable = false;
  const originalDisplay = labelEl.style.display;
  labelEl.style.display = 'none';

  const inp = document.createElement('input');
  inp.type = 'text';
  inp.className = 'ti-rename-input';
  inp.value = initialValue;
  if (rowEl === labelEl) {
    labelEl.appendChild(inp);
  } else {
    labelEl.parentNode.insertBefore(inp, labelEl.nextSibling);
  }

  let finished = false;
  const cleanup = () => {
    if (finished) return;
    finished = true;
    inp.remove();
    labelEl.style.display = originalDisplay;
    if (row) row.draggable = wasDraggable;
    rowEl.draggable = wasDraggable;
  };

  const apply = () => {
    if (finished) return;
    const v = inp.value.trim();
    cleanup();
    if (v && v !== initialValue) onCommit(v);
  };

  inp.addEventListener('keydown', ev => {
    ev.stopPropagation();
    if (ev.key === 'Enter') {
      ev.preventDefault();
      apply();
    } else if (ev.key === 'Escape') {
      ev.preventDefault();
      cleanup();
    }
  });
  inp.addEventListener('blur', () => {
    apply();
  });
  inp.addEventListener('click', ev => ev.stopPropagation());
  inp.addEventListener('dblclick', ev => ev.stopPropagation());

  setTimeout(() => {
    inp.focus();
    inp.select();
  }, 0);
}

function collapseAllTree() {
  if (!S.slotCollapsed) S.slotCollapsed = new Set();
  if (!S.boneCollapsed) S.boneCollapsed = new Set();
  if (!S.treeCollapsed) S.treeCollapsed = new Set();
  S.slots.forEach(sl => {
    if (Object.keys(sl.attachments || {}).length > 0) S.slotCollapsed.add(sl.name);
  });
  S.bones.forEach(b => {
    const hasKids = kids(b).length > 0;
    const hasSlots = S.slots.some(sl => sl.bone === b);
    if (hasKids || hasSlots) S.boneCollapsed.add(b.name);
  });
  drawTree();
}

function expandAllTree() {
  if (S.slotCollapsed) S.slotCollapsed.clear();
  if (S.boneCollapsed) S.boneCollapsed.clear();
  if (S.treeCollapsed) S.treeCollapsed.clear();
  drawTree();
}

function drawTree() {
  const el = $("#tree"); el.innerHTML = "";
  const collapsed = S.slotCollapsed || (S.slotCollapsed = new Set());
  const boneCollapsed = S.boneCollapsed || (S.boneCollapsed = new Set());
  const treeCollapsed = S.treeCollapsed || (S.treeCollapsed = new Set());

  const boneActions = b => {
    const selfLocked = !!(S.boneLocked && S.boneLocked.has(b.name));
    const cascadedLocked = isBoneLocked(b);
    const selfHidden = !!(S.boneHidden && S.boneHidden.has(b.name));
    const cascadedHidden = isBoneHidden(b);

    const lockCls = selfLocked ? 'act' : (cascadedLocked ? 'inherited' : 'off');
    const lockTitle = selfLocked ? 'Unlock bone' : (cascadedLocked ? 'Parent bone locked (cascaded)' : 'Lock bone');
    const lockIcon = (selfLocked || cascadedLocked) ? '🔒' : '🔓';

    const eyeCls = selfHidden ? 'off' : (cascadedHidden ? 'inherited' : 'act');
    const eyeTitle = selfHidden ? 'Hidden directly' : (cascadedHidden ? 'Parent bone hidden (cascaded)' : 'Hide bone in viewport');
    const eyeIcon = (selfHidden || cascadedHidden) ? '⊘' : '👁';

    return `<span class="ti-actions"><span class="ti-btn ti-lock ${lockCls}" title="${lockTitle}">${lockIcon}</span><span class="ti-btn ti-eye ${eyeCls}" title="${eyeTitle}">${eyeIcon}</span></span>`;
  };

  const slotActions = sl => {
    const selfLocked = !!(S.slotLocked && S.slotLocked.has(sl.name));
    const cascadedLocked = isSlotLocked(sl);
    const selfHidden = sl.visible === false;
    const cascadedHidden = isSlotHidden(sl);

    const lockCls = selfLocked ? 'act' : (cascadedLocked ? 'inherited' : 'off');
    const lockTitle = selfLocked ? 'Unlock slot' : (cascadedLocked ? 'Parent bone locked (cascaded)' : 'Lock slot');
    const lockIcon = (selfLocked || cascadedLocked) ? '🔒' : '🔓';

    const eyeCls = selfHidden ? 'off' : (cascadedHidden ? 'inherited' : 'act');
    const eyeTitle = selfHidden ? 'Hidden directly' : (cascadedHidden ? 'Parent bone hidden (cascaded)' : 'Hide slot in viewport');
    const eyeIcon = (selfHidden || cascadedHidden) ? '⊘' : '👁';

    return `<span class="ti-actions"><span class="ti-btn ti-lock ${lockCls}" title="${lockTitle}">${lockIcon}</span><span class="ti-btn ti-eye ${eyeCls}" title="${eyeTitle}">${eyeIcon}</span></span>`;
  };

  const attActions = (sl, an) => {
    const selfHidden = sl.visible === false;
    const cascadedHidden = isSlotHidden(sl);
    const eyeCls = selfHidden ? 'off' : (cascadedHidden ? 'inherited' : 'act');
    const eyeTitle = selfHidden ? 'Slot hidden directly' : (cascadedHidden ? 'Parent bone hidden (cascaded)' : 'Slot visible');
    const eyeIcon = (selfHidden || cascadedHidden) ? '⊘' : '👁';
    return `<span class="ti-actions"><span class="ti-btn ti-eye ${eyeCls}" title="${eyeTitle}">${eyeIcon}</span></span>`;
  };

  const row = (label, d, cls, on, extra, fn) => {
    const r = document.createElement("div");
    r.className = "ti " + cls + (on ? " on" : "");
    r.style.paddingLeft = 8 + d * 14 + "px";
    const ic = cls.includes("grpn") ? "▸" : cls.includes("slot") ? "▭" : cls.includes("att") ? "▣" : cls.includes("ik") ? "⛓" : cls.includes("tc") ? "⇄" : cls.includes("skin") ? "◧" : cls.includes("event") ? "✦" : "◆";
    r.innerHTML = `<span class="ic">${ic}</span><span class="ti-label">${label}</span>${extra ? `<em>${extra}</em>` : ""}`;
    r.onclick = fn;
    el.appendChild(r);
    return r;
  };

  const groupRow = (id, label, d, count, on = false, onSelect = null) => {
    const isCol = treeCollapsed.has(id);
    const r = document.createElement("div");
    r.className = "ti grpn" + (on ? " on" : "");
    r.style.paddingLeft = 8 + d * 14 + "px";
    const tw = `<span class="tw">${isCol ? "▸" : "▾"}</span>`;
    r.innerHTML = `${tw}<span class="ti-label">${label}</span><em>${count !== null && count !== undefined ? String(count) : ""}</em>`;
    r.onclick = ev => {
      if (ev.target.closest(".tw") || !onSelect) {
        if (isCol) treeCollapsed.delete(id); else treeCollapsed.add(id);
        drawTree();
        return;
      }
      onSelect(ev);
    };
    el.appendChild(r);
    return { el: r, isCol };
  };

  const renderSlot = (sl, d) => {
    const attKeys = Object.keys(sl.attachments || {});
    const hasAtts = attKeys.length > 0;
    const isCol = collapsed.has(sl.name);
    const r = document.createElement("div");
    const isSlotOn = (typeof selsSlots === 'function' ? selsSlots().includes(sl) : (sl === S.selSlot)) && !S.selAttachment;
    r.className = "ti slot" + (isSlotOn ? " on" : "");
    r.style.paddingLeft = 8 + d * 14 + "px";
    const tw = hasAtts ? `<span class="tw">${isCol ? '▸' : '▾'}</span>` : '<span class="tw-sp"></span>';
    r.innerHTML = `${tw}<span class="ic">▭</span><span class="ti-label">${esc(sl.name)}</span>${slotActions(sl)}`;
    r.dataset.slot = sl.name;
    r.draggable = true;
    r.title = "Drag onto a bone to attach slot · Shift = keep local values";
    r.onclick = ev => {
      const btn = ev.target.closest(".ti-btn");
      if (btn) {
        ev.stopPropagation();
        if (btn.classList.contains("ti-lock")) {
          if (!S.slotLocked) S.slotLocked = new Set();
          const targetSlots = (typeof selsSlots === 'function' && selsSlots().includes(sl)) ? selsSlots() : [sl];
          const willLock = !S.slotLocked.has(sl.name);
          targetSlots.forEach(s => {
            if (willLock) S.slotLocked.add(s.name);
            else S.slotLocked.delete(s.name);
          });
          drawTree();
          commit();
          return;
        }
        if (btn.classList.contains("ti-eye")) {
          const targetSlots = (typeof selsSlots === 'function' && selsSlots().includes(sl)) ? selsSlots() : [sl];
          const willShow = !sl.visible;
          targetSlots.forEach(s => { s.visible = willShow; });
          drawTree();
          draw();
          commit();
          return;
        }
      }
      if (ev.target.closest(".tw")) {
        ev.stopPropagation();
        if (isCol) collapsed.delete(sl.name); else collapsed.add(sl.name);
        drawTree();
        return;
      }
      if (ev && (ev.ctrlKey || ev.metaKey)) {
        if (typeof toggleSelSlot === 'function') toggleSelSlot(sl);
      } else if (ev && ev.shiftKey && S.selSlot && typeof rangeSelSlot === 'function') {
        rangeSelSlot(sl);
      } else {
        if (typeof selectOnlySlot === 'function') selectOnlySlot(sl);
        else { S.selSlot = sl; S.selAttachment = null; selectOnly(sl.bone); }
      }
      refreshUI();
    };
    r.ondblclick = ev => {
      if (ev.target.closest(".tw") || ev.target.closest(".ti-btn")) return;
      ev.stopPropagation();
      const lbl = r.querySelector(".ti-label");
      startInlineRename(r, lbl, sl.name, nv => renameSlot(sl, nv));
    };
    el.appendChild(r);

    if (hasAtts && !isCol) {
      attKeys.forEach(an => {
        const a = sl.attachments[an];
        const curActiveName = S.mode === "animate" ? (sl.cAttachment !== undefined ? sl.cAttachment : sl.activeAttachment) : sl.activeAttachment;
        const isActive = curActiveName === an;
        const isSel = sl === S.selSlot && S.selAttachment === an;
        const ar = document.createElement("div");
        ar.className = "ti att" + (isSel ? " on" : "");
        ar.style.paddingLeft = 8 + (d + 1) * 14 + "px";
        const dot = `<span class="att-dot ${isActive ? "act" : ""}" title="${isActive ? "Active attachment (click to hide)" : "Click to set active"}">${isActive ? "●" : "○"}</span>`;
        const ovr = S.skin !== "default" ? curSkinAtt(sl, an) : null;
        const disp = ovr || a;
        ar.innerHTML = `${dot}<span class="ic">▣</span><span class="ti-label">${esc(an)}</span>${disp && disp.image ? `<em>${esc(disp.image)}${ovr ? " (skin)" : ""}</em>` : ""}${attActions(sl, an)}`;
        ar.dataset.slot = sl.name;
        ar.dataset.att = an;
        ar.onclick = ev => {
          const btn = ev.target.closest(".ti-btn");
          if (btn) {
            ev.stopPropagation();
            if (btn.classList.contains("ti-eye")) {
              sl.visible = !sl.visible;
              drawTree();
              draw();
              commit();
              return;
            }
          }
          if (ev.target.closest(".att-dot")) {
            ev.stopPropagation();
            if (S.mode === "animate") {
              const target = isActive ? null : an;
              setSlotAttachmentKey(sl, target, Math.round(S.t));
              S.selSlot = sl;
              S.selAttachment = target;
              afterKeyEdit();
              return;
            }
            sl.activeAttachment = isActive ? null : an;
            S.selSlot = sl;
            S.selAttachment = sl.activeAttachment;
            selectOnly(sl.bone);
            refresh();
            commit();
            return;
          }
          S.selSlot = sl;
          S.selAttachment = an;
          selectOnly(sl.bone);
          refreshUI();
        };
        ar.ondblclick = ev => {
          ev.stopPropagation();
          if (ev.target.closest(".ti-btn")) return;
          if (ev.target.closest(".att-dot")) {
            if (S.mode === "animate") {
              const target = isActive ? null : an;
              setSlotAttachmentKey(sl, target, Math.round(S.t));
              S.selSlot = sl;
              S.selAttachment = target;
              afterKeyEdit();
              return;
            }
            sl.activeAttachment = isActive ? null : an;
            S.selSlot = sl;
            S.selAttachment = sl.activeAttachment;
            selectOnly(sl.bone);
            refresh();
            commit();
            return;
          }
          const lbl = ar.querySelector(".ti-label");
          startInlineRename(ar, lbl, an, nv => renameAttachment(sl, an, nv));
        };
        el.appendChild(ar);
      });
    }
  };

  if (S.bones.length > 0) {
    (function walk(b, d) {
      const childBones = kids(b);
      const boneSlots = S.slots.filter(sl => sl.bone === b);
      const hasChildren = childBones.length > 0 || boneSlots.length > 0;
      const isCol = boneCollapsed.has(b.name);

      let badges = "";
      const iksOnBone = (S.iks || []).filter(k => k.bones.includes(b) || k.target === b);
      iksOnBone.forEach(k => {
        const isSel = S.selIk === k;
        badges += `<span class="ti-con-badge ik${isSel ? ' on' : ''}" data-ik="${esc(k.name)}" draggable="true" title="IK constraint: ${esc(k.name)}">⛓ ${esc(k.name)}</span>`;
      });
      const tcsOnBone = (S.tcs || []).filter(k => k.bones.includes(b) || k.target === b);
      tcsOnBone.forEach(tc => {
        const isSel = S.selTc === tc;
        badges += `<span class="ti-con-badge tc${isSel ? ' on' : ''}" data-tc="${esc(tc.name)}" draggable="true" title="Transform constraint: ${esc(tc.name)}">⇄ ${esc(tc.name)}</span>`;
      });
      if (b.physics) {
        badges += `<span class="ti-con-badge physics" title="Physics constraint">⚛</span>`;
      }

      const r = document.createElement("div");
      r.className = "ti bone" + (sels().includes(b) && !S.selSlot ? " on" : "");
      r.style.paddingLeft = 8 + d * 14 + "px";
      const tw = hasChildren ? `<span class="tw">${isCol ? '▸' : '▾'}</span>` : '<span class="tw-sp"></span>';
      r.innerHTML = `${tw}<span class="ic">◆</span><span class="ti-label">${esc(b.name)}</span>${badges}${boneActions(b)}`;

      r.querySelectorAll(".ti-con-badge[data-ik]").forEach(conBadge => {
        conBadge.ondblclick = ev => {
          ev.stopPropagation();
          const k = (S.iks || []).find(x => x.name === conBadge.dataset.ik);
          if (k) startInlineRename(conBadge, conBadge, k.name, nv => renameConstraint('ik', k, nv));
        };
      });
      r.querySelectorAll(".ti-con-badge[data-tc]").forEach(conBadge => {
        conBadge.ondblclick = ev => {
          ev.stopPropagation();
          const tc = (S.tcs || []).find(x => x.name === conBadge.dataset.tc);
          if (tc) startInlineRename(conBadge, conBadge, tc.name, nv => renameConstraint('tc', tc, nv));
        };
      });
      r.onclick = ev => {
        const badge = ev.target.closest(".ti-con-badge");
        if (badge) {
          ev.stopPropagation();
          if (badge.dataset.ik) {
            const k = (S.iks || []).find(x => x.name === badge.dataset.ik);
            if (k) selectIk(k);
          } else if (badge.dataset.tc) {
            const tc = (S.tcs || []).find(x => x.name === badge.dataset.tc);
            if (tc) selectTc(tc);
          }
          return;
        }
        const btn = ev.target.closest(".ti-btn");
        if (btn) {
          ev.stopPropagation();
          if (btn.classList.contains("ti-lock")) {
            if (!S.boneLocked) S.boneLocked = new Set();
            if (S.boneLocked.has(b.name)) S.boneLocked.delete(b.name);
            else S.boneLocked.add(b.name);
            drawTree();
            commit();
            return;
          }
          if (btn.classList.contains("ti-eye")) {
            if (!S.boneHidden) S.boneHidden = new Set();
            if (S.boneHidden.has(b.name)) S.boneHidden.delete(b.name);
            else S.boneHidden.add(b.name);
            drawTree();
            draw();
            commit();
            return;
          }
        }
        if (ev.target.closest(".tw")) {
          ev.stopPropagation();
          if (isCol) boneCollapsed.delete(b.name); else boneCollapsed.add(b.name);
          drawTree();
          return;
        }
        if (ev && (ev.ctrlKey || ev.metaKey)) toggleSel(b);
        else if (ev && ev.shiftKey && S.sel) rangeSel(b);
        else selectOnly(b);
        S.selSlot = null;
        S.selAttachment = null;
        refreshUI();
      };
      r.dataset.bone = b.name;
      r.draggable = !!b.parent;
      r.title = b.parent ? "Drag onto a bone to re-parent · drop on its top/bottom edge to reorder · Shift = keep local values" : "Root bone";
      r.ondblclick = ev => {
        const conBadge = ev.target.closest(".ti-con-badge");
        if (conBadge) {
          ev.stopPropagation();
          const type = conBadge.dataset.ik ? 'ik' : (conBadge.dataset.tc ? 'tc' : null);
          const name = conBadge.dataset.ik || conBadge.dataset.tc;
          const constraint = type === 'ik' ? (S.iks || []).find(k => k.name === name) : (S.tcs || []).find(t => t.name === name);
          if (constraint) {
            startInlineRename(conBadge, conBadge, constraint.name, nv => renameConstraint(type, constraint, nv));
          }
          return;
        }
        if (ev.target.closest(".tw") || ev.target.closest(".ti-btn")) return;
        ev.stopPropagation();
        const lbl = r.querySelector(".ti-label");
        startInlineRename(r, lbl, b.name, nv => renameBone(b, nv));
      };
      el.appendChild(r);

      if (!isCol) {
        
        boneSlots.forEach(sl => renderSlot(sl, d + 1));

        childBones.forEach(c => walk(c, d + 1));
      }
    })(S.bones[0], 0);
  }

  el.onclick = ev => {
    if (ev.target === el) {
      if (typeof selectOnly === 'function') selectOnly(null);
      S.selSlot = null;
      S.selAttachment = null;
      if (S.mselSlots) S.mselSlots.clear();
      S.selImage = null;
      if (S.mselImages) S.mselImages.clear();
      refreshUI();
    }
  };
}

