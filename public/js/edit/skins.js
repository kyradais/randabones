function setSkin(n) { if (!S.skins.includes(n)) return; S.skin = n; S.activeSkins = [n]; refreshUI(); commit(); }
function setSkins(names) {
  if (!Array.isArray(names)) return;
  const valid = names.filter(n => S.skins.includes(n));
  if (!valid.length) return;
  S.activeSkins = valid.slice();
  S.skin = valid[valid.length - 1];
  refreshUI(); commit();
}
function combineSkins(newName, skinNames) {
  if (!needSetup('combine skins')) return false;
  newName = (newName || '').trim();
  if (!newName) {
    newName = askText('Combine into new skin:', uniqName(S.skins, 'combined'), S.skins);
    if (!newName) return false;
  }
  newName = newName.trim();
  if (S.skins.includes(newName)) { toast('Skin "' + newName + '" already exists'); return false; }
  if (!skinNames || !skinNames.length) {
    const others = S.skins.filter(s => s !== 'default');
    const ans = askText('Skins to combine (comma-separated, in order):', others.slice(0, 2).join(', '));
    if (!ans) return false;
    skinNames = ans.split(',').map(s => s.trim()).filter(Boolean);
  }
  const valid = skinNames.filter(s => S.skins.includes(s));
  if (!valid.length) { toast('No valid skins specified'); return false; }
  for (const sl of S.slots) {
    const combinedAtts = {};
    for (const sn of valid) {
      if (sn === 'default') {
        if (sl.attachments && Object.keys(sl.attachments).length) {
          for (const [k, v] of Object.entries(sl.attachments)) combinedAtts[k] = { ...v };
        } else if (sl.att) combinedAtts[sl.att.name || sl.att.image || 'default'] = { ...sl.att };
      } else if (sl.skinAtts && sl.skinAtts[sn]) {
        const sk = sl.skinAtts[sn];
        if (sk.attachments && Object.keys(sk.attachments).length) {
          for (const [k, v] of Object.entries(sk.attachments)) combinedAtts[k] = { ...v };
        } else if (sk.image) combinedAtts[sk.name || sl.activeAttachment || (sl.att && sl.att.name) || 'default'] = { ...sk };
      }
    }
    if (Object.keys(combinedAtts).length) {
      const first = (sl.activeAttachment && combinedAtts[sl.activeAttachment]) || Object.values(combinedAtts)[0];
      sl.skinAtts = sl.skinAtts || {};
      sl.skinAtts[newName] = { ...first, attachments: combinedAtts };
    }
  }
  S.skins.push(newName);
  S.skin = newName;
  S.activeSkins = [newName];
  refreshUI(); commit();
  toast('Combined skin "' + newName + '" created from: ' + valid.join(', '));
  return true;
}
function newSkin() { if (!needSetup('create skins')) return; const n = askText('New skin name:', uniqName(S.skins, 'skin'), S.skins); if (!n) return; S.skins.push(n); S.skin = n; S.activeSkins = [n]; refreshUI(); commit(); toast('Skin "' + n + '" created — it shows the default skin until you override images'); }
function dupSkin() { 
  if (!needSetup('duplicate skins')) return; const n = askText('Duplicate "' + S.skin + '" as:', uniqName(S.skins, S.skin + '_copy'), S.skins); if (!n) return;
  for (const sl of S.slots) {
    if (S.skin === 'default') {
      const atts = {};
      if (sl.attachments && Object.keys(sl.attachments).length) {
        for (const [k, v] of Object.entries(sl.attachments)) atts[k] = { ...v };
        const first = sl.activeAttachment && atts[sl.activeAttachment] ? atts[sl.activeAttachment] : Object.values(atts)[0];
        sl.skinAtts = sl.skinAtts || {};
        sl.skinAtts[n] = { ...first, attachments: atts };
      } else if (sl.att) {
        sl.skinAtts = sl.skinAtts || {};
        sl.skinAtts[n] = { ...sl.att, attachments: { [sl.att.name || sl.att.image]: { ...sl.att } } };
      }
    } else if (sl.skinAtts && sl.skinAtts[S.skin]) {
      const src = sl.skinAtts[S.skin], copy = { ...src };
      if (src.attachments) {
        copy.attachments = {};
        for (const [k, v] of Object.entries(src.attachments)) copy.attachments[k] = { ...v };
      }
      sl.skinAtts = sl.skinAtts || {};
      sl.skinAtts[n] = copy;
    }
  }
  S.skins.push(n); S.skin = n; S.activeSkins = [n]; refreshUI(); commit();
}
function renSkin() {
  if (S.skin === 'default') return toast('The default skin cannot be renamed'); if (!needSetup('rename skins')) return; const n = askText('Rename "' + S.skin + '" to:', S.skin, S.skins); if (!n) return;
  for (const sl of S.slots) if (sl.skinAtts && sl.skinAtts[S.skin]) { sl.skinAtts[n] = sl.skinAtts[S.skin]; delete sl.skinAtts[S.skin]; }
  S.skins[S.skins.indexOf(S.skin)] = n; S.skin = n; S.activeSkins = [n]; refreshUI(); commit();
}
function delSkin() {
  if (S.skin === 'default') return toast('The default skin cannot be deleted'); if (!needSetup('delete skins') || !confirm('Delete skin "' + S.skin + '"?')) return;
  for (const sl of S.slots) if (sl.skinAtts) delete sl.skinAtts[S.skin]; S.skins = S.skins.filter(x => x !== S.skin); S.skin = 'default'; S.activeSkins = ['default']; refreshUI(); commit();
}
function drawSkins() {
  const uls = [$('#skinlist'), $('#d-skinlist')].filter(Boolean);
  uls.forEach(ul => {
    ul.innerHTML = '';
    for (const n of S.skins) {
      const cnt = n === 'default'
        ? S.slots.reduce((sum, s) => sum + (s.attachments && Object.keys(s.attachments).length ? Object.keys(s.attachments).length : (s.att ? 1 : 0)), 0)
        : S.slots.reduce((sum, s) => {
            const sk = s.skinAtts && s.skinAtts[n];
            if (!sk) return sum;
            if (sk.attachments && Object.keys(sk.attachments).length) return sum + Object.keys(sk.attachments).length;
            return sum + (sk.image ? 1 : 0);
          }, 0);
      const li = document.createElement('li'); li.dataset.skin = n; if (n === S.skin) li.className = 'on';
      li.innerHTML = `<span>${esc(n)}</span><em>${cnt} attachment${cnt === 1 ? '' : 's'}</em>`;
      li.onclick = () => n !== S.skin && setSkin(n); ul.appendChild(li);
    }
  });
  const sel = $('#skinsel'); sel.innerHTML = ''; for (const n of S.skins) { const o = document.createElement('option'); o.textContent = n; sel.appendChild(o); } sel.value = S.skin;
}
if ($('#snew')) $('#snew').onclick = newSkin;
if ($('#sdup')) $('#sdup').onclick = dupSkin;
if ($('#scomb')) $('#scomb').onclick = () => combineSkins();
if ($('#sren')) $('#sren').onclick = renSkin;
if ($('#sdel')) $('#sdel').onclick = delSkin;
if ($('#d-snew')) $('#d-snew').onclick = newSkin;
if ($('#d-sdup')) $('#d-sdup').onclick = dupSkin;
if ($('#d-scomb')) $('#d-scomb').onclick = () => combineSkins();
if ($('#d-sren')) $('#d-sren').onclick = renSkin;
if ($('#d-sdel')) $('#d-sdel').onclick = delSkin;
$('#skinsel').onchange = e => setSkin(e.target.value);

