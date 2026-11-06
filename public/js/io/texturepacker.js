function packAndExport() {
  const imgNames = Object.keys(S.images || {});
  if (!imgNames.length) return toast('No images to pack');

  const items = [];
  for (const name of imgNames) {
    const id = S.images[name];
    const st = IMGSTORE[id];
    if (!st || !st.w || !st.h || !st.el) continue;
    items.push({ name, w: st.w, h: st.h, el: st.el });
  }

  if (!items.length) return toast('Images not loaded yet');

  items.sort((a, b) => b.h - a.h);
  const pad = 2;
  const maxWidth = 2048;
  let curX = pad, curY = pad, rowH = 0;
  const packed = [];

  for (const it of items) {
    if (curX + it.w + pad > maxWidth) {
      curX = pad;
      curY += rowH + pad;
      rowH = 0;
    }
    packed.push({
      name: it.name,
      x: curX,
      y: curY,
      width: it.w,
      height: it.h,
      el: it.el
    });
    curX += it.w + pad;
    if (it.h > rowH) rowH = it.h;
  }

  const sheetW = Math.min(maxWidth, Math.max(...packed.map(p => p.x + p.width + pad), 64));
  const sheetH = Math.max(...packed.map(p => p.y + p.height + pad), 64);

  const canvas = document.createElement('canvas');
  canvas.width = sheetW;
  canvas.height = sheetH;
  const ctx = canvas.getContext('2d');

  for (const p of packed) {
    ctx.drawImage(p.el, p.x, p.y, p.width, p.height);
  }

  const base = (S.fname || 'skeleton').replace(/\.(rbones|json)$/i, '');
  const texPngName = `${base}_tex.png`;
  const texJsonName = `${base}_tex.json`;

  const texData = {
    width: sheetW,
    height: sheetH,
    name: base,
    imagePath: texPngName,
    SubTexture: packed.map(p => ({
      name: p.name,
      x: p.x,
      y: p.y,
      width: p.width,
      height: p.height
    }))
  };

  const a1 = document.createElement('a');
  a1.href = URL.createObjectURL(new Blob([JSON.stringify(texData, null, 2)], { type: 'application/json' }));
  a1.download = texJsonName;
  a1.click();
  URL.revokeObjectURL(a1.href);

  canvas.toBlob(blob => {
    if (!blob) return;
    const a2 = document.createElement('a');
    a2.href = URL.createObjectURL(blob);
    a2.download = texPngName;
    a2.click();
    URL.revokeObjectURL(a2.href);
    toast(`Exported ${texJsonName} and ${texPngName}`);
  }, 'image/png');
}

