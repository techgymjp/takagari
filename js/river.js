// 日本の河原。土手の上に立ち、草と小石の河原、流れる川、向こう岸の林、かさなる山を見わたす。季節は秋。
import * as THREE from '../vendor/three.min.js';
import { mix, ss, rng, noise, pixelTex, canvasTex, lit, merge } from './kit.js';

export const WATER = -6.2;
// 手前と向こうの水ぎわ（z）。左は手前へ寄り、右は遠ざかるように曲がる
export const near = x => -45 + 2.5 * Math.sin(x * .035 + .5) + 30 * ss(-42, -150, x) - 16 * ss(48, 170, x);
const farBank = x => near(x) - 50 - 5 * Math.sin(x * .021 + 1);
function bed(x, z) {
  const N = near(x), F = farBank(x), r = Math.hypot(x, z);
  let h = -5.2 * ss(4, 18, -z) + .3 * (noise(x / 60 + 9, z / 60 + 9, 9) - .5) * ss(6, 18, r) * 2;
  h -= 2.4 * ss(N + 5, N - 4, z) * ss(F - 5, F + 4, z);         // 川底
  h += (5.6 + .8 * Math.sin(x * .02)) * ss(F - 13, F - 26, z);    // 向こうの土手
  return h;
}
export const bank = (x, z) => Math.max(bed(x, z), WATER);
export const wet = (x, z) => bed(x, z) < WATER;

