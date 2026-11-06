const snapP = () => Math.max(1, +$('#snapp').value || 10), snapA = () => Math.max(1, +$('#snapa').value || 15);
const sp = v => S.snap ? Math.round(v / snapP()) * snapP() : v, rr = v => S.snap ? Math.round(v * 1000) / 1000 : r1(v);
function toggleSnap() { S.snap = !S.snap; $('#snap').classList.toggle('on', S.snap); draw(); toast('Snap ' + (S.snap ? 'on — ' + snapP() + ' units / ' + snapA() + '°' : 'off')); }
$('#snap').onclick = toggleSnap;
const pInp = $('#snapp'), aInp = $('#snapa');
if (pInp) { scrubInput(pInp, pInp, 5); pInp.addEventListener('input', () => { if (S.show.grid) draw(); }); }
if (aInp) scrubInput(aInp, aInp, 5);

