function _crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let j = 0; j < 8; j++) c = (c >>> 1) ^ (c & 1 ? 0xEDB88320 : 0);
  }
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function _u16(v) { return [v & 0xFF, (v >>> 8) & 0xFF]; }
function _u32(v) { return [v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, (v >>> 24) & 0xFF]; }
function _r16(d, o) { return d[o] | (d[o + 1] << 8); }
function _r32(d, o) { return (d[o] | (d[o + 1] << 8) | (d[o + 2] << 16) | (d[o + 3] << 24)) >>> 0; }

function writeZip(entries) {
  const enc = new TextEncoder(), parts = [], cdir = [];
  let offset = 0;
  for (const e of entries) {
    const name = enc.encode(e.name), data = e.data instanceof Uint8Array ? e.data : new Uint8Array(e.data);
    const crc = _crc32(data), size = data.length, nlen = name.length;
    
    const lh = new Uint8Array([
      0x50, 0x4B, 0x03, 0x04, 
      0x0A, 0x00,             
      0x00, 0x00,             
      0x00, 0x00,             
      0x00, 0x00,             
      0x00, 0x00,             
      ..._u32(crc),
      ..._u32(size),          
      ..._u32(size),          
      ..._u16(nlen),
      0x00, 0x00              
    ]);
    parts.push(lh, name, data);
    
    const cd = new Uint8Array([
      0x50, 0x4B, 0x01, 0x02,
      0x14, 0x00,             
      0x0A, 0x00,             
      0x00, 0x00,             
      0x00, 0x00,             
      0x00, 0x00, 0x00, 0x00, 
      ..._u32(crc),
      ..._u32(size),
      ..._u32(size),
      ..._u16(nlen),
      0x00, 0x00,             
      0x00, 0x00,             
      0x00, 0x00,             
      0x00, 0x00,             
      0x00, 0x00, 0x00, 0x00, 
      ..._u32(offset)
    ]);
    cdir.push(cd, name);
    offset += 30 + nlen + size;
  }
  const cdirStart = offset;
  let cdirSize = 0; for (const c of cdir) cdirSize += c.length;
  
  const eocd = new Uint8Array([
    0x50, 0x4B, 0x05, 0x06,
    0x00, 0x00,             
    0x00, 0x00,             
    ..._u16(entries.length),
    ..._u16(entries.length),
    ..._u32(cdirSize),
    ..._u32(cdirStart),
    0x00, 0x00              
  ]);
  return new Blob([...parts, ...cdir, eocd], { type: 'application/zip' });
}

function readZip(ab) {
  const d = new Uint8Array(ab), len = d.length;
  
  let eocdOff = -1;
  for (let i = len - 22; i >= 0 && i >= len - 65557; i--) {
    if (d[i] === 0x50 && d[i + 1] === 0x4B && d[i + 2] === 0x05 && d[i + 3] === 0x06) { eocdOff = i; break; }
  }
  if (eocdOff < 0) throw new Error('Not a valid ZIP file');
  const count = _r16(d, eocdOff + 10), cdOff = _r32(d, eocdOff + 16);
  const entries = []; let p = cdOff;
  for (let i = 0; i < count; i++) {
    if (_r32(d, p) !== 0x02014B50) throw new Error('Bad central directory entry');
    const nlen = _r16(d, p + 28), elen = _r16(d, p + 30), clen = _r16(d, p + 32);
    const localOff = _r32(d, p + 42);
    const name = new TextDecoder().decode(d.subarray(p + 46, p + 46 + nlen));
    
    const lnlen = _r16(d, localOff + 26), lelen = _r16(d, localOff + 28);
    const dataOff = localOff + 30 + lnlen + lelen, size = _r32(d, localOff + 22);
    entries.push({ name, data: d.slice(dataOff, dataOff + size) });
    p += 46 + nlen + elen + clen;
  }
  return entries;
}