const SUN = [.8, .4, -.42];
export function createRiver(low, haze) {
  const root = new THREE.Group(), time = { value: 0 }, tint = { value: new THREE.Color(1, 1, 1) }, sun = { value: new THREE.Vector3() }, skyLow = { value: new THREE.Vector3() }, skyHigh = { value: new THREE.Vector3() }, glow = { value: new THREE.Vector3() };
  const L = new THREE.Vector3(...SUN).normalize(), n = new THREE.Vector3(), rnd = rng(23);

  // 地面：土手の道、枯れ草まじりの草、水ぎわの小石
  const NA = low ? 180 : 288, NR = low ? 96 : 144, CZ = 4, pos = [], col = [], uv = [], gra = [], idx = [];
  for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) {
    const a = mix(-Math.PI, Math.PI, i / NA), r = .6 * Math.pow(400 / .6, j / NR), x = Math.sin(a) * r, z = CZ - Math.cos(a) * r, h = bed(x, z), e = .25 + r * .008;
    n.set(bed(x - e, z) - bed(x + e, z), 2 * e, bed(x, z - e) - bed(x, z + e)).normalize();
    const big = noise(x / 80 + 9, z / 80 + 9, 10), mid = noise(x / 40 + 9, z / 40 + 9, 23), N = near(x);
    const stone = Math.max(ss(N + 13, N + 4, z + (mid - .5) * 14), ss(.66, .8, big) * ss(-17, -24, z)), path = ss(2.6, 1.3, Math.abs(z - .3) + (mid - .5) * 1.2) * (1 - .55 * ss(.5, .1, Math.abs(z - .3)));
    const dry = ss(.25, .8, .55 * big + .45 * mid), G = [mix(.2, .47, dry), mix(.265, .37, dry), mix(.075, .145, dry)], T = path > stone ? [.42, .33, .22] : [.45, .43, .39], k = Math.max(path, stone);
    const d = Math.max(0, n.dot(L)), far = ss(farBank(x) - 4, farBank(x) - 14, z);
    for (let c = 0; c < 3; c++) col.push(mix(mix(G[c], T[c], k), [.2, .25, .08][c], far * .7) * ([1.5, 1.24, .92][c] * d * 1.15 + [.42, .46, .52][c] * (.6 + .4 * n.y)));
    pos.push(x, h, z); uv.push(x / 2.4, z / 2.4); gra.push(Math.max(stone, path * .22));
    if (i < NA && j < NR) { const q = j * (NA + 1) + i; idx.push(q, q + 1, q + NA + 1, q + 1, q + NA + 2, q + NA + 1); }
  }
  const geo = (p, o) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); for (const [k, v, s] of o) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s)); return g; };
  const tg = geo(pos, [['color', col, 3], ['uv', uv, 2], ['gra', gra, 1]]); tg.setIndex(idx);
  // R：小石、G：草の細かなすじ、B：大きなむら。端はつながる
  const W = 512, M = 26, cell = Array.from({ length: M * M }, () => [rnd() * .8 + .1, rnd() * .8 + .1, rnd()]);
  const stones = (u, v) => { const X = u * M, Y = v * M, a = Math.floor(X), b = Math.floor(Y); let m = 9, m2 = 9, t = 0, dx = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const c = cell[((b + j + M) % M) * M + (a + i + M) % M], x = a + i + c[0] - X, y = b + j + c[1] - Y, d = Math.hypot(x, y * 1.25); if (d < m) { m2 = m; m = d; t = c[2]; dx = x - y; } else if (d < m2) m2 = d; } return ss(.02, .2, m2 - m) * (.45 + .38 * t - dx * .32); };
  const blades = new Float32Array(W * W); for (let k = 0; k < 9000; k++) { let x = rnd() * W, y = rnd() * W; const a = rnd() * 6.28, v = .35 + rnd() * .65, l = 7 + rnd() * 16; for (let i = 0; i < l; i++) { blades[(Math.floor(y + W) % W) * W + Math.floor(x + W) % W] = v * (.4 + .6 * i / l); x += Math.cos(a); y += Math.sin(a); } }
  const gt = pixelTex(W, W, (u, v) => [255 * stones(u, v), 255 * (.2 + .8 * blades[Math.floor(v * W) % W * W + Math.floor(u * W)]), 255 * (.6 * noise(u, v, 4) + .4 * noise(u, v, 13))], false);
  gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.anisotropy = low ? 4 : 8;
  const landM = new THREE.MeshBasicMaterial({ vertexColors: true, map: gt });
  landM.onBeforeCompile = s => {
    s.vertexShader = 'attribute float gra; varying float vG;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvG = gra;');
    s.fragmentShader = 'varying float vG;\n' + s.fragmentShader.replace('#include <map_fragment>', `
      vec3 big = texture2D(map, vMapUv * .041 + .3).rgb, a = texture2D(map, vMapUv).rgb, b = texture2D(map, vMapUv.yx * .21 + .4).rgb;
      float nearK = 1. - smoothstep(5., 60., vFogDepth), g = clamp(vG + (big.b - .5) * .5 * vG, 0., 1.);
      float grass = .62 + a.g * .85 * nearK + b.g * .55 * (1. - nearK * .6) + (big.b - .5) * .5, peb = .5 + a.r * .95 * nearK + b.r * .8 * (1. - nearK * .7);
      diffuseColor.rgb *= mix(grass, peb, g);`); };
  const land = new THREE.Mesh(tg, landM); land.frustumCulled = false; root.add(land);

  // 川：空の色を映し、さざ波が光る。向こう岸の近くは林の影が落ちる
  const wp = [], wk = [], wi = [], WN = low ? 60 : 100;
  for (let i = 0; i <= WN; i++) { const x = mix(-330, 330, i / WN), N = near(x) + 6, F = farBank(x) - 6; for (let j = 0; j <= 6; j++) { wp.push(x, WATER, mix(N, F, j / 6)); wk.push(j / 6); if (i < WN && j < 6) { const q = i * 7 + j; wi.push(q, q + 7, q + 1, q + 1, q + 7, q + 8); } } }
  const wg = geo(wp, [['k', wk, 1]]); wg.setIndex(wi);
  const rip = pixelTex(256, 256, (u, v) => { const h = (a, b) => .5 * noise(a, b, 9, 15) + .32 * noise(a + .3, b, 23, 34) + .18 * noise(a, b + .2, 50, 70), e = 1 / 256, c = h(u, v); return [128 + (h(u + e, v) - c) * 1700, 128 + (h(u, v + e) - c) * 1700, 255 * c]; }, false); rip.wrapS = rip.wrapT = THREE.RepeatWrapping;
  const waterM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { rip: { value: rip }, time, sun, skyLow, skyHigh, glow, haze: { value: haze }, tint },
    vertexShader: 'attribute float k; varying vec3 w; varying float vK; void main(){ vK = k; w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
    fragmentShader: `precision highp float; varying vec3 w; varying float vK; uniform sampler2D rip; uniform float time; uniform vec3 sun, skyLow, skyHigh, glow, haze, tint;
      void main(){ vec3 v = w - cameraPosition; float d = length(v); v /= d; vec2 p = w.xz;
        vec2 a = texture2D(rip, p * vec2(.045,.075) + vec2(time * .028, time * .004)).rg - .5, b = texture2D(rip, p * vec2(.13,.2) + vec2(time * .05, -time * .012)).rg - .5;
        vec2 s = (a + b * .8) * mix(.5, .22, smoothstep(30., 140., d)); vec3 n = normalize(vec3(s.x, 1., s.y)), r = reflect(v, n); r.y = abs(r.y);
        float f = .05 + .95 * pow(1. - max(dot(-v, n), 0.), 4.);
        vec3 sky = mix(skyLow, skyHigh, smoothstep(.02, .45, r.y)), wood = vec3(.055,.075,.035) * tint * 1.4;
        sky = mix(sky, wood, (1. - smoothstep(.07, .2, r.y - s.y * .12)) * smoothstep(.3, .92, vK) * .8);
        vec3 c = mix(vec3(.05,.085,.075) * tint, sky, clamp(f * 1.15, .25, 1.));
        c += (glow * .5 + .5) * pow(max(dot(r, sun), 0.), 180.) * 1.5;
        float foam = smoothstep(.09, .02, vK + (a.x + b.y) * .12) * .1 + smoothstep(.3, .5, abs(a.x) + abs(b.y)) * .06; c += foam * tint;
        c = mix(c, haze, smoothstep(60., 420., d) * .75);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }` });
  const water = new THREE.Mesh(wg, waterM); water.frustumCulled = false; root.add(water);

  // 山：かすみの中に3重にかさなる尾根
  const rp = [], rc = [], rk = [], ri = [], RS = low ? 200 : 320;
  [[392, 92, 7, .42, [.17, .26, .36], 1], [352, 54, 11, .62, [.12, .19, .19], 4], [318, 27, 17, .82, [.15, .165, .07], 8]].forEach(([R, H, f, k, c, o]) => {
    const B = rp.length / 3; for (let i = 0; i <= RS; i++) { const u = i / RS, a = u * Math.PI * 2, x = Math.sin(a) * R, z = Math.cos(a) * R, m = ss(.12, .88, noise(u + o * .1, o * .13, f, 7)), h = H * (.3 + .7 * m + .2 * noise(u, o * .2, f * 5, 9) + .035 * noise(u, .4, f * 23, 9));
      for (let j = 0; j < 4; j++) { const t = j / 3, g = 1 + (noise(u, t * .4 + o * .1, f * 7, 20) - .5) * 1.1 * (1 - t * .5); rp.push(x, -12 + (h + 12) * t, z); rc.push(...c.map(v => v * g)); rk.push(k * (.25 + .75 * t)); if (i < RS && j < 3) { const q = B + i * 4 + j; ri.push(q, q + 4, q + 1, q + 1, q + 4, q + 5); } } } });
  const rg = geo(rp, [['c', rc, 3], ['k', rk, 1]]); rg.setIndex(ri);
  const ridge = new THREE.Mesh(rg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthWrite: false, uniforms: { haze: { value: haze }, tint }, vertexShader: 'attribute vec3 c; attribute float k; varying vec3 vC; varying float vK; void main(){ vC = c; vK = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 haze, tint; varying vec3 vC; varying float vK; void main(){ gl_FragColor = vec4(mix(haze, vC * tint, vK), 1.);\n#include <colorspace_fragment>\n}' }));
  ridge.frustumCulled = false; ridge.renderOrder = -9; root.add(ridge);

  // 林：葉のかたまりを絵に描き、板にはって並べる。左から 広葉樹、色づいた木、杉、竹
  const TW = low ? 128 : 256, TH = TW * 1.5;
  const trees = canvasTex(TW * 4, TH, g => {
    const dab = (x, y, r, c, k) => { g.fillStyle = `rgb(${c.map(v => Math.min(255, v * k | 0))})`; g.beginPath(); g.ellipse(x, y, r, r * .62, rnd() * 3, 0, 7); g.fill(); };
    const S = TW / 256;
    [[96, 112, 44], [186, 104, 38]].forEach((c, q) => { const X = TW * q + TW / 2; g.strokeStyle = '#33271d'; g.lineCap = 'round'; g.lineWidth = 13 * S; g.beginPath(); g.moveTo(X, TH); g.lineTo(X + 3 * S, TH * .5); g.stroke(); g.lineWidth = 6 * S; for (const [x, y] of [[-60, .42], [55, .38], [-30, .28], [28, .24]]) { g.beginPath(); g.moveTo(X, TH * .72); g.lineTo(X + x * S, TH * y); g.stroke(); }
      const lobes = Array.from({ length: 15 }, () => { const a = rnd() * 6.28, r = Math.sqrt(rnd()); return [X + Math.cos(a) * r * 78 * S, TH * .37 + Math.sin(a) * r * 92 * S, (24 + rnd() * 20) * S]; }).sort((a, b) => a[1] - b[1]);
      for (const [x, y, r] of lobes) for (let i = 0; i < 230; i++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()), dx = Math.cos(a) * d, dy = Math.sin(a) * d; dab(x + dx * r, y + dy * r, (2.2 + rnd() * 3) * S, q && rnd() < .25 ? [158, 66, 34] : c, .42 + .42 * (dx * .4 - dy * .75) + rnd() * .4); } });
    { const X = TW * 2.5; g.fillStyle = '#2c2118'; g.fillRect(X - 4 * S, TH * .5, 8 * S, TH * .5); for (let i = 0; i < 2600; i++) { const v = i / 2600, y = TH * (.03 + v * .87), w = (5 + 62 * Math.pow(v, .8)) * S * (.62 + .38 * Math.abs(Math.sin(v * 34))), x = (rnd() * 2 - 1); dab(X + x * w, y + Math.abs(x) * 9 * S, (2.4 + rnd() * 3.4) * S, [58, 78, 44], .45 + .3 * x + rnd() * .5); } }
    for (let k = 0; k < 24; k++) { const x0 = TW * 3.5 + (rnd() - .5) * 120 * S, tip = x0 + (rnd() - .5) * 90 * S, top = TH * (.08 + rnd() * .22); g.strokeStyle = `rgb(${120 + rnd() * 40 | 0},${134 + rnd() * 30 | 0},62)`; g.lineWidth = 2.6 * S; g.beginPath(); g.moveTo(x0, TH); g.quadraticCurveTo(x0, TH * .5, tip, top); g.stroke();
      for (let i = 0; i < 95; i++) { const u = .35 + rnd() * .65, w = 1 - u; dab(w * w * x0 + 2 * w * u * x0 + u * u * tip + (rnd() - .5) * 44 * S, w * w * TH + w * u * TH + u * u * top + (rnd() - .4) * 26 * S, (2 + rnd() * 3.4) * S, [128, 146, 62], .45 + rnd() * .65); } }
  });
  const tp = [], tu = [], tc = [], plant = (x, z, w, h, cell, k, v0 = 0) => { const y = bed(x, z) - h * .11, r = Math.hypot(x, z), sx = -z / r * w / 2, sz = x / r * w / 2, u0 = (cell + .01) / 4, u1 = (cell + .99) / 4, f = rnd() < .5; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) { tp.push(x + sx * (2 * a - 1), y + h * b, z + sz * (2 * a - 1)); tu.push(a ^ f ? u1 : u0, b || v0); tc.push(k, k, k); } };
  const forest = []; for (let i = 0; i < (low ? 250 : 380); i++) { const x = (rnd() * 2 - 1) * 210; forest.push([x, farBank(x) - 24 - rnd() * rnd() * 46]); }
  for (let i = 0; i < 26; i++) { const s = i & 1 ? 1 : -1; forest.push([s * (62 + rnd() * 120), 16 + rnd() * 60]); }   // うしろの両わき
  forest.sort((a, b) => a[1] - b[1]).forEach(([x, z]) => { const p = noise(x / 420 + 9, .3, 9) + (rnd() - .5) * .3, c = p < .4 ? 2 : p < .62 ? rnd() < .3 ? 1 : 0 : p < .72 ? 1 : 3, h = [8.5, 7.5, 12.5, 9][c] * (.75 + rnd() * .6); plant(x, z, h * .72, h, c, .75 + rnd() * .4); });
  for (let x = -200; x < 200; x += low ? 4.4 : 3) { const w = 5 + rnd() * 5; plant(x + rnd() * 3, farBank(x) - 21.5 - rnd() * 3, w, 2.6 + rnd() * 2.8, rnd() < .16 ? 1 : 0, .5 + rnd() * .3, .36); }   // 林のすその茂み
  const woodM = new THREE.MeshBasicMaterial({ map: trees, vertexColors: true, alphaTest: .4, side: THREE.DoubleSide }), wood = new THREE.Mesh(geo(tp, [['uv', tu, 2], ['color', tc, 3]]), woodM); wood.frustumCulled = false; root.add(wood);

  // 草とススキ。uv.y は風でゆれる強さ
  const gp = [], gc = [], gu = [];
  const strip = (x, y, z, b, l, lean, w, c, seg, tip = .15) => { const dx = Math.cos(b), dz = Math.sin(b); let pa, pb, ph; for (let j = 0; j <= seg; j++) { const u = j / seg, o = lean * l * u * u, hh = l * u * (1 - .28 * u * lean), ww = w * mix(1, tip, u), A = [x + dx * o - dz * ww, y + hh, z + dz * o + dx * ww], B = [x + dx * o + dz * ww, y + hh, z + dz * o - dx * ww]; if (j) { const h = u * u * l, k0 = .5 + ph[1] * .75, k1 = .5 + u * .75; gp.push(...pa, ...pb, ...A, ...pb, ...B, ...A); for (const [q, m] of [[k0, ph[0]], [k0, ph[0]], [k1, h], [k0, ph[0]], [k1, h], [k1, h]]) { gc.push(c[0] * q, c[1] * q, c[2] * q); gu.push(x * .13 + z * .09, m); } } pa = A; pb = B; ph = [u * u * l, u]; } return pa; };
  const GR = [[.3, .36, .1], [.44, .39, .14], [.56, .45, .2]];
  const susuki = (x, z, size) => { const y = bed(x, z) - .05, r = Math.hypot(x, z), w = .008 + r * .00028;
    for (let k = 0; k < (low ? 13 : 20); k++) strip(x + (rnd() - .5) * .3, y, z + (rnd() - .5) * .3, rnd() * 6.28, (.8 + rnd() * .6) * size, .5 + rnd() * .8, w, GR[1 + (rnd() * 2 | 0)], 3);
    for (let k = 0; k < 5; k++) { const b = 2.6 + (rnd() - .5) * 2.4, l = (1.5 + rnd() * .5) * size, e = strip(x + (rnd() - .5) * .25, y, z + (rnd() - .5) * .25, b, l, .22, w * .55, GR[2], 3, .6); for (let q = 0; q < (low ? 4 : 7); q++) { const i = gp.length; strip(e[0], e[1] - .02 - q * .035 * size, e[2], b + (q % 2 ? .5 : -.5), .34 * size, 1.1 + q * .1, .013 + r * .00035, [.86, .76, .6], 2, .3); for (let m = (i / 3) * 2 + 1; m < gu.length; m += 2) gu[m] += l; } } };
  const list = []; for (let i = 0; i < (low ? 9 : 12); i++) { const s = i & 1 ? 1 : -1, x = s * (2.6 + rnd() * 5.5), z = -7.5 - rnd() * 4.5; list.push([x, z, .85 + rnd() * .35]); }   // 足もとの斜面
  for (let i = 0; i < (low ? 46 : 90); i++) { const x = (rnd() * 2 - 1) * 85, z = Math.abs(x) > 40 && i % 3 ? -18 - rnd() * 20 : near(x) + 1.5 + rnd() * 3.5; if (z < near(x) + 1) continue; list.push([x, z, .8 + rnd() * .5]); }
  for (let i = 0; i < (low ? 100 : 230); i++) { const a = (rnd() - .5) * 3, r = 5 + Math.pow(rnd(), .8) * 38, x = Math.sin(a) * r, z = -Math.cos(a) * r; if (z < near(x) + 5 || z > -3) continue; list.push([x, z, 0]); }
  for (const [x, z, k] of list.sort((a, b) => rnd() - .5)) k ? susuki(x, z, k) : (() => { const y = bed(x, z) - .03, r = Math.hypot(x, z), c = GR[rnd() * 3 | 0], q = .5 + rnd() * .7; for (let j = 0; j < (low ? 9 : 14); j++) strip(x + (rnd() - .5) * .5, y, z + (rnd() - .5) * .5, rnd() * 6.28, (.25 + rnd() * .4) * q, .25 + rnd() * .8, .008 + r * .0003, c, 2); })();
  const gg = geo(gp, [['color', gc, 3], ['uv', gu, 2]]), grassM = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  grassM.onBeforeCompile = s => { s.uniforms.time = time; s.vertexShader = 'uniform float time;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat sw = sin(time * 1.5 + uv.x * 6.) * .6 + sin(time * 2.7 + uv.x * 11.) * .25 + .35; transformed.x += sw * uv.y * .09; transformed.z += sw * uv.y * .03;'); };
  const grass = new THREE.Mesh(gg, grassM); grass.frustumCulled = false; root.add(grass);

  // 川原の石と、木の橋
  const ico = new THREE.IcosahedronGeometry(1, low ? 1 : 2), parts = [], v = new THREE.Vector3(), box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 7);
  for (let i = 0; i < 46; i++) { const g = ico.clone(), P = g.attributes.position, o = rnd() * 9; for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k); const m = .9 + .13 * Math.sin(v.x * 2.3 + o) * Math.cos(v.y * 2.9 + o * 2); P.setXYZ(k, v.x * m, v.y * m, v.z * m); } g.computeVertexNormals();
    const x = (rnd() * 2 - 1) * 60, z = near(x) + 5 - rnd() * 8, s = .16 + rnd() * rnd() * .85; parts.push([g, new THREE.Color().setHSL(.09 + rnd() * .04, .06 + rnd() * .06, .32 + rnd() * .2), [x, Math.max(bed(x, z), WATER - .1) + s * .15, z], [s * 1.4, s * .7, s], [0, rnd() * 6, 0]]); }
  const bx = 27, z0 = near(bx) + 7, z1 = farBank(bx) - 9, len = z0 - z1, by = -4.55, BR = 0x6b5642;
  parts.push([box, 0x8a7358, [bx, by, (z0 + z1) / 2], [2.6, .16, len]], [box, BR, [bx - 1.1, by - .2, (z0 + z1) / 2], [.2, .28, len]], [box, BR, [bx + 1.1, by - .2, (z0 + z1) / 2], [.2, .28, len]]);
  for (let z = z0 - 3; z > z1; z -= 5.4) { parts.push([box, BR, [bx, by - .38, z], [2.9, .2, .24]]); for (const s of [-1, 1]) parts.push([cyl, BR, [bx + s, by - 1.7, z], [.13, 3, .13]]); }
  const stoneM = lit({ vertexColors: true }, .35); root.add(new THREE.Mesh(merge(parts), stoneM));

  function setTime(s, sky) {
    tint.value.setRGB(...s); for (const m of [landM, woodM, grassM, stoneM]) m.color.copy(tint.value);
    sun.value.copy(sky.sun.value); skyLow.value.set(haze.r, haze.g, haze.b).lerp(sky.c1.value, .45); skyHigh.value.copy(sky.c2.value); glow.value.copy(sky.glow.value);
  }
  const lite = () => { gg.setDrawRange(0, Math.floor(gg.attributes.position.count / 2 / 3) * 3); gt.anisotropy = 1; gt.needsUpdate = true; };
  return { root, setTime, lite, step(t) { time.value = t % 1000; } };
}
