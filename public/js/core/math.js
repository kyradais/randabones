const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI, r1 = n => Math.round(n * 10) / 10;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

const cd = d => Math.cos(rad(d)), sd = d => Math.sin(rad(d));
const wrap = a => ((a + 180) % 360 + 360) % 360 - 180;
const unwrapNear = (v, ref) => v - 360 * Math.round((v - ref) / 360);

