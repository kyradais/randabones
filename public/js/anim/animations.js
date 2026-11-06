const uniqAnim = base => { let n = base, i = 1; while (S.anims[n]) n = base + (++i); return n; };
function askName(msg, dflt) { const n = (prompt(msg, dflt) || '').trim(); if (!n) return null; if (RESERVED.test(n)) { toast('Reserved name'); return null; } if (S.anims[n]) { toast('An animation named "' + n + '" already exists'); return null; } return n; }
function useAnim(n) { if (!S.anims[n]) return; if (S.play) togglePlay(); S.anim = n; S.dur = S.anims[n].duration; S.ksel = new Set(); S.t = clamp(S.t, 0, S.dur); syncTimeInputs(); setTime(S.t); refreshUI(); commit(); }
function newAnim() { const n = askName('New animation name:', uniqAnim('animation')); if (!n) return; S.anims[n] = { duration: 60, loop: true, tracks: {} }; useAnim(n); }
function dupAnim() { const n = askName('Duplicate "' + S.anim + '" as:', uniqAnim(S.anim + '_copy')); if (!n) return; S.anims[n] = JSON.parse(JSON.stringify(curAnim())); useAnim(n); }
function renAnim() {
  const n = askName('Rename "' + S.anim + '" to:', S.anim); if (!n) return;
  const o = {}; for (const [k, v] of Object.entries(S.anims)) o[k === S.anim ? n : k] = v; S.anims = o; S.anim = n; refreshUI(); commit();
}
function delAnim() {
  if (Object.keys(S.anims).length < 2) return toast('At least one animation is required');
  if (!confirm('Delete animation "' + S.anim + '"?')) return; const rest = Object.keys(S.anims).filter(k => k !== S.anim); delete S.anims[S.anim]; useAnim(rest[0]);
}
function toggleAuto() { S.autoKey = !S.autoKey; drawAnims(); toast('Auto key ' + (S.autoKey ? 'on' : 'off')); }
function toggleLoop() { const a = curAnim(); a.loop = !a.loop; drawAnims(); commit(); }
function drawAnims() {
  const uls = [$('#animlist'), $('#d-animlist')].filter(Boolean);
  uls.forEach(ul => {
    ul.innerHTML = '';
    for (const [n, a] of Object.entries(S.anims)) {
      const li = document.createElement('li');
      li.dataset.anim = n;
      if (n === S.anim) li.className = 'on';
      li.innerHTML = `<span>${esc(n)}</span><em>${a.duration} f · ${(a.duration / S.fps).toFixed(2)} s</em>`;
      li.onclick = () => n !== S.anim && useAnim(n);
      ul.appendChild(li);
    }
  });
  const sel = $('#animsel'); sel.innerHTML = ''; for (const n of Object.keys(S.anims)) { const o = document.createElement('option'); o.textContent = n; sel.appendChild(o); } sel.value = S.anim;
  const a = curAnim(); $('#tloop').classList.toggle('on', !!(a && a.loop)); $('#tauto').classList.toggle('on', S.autoKey);
}
if ($('#anew')) $('#anew').onclick = newAnim;
if ($('#adup')) $('#adup').onclick = dupAnim;
if ($('#aren')) $('#aren').onclick = renAnim;
if ($('#adel')) $('#adel').onclick = delAnim;
if ($('#d-anew')) $('#d-anew').onclick = newAnim;
if ($('#d-adup')) $('#d-adup').onclick = dupAnim;
if ($('#d-aren')) $('#d-aren').onclick = renAnim;
if ($('#d-adel')) $('#d-adel').onclick = delAnim;
$('#animsel').onchange = e => useAnim(e.target.value);
$('#tloop').onclick = toggleLoop;
$('#tauto').onclick = toggleAuto;
$('#clin').onclick = () => setCurve('linear');
$('#cstep').onclick = () => setCurve('stepped');
$('#cbez').onclick = () => setCurve([0.25, 0, 0.75, 1]);
$('#cpre').onchange = e => { const v = e.target.value; e.target.value = ''; if (v) setCurve(v.split(',').map(Number)); };

