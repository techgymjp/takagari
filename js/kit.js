// 形と模様を作る道具。画像ファイルは使わず、起動時に描く。
import * as THREE from '../vendor/three.min.js';

export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
export function rng(seed) { return () => (seed = seed * 16807 % 2147483647) / 2147483647; }

// 端がつながる雑音（0〜1）。x, y は 0〜1 で1周
const H = new Float32Array(4096); { const r = rng(91); for (let i = 0; i < 4096; i++) H[i] = r(); }
export function noise(x, y, p, q = p) {
  x *= p; y *= q; const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const h = (a, b) => H[(((a % p + p) % p) * 57 + ((b % q + q) % q) * 131 + p * 7) & 4095];
  return mix(mix(h(xi, yi), h(xi + 1, yi), u), mix(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}
export function canvasTex(w, h, fn, srgb = true) {
  const e = document.createElement('canvas'); e.width = w; e.height = h; fn(e.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(e); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function pixelTex(w, h, fn, srgb) {
  return canvasTex(w, h, g => { const d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x / w, 1 - y / h), k = (y * w + x) * 4; d.data[k] = c[0]; d.data[k + 1] = c[1]; d.data[k + 2] = c[2]; d.data[k + 3] = c[3] ?? 255; } g.putImageData(d, 0, 0); }, srgb);
}
// ふちが朝日で明るくなる素材
export function lit(opt, rim = .5, color = [1, .78, .5]) {
  const m = new THREE.MeshLambertMaterial(opt);
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rim = pow(1. - abs(dot(normalize(vViewPosition), normalize(normal))), 3.);\noutgoingLight += vec3(${color.map(v => v.toFixed(3))}) * rim * ${rim.toFixed(3)} * (.35 + diffuseColor.rgb);\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'rim' + rim + color;
  return m;
}
// 曲がった筒。path(t, k) は {x,y,z,rx,ry}。輪は YZ 面の進む向きに合わせて傾く
export function sweep(rings, seg, color) {
  const p = [], uv = [], c = [], idx = [], n = rings.length;
  rings.forEach((r, i) => {
    const a = rings[Math.max(0, i - 1)], b = rings[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tz = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l;
    for (let k = 0; k <= seg; k++) { const w = k / seg * Math.PI * 2, s = Math.sin(w) * r[2], h = Math.cos(w) * r[3]; p.push(s, r[1] + h * tz, r[0] - h * ty); uv.push(k / seg, i / (n - 1)); if (color) c.push(...color(i / (n - 1), Math.cos(w))); if (i < n - 1 && k < seg) { const q = i * (seg + 1) + k; idx.push(q, q + seg + 1, q + 1, q + 1, q + seg + 1, q + seg + 2); } }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (let i = 0; i < n; i++) { const a = i * (seg + 1), b = a + seg, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
  return g;
}
export function smooth(rings, sub) {   // 輪と輪の間をなめらかに補う
  const o = [], at = i => rings[Math.max(0, Math.min(rings.length - 1, i))];
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sub; j++) { const t = j / sub, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); o.push(b.map((_, h) => .5 * (2 * b[h] + (c[h] - a[h]) * t + (2 * a[h] - 5 * b[h] + 4 * c[h] - d[h]) * t * t + (3 * b[h] - a[h] - 3 * c[h] + d[h]) * t * t * t))); }
  o.push(rings[rings.length - 1]); return o.map(r => { r = [...r]; r[2] = Math.max(.0004, r[2]); r[3] = Math.max(.0004, r[3]); return r; });
}
// 小さな部品を1つにまとめる（描く回数を減らす）。parts: [形, 色, 位置, 大きさ, 回転]
export function merge(parts) {
  const p = [], n = [], c = [], idx = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), S = new THREE.Vector3(), nm = new THREE.Matrix3(), col = new THREE.Color();
  for (const [g, color, pos, sc = 1, rot = [0, 0, 0]] of parts) {
    const base = p.length / 3, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color;
    typeof sc === 'number' ? S.setScalar(sc) : S.set(...sc);
    m.compose(new THREE.Vector3(...pos), q.setFromEuler(e.set(...rot)), S); nm.getNormalMatrix(m); if (color !== null) col.set(color);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); n.push(v.x, v.y, v.z); color === null ? c.push(C.getX(i), C.getY(i), C.getZ(i)) : c.push(col.r, col.g, col.b); }
    const I = g.index; if (I) for (let i = 0; i < I.count; i++) idx.push(base + I.getX(i)); else for (let i = 0; i < P.count; i++) idx.push(base + i);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); return g;
}
