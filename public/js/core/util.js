const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 1900); }
const todo = n => toast(n + ' — not implemented yet (see CHECKLIST.md)');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const uniqName = (list, base) => { let n = base, i = 1; while (list.includes(n)) n = base + (++i); return n; };
function askText(msg, dflt, taken) { const n = (prompt(msg, dflt) || '').trim(); if (!n) return null; if (RESERVED.test(n) || n.length > 60) { toast('Invalid name'); return null; } if (taken.includes(n)) { toast('"' + n + '" already exists'); return null; } return n; }

function scrubInput(inp, handleEl, step = null) {
  const handle = handleEl || inp;
  handle.classList.add('scrubbable');
  let st = null;
  handle.addEventListener('pointerdown', e => {
    if (e.button !== 0 || inp.disabled) return;
    const v0 = parseFloat(inp.value);
    if (isNaN(v0)) return;
    const stp = step != null ? step : (parseFloat(inp.step) || 1);
    st = { x0: e.clientX, v0, step: stp, moved: false, id: e.pointerId };
    if (handle.setPointerCapture) try { handle.setPointerCapture(e.pointerId); } catch (_) {}
    document.body.classList.add('scrubbing');
  });
  handle.addEventListener('pointermove', e => {
    if (!st || st.id !== e.pointerId) return;
    const dx = e.clientX - st.x0;
    if (!st.moved && Math.abs(dx) < 3) return;
    st.moved = true;
    const scale = e.shiftKey ? 0.1 : (e.ctrlKey || e.metaKey ? 10 : 1);
    let val = st.v0 + dx * st.step * scale;
    const min = inp.min !== '' ? parseFloat(inp.min) : -Infinity;
    const max = inp.max !== '' ? parseFloat(inp.max) : Infinity;
    val = Math.max(min, Math.min(max, val));
    const dec = st.step < 0.01 ? 4 : st.step < 0.1 ? 3 : st.step < 1 ? 2 : 1;
    inp.value = +val.toFixed(dec);
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const end = e => {
    if (!st || (e && st.id !== e.pointerId)) return;
    document.body.classList.remove('scrubbing');
    const wasMoved = st.moved;
    st = null;
    if (wasMoved) inp.dispatchEvent(new Event('change', { bubbles: true }));
  };
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', end);
}

