const evKeys = ev => { const tr = curAnim().tracks['ev:' + ev.name]; return tr && tr.ev ? tr.ev : []; };
function selEventKey() { 
  if (S.ksel.size !== 1) return null; const k = [...S.ksel][0];
  for (const [bn, tr] of Object.entries(curAnim().tracks)) if (bn.startsWith('ev:') && tr.ev && tr.ev.includes(k)) return { ev: S.events.find(e => 'ev:' + e.name === bn), key: k };
  return null;
}
function newEvent() { if (!needSetup('create events')) return; const n = askText('New event name:', uniqName(S.events.map(e => e.name), 'event'), S.events.map(e => e.name)); if (!n) return; const e = { name: n, int: 0, float: 0, string: '' }; S.events.push(e); S.selEvent = e; setRTab('events'); refreshUI(); commit(); }
function renEvent() {
  const e = S.selEvent; if (!e) return toast('Select an event first'); if (!needSetup('rename events')) return; const n = askText('Rename "' + e.name + '" to:', e.name, S.events.map(x => x.name)); if (!n) return;
  for (const a of Object.values(S.anims)) if (a.tracks['ev:' + e.name]) { a.tracks['ev:' + n] = a.tracks['ev:' + e.name]; delete a.tracks['ev:' + e.name]; } e.name = n; refreshUI(); commit();
}
function delEvent() {
  const e = S.selEvent; if (!e) return toast('Select an event first'); if (!needSetup('delete events') || !confirm('Delete event "' + e.name + '" and its keys?')) return;
  S.events = S.events.filter(x => x !== e); for (const a of Object.values(S.anims)) delete a.tracks['ev:' + e.name]; S.selEvent = null; refreshUI(); commit();
}
function toggleEventKey() {
  const e = S.selEvent; if (!e) return toast('Select an event first'); if (!needAnimate()) return; const a = curAnim(), f = Math.round(S.t), tr = a.tracks['ev:' + e.name] || (a.tracks['ev:' + e.name] = {}), arr = tr.ev || (tr.ev = []);
  if (arr.some(k => k.t === f)) tr.ev = arr.filter(k => k.t !== f); else { arr.push({ t: f, curve: 'linear' }); arr.sort((p, q) => p.t - q.t); } afterKeyEdit();
}

function fireEvents(prev, now, wrapped) {
  const out = [], a = curAnim();
  for (const [bn, tr] of Object.entries(a.tracks)) { if (!bn.startsWith('ev:') || !tr.ev) continue; const def = S.events.find(e => 'ev:' + e.name === bn); if (!def) continue;
    for (const k of tr.ev) if (wrapped ? (k.t > prev || k.t <= now) : (k.t > prev && k.t <= now)) out.push({ name: def.name, time: k.t, int: k.int !== undefined ? k.int : def.int, float: k.float !== undefined ? k.float : def.float, string: k.string !== undefined ? k.string : def.string }); }
  out.sort((p, q) => (wrapped ? (p.time > prev ? 0 : 1) - (q.time > prev ? 0 : 1) : 0) || p.time - q.time || (p.name < q.name ? -1 : p.name > q.name ? 1 : 0));
  out.forEach(ev => S.evlog.unshift('f' + ev.time + ' · ' + ev.name + ' (int ' + ev.int + ', float ' + ev.float + (ev.string ? ', "' + ev.string + '"' : '') + ')')); S.evlog.length = Math.min(S.evlog.length, 40);
  if (out.length) drawEventLog(); return out;
}
function drawEventLog() { const ul = $('#evlog'); if (!ul) return; ul.innerHTML = S.evlog.map(l => `<li>${esc(l)}</li>`).join(''); }
function drawEvents() {
  const uls = [$('#evlist'), $('#d-evlist')].filter(Boolean);
  uls.forEach(ul => {
    ul.innerHTML = '';
    for (const e of S.events) {
      const li = document.createElement('li');
      li.dataset.event = e.name;
      if (e === S.selEvent) li.className = 'on';
      li.innerHTML = `<span>${esc(e.name)}</span><em>${e.int}, ${e.float}${e.string ? ', "' + esc(e.string) + '"' : ''}</em>`;
      li.onclick = () => { S.selEvent = e; S.selImage = null; if (S.mselImages) S.mselImages.clear(); refreshUI(); };
      ul.appendChild(li);
    }
  });
  const e1 = $('#evempty'), e2 = $('#d-evempty');
  if (e1) e1.hidden = S.events.length > 0;
  if (e2) e2.hidden = S.events.length > 0;
  const e = S.selEvent, form = $('#evform');
  if (form) {
    form.hidden = !e;
    if (e) { const set = (id, v) => { const i = $(id); if (document.activeElement !== i) i.value = v; i.disabled = S.mode === 'animate'; }; set('#evint', e.int); set('#evfloat', e.float); set('#evstr', e.string); }
  }
  const sk = selEventKey(), kf = $('#evkeyform');
  if (kf) {
    kf.hidden = !sk;
    if (sk) { const set = (id, v, d) => { const i = $(id); if (document.activeElement !== i) i.value = v === undefined ? '' : v; i.placeholder = 'default: ' + d; }; set('#evkint', sk.key.int, sk.ev.int); set('#evkfloat', sk.key.float, sk.ev.float); set('#evkstr', sk.key.string, sk.ev.string); $('#evkname').textContent = sk.ev.name + ' @ frame ' + sk.key.t; }
  }
  const has = e && evKeys(e).some(k => k.t === Math.round(S.t));
  if ($('#evkey')) $('#evkey').classList.toggle('on', !!has);
}
$('#evnew').onclick = newEvent;
$('#evren').onclick = renEvent;
$('#evdel').onclick = delEvent;
if ($('#d-evnew')) $('#d-evnew').onclick = newEvent;
if ($('#d-evren')) $('#d-evren').onclick = renEvent;
if ($('#d-evdel')) $('#d-evdel').onclick = delEvent;
$('#evkey').onclick = toggleEventKey;
$('#evclr').onclick = () => { S.evlog = []; drawEventLog(); };
[['#evint', 'int', v => Math.round(parseFloat(v)) || 0], ['#evfloat', 'float', v => parseFloat(v) || 0], ['#evstr', 'string', v => v.slice(0, 200)]].forEach(([id, f, cv]) => {
  $(id).addEventListener('input', e => { if (S.selEvent && S.mode !== 'animate') { S.selEvent[f] = cv(e.target.value); } }); $(id).addEventListener('change', () => { drawEvents(); commit(); });
});
[['#evkint', 'int', v => Math.round(parseFloat(v))], ['#evkfloat', 'float', v => parseFloat(v)], ['#evkstr', 'string', v => v.slice(0, 200)]].forEach(([id, f, cv]) => {
  $(id).addEventListener('input', e => { const sk = selEventKey(); if (!sk || S.mode !== 'animate') return; const v = e.target.value; if (v === '') delete sk.key[f]; else { const x = cv(v); if (x === undefined || (typeof x === 'number' && isNaN(x))) return; sk.key[f] = x; } });
  $(id).addEventListener('change', () => { drawEvents(); commit(); });
});

