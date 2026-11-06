(function (root) {
  'use strict';
  var rad = function (d) { return d * Math.PI / 180; }, deg = function (r) { return r * 180 / Math.PI; };
  var cd = function (d) { return Math.cos(rad(d)); }, sd = function (d) { return Math.sin(rad(d)); };
  var num = function (v, d) { return typeof v === 'number' && isFinite(v) ? v : d; };
  var POSE = ['x', 'y', 'rotation', 'scaleX', 'scaleY', 'shearX', 'shearY'], CHAN = ['rotate', 'translate', 'scale', 'shear'];
  var REST = { rotate: { v: 0 }, translate: { x: 0, y: 0 }, scale: { x: 1, y: 1 }, shear: { x: 0, y: 0 } };
  var BLEND_TO_GCO = { normal: 'source-over', additive: 'lighter', multiply: 'multiply', screen: 'screen' };
  var tintCv = null, tintG = null;

  function bez(c, f) {
    if (f <= 0) return 0; if (f >= 1) return 1;
    var lo = 0, hi = 1, u = f, x1 = c[0], y1 = c[1], x2 = c[2], y2 = c[3];
    for (var i = 0; i < 40; i++) { var m = 1 - u, x = 3 * m * m * u * x1 + 3 * m * u * u * x2 + u * u * u; if (Math.abs(x - f) < 1e-8) break; if (x < f) lo = u; else hi = u; u = (lo + hi) / 2; }
    var n = 1 - u; return 3 * n * n * u * y1 + 3 * n * u * u * y2 + u * u * u;
  }
  var validCurve = function (c) { return Array.isArray(c) && c.length === 4 && c.every(function (v) { return typeof v === 'number' && isFinite(v); }); };
  
  function samp(keys, t, rest) {
    if (!keys || !keys.length || t < keys[0].t) return rest;
    var i = keys.length - 1; while (keys[i].t > t) i--;
    var k = keys[i], n = keys[i + 1];
    if (!n || k.curve === 'stepped') return k;
    var f = (t - k.t) / (n.t - k.t); if (Array.isArray(k.curve)) f = bez(k.curve, f);
    return 'v' in rest ? { v: k.v + (n.v - k.v) * f } : { x: k.x + (n.x - k.x) * f, y: k.y + (n.y - k.y) * f };
  }
  function poseAt(b, tracks, t) {
    var p = {}; POSE.forEach(function (k) { p[k] = b[k]; });
    var tr = tracks && tracks[b.name]; if (!tr) return p; var s;
    if (tr.rotate) p.rotation += samp(tr.rotate, t, REST.rotate).v;
    if (tr.translate) { s = samp(tr.translate, t, REST.translate); p.x += s.x; p.y += s.y; }
    if (tr.scale) { s = samp(tr.scale, t, REST.scale); p.scaleX *= s.x; p.scaleY *= s.y; }
    if (tr.shear) { s = samp(tr.shear, t, REST.shear); p.shearX += s.x; p.shearY += s.y; }
    return p;
  }
  
  function worldOf(b, p) {
    var u = b.ov ? Object.assign({}, b.cur, b.ov) : b.cur, rot = u.rotation, shx = u.shearX, shy = u.shearY, scx = u.scaleX, scy = u.scaleY;
    var loc = function (r) { return [cd(r + shx) * scx, cd(r + 90 + shy) * scy, sd(r + shx) * scx, sd(r + 90 + shy) * scy]; };
    var l, m;
    if (!p) { l = loc(rot); return { a: l[0], b: l[1], c: l[2], d: l[3], x: u.x, y: u.y }; }
    var x = p.a * u.x + p.b * u.y + p.x, y = p.c * u.x + p.d * u.y + p.y, ir = b.inheritRotation !== false, is = b.inheritScale !== false;
    if (ir && is) { l = loc(rot); m = { a: p.a * l[0] + p.b * l[2], b: p.a * l[1] + p.b * l[3], c: p.c * l[0] + p.d * l[2], d: p.c * l[1] + p.d * l[3] }; }
    else if (!ir && !is) { l = loc(rot); m = { a: l[0], b: l[1], c: l[2], d: l[3] }; }
    else if (ir) { 
      var za = p.a * cd(rot) + p.b * sd(rot), zc = p.c * cd(rot) + p.d * sd(rot), s = Math.hypot(za, zc);
      if (s > 1e-5) s = 1 / s; za *= s; zc *= s; s = Math.hypot(za, zc);
      var q = Math.PI / 2 + Math.atan2(zc, za), zb = Math.cos(q) * s, zd = Math.sin(q) * s; l = loc(0);
      m = { a: za * l[0] + zb * l[2], b: za * l[1] + zb * l[3], c: zc * l[0] + zd * l[2], d: zc * l[1] + zd * l[3] };
    } else { 
      var pa = p.a, pb = p.b, pc = p.c, pd = p.d, prx, s2 = pa * pa + pc * pc;
      if (s2 > 1e-4) { s2 = Math.abs(p.a * p.d - p.b * p.c) / s2; pb = -pc * s2; pd = pa * s2; prx = deg(Math.atan2(pc, pa)); }
      else { pa = 0; pc = 0; prx = 90 - deg(Math.atan2(pd, pb)); }
      var rx = rot + shx - prx, ry = rot + shy - prx + 90, la = cd(rx) * scx, lb = cd(ry) * scy, lc = sd(rx) * scx, ld = sd(ry) * scy;
      m = { a: pa * la + pb * lc, b: pa * lb + pb * ld, c: pc * la + pd * lc, d: pc * lb + pd * ld };
    }
    m.x = x; m.y = y; return m;
  }

  var wrap = function (a) { return ((a + 180) % 360 + 360) % 360 - 180; }, clampv = function (v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };
  function inv(p, dx, dy) { var det = p.a * p.d - p.b * p.c; return Math.abs(det) < 1e-9 ? [dx, dy] : [(p.d * dx - p.b * dy) / det, (-p.c * dx + p.a * dy) / det]; }
  
  function solveRot(b, theta) {
    var u = b.cur, p = b.parent && b.inheritRotation !== false ? b.parent.m : null, flip = u.scaleX < 0 ? 180 : 0;
    if (!p) return theta - u.shearX + flip; var l = inv(p, cd(theta), sd(theta)); return deg(Math.atan2(l[1], l[0])) - u.shearX + flip;
  }
  function sampIk(keys, t, base) {
    if (!keys || !keys.length || t < keys[0].t) return { mix: base.mix, bend: base.bend };
    var i = keys.length - 1; while (keys[i].t > t) i--; var k = keys[i], n = keys[i + 1];
    if (!n || k.curve === 'stepped') return { mix: k.mix, bend: k.bend };
    var f = (t - k.t) / (n.t - k.t); if (Array.isArray(k.curve)) f = bez(k.curve, f);
    return { mix: k.mix + (n.mix - k.mix) * f, bend: k.bend };
  }
  function sampTc(keys, t, base) {
    if (!keys || !keys.length || t < keys[0].t) {
      return {
        mixRotate: base.mixRotate, mixX: base.mixX, mixY: base.mixY,
        mixScaleX: base.mixScaleX, mixScaleY: base.mixScaleY, mixShearY: base.mixShearY
      };
    }
    var i = keys.length - 1; while (keys[i].t > t) i--; var k = keys[i], n = keys[i + 1];
    if (!n || k.curve === 'stepped') {
      return {
        mixRotate: k.mixRotate, mixX: k.mixX, mixY: k.mixY,
        mixScaleX: k.mixScaleX, mixScaleY: k.mixScaleY, mixShearY: k.mixShearY
      };
    }
    var f = (t - k.t) / (n.t - k.t); if (Array.isArray(k.curve)) f = bez(k.curve, f);
    var lerp = function (a, b) { return a + (b - a) * f; };
    return {
      mixRotate: lerp(k.mixRotate, n.mixRotate),
      mixX: lerp(k.mixX, n.mixX),
      mixY: lerp(k.mixY, n.mixY),
      mixScaleX: lerp(k.mixScaleX, n.mixScaleX),
      mixScaleY: lerp(k.mixScaleY, n.mixScaleY),
      mixShearY: lerp(k.mixShearY, n.mixShearY)
    };
  }
  function hexToRgba(hex) {
    var s = (hex || '').replace(/^#/, '');
    if (s.length === 6) s += 'ff';
    if (s.length !== 8) return [1, 1, 1, 1];
    return [parseInt(s.slice(0, 2), 16) / 255, parseInt(s.slice(2, 4), 16) / 255, parseInt(s.slice(4, 6), 16) / 255, parseInt(s.slice(6, 8), 16) / 255];
  }
  function rgbaToHex(c) {
    var h = function (x) { var v = Math.round(Math.max(0, Math.min(255, x * 255))).toString(16); return v.length === 1 ? '0' + v : v; };
    return '#' + h(c[0]) + h(c[1]) + h(c[2]) + h(c[3]);
  }
  function sampColor(keys, t, rest) {
    var def = typeof rest === 'string' ? (rest.length === 7 ? rest + 'ff' : rest) : '#ffffffff';
    if (!keys || !keys.length || t < keys[0].t) return def;
    var i = keys.length - 1; while (keys[i].t > t) i--;
    var k = keys[i], n = keys[i + 1];
    if (!n || k.curve === 'stepped') return k.color;
    var f = (t - k.t) / (n.t - k.t); if (Array.isArray(k.curve)) f = bez(k.curve, f);
    var c1 = hexToRgba(k.color), c2 = hexToRgba(n.color);
    return rgbaToHex([c1[0] + (c2[0] - c1[0]) * f, c1[1] + (c2[1] - c1[1]) * f, c1[2] + (c2[2] - c1[2]) * f, c1[3] + (c2[3] - c1[3]) * f]);
  }
  function sampDeform(keys, t, vertexCount) {
    var count = typeof vertexCount === 'number' && vertexCount > 0 ? vertexCount : 0;
    if (!keys || !keys.length) return count ? new Array(count).fill(0) : [];
    if (t < keys[0].t) {
      var first = keys[0];
      var out = count ? new Array(count).fill(0) : [];
      if (first.vertices && first.vertices.length) {
        var off = first.offset || 0;
        for (var j = 0; j < first.vertices.length; j++) {
          if (off + j < out.length) out[off + j] = 0;
        }
      }
      return out;
    }
    var i = keys.length - 1; while (keys[i].t > t) i--;
    var k = keys[i], n = keys[i + 1];
    var maxLen = Math.max(
      count,
      (k.offset || 0) + (k.vertices ? k.vertices.length : 0),
      n ? (n.offset || 0) + (n.vertices ? n.vertices.length : 0) : 0
    );
    var out = new Array(maxLen).fill(0);
    var kOff = k.offset || 0, kVerts = k.vertices || [];
    for (var j = 0; j < kVerts.length; j++) out[kOff + j] = kVerts[j];
    if (!n || k.curve === 'stepped') return out;
    var f = (t - k.t) / (n.t - k.t);
    if (Array.isArray(k.curve)) f = bez(k.curve, f);
    var nOff = n.offset || 0, nVerts = n.vertices || [];
    var nDense = new Array(maxLen).fill(0);
    for (var j = 0; j < nVerts.length; j++) nDense[nOff + j] = nVerts[j];
    for (var j = 0; j < maxLen; j++) {
      var v1 = out[j], v2 = nDense[j];
      out[j] = v1 + (v2 - v1) * f;
    }
    return out;
  }

  function Skeleton(data) {
    var self = this, sk = data.skeleton || {}; this.fps = Math.max(1, num(sk.fps, 30));
    var byName = {}, list = Array.isArray(data.bones) ? data.bones : [];
    list.forEach(function (o) {
      var b = { name: o.name, parentName: o.parent == null ? null : o.parent, parent: null, length: Math.max(0, num(o.length, 50)),
        inheritRotation: o.inheritRotation !== false, inheritScale: o.inheritScale !== false, cur: {}, m: null };
      var d = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, shearX: 0, shearY: 0 }; POSE.forEach(function (k) { b[k] = num(o[k], d[k]); });
      byName[b.name] = b;
    });
    this.bones = []; this.boneByName = byName;
    var visit = function (b) { if (b._v) return; b._v = 1; b.parent = b.parentName != null ? byName[b.parentName] || null : null; if (b.parent) visit(b.parent); self.bones.push(b); };
    list.forEach(function (o) { visit(byName[o.name]); });
    this.images = {};
    Object.keys(data.images || {}).forEach(function (n) { var im = data.images[n]; if (im && typeof im.src === 'string') self.images[n] = { src: im.src, width: num(im.width, 0), height: num(im.height, 0), el: null }; });
    var parseAtt = function (a, defName) {
      var type = (typeof a.type === 'string' && a.type) ? a.type : 'region';
      var base = {
        name: (typeof a.name === 'string' && a.name) ? a.name : defName,
        type: type,
        image: a.image,
        x: num(a.x, 0),
        y: num(a.y, 0),
        rotation: num(a.rotation, 0),
        scaleX: num(a.scaleX, 1),
        scaleY: num(a.scaleY, 1),
        alpha: num(a.alpha, 1)
      };
      if (type === 'mesh') {
        base.vertices = Array.isArray(a.vertices) ? a.vertices.map(function (v) { return num(v, 0); }) : [];
        base.uvs = Array.isArray(a.uvs) ? a.uvs.map(function (v) { return num(v, 0); }) : [];
        base.triangles = Array.isArray(a.triangles) ? a.triangles.map(function (v) { return Math.max(0, Math.floor(num(v, 0))); }) : [];
        base.hull = Math.max(0, Math.floor(num(a.hull, 0)));
        if (Array.isArray(a.edges)) base.edges = a.edges.map(function (v) { return Math.max(0, Math.floor(num(v, 0))); });
        if (Array.isArray(a.bones)) base.bones = a.bones.filter(function (b) { return typeof b === 'string' && b; });
        if (Array.isArray(a.weights)) base.weights = a.weights.map(function (w) { return num(w, 0); });
      }
      return base;
    };
    var blendModes = ['normal', 'additive', 'multiply', 'screen'];
    this.slots = (Array.isArray(data.slots) ? data.slots : []).map(function (o) {
      var color = typeof o.color === 'string' && /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(o.color) ? (o.color.length === 7 ? o.color + 'ff' : o.color) : '#ffffffff';
      var blendMode = typeof o.blendMode === 'string' && blendModes.indexOf(o.blendMode) !== -1 ? o.blendMode : 'normal';
      var attachments = {};
      if (o.attachments && typeof o.attachments === 'object') {
        var attEntries = Array.isArray(o.attachments)
          ? o.attachments.map(function (a) { return [a && (a.name || a.image), a]; })
          : Object.keys(o.attachments).map(function (k) { return [k, o.attachments[k]]; });
        attEntries.forEach(function (pair) {
          var an = pair[0], a = pair[1];
          if (a && typeof a === 'object' && an && self.images[a.image]) attachments[an] = parseAtt(a, an);
        });
      }
      var legA = (o.attachment || o.att) && typeof (o.attachment || o.att) === 'object' && self.images[(o.attachment || o.att).image] ? (o.attachment || o.att) : null;
      var activeAttachment = (typeof o.activeAttachment === 'string' && attachments[o.activeAttachment]) ? o.activeAttachment : null;
      if (legA) {
        var legName = legA.name || legA.image || 'default';
        if (!attachments[legName]) attachments[legName] = parseAtt(legA, legName);
        if (!activeAttachment && o.activeAttachment === undefined) activeAttachment = legName;
      }
      if (!activeAttachment && o.activeAttachment === undefined && Object.keys(attachments).length > 0) {
        activeAttachment = Object.keys(attachments)[0];
      }
      var att = (activeAttachment && attachments[activeAttachment]) || null;
      return { name: o.name, bone: byName[o.bone], visible: o.visible !== false, color: color, curColor: null, blendMode: blendMode, attachments: attachments, activeAttachment: activeAttachment, setupAttachment: activeAttachment, curAttachment: activeAttachment, att: att, skinAtts: {} };
    }).filter(function (s) { return s.bone; });
    this.skins = ['default']; this.skin = 'default'; this.activeSkins = ['default'];
    Object.keys(data.skins || {}).forEach(function (sn) {
      if (sn === 'default' || !data.skins[sn] || typeof data.skins[sn] !== 'object') return; self.skins.push(sn);
      Object.keys(data.skins[sn]).forEach(function (slName) {
        var a = data.skins[sn][slName], sl = self.slots.filter(function (x) { return x.name === slName; })[0];
        if (!sl || !a || typeof a !== 'object') return;
        var sAtts = {};
        if (a.attachments && typeof a.attachments === 'object') {
          Object.keys(a.attachments).forEach(function (ph) {
            if (a.attachments[ph] && self.images[a.attachments[ph].image]) sAtts[ph] = parseAtt(a.attachments[ph], ph);
          });
        }
        var flatAtt = self.images[a.image] ? parseAtt(a, a.name || a.image || 'default') : null;
        if (Object.keys(sAtts).length > 0) {
          var firstKey = (sl.activeAttachment && sAtts[sl.activeAttachment]) ? sl.activeAttachment : Object.keys(sAtts)[0];
          var main = Object.assign({}, sAtts[firstKey]);
          main.attachments = sAtts;
          sl.skinAtts[sn] = main;
        } else if (flatAtt) {
          flatAtt.attachments = {};
          flatAtt.attachments[flatAtt.name] = flatAtt;
          sl.skinAtts[sn] = flatAtt;
        }
      });
    });
    this.events = {};
    Object.keys(data.events || {}).forEach(function (en) { var o = data.events[en] || {}; self.events[en] = { int: Number.isInteger(o.int) ? o.int : 0, float: num(o.float, 0), string: typeof o.string === 'string' ? o.string : '' }; });
    this.iks = [];
    (Array.isArray(data.ik) ? data.ik : []).forEach(function (o) {
      var bs = (Array.isArray(o.bones) ? o.bones : []).map(function (n) { return byName[n]; }), tg = byName[o.target];
      if (!bs.length || bs.some(function (b) { return !b; }) || !tg) return;
      for (var i = 1; i < bs.length; i++) { if (bs[i].parent !== bs[i - 1]) return; }
      var mix = Math.min(1, Math.max(0, num(o.mix, 1))), bend = o.bendPositive === false ? -1 : 1, softness = Math.max(0, num(o.softness, 0));
      self.iks.push({ name: o.name, bones: bs, target: tg, mix: mix, bend: bend, stretch: o.stretch === true, compress: o.compress === true, uniform: o.uniform === true, softness: softness, cur: { mix: mix, bend: bend } });
    });
    this.tcs = [];
    (Array.isArray(data.transform) ? data.transform : (Array.isArray(data.tcs) ? data.tcs : [])).forEach(function (o) {
      var bs = (Array.isArray(o.bones) ? o.bones : []).map(function (n) { return byName[n]; }), tg = byName[o.target];
      if (!bs.length || bs.some(function (b) { return !b; }) || !tg) return;
      var mixRotate = Math.min(1, Math.max(0, num(o.mixRotate, 1)));
      var mixX = Math.min(1, Math.max(0, num(o.mixX, 1)));
      var mixY = Math.min(1, Math.max(0, num(o.mixY, mixX)));
      var mixScaleX = Math.min(1, Math.max(0, num(o.mixScaleX, 1)));
      var mixScaleY = Math.min(1, Math.max(0, num(o.mixScaleY, mixScaleX)));
      var mixShearY = Math.min(1, Math.max(0, num(o.mixShearY, 1)));
      var offsetRotation = num(o.offsetRotation, 0);
      var offsetX = num(o.offsetX, 0);
      var offsetY = num(o.offsetY, 0);
      var offsetScaleX = num(o.offsetScaleX, 0);
      var offsetScaleY = num(o.offsetScaleY, 0);
      var offsetShearY = num(o.offsetShearY, 0);
      self.tcs.push({
        name: o.name,
        bones: bs,
        target: tg,
        mixRotate: mixRotate, mixX: mixX, mixY: mixY, mixScaleX: mixScaleX, mixScaleY: mixScaleY, mixShearY: mixShearY,
        offsetRotation: offsetRotation, offsetX: offsetX, offsetY: offsetY, offsetScaleX: offsetScaleX, offsetScaleY: offsetScaleY, offsetShearY: offsetShearY,
        local: o.local === true,
        relative: o.relative === true,
        cur: { mixRotate: mixRotate, mixX: mixX, mixY: mixY, mixScaleX: mixScaleX, mixScaleY: mixScaleY, mixShearY: mixShearY }
      });
    });

    this.animations = {};
    Object.keys(data.animations || {}).forEach(function (n) {
      var a = data.animations[n], tracks = {}, ikTracks = {}, tcTracks = {};
      Object.keys(a.ik || {}).forEach(function (kn) {
        if (!Array.isArray(a.ik[kn])) return;
        ikTracks[kn] = a.ik[kn].map(function (q) { return { t: q.time, mix: Math.min(1, Math.max(0, num(q.mix, 1))), bend: q.bendPositive === false ? -1 : 1, curve: q.curve === 'stepped' ? 'stepped' : validCurve(q.curve) ? [Math.min(1, Math.max(0, q.curve[0])), q.curve[1], Math.min(1, Math.max(0, q.curve[2])), q.curve[3]] : 'linear' }; }).sort(function (p, q) { return p.t - q.t; });
      });
      Object.keys(a.transform || {}).forEach(function (tcn) {
        if (!Array.isArray(a.transform[tcn])) return;
        tcTracks[tcn] = a.transform[tcn].map(function (q) {
          return {
            t: q.time,
            mixRotate: Math.min(1, Math.max(0, num(q.mixRotate, 1))),
            mixX: Math.min(1, Math.max(0, num(q.mixX, 1))),
            mixY: Math.min(1, Math.max(0, num(q.mixY, 1))),
            mixScaleX: Math.min(1, Math.max(0, num(q.mixScaleX, 1))),
            mixScaleY: Math.min(1, Math.max(0, num(q.mixScaleY, 1))),
            mixShearY: Math.min(1, Math.max(0, num(q.mixShearY, 1))),
            curve: q.curve === 'stepped' ? 'stepped' : validCurve(q.curve) ? [Math.min(1, Math.max(0, q.curve[0])), q.curve[1], Math.min(1, Math.max(0, q.curve[2])), q.curve[3]] : 'linear'
          };
        }).sort(function (p, q) { return p.t - q.t; });
      });
      Object.keys(a.bones || {}).forEach(function (bn) {
        var out = tracks[bn] = {};
        CHAN.forEach(function (ch) {
          var arr = a.bones[bn][ch]; if (!Array.isArray(arr)) return;
          out[ch] = arr.map(function (k) { var o = { t: k.time, curve: k.curve === 'stepped' ? 'stepped' : validCurve(k.curve) ? [Math.min(1, Math.max(0, k.curve[0])), k.curve[1], Math.min(1, Math.max(0, k.curve[2])), k.curve[3]] : 'linear' }; if (ch === 'rotate') o.v = num(k.value, 0); else { o.x = num(k.x, ch === 'scale' ? 1 : 0); o.y = num(k.y, ch === 'scale' ? 1 : 0); } return o; }).sort(function (p, q) { return p.t - q.t; });
        });
      });
      var evs = (Array.isArray(a.events) ? a.events : []).filter(function (q) { return q && typeof q.time === 'number' && isFinite(q.time) && q.time >= 0 && self.events[q.name]; }).map(function (q) { var o = { t: q.time, name: q.name }; if (Number.isInteger(q.int)) o.int = q.int; if (typeof q.float === 'number' && isFinite(q.float)) o.float = q.float; if (typeof q.string === 'string') o.string = q.string; return o; }).sort(function (p, q) { return p.t - q.t || (p.name < q.name ? -1 : p.name > q.name ? 1 : 0); });
      var slotTracks = {};
      Object.keys(a.slots || {}).forEach(function (sn) {
        if (!a.slots[sn]) return;
        var sObj = {};
        if (Array.isArray(a.slots[sn].attachment)) {
          sObj.attachment = a.slots[sn].attachment.map(function (q) {
            return { t: q.time, name: q.name || null };
          }).sort(function (p, q) { return p.t - q.t; });
        }
        if (Array.isArray(a.slots[sn].color)) {
          sObj.color = a.slots[sn].color.map(function (q) {
            var col = typeof q.color === 'string' ? q.color.replace(/^#/, '') : 'ffffffff';
            if (col.length === 6) col += 'ff';
            if (col.length !== 8) col = 'ffffffff';
            return {
              t: q.time,
              color: '#' + col,
              curve: q.curve === 'stepped' ? 'stepped' : validCurve(q.curve) ? [Math.min(1, Math.max(0, q.curve[0])), q.curve[1], Math.min(1, Math.max(0, q.curve[2])), q.curve[3]] : 'linear'
            };
          }).sort(function (p, q) { return p.t - q.t; });
        }
        if (sObj.attachment || sObj.color) slotTracks[sn] = sObj;
      });
      var deformTracks = {};
      var defRaw = a.deform && typeof a.deform === 'object' ? a.deform : {};
      Object.keys(defRaw).forEach(function (skinName) {
        var sObj = defRaw[skinName];
        if (!sObj || typeof sObj !== 'object') return;
        Object.keys(sObj).forEach(function (slotName) {
          var mObj = sObj[slotName];
          if (!mObj || typeof mObj !== 'object') return;
          Object.keys(mObj).forEach(function (meshName) {
            var arr = mObj[meshName];
            if (!Array.isArray(arr)) return;
            var keyList = arr.map(function (q) {
              return {
                t: q.time,
                offset: (Number.isInteger(q.offset) && q.offset > 0) ? q.offset : 0,
                vertices: Array.isArray(q.vertices) ? q.vertices.map(function (v) { return (typeof v === 'number' && isFinite(v)) ? v : 0; }) : [],
                curve: q.curve === 'stepped' ? 'stepped' : validCurve(q.curve) ? [Math.min(1, Math.max(0, q.curve[0])), q.curve[1], Math.min(1, Math.max(0, q.curve[2])), q.curve[3]] : 'linear'
              };
            }).sort(function (p, q) { return p.t - q.t; });
            if (keyList.length) {
              if (!deformTracks[skinName]) deformTracks[skinName] = {};
              if (!deformTracks[skinName][slotName]) deformTracks[skinName][slotName] = {};
              deformTracks[skinName][slotName][meshName] = keyList;
            }
          });
        });
      });
      self.animations[n] = { duration: Math.max(1, num(a.duration, 60)), loop: a.loop !== false, tracks: tracks, ik: ikTracks, transform: tcTracks, slots: slotTracks, deform: deformTracks, events: evs };
    });
    this.animation = null; this.time = 0; this.last = -1; this.loop = true; this.onEvent = null; this.setupPose();
  }
  Skeleton.prototype.setupPose = function () { this.apply(null, 0); };
  Skeleton.prototype.apply = function (anim, t) {
    var tracks = anim ? anim.tracks : null, self = this;
    this.bones.forEach(function (b) { b.cur = poseAt(b, tracks, t); b.ov = null; });
    this.iks.forEach(function (k) { var q = anim && anim.ik[k.name] ? sampIk(anim.ik[k.name], t, k) : k; k.cur = { mix: q.mix, bend: q.bend }; });
    this.tcs.forEach(function (tc) {
      var q = anim && anim.transform && anim.transform[tc.name] ? sampTc(anim.transform[tc.name], t, tc) : tc;
      tc.cur = {
        mixRotate: q.mixRotate, mixX: q.mixX, mixY: q.mixY,
        mixScaleX: q.mixScaleX, mixScaleY: q.mixScaleY, mixShearY: q.mixShearY
      };
    });
    this.slots.forEach(function (sl) {
      var slTr = anim && anim.slots && anim.slots[sl.name];
      if (slTr && slTr.attachment) {
        var arr = slTr.attachment, match = null;
        for (var i = arr.length - 1; i >= 0; i--) {
          if (arr[i].t <= t) { match = arr[i]; break; }
        }
        sl.curAttachment = match ? match.name : sl.setupAttachment;
      } else {
        sl.curAttachment = undefined;
      }
      sl.curColor = (slTr && slTr.color) ? sampColor(slTr.color, t, sl.color || '#ffffffff') : null;
    });
    this.updateWorld();
    this.iks.forEach(function (k) {
      if (k.cur.mix <= 0) return;
      if (k.bones.length === 1) self.ik1(k);
      else if (k.bones.length === 2) self.ik2(k);
      else self.ikN(k);
    });
    this.tcs.forEach(function (tc) {
      self.applyTc(tc);
    });
  };
  Skeleton.prototype.updateWorld = function () { this.bones.forEach(function (b) { b.m = worldOf(b, b.parent ? b.parent.m : null); }); };
  Skeleton.prototype.ik1 = function (k) { 
    var b = k.bones[0], T = k.target.m, w = b.m, mix = k.cur.mix, rot = solveRot(b, deg(Math.atan2(T.y - w.y, T.x - w.x))), ov = { rotation: b.cur.rotation + wrap(rot - b.cur.rotation) * mix };
    if (k.stretch || k.compress) {
      var lw = b.length * Math.hypot(w.a, w.c), dist = Math.hypot(T.x - w.x, T.y - w.y);
      if (lw > 1e-4 && ((k.compress && dist < lw) || (k.stretch && dist > lw))) { var s = (dist / lw - 1) * mix + 1; ov.scaleX = b.cur.scaleX * s; if (k.uniform) ov.scaleY = b.cur.scaleY * s; }
    }
    b.ov = Object.assign(b.ov || {}, ov); this.updateWorld();
  };
  Skeleton.prototype.ik2 = function (k) { 
    var p = k.bones[0], c = k.bones[1], T = k.target.m, wp = p.m, wc = c.m, mix = k.cur.mix, bend = k.cur.bend, vx = wc.x - wp.x, vy = wc.y - wp.y;
    var l1 = Math.hypot(vx, vy), l2 = c.length * Math.hypot(wc.a, wc.c), dx = T.x - wp.x, dy = T.y - wp.y, d = Math.hypot(dx, dy); if (l1 < 1e-4 || l2 < 1e-4 || d < 1e-4) return;
    var d0 = d, maxL = l1 + l2, soft = k.softness || 0;
    if (soft > 0 && d > maxL - soft) {
      var x = (d - (maxL - soft)) / soft;
      d = maxL - soft + soft * (1 - Math.exp(-x));
    }
    var s = 1;
    if (k.stretch && d0 > maxL) s = d0 / maxL;
    else if (k.compress && d0 < maxL) s = d0 / maxL;
    var L1 = l1 * s, L2 = l2 * s; d = clampv(d, Math.abs(L1 - L2) + 1e-4, L1 + L2);
    var a1 = Math.acos(clampv((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), phi1 = Math.atan2(dy, dx) - bend * a1, delta = Math.atan2(vy, vx) - rad(wp.r === undefined ? deg(Math.atan2(wp.c, wp.a)) : wp.r);
    var rotP = solveRot(p, deg(phi1 - delta)); p.ov = Object.assign(p.ov || {}, { rotation: p.cur.rotation + wrap(rotP - p.cur.rotation) * mix });
    if (s !== 1) {
      p.ov.scaleX = p.cur.scaleX * ((s - 1) * mix + 1);
      if (k.uniform) p.ov.scaleY = p.cur.scaleY * ((s - 1) * mix + 1);
    }
    this.updateWorld(); var w2 = c.m, rotC = solveRot(c, deg(Math.atan2(T.y - w2.y, T.x - w2.x))); c.ov = Object.assign(c.ov || {}, { rotation: c.cur.rotation + wrap(rotC - c.cur.rotation) * mix }); this.updateWorld();
    if (mix >= 1 - 1e-9 && d0 <= L1 + L2 + 1e-9) for (var n = 0; n < 24; n++) { 
      var cm = c.m, tx = cm.x + cm.a * c.length, ty = cm.y + cm.c * c.length; if (Math.hypot(T.x - tx, T.y - ty) < 1e-6) break;
      var pm = p.m, dA = wrap(deg(Math.atan2(T.y - pm.y, T.x - pm.x) - Math.atan2(ty - pm.y, tx - pm.x)));
      p.ov.rotation = solveRot(p, deg(Math.atan2(pm.c, pm.a)) + dA); this.updateWorld(); var m4 = c.m; c.ov.rotation = solveRot(c, deg(Math.atan2(T.y - m4.y, T.x - m4.x))); this.updateWorld();
    }
  };
  Skeleton.prototype.ikN = function (k) { 
    var bs = k.bones, n = bs.length, tipBone = bs[n - 1], T = k.target.m, mix = k.cur.mix, self = this;
    bs.forEach(function (b) { b.ov = Object.assign(b.ov || {}, { rotation: b.cur.rotation }); });
    this.updateWorld();
    var totLen = 0;
    for (var i = 0; i < n; i++) {
      var b = bs[i], wb = b.m;
      totLen += i < n - 1 ? Math.hypot(bs[i + 1].m.x - wb.x, bs[i + 1].m.y - wb.y) : b.length * Math.hypot(wb.a, wb.c);
    }
    var rootW = bs[0].m, targetDist = Math.hypot(T.x - rootW.x, T.y - rootW.y);
    var s = 1;
    if (totLen > 1e-4) {
      if (k.stretch && targetDist > totLen) s = (targetDist / totLen - 1) * mix + 1;
      else if (k.compress && targetDist < totLen) s = (targetDist / totLen - 1) * mix + 1;
      if (s !== 1) {
        bs[0].ov.scaleX = bs[0].cur.scaleX * s;
        if (k.uniform) bs[0].ov.scaleY = bs[0].cur.scaleY * s;
        this.updateWorld();
      }
    }
    var effLen = totLen * s;
    var soft = k.softness || 0, effT = T;
    if (soft > 0 && targetDist > effLen - soft && targetDist > 1e-4) {
      var x = (targetDist - (effLen - soft)) / soft;
      var softDist = effLen - soft + soft * (1 - Math.exp(-x));
      var factor = softDist / targetDist;
      effT = { x: rootW.x + (T.x - rootW.x) * factor, y: rootW.y + (T.y - rootW.y) * factor };
    }
    T = effT;
    for (var it = 0; it < 25; it++) {
      var wt = tipBone.m, tipX = wt.x + wt.a * tipBone.length, tipY = wt.y + wt.c * tipBone.length;
      if (Math.hypot(T.x - tipX, T.y - tipY) < 1e-4) break;
      for (var j = n - 1; j >= 0; j--) {
        var bj = bs[j], wj = bj.m;
        var cwt = tipBone.m, cTipX = cwt.x + cwt.a * tipBone.length, cTipY = cwt.y + cwt.c * tipBone.length;
        var toTipAng = Math.atan2(cTipY - wj.y, cTipX - wj.x), toTgtAng = Math.atan2(T.y - wj.y, T.x - wj.x);
        var deltaDeg = wrap(deg(toTgtAng - toTipAng));
        if (Math.abs(deltaDeg) > 1e-5) {
          var curR = deg(Math.atan2(wj.c, wj.a));
          bj.ov.rotation = solveRot(bj, curR + deltaDeg);
          self.updateWorld();
        }
      }
    }
    if (mix < 1) {
      bs.forEach(function (b) { b.ov.rotation = b.cur.rotation + wrap(b.ov.rotation - b.cur.rotation) * mix; });
      this.updateWorld();
    }
  };
  Skeleton.prototype.applyTc = function (tc) {
    var target = tc.target, self = this;
    var mixR = tc.cur ? tc.cur.mixRotate : tc.mixRotate;
    var mixX = tc.cur ? tc.cur.mixX : tc.mixX;
    var mixY = tc.cur ? tc.cur.mixY : tc.mixY;
    var mixSx = tc.cur ? tc.cur.mixScaleX : tc.mixScaleX;
    var mixSy = tc.cur ? tc.cur.mixScaleY : tc.mixScaleY;
    var mixSh = tc.cur ? tc.cur.mixShearY : tc.mixShearY;

    tc.bones.forEach(function (b) {
      if (tc.local) {
        var tb = target.ov ? Object.assign({}, target.cur, target.ov) : target.cur;
        var bCur = b.ov ? Object.assign({}, b.cur, b.ov) : b.cur;
        var ov = {};
        if (mixR > 0) {
          var targetR = tc.relative ? bCur.rotation + tb.rotation + tc.offsetRotation : tb.rotation + tc.offsetRotation;
          ov.rotation = bCur.rotation + wrap(targetR - bCur.rotation) * mixR;
        }
        if (mixX > 0) {
          var targetX = tc.relative ? bCur.x + tb.x + tc.offsetX : tb.x + tc.offsetX;
          ov.x = bCur.x + (targetX - bCur.x) * mixX;
        }
        if (mixY > 0) {
          var targetY = tc.relative ? bCur.y + tb.y + tc.offsetY : tb.y + tc.offsetY;
          ov.y = bCur.y + (targetY - bCur.y) * mixY;
        }
        if (mixSx > 0) {
          var targetSx = tc.relative ? bCur.scaleX * (tb.scaleX * (1 + tc.offsetScaleX)) : tb.scaleX * (1 + tc.offsetScaleX);
          ov.scaleX = bCur.scaleX + (targetSx - bCur.scaleX) * mixSx;
        }
        if (mixSy > 0) {
          var targetSy = tc.relative ? bCur.scaleY * (tb.scaleY * (1 + tc.offsetScaleY)) : tb.scaleY * (1 + tc.offsetScaleY);
          ov.scaleY = bCur.scaleY + (targetSy - bCur.scaleY) * mixSy;
        }
        if (mixSh > 0) {
          var targetSh = tc.relative ? bCur.shearY + tb.shearY + tc.offsetShearY : tb.shearY + tc.offsetShearY;
          ov.shearY = bCur.shearY + wrap(targetSh - bCur.shearY) * mixSh;
        }
        b.ov = Object.assign(b.ov || {}, ov);
        self.updateWorld();
      } else {
        var wt = target.m;
        var wb = b.m;
        var bCur = b.ov ? Object.assign({}, b.cur, b.ov) : b.cur;
        var ov = {};

        if (mixR > 0) {
          var targetWorldR = deg(Math.atan2(wt.c, wt.a)) + tc.offsetRotation;
          if (tc.relative) targetWorldR += deg(Math.atan2(wb.c, wb.a));
          var curLocalR = bCur.rotation;
          var desiredLocalR = solveRot(b, targetWorldR);
          ov.rotation = curLocalR + wrap(desiredLocalR - curLocalR) * mixR;
        }

        if (mixX > 0 || mixY > 0) {
          var twx = wt.x + tc.offsetX, twy = wt.y + tc.offsetY;
          if (tc.relative) { twx = wb.x + wt.x + tc.offsetX; twy = wb.y + wt.y + tc.offsetY; }
          var pMat = b.parent ? b.parent.m : null;
          var tloc = pMat ? inv(pMat, twx - pMat.x, twy - pMat.y) : [twx, twy];
          if (mixX > 0) ov.x = bCur.x + (tloc[0] - bCur.x) * mixX;
          if (mixY > 0) ov.y = bCur.y + (tloc[1] - bCur.y) * mixY;
        }

        if (mixSx > 0 || mixSy > 0) {
          var targetLenX = Math.hypot(wt.a, wt.c) * (1 + tc.offsetScaleX);
          var targetLenY = Math.hypot(wt.b, wt.d) * (1 + tc.offsetScaleY);
          var curLenX = Math.hypot(wb.a, wb.c);
          var curLenY = Math.hypot(wb.b, wb.d);
          if (mixSx > 0 && curLenX > 1e-6) {
            var sRatioX = tc.relative ? targetLenX : targetLenX / curLenX;
            var sx = (sRatioX - 1) * mixSx + 1;
            ov.scaleX = bCur.scaleX * sx;
          }
          if (mixSy > 0 && curLenY > 1e-6) {
            var sRatioY = tc.relative ? targetLenY : targetLenY / curLenY;
            var sy = (sRatioY - 1) * mixSy + 1;
            ov.scaleY = bCur.scaleY * sy;
          }
        }

        if (mixSh > 0) {
          var wtR = deg(Math.atan2(wt.c, wt.a));
          var wbR = deg(Math.atan2(wb.c, wb.a));
          var wtShearY = deg(Math.atan2(wt.d, wt.b)) - wtR - 90;
          var wbShearY = deg(Math.atan2(wb.d, wb.b)) - wbR - 90;
          var targetShear = wtShearY + tc.offsetShearY;
          if (tc.relative) targetShear += wbShearY;
          ov.shearY = bCur.shearY + wrap(targetShear - bCur.shearY) * mixSh;
        }

        b.ov = Object.assign(b.ov || {}, ov);
        self.updateWorld();
      }
    });
  };

  Skeleton.prototype.setAnimation = function (name, loop) {
    var a = this.animations[name]; if (!a) return false; this.animation = name; this.time = 0; this.last = -1; this.loop = loop === undefined ? a.loop : !!loop; this.apply(a, 0); return true;
  };
  Skeleton.prototype.update = function (dt) { 
    var a = this.animations[this.animation]; if (!a) return;
    var prev = this.last, wrapped = false; this.time += dt * this.fps;
    if (this.time >= a.duration) { if (this.loop) { this.time = this.time % a.duration; wrapped = true; } else this.time = a.duration; }
    this.apply(a, this.time); this.fire(a, prev, this.time, wrapped); this.last = this.time;
  };
  
  Skeleton.prototype.fire = function (a, prev, now, wrapped) {
    if (typeof this.onEvent !== 'function' || !a.events.length) return; var self = this, out = a.events.filter(function (k) { return wrapped ? (k.t > prev || k.t <= now) : (k.t > prev && k.t <= now); });
    if (wrapped) out.sort(function (p, q) { return ((p.t > prev ? 0 : 1) - (q.t > prev ? 0 : 1)) || p.t - q.t || (p.name < q.name ? -1 : p.name > q.name ? 1 : 0); });
    out.forEach(function (k) { var d = self.events[k.name]; self.onEvent({ name: k.name, time: k.t, int: k.int !== undefined ? k.int : d.int, float: k.float !== undefined ? k.float : d.float, string: k.string !== undefined ? k.string : d.string }); });
  };
  Skeleton.prototype.setSkin = function (n) { if (this.skins.indexOf(n) < 0) return false; this.skin = n; this.activeSkins = [n]; return true; };
  Skeleton.prototype.setSkins = function (skinNames) {
    if (!Array.isArray(skinNames)) return false;
    var self = this, valid = skinNames.filter(function (s) { return self.skins.indexOf(s) !== -1; });
    if (!valid.length) return false;
    this.activeSkins = valid.slice();
    this.skin = valid[valid.length - 1];
    return true;
  };
  Skeleton.prototype.combineSkins = function (newName, skinNames) {
    if (!newName || typeof newName !== 'string') return false;
    newName = newName.trim();
    if (!skinNames || !skinNames.length) return false;
    var self = this, valid = skinNames.filter(function (s) { return self.skins.indexOf(s) !== -1; });
    if (!valid.length) return false;
    this.slots.forEach(function (sl) {
      var combinedAtts = {};
      valid.forEach(function (sn) {
        if (sn === 'default') {
          if (sl.attachments && Object.keys(sl.attachments).length) {
            Object.keys(sl.attachments).forEach(function (k) { combinedAtts[k] = Object.assign({}, sl.attachments[k]); });
          } else if (sl.att) {
            var k = sl.att.name || sl.att.image || 'default';
            combinedAtts[k] = Object.assign({}, sl.att);
          }
        } else if (sl.skinAtts && sl.skinAtts[sn]) {
          var sk = sl.skinAtts[sn];
          if (sk.attachments && Object.keys(sk.attachments).length) {
            Object.keys(sk.attachments).forEach(function (k) { combinedAtts[k] = Object.assign({}, sk.attachments[k]); });
          } else if (sk.image) {
            var k2 = sk.name || sl.activeAttachment || (sl.att && sl.att.name) || 'default';
            combinedAtts[k2] = Object.assign({}, sk);
          }
        }
      });
      if (Object.keys(combinedAtts).length) {
        var firstKey = (sl.activeAttachment && combinedAtts[sl.activeAttachment]) ? sl.activeAttachment : Object.keys(combinedAtts)[0];
        var main = Object.assign({}, combinedAtts[firstKey]);
        main.attachments = combinedAtts;
        sl.skinAtts[newName] = main;
      }
    });
    if (this.skins.indexOf(newName) === -1) this.skins.push(newName);
    return true;
  };
  Skeleton.prototype.attOf = function (s) {
    if (s.curAttachment === null) return null;
    var act = s.curAttachment !== undefined ? s.curAttachment : s.activeAttachment;
    var activeList = (this.activeSkins && this.activeSkins.length) ? this.activeSkins : [this.skin];
    for (var i = activeList.length - 1; i >= 0; i--) {
      var sn = activeList[i];
      if (sn !== 'default' && s.skinAtts && s.skinAtts[sn]) {
        var sk = s.skinAtts[sn];
        if (sk.attachments && Object.keys(sk.attachments).length) {
          if (act && sk.attachments[act]) return sk.attachments[act];
          if (!act) return sk.attachments[Object.keys(sk.attachments)[0]];
        } else if (sk.image) {
          return sk;
        }
      }
    }
    return (act && s.attachments && s.attachments[act]) || (act ? s.att : null);
  };
  Skeleton.prototype.setAttachment = function (slotName, attachmentName) {
    var sl = this.slots.filter(function (x) { return x.name === slotName; })[0];
    if (!sl) return false;
    if (attachmentName === null || attachmentName === '') { sl.activeAttachment = null; sl.curAttachment = null; sl.att = null; return true; }
    if (sl.attachments && sl.attachments[attachmentName]) {
      sl.activeAttachment = attachmentName;
      sl.curAttachment = attachmentName;
      sl.att = sl.attachments[attachmentName];
      return true;
    }
    return false;
  };
  Skeleton.prototype.attachmentMatrix = function (slot) {
    var W = slot.bone.m, at = this.attOf(slot), r = rad(at.rotation), la = Math.cos(r) * at.scaleX, lb = -Math.sin(r) * at.scaleY, lc = Math.sin(r) * at.scaleX, ld = Math.cos(r) * at.scaleY;
    return { a: W.a * la + W.b * lc, b: W.a * lb + W.b * ld, c: W.c * la + W.d * lc, d: W.c * lb + W.d * ld, x: W.a * at.x + W.b * at.y + W.x, y: W.c * at.x + W.d * at.y + W.y };
  };
  Skeleton.prototype.loadImages = function (onDone) {
    var names = Object.keys(this.images), left = names.length, self = this; if (typeof Image === 'undefined' || !left) { if (onDone) onDone(); return; }
    names.forEach(function (n) {
      var im = self.images[n], el = new Image();
      el.onload = function () { if (!im.width) { im.width = el.naturalWidth; im.height = el.naturalHeight; } im.el = el; if (!--left && onDone) onDone(); };
      el.onerror = function () { if (!--left && onDone) onDone(); }; el.src = im.src;
    });
  };
  function calcTriangleAffine(x0, y0, x1, y1, x2, y2, u0, v0, u1, v1, u2, v2) {
    var du1 = u1 - u0, dv1 = v1 - v0;
    var du2 = u2 - u0, dv2 = v2 - v0;
    var det = du1 * dv2 - du2 * dv1;
    if (Math.abs(det) < 1e-9) return null;
    var dx1 = x1 - x0, dy1 = y1 - y0;
    var dx2 = x2 - x0, dy2 = y2 - y0;
    var a = (dx1 * dv2 - dx2 * dv1) / det;
    var b = (dx2 * du1 - dx1 * du2) / det;
    var c = (dy1 * dv2 - dy2 * dv1) / det;
    var d = (dy2 * du1 - dy1 * du2) / det;
    var e = x0 - a * u0 - b * v0;
    var f = y0 - c * u0 - d * v0;
    return [a, c, b, d, e, f];
  }

  function drawMeshTriangles(ctx, img, vertices, uvs, triangles) {
    if (!img || !vertices || !uvs || !triangles) return;
    var iw = img.naturalWidth || img.width || 0;
    var ih = img.naturalHeight || img.height || 0;
    if (!iw || !ih) return;
    var triCount = Math.floor(triangles.length / 3);
    for (var t = 0; t < triCount; t++) {
      var i0 = triangles[t * 3], i1 = triangles[t * 3 + 1], i2 = triangles[t * 3 + 2];
      var x0 = vertices[i0 * 2], y0 = vertices[i0 * 2 + 1];
      var x1 = vertices[i1 * 2], y1 = vertices[i1 * 2 + 1];
      var x2 = vertices[i2 * 2], y2 = vertices[i2 * 2 + 1];

      var u0 = uvs[i0 * 2] * iw, v0 = uvs[i0 * 2 + 1] * ih;
      var u1 = uvs[i1 * 2] * iw, v1 = uvs[i1 * 2 + 1] * ih;
      var u2 = uvs[i2 * 2] * iw, v2 = uvs[i2 * 2 + 1] * ih;

      var m = calcTriangleAffine(x0, y0, x1, y1, x2, y2, u0, v0, u1, v1, u2, v2);
      if (!m) continue;

      var cx = (x0 + x1 + x2) / 3;
      var cy = (y0 + y1 + y2) / 3;
      var d0x = x0 - cx, d0y = y0 - cy, len0 = Math.hypot(d0x, d0y) || 1;
      var d1x = x1 - cx, d1y = y1 - cy, len1 = Math.hypot(d1x, d1y) || 1;
      var d2x = x2 - cx, d2y = y2 - cy, len2 = Math.hypot(d2x, d2y) || 1;
      var pad = 1.0;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0 + (d0x / len0) * pad, y0 + (d0y / len0) * pad);
      ctx.lineTo(x1 + (d1x / len1) * pad, y1 + (d1y / len1) * pad);
      ctx.lineTo(x2 + (d2x / len2) * pad, y2 + (d2y / len2) * pad);
      ctx.closePath();
      ctx.clip();

      ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
      ctx.drawImage(img, 0, 0);
      ctx.restore();
    }
  }

  Skeleton.prototype.computeDeformedVertices = function (slot, at) {
    if (!at || at.type !== 'mesh') return null;
    var isWeighted = Array.isArray(at.weights) && at.weights.length > 0 && Array.isArray(at.bones) && at.bones.length > 0;
    var numCoords = at.vertices ? at.vertices.length : (isWeighted ? at.uvs.length : 0);
    var deformDeltas = null;

    if (this.animation && this.animations[this.animation]) {
      var a = this.animations[this.animation];
      if (a.deform && slot && slot.name) {
        var activeList = (this.activeSkins && this.activeSkins.length) ? this.activeSkins : [this.skin || 'default'];
        var attName = at.name || (slot.activeAttachment || '');
        for (var si = activeList.length - 1; si >= 0; si--) {
          var skName = activeList[si];
          var defSkin = a.deform[skName];
          if (defSkin && defSkin[slot.name] && defSkin[slot.name][attName]) {
            deformDeltas = sampDeform(defSkin[slot.name][attName], this.time, numCoords);
            break;
          }
        }
      }
    }

    if (!isWeighted) {
      if (!at.vertices) return null;
      var base = at.vertices.slice();
      if (deformDeltas && deformDeltas.length) {
        for (var i = 0; i < base.length; i++) {
          base[i] += deformDeltas[i] || 0;
        }
      }
      return base;
    }

    var sk = this;
    var matrices = at.bones.map(function (name) {
      var b = sk.boneByName[name];
      return b ? b.m : null;
    });

    var mSlot = this.attachmentMatrix(slot);
    var out = [];
    var w = at.weights;
    var len = w.length;
    var p = 0, vertIdx = 0;

    while (p < len) {
      var count = w[p++];
      var wx = 0, wy = 0;
      var dx = deformDeltas ? (deformDeltas[vertIdx * 2] || 0) : 0;
      var dy = deformDeltas ? (deformDeltas[vertIdx * 2 + 1] || 0) : 0;
      for (var i = 0; i < count; i++) {
        var boneIdx = w[p++];
        var bindX = w[p++];
        var bindY = w[p++];
        var weight = w[p++];
        var bMat = matrices[boneIdx];
        if (bMat) {
          var lx = bMat.a * bindX + bMat.b * bindY + bMat.x;
          var ly = bMat.c * bindX + bMat.d * bindY + bMat.y;
          wx += lx * weight;
          wy += ly * weight;
        }
      }
      var uv = inv(mSlot, wx - mSlot.x, wy - mSlot.y);
      out.push(uv[0] + dx, -uv[1] + dy);
      vertIdx++;
    }

    return out;
  };

  Skeleton.prototype.draw = function (ctx) {
    for (var i = 0; i < this.slots.length; i++) {
      var s = this.slots[i], at = this.attOf(s); if (!s.visible || !at) continue; var im = this.images[at.image]; if (!im || !im.el) continue;
      var m = this.attachmentMatrix(s), w = im.width || im.el.naturalWidth, h = im.height || im.el.naturalHeight;
      var gco = (BLEND_TO_GCO && BLEND_TO_GCO[s.blendMode]) || 'source-over';
      var col = s.curColor || s.color || '#ffffff';
      var r = parseInt(col.slice(1, 3), 16), g0 = parseInt(col.slice(3, 5), 16), b0 = parseInt(col.slice(5, 7), 16);
      var a0 = col.length === 9 ? parseInt(col.slice(7, 9), 16) / 255 : 1;
      var isMesh = at.type === 'mesh' && at.vertices && at.triangles;
      var renderSource = im.el;
      if (r !== 255 || g0 !== 255 || b0 !== 255) {
        if (typeof document !== 'undefined' && document.createElement) {
          if (!tintCv) { tintCv = document.createElement('canvas'); tintG = tintCv.getContext('2d'); }
          if (tintCv.width < w || tintCv.height < h) { tintCv.width = Math.max(tintCv.width, w); tintCv.height = Math.max(tintCv.height, h); }
          tintG.clearRect(0, 0, w, h);
          tintG.globalCompositeOperation = 'source-over';
          tintG.drawImage(im.el, 0, 0, w, h);
          tintG.globalCompositeOperation = 'multiply';
          tintG.fillStyle = 'rgb(' + r + ',' + g0 + ',' + b0 + ')';
          tintG.fillRect(0, 0, w, h);
          tintG.globalCompositeOperation = 'destination-in';
          tintG.drawImage(im.el, 0, 0, w, h);
          renderSource = tintCv;
        }
      }
      ctx.save();
      ctx.globalCompositeOperation = gco;
      ctx.globalAlpha = at.alpha * a0;
      ctx.transform(m.a, m.c, m.b, m.d, m.x, m.y);
      ctx.scale(1, -1);
      if (isMesh) {
        var meshVerts = this.computeDeformedVertices(s, at) || at.vertices;
        drawMeshTriangles(ctx, renderSource, meshVerts, at.uvs, at.triangles);
      } else {
        if (renderSource === im.el) {
          ctx.drawImage(im.el, -w / 2, -h / 2, w, h);
        } else {
          ctx.drawImage(tintCv, 0, 0, w, h, -w / 2, -h / 2, w, h);
        }
      }
      ctx.restore();
    }
  };
  
  Skeleton.prototype.bounds = function () {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, add = function (x, y) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    this.bones.forEach(function (b) { add(b.m.x, b.m.y); add(b.m.x + b.m.a * b.length, b.m.y + b.m.c * b.length); });
    for (var i = 0; i < this.slots.length; i++) {
      var s = this.slots[i], at = this.attOf(s); if (!at) continue; var im = this.images[at.image], m = this.attachmentMatrix(s);
      if (at.type === 'mesh' && at.vertices && at.vertices.length >= 6) {
        var mVerts = this.computeDeformedVertices(s, at) || at.vertices;
        for (var vi = 0; vi < mVerts.length; vi += 2) {
          var u = mVerts[vi], v = mVerts[vi + 1];
          add(m.a * u + m.b * v + m.x, m.c * u + m.d * v + m.y);
        }
      } else {
        var w = (im.width || 0) / 2, h = (im.height || 0) / 2;
        [[-w, -h], [w, -h], [w, h], [-w, h]].forEach(function (c) { add(m.a * c[0] + m.b * c[1] + m.x, m.c * c[0] + m.d * c[1] + m.y); });
      }
    }
    return x0 === Infinity ? { x: 0, y: 0, w: 200, h: 200 } : { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
  };

  function Player(canvas, data) {
    var sk = new Skeleton(data), ctx = canvas.getContext('2d'), last = 0;
    var player = { skeleton: sk, paused: false, skins: function () { return sk.skins.slice(); }, setSkin: function (n) { return sk.setSkin(n); }, animations: function () { return Object.keys(sk.animations); }, play: function (n, loop) { return sk.setAnimation(n, loop); } };
    if (data.skeleton && data.skeleton.activeSkin) sk.setSkin(data.skeleton.activeSkin);
    var first = data.skeleton && data.skeleton.activeAnimation; if (!sk.animations[first]) first = Object.keys(sk.animations)[0];
    var b = sk.bounds(); if (first) sk.setAnimation(first); sk.loadImages();
    function frame(ts) {
      var dt = last ? Math.min((ts - last) / 1000, 0.1) : 0; last = ts; if (!player.paused) sk.update(dt);
      var d = window.devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, h);
      var z = Math.min(w / (b.w * 1.25), h / (b.h * 1.25)); ctx.translate(w / 2 - (b.x + b.w / 2) * z, h / 2 + (b.y + b.h / 2) * z); ctx.scale(z, -z);
      sk.draw(ctx); requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame); return player;
  }
  var api = { Skeleton: Skeleton, Player: Player, version: '0.7.0', bezier: bez };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Randabones = api;
})(typeof window !== 'undefined' ? window : this);

