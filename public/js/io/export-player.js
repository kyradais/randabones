async function exportPlayer() {
  let rt; try { const r = await fetch('runtime/randabones-runtime.js'); if (!r.ok) throw 0; rt = await r.text(); } catch { return toast('Could not load runtime/randabones-runtime.js — run the editor through its Node server'); }
  const base = (S.fname || 'skeleton').replace(/\.json$/i, ''), data = JSON.stringify(toData(true)).replace(/</g, '\\u003c');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(base)}</title>
<style>html,body{margin:0;height:100%;background:#1a1c20;color:#d9dce1;font:13px system-ui,sans-serif}canvas{display:block;width:100%;height:100%}#ui{position:fixed;left:10px;top:10px;display:flex;gap:6px}#log{position:fixed;left:10px;bottom:8px;margin:0;color:#c9b3f0;font:12px ui-monospace,Menlo,Consolas,monospace}select,button{background:#2d3137;color:inherit;border:1px solid #3d434b;border-radius:4px;padding:4px 8px}</style></head>
<body><canvas id="c"></canvas><div id="ui"><select id="a"></select><select id="s" hidden></select><button id="p">Pause</button></div><pre id="log"></pre>
<script>${rt}</script>
<script>
var DATA = ${data};
var player = Randabones.Player(document.getElementById('c'), DATA);
var sel = document.getElementById('a');
player.animations().forEach(function (n) { var o = document.createElement('option'); o.textContent = n; sel.appendChild(o); });
sel.value = player.skeleton.animation; sel.onchange = function () { player.play(sel.value); };
var ss = document.getElementById('s'); player.skins().forEach(function (n) { var o = document.createElement('option'); o.textContent = n; ss.appendChild(o); });
ss.hidden = ss.options.length < 2; ss.value = player.skeleton.skin; ss.onchange = function () { player.setSkin(ss.value); };
var L = [], logEl = document.getElementById('log'); player.skeleton.onEvent = function (e) { L.unshift(e.name + ' (' + e.int + ', ' + e.float + (e.string ? ', "' + e.string + '"' : '') + ')'); L.length = Math.min(L.length, 4); logEl.textContent = 'events: ' + L.join(' | '); };
document.getElementById('p').onclick = function () { player.paused = !player.paused; this.textContent = player.paused ? 'Play' : 'Pause'; };
</script></body></html>`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = base + '.player.html'; a.click(); URL.revokeObjectURL(a.href); toast(base + '.player.html downloaded');
}

