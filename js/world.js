// 舞台（空、光、砂漠）と鷹匠。日本の河原は river.js にある。光と影は頂点の色に焼き込み、毎コマの影の計算をしない（スマホで軽くするため）。
import * as THREE from '../vendor/three.min.js';
import { createRiver, bank, wet } from './river.js';
import { mix, ss, rng, noise, pixelTex, canvasTex, lit, merge } from './kit.js';

// 風上はなだらか、風下は急に落ちる砂丘。頂の線は鋭くする
const dune = t => { t -= Math.floor(t); return t < .72 ? Math.pow(t / .72, 1.55) : Math.pow(1 - (t - .72) / .28, 1.45); };
let place = 0;   // 0 砂漠、1 日本の河原
export const ground = (x, z) => place ? bank(x, z) : dunes(x, z);
function dunes(x, z) {
  const r = Math.hypot(x, z), wx = x + 10 * Math.sin(z * .037) + 4 * Math.sin(z * .083 + 1), wz = z + 9 * Math.sin(x * .031 + 2) + 3 * Math.sin(x * .071);
  let h = 3.6 * dune((wx * .62 + wz * .78) / 58 + .3) * (.7 + .3 * Math.sin(x * .03 + 1)) + .5 * Math.sin(wx * .19 + wz * .07) * Math.sin(wz * .13);
  h *= ss(12, 78, r);   // 狩りをする手前は平らにし、狙う地面が隠れないようにする
  return h + ss(12, 90, -z) * 4 + ss(80, 200, r) * (4 + 24 * dune((x * .8 + wz * .55) / 128 + .12) * (.65 + .35 * Math.sin(x * .017 + 2)));
}
const SUN = new THREE.Vector3(95, 48, -370).normalize();
export function createWorld(scene, low) {
  const haze = new THREE.Color(0xf0c49a);
  scene.fog = new THREE.Fog(haze, 40, 330);

  // 空：高さによる色、朝日のにじみ、うすい筋雲
  const cloud = pixelTex(512, 256, (u, v) => { let a = 0; const w = v + .05 * Math.sin(u * 12.566) + .03 * noise(u, v, 6); for (const [p, q, k] of [[5, 14, .5], [11, 34, .28], [27, 70, .15], [60, 128, .07]]) a += noise(u, w, p, q) * k; const m = ss(.35, .7, noise(u, v, 4, 5)); const c = 255 * ss(.42, .82, a) * m; return [c, c, c]; }, false);
  cloud.wrapS = THREE.RepeatWrapping;
  const skyU = { cloud: { value: cloud }, sun: { value: SUN.clone() }, haze: { value: haze }, c1: { value: new THREE.Vector3() }, c2: { value: new THREE.Vector3() }, c3: { value: new THREE.Vector3() }, glow: { value: new THREE.Vector3() }, cl: { value: new THREE.Vector3() } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: skyU,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `precision highp float; varying vec3 d; uniform sampler2D cloud; uniform vec3 sun, haze, c1, c2, c3, glow, cl;
      void main(){ vec3 n = normalize(d); float h = max(n.y, 0.), s = max(dot(n, sun), 0.);
        vec3 c = mix(haze, c1, smoothstep(.0,.2,h)); c = mix(c, c2, smoothstep(.12,.42,h)); c = mix(c, c3, smoothstep(.35,.95,h));
        float k = texture2D(cloud, vec2(atan(n.x, -n.z) / 6.2832 * 2. + .5, h * 1.25)).r * smoothstep(.06,.2,h) * (1. - smoothstep(.55,.8,h));
        c = mix(c, cl, k * .62);
        c += glow * (pow(s, 9.) * .16 + pow(s, 60.) * .3) + vec3(1.,.86,.6) * pow(s, 700.) * .8;
        c = mix(c, vec3(1.6,1.45,1.15), smoothstep(.99965,.99985,s));
        c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5) - .5) / 200.;
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }` })); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

  const desert = new THREE.Group(); scene.add(desert); let river = null, weak = false;
  // 砂地：見る人を中心にした円形の網。遠い稜線まで細かさがそろう
  const NA = low ? 180 : 288, NR = low ? 92 : 140, CZ = 4, span = Math.PI, pos = [], col = [], uv = [], idx = [];
  const L = new THREE.Vector3(.8, .4, -.42).normalize(), n = new THREE.Vector3(), alb = [.69, .49, .305], sunC = [1.5, 1.2, .88], amb = [.36, .38, .47];
  for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) {
    const a = mix(-span, span, i / NA), r = .6 * Math.pow(400 / .6, j / NR), x = Math.sin(a) * r, z = CZ - Math.cos(a) * r, h = dunes(x, z), e = .25 + r * .008;
    n.set(dunes(x - e, z) - dunes(x + e, z), 2 * e, dunes(x, z - e) - dunes(x, z + e)).normalize();
    let vis = 1; if (r > 9) for (let k = 1; k < 9; k++) { const t = k * k * .9 + 1.2; vis = Math.min(vis, ss(-.5, .35, h + L.y * t * 1.0 - dunes(x + L.x * t, z + L.z * t))); if (vis === 0) break; }
    const d = Math.max(0, n.dot(L)) * vis, tone = .93 + .14 * noise(x / 90 + 9, z / 90 + 9, 40);
    for (let c = 0; c < 3; c++) col.push(alb[c] * tone * (sunC[c] * d * 1.25 + amb[c] * (.55 + .45 * n.y) + [.13, .06, .025][c]));
    pos.push(x, h, z); uv.push(x / 2.6, z / 2.6);
    if (i < NA && j < NR) { const q = j * (NA + 1) + i; idx.push(q, q + 1, q + NA + 1, q + 1, q + NA + 2, q + NA + 1); }
  }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.setIndex(idx);
  // R：風紋、G：砂粒、B：大きなむら
  const hgt = (u, v) => { const w = v * 15 + 1.5 * noise(u, v, 3) + .8 * noise(u, v, 7) + .35 * noise(u, v, 15), t = w - Math.floor(w); return (t < .66 ? ss(0, .66, t) : 1 - ss(.66, 1, t)) * (.55 + .6 * noise(u, v, 5, 6)); };
  const HT = new Float32Array(512 * 512); for (let i = 0; i < HT.length; i++) HT[i] = hgt((i & 511) / 512, (i >> 9) / 512);
  const sandT = pixelTex(512, 512, (u, v) => { const g = Math.random(); return [128 + (HT[((v * 512 | 0) & 511) * 512 + (u * 512 | 0)] - HT[((v * 512 | 0) + 3 & 511) * 512 + (u * 512 | 0)]) * 190 + (g - .5) * 26, 90 + g * 130 + (g > .985 ? 60 : 0), 255 * (.6 * noise(u, v, 4) + .4 * noise(u, v, 11))]; }, false);
  sandT.wrapS = sandT.wrapT = THREE.RepeatWrapping; sandT.anisotropy = low ? 4 : 8;
  const sandM = new THREE.MeshBasicMaterial({ vertexColors: true, map: sandT });
  sandM.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
    vec3 big = texture2D(map, vMapUv * .037 + .31).rgb;
    float rip = texture2D(map, vMapUv).r - .5, mid = texture2D(map, vMapUv.yx * .13 + big.b * .05).r - .5, grain = texture2D(map, vMapUv * 2.7).g - .6;
    float nearK = 1. - smoothstep(6., 55., vFogDepth);
    float sh = 1. + rip * (.12 + .7 * nearK) * (.35 + .9 * big.b) + mid * .16 * smoothstep(4., 30., vFogDepth) + grain * .3 * nearK + (big.b - .5) * .22;
    diffuseColor.rgb *= mix(vec3(1.03,.96,.98), vec3(1.), smoothstep(.7,1.1,sh)) * sh;`); };
  const sand = new THREE.Mesh(tg, sandM); sand.frustumCulled = false; desert.add(sand);

  // 岩：角のとれた岩を砂に半分うずめる
  const rnd = rng(7), ico = new THREE.IcosahedronGeometry(1, low ? 2 : 3), rocks = [], v = new THREE.Vector3();
  for (let i = 0; i < 13; i++) {
    const g = ico.clone(), P = g.attributes.position, o = rnd() * 9;
    for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k); const a = Math.sin(v.x * 2.3 + o) * Math.cos(v.y * 2.9 + o * 2) + .5 * Math.sin(v.z * 5.1 + v.x * 3 + o), m = .84 + .15 * a - .12 * Math.max(0, v.y - .45) + .035 * Math.sin(v.x * 13 + o) * Math.sin(v.y * 17) + .02 * Math.sin(v.y * 31 + v.x * 4); P.setXYZ(k, v.x * m, v.y * m, v.z * m); }
    g.computeVertexNormals();
    const a = (rnd() - .5) * 2.3, r = 24 + rnd() * 62, x = Math.sin(a) * r, z = -Math.cos(a) * r, s = .25 + rnd() * rnd() * 1.5;
    rocks.push([g, new THREE.Color().setHSL(.055 + rnd() * .02, .3 + rnd() * .1, .3 + rnd() * .08), [x, dunes(x, z) + s * .08, z], [s * 1.5, s * .8, s * 1.1], [0, rnd() * 6, 0]]);
  }
  const rockM = lit({ vertexColors: true }, .5); desert.add(new THREE.Mesh(merge(rocks), rockM));

  // 枯れ草：根もとが太く、先がしなる
  const gp = [], gc = [], tufts = low ? 34 : 70, quad = (a, b, c, d, k0, k1) => { gp.push(...a, ...b, ...c, ...b, ...d, ...c); for (const k of [k0, k0, k1, k0, k1, k1]) gc.push(.42 * k, .3 * k, .13 * k); };
  for (let i = 0; i < tufts; i++) {
    const a = (rnd() - .5) * 2.6, r = 6.5 + rnd() * 40, x = Math.sin(a) * r, z = -Math.cos(a) * r, y = dunes(x, z) - .03, size = .5 + rnd() * .8;
    for (let k = 0; k < (low ? 14 : 22); k++) {
      const b = rnd() * 6.28, l = (.25 + rnd() * .45) * size, lean = .25 + rnd() * .8, w = .0065 + r * .00025, dx = Math.cos(b), dz = Math.sin(b); let pa, pb;
      for (let j = 0; j <= 3; j++) { const u = j / 3, o = lean * l * u * u, hh = l * u * (1 - .28 * u * lean), ww = w * (1 - u * .85), A = [x + dx * o - dz * ww, y + hh, z + dz * o + dx * ww], B = [x + dx * o + dz * ww, y + hh, z + dz * o - dx * ww]; if (j) quad(pa, pb, A, B, .45 + (u - 1 / 3) * .9, .45 + u * .9); pa = A; pb = B; }
    }
  }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3));
  const grassM = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); const grass = new THREE.Mesh(gg, grassM); desert.add(grass);

  const hemi = new THREE.HemisphereLight(0xc4d8ec, 0xe0a878, 1.75); scene.add(hemi);
  const dl = new THREE.DirectionalLight(0xffdcae, 2.7); dl.position.set(9, 6, 3.5); scene.add(dl);

  // 鷹の影（鳥の形）と、鷹匠の足もとの影
  const birdT = canvasTex(128, 128, (g, s) => { g.fillStyle = '#000'; g.fillRect(0, 0, s, s); g.translate(s / 2, s / 2); g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 5; g.beginPath(); g.ellipse(0, 2, 5, 23, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(0, -14); g.quadraticCurveTo(28, -26, 56, 8); g.quadraticCurveTo(28, 0, 0, 10); g.quadraticCurveTo(-28, 0, -56, 8); g.quadraticCurveTo(-28, -26, 0, -14); g.fill(); });
  const sh = (t, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4a2a2c, alphaMap: t, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.renderOrder = 1; scene.add(m); return m; };
  const shadow = sh(birdT, .62);
  const blob = canvasTex(64, 64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, '#fff'); r.addColorStop(.5, '#999'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
  const foot = sh(blob, .55); foot.position.set(-1.2, .03, .3); foot.scale.set(4.4, 1, 1.2);

  // 朝0、昼1、夕2。途中の値はなめらかにつなぐ
  const DAY = [[
    { haze: [.87, .58, .35], c1: [.60, .62, .60], c2: [.22, .42, .58], c3: [.055, .17, .33], glow: [1, .62, .28], cl: [1, .84, .7], sand: [1, 1, 1], sun: [95, 48, -370], light: [1, .72, .43], lp: 2.7, hp: 1.75, sh: .62 },
    { haze: [.72, .72, .66], c1: [.45, .62, .74], c2: [.13, .36, .62], c3: [.035, .15, .40], glow: [.5, .45, .35], cl: [1, 1, 1], sand: [1.1, 1.16, 1.24], sun: [120, 420, -190], light: [1, .93, .82], lp: 3, hp: 2.1, sh: .7 },
    { haze: [.86, .33, .14], c1: [.72, .30, .22], c2: [.27, .17, .30], c3: [.045, .05, .17], glow: [1.1, .42, .12], cl: [1, .42, .3], sand: [1.02, .72, .62], sun: [70, 22, -370], light: [1, .47, .22], lp: 2.6, hp: 1.35, sh: .55 },
  ], [   // 河原：朝もや、澄んだ昼、夕焼け
    { haze: [.74, .68, .60], c1: [.58, .67, .72], c2: [.30, .50, .66], c3: [.10, .27, .47], glow: [.55, .4, .2], cl: [1, .93, .84], sand: [.98, .95, .9], sun: [95, 62, -370], light: [1, .82, .6], lp: 2.6, hp: 1.8, sh: .5 },
    { haze: [.68, .78, .84], c1: [.45, .66, .82], c2: [.15, .41, .70], c3: [.04, .19, .47], glow: [.45, .45, .4], cl: [1, 1, 1], sand: [1.12, 1.16, 1.14], sun: [120, 420, -190], light: [1, .96, .88], lp: 3, hp: 2.2, sh: .6 },
    { haze: [.90, .46, .25], c1: [.78, .42, .30], c2: [.33, .24, .37], c3: [.06, .07, .20], glow: [1.1, .5, .16], cl: [1, .5, .36], sand: [.94, .66, .52], sun: [70, 40, -370], light: [1, .52, .27], lp: 2.4, hp: 1.35, sh: .45 },
  ]];
  const at = (a, b, k, u, o) => o.set(...a[k].map((v, i) => mix(v, b[k][i], u)));
  let now = 0;
  function setTime(x) {
    now = x; const day = DAY[place];
    const i = Math.min(1, Math.floor(x)), u = x - i, a = day[i], b = day[i + 1], h = a.haze.map((v, j) => mix(v, b.haze[j], u));
    haze.setRGB(...h); scene.fog.color.copy(haze);
    for (const k of ['c1', 'c2', 'c3', 'glow', 'cl']) at(a, b, k, u, skyU[k].value);
    at(a, b, 'sun', u, skyU.sun.value).normalize();
    const s = a.sand.map((v, j) => mix(v, b.sand[j], u)); sandM.color.setRGB(...s); grassM.color.setRGB(...s); rockM.color.setRGB(...s); if (place) river.setTime(s, skyU);
    dl.color.setRGB(...a.light.map((v, j) => mix(v, b.light[j], u))); dl.intensity = mix(a.lp, b.lp, u); hemi.intensity = mix(a.hp, b.hp, u); shadow.material.opacity = mix(a.sh, b.sh, u);
  }
  setTime(0);
  // 使う時に初めて作り、あとは切り替えるだけにする
  function ready() { if (!river) { river = createRiver(low, haze); river.root.visible = false; scene.add(river.root); if (weak) river.lite(); } return river.root; }
  function setPlace(p) {
    if (p) ready(); place = p; desert.visible = !p; if (river) river.root.visible = !!p;
    scene.fog.near = p ? 45 : 40; scene.fog.far = p ? 460 : 330; foot.position.y = p ? .05 : .03;
    hemi.groundColor.setHex(p ? 0x8d8a5c : 0xe0a878); shadow.material.color.setHex(p ? 0x20261c : 0x4a2a2c); foot.material.color.copy(shadow.material.color); setTime(now);
  }
  const dust = (x, z) => !place ? 0xdcb083 : wet(x, z) ? 0xeaf2f4 : 0xb9ab82;   // 舞い上がるものの色。川ではしぶき
  // 弱い端末では、草を減らし、砂の細かな模様を省く
  const lite = () => { weak = true; river?.lite(); gg.setDrawRange(0, Math.floor(gg.attributes.position.count / 3 / 3) * 3); sandT.anisotropy = 1; sandT.needsUpdate = true; };
  return { shadow, setTime, lite, ready, setPlace, dust, step(t) { if (place) river.step(t); } };
}

/* ---------- 鷹匠。衣装は飾りのない無地にする ---------- */
export function createFalconer(low) {
  const root = new THREE.Group(), T = low ? 128 : 256;
  const weave = pixelTex(T, T, (u, v) => { const a = Math.sin(u * T * Math.PI / 2) * .5 + .5, b = Math.sin(v * T * Math.PI / 2) * .5 + .5, k = 205 + 22 * a * (1 - b) + 14 * b + 22 * noise(u, v, 40) + 18 * noise(u, v, 6); return [k, k, k]; });
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.repeat.set(7, 7);
  const leather = pixelTex(T, T, (u, v) => { const c = Math.abs(noise(u, v, 26) - .5) * 2, k = 172 + 22 * ss(0, .16, c) + 60 * (noise(u, v, 5) - .5) + 26 * noise(u, v, 70); return [k, k * .98, k * .95]; });
  leather.wrapS = leather.wrapT = THREE.RepeatWrapping; leather.repeat.set(2, 1);
  const cloth = c => lit({ color: c, map: weave, side: THREE.DoubleSide }, .45);
  const robeM = cloth(0xdccbad), vestM = cloth(0x5d4131), wrapM = cloth(0xf0e7d6), gloveM = lit({ color: 0x8a5430, map: leather, side: THREE.DoubleSide }, .3);

  // 断面を角度ごとに押し引きして、布のひだを作る
  function drape(pts, m, sz, fold, a0 = 0, a1 = Math.PI * 2, seg = 64) {
    const p = [], t = [], ix = [], R = pts.length;
    pts.forEach(([r, y], j) => { for (let i = 0; i <= seg; i++) { const a = mix(a0, a1, i / seg), q = r + fold(a, j / (R - 1), y); p.push(Math.sin(a) * q, y, Math.cos(a) * q * sz); t.push(i / seg * 1.6, y); if (j < R - 1 && i < seg) { const k = j * (seg + 1) + i; ix.push(k, k + 1, k + seg + 1, k + 1, k + seg + 2, k + seg + 1); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); g.computeVertexNormals(); return new THREE.Mesh(g, m);
  }
  const lerpRows = (pts, n) => { const o = []; for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < n; j++) { const u = j / n; o.push([mix(pts[i][0], pts[i + 1][0], u), mix(pts[i][1], pts[i + 1][1], u)]); } o.push(pts[pts.length - 1]); return o; };
  const folds = (a, k) => (Math.sin(a * 9 + 1.3 * Math.sin(a * 2)) * .6 + Math.sin(a * 17 + 2) * .4) * k;
  root.add(drape(lerpRows([[.34, 0], [.3, .4], [.235, .95], [.23, 1.1], [.235, 1.3], [.19, 1.42], [.065, 1.5]], 4), robeM, .72, (a, u, y) => folds(a, .024 * ss(1.05, .3, y))));
  root.add(drape(lerpRows([[.272, .74], [.25, .95], [.244, 1.1], [.25, 1.28], [.232, 1.385], [.19, 1.447], [.075, 1.512]], 4), vestM, .76, (a, u, y) => folds(a + .4, .011 * ss(1.2, .8, y)) + .005 * Math.sin(y * 42 + a * 3 + Math.sin(a * 5) * 2) * ss(1.42, 1.2, y)));

  const head = new THREE.Group(); head.position.y = 1.64; root.add(head);
  const sph = new THREE.SphereGeometry(1, 16, 12);
  head.add(new THREE.Mesh(merge([[sph, 0xa9764f, [0, -.005, -.018], [.092, .122, .1]], [sph, 0xa9764f, [0, -.02, -.12], [.016, .026, .02]], [sph, 0xa9764f, [0, -.15, 0], [.058, .09, .06]]]), lit({ vertexColors: true }, .3)));
  // 頭に巻いた無地の布。肩まで垂れ、顔の側は開ける
  const wrap = lerpRows([[.002, .148], [.05, .143], [.092, .112], [.114, .06], [.119, .02], [.122, -.04], [.134, -.11], [.185, -.185], [.245, -.25], [.262, -.33]], 3), rOf = y => wrap.find(p => p[1] <= y + 1e-6)[0];
  const hat = new THREE.Group(); head.add(hat);   // 砂漠の頭布
  hat.add(drape(wrap, wrapM, 1.02, (a, u, y) => {
    const low2 = ss(-.02, -.25, y), Y = y + 1.64, need = Y < 1.55 ? mix(.262, .1, ss(1.36, 1.53, Y)) + .03 : 0;   // 肩より外側を通す
    return Math.max(need - rOf(y), (Math.sin(a * 7 + .8 * Math.sin(a * 3)) * .6 + Math.sin(a * 13 + 1) * .4) * (.003 + .02 * low2) + .0035 * Math.sin(y * 95 + a * 4) * ss(.0, .06, y) + low2 * .012 * Math.abs(Math.cos(a))) + low2 * .006 * Math.sin(a * 9);
  }, -Math.PI * .74, Math.PI * .74, 72));
  const band = new THREE.Mesh(new THREE.TorusGeometry(.121, .0095, 7, 36), cloth(0xb79f78)); band.rotation.x = Math.PI / 2 + .06; band.position.y = .048; hat.add(band);
  // 河原では、短い黒髪に鳥打ち帽。えりと帯も足す
  const japan = new THREE.Group(), feltM = cloth(0x4a4a46), dome = new THREE.SphereGeometry(1, 20, 12);
  { const h = new THREE.Mesh(merge([[dome, 0x15110f, [0, .004, .012], [.1, .122, .102]], [sph, 0x9f7049, [.095, -.02, -.012], [.013, .028, .019]], [sph, 0x9f7049, [-.095, -.02, -.012], [.013, .028, .019]]]), lit({ vertexColors: true }, .25)); japan.add(h);
    const c = new THREE.Mesh(dome, feltM); c.scale.set(.122, .062, .137); c.position.set(0, .088, .002); c.rotation.x = .1; japan.add(c);
    const b = new THREE.Mesh(new THREE.TorusGeometry(.105, .012, 7, 32), feltM); b.scale.z = 1.6; b.rotation.x = Math.PI / 2 + .08; b.position.set(0, .07, .008); japan.add(b);
    const p = new THREE.Mesh(dome, feltM); p.scale.set(.085, .01, .06); p.position.set(0, .078, -.12); p.rotation.x = -.22; japan.add(p); }
  japan.visible = false; head.add(japan);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(.082, .017, 8, 28), cloth(0xe9e4d8)); collar.position.set(0, 1.5, .004); collar.rotation.x = Math.PI / 2 + .12; collar.visible = false; root.add(collar);
  const obi = drape(lerpRows([[.264, .96], [.27, 1.0], [.264, 1.05]], 2), cloth(0x8a7a5c), .78, () => 0); obi.visible = false; root.add(obi);
  function dress(p) { japan.visible = collar.visible = obi.visible = !!p; hat.visible = !p; robeM.color.setHex(p ? 0x3d5273 : 0xdccbad); vestM.color.setHex(p ? 0x2c3442 : 0x5d4131); gloveM.color.setHex(p ? 0xb08a5a : 0x8a5430); lf.material.color.setHex(p ? 0xffe0b0 : 0xffffff); }

  // 腕：1本のなめらかな筒を、毎コマ曲げる
  const RS = 20, SG = 16;
  function limb(m, t0, t1, rad) {
    const g = new THREE.BufferGeometry(), t = [], ix = [];
    for (let j = 0; j <= RS; j++) for (let k = 0; k <= SG; k++) { t.push(k / SG, j / RS); if (j < RS && k < SG) { const q = j * (SG + 1) + k; ix.push(q, q + 1, q + SG + 1, q + 1, q + SG + 2, q + SG + 1); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((RS + 1) * (SG + 1) * 3), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix);
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; root.add(o); return { g, t0, t1, rad };
  }
  const S = new THREE.Vector3(), E = new THREE.Vector3(), F = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(), Q = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function bend(l) {
    const P = l.g.attributes.position; let i = 0;
    for (let j = 0; j <= RS; j++) {
      const t = mix(l.t0, l.t1, j / RS), w = 1 - t; Q.set(0, 0, 0).addScaledVector(S, w * w).addScaledVector(C, 2 * w * t).addScaledVector(F, t * t);
      D.subVectors(C, S).multiplyScalar(w).addScaledVector(Q.clone().subVectors(F, C), t).normalize(); R.crossVectors(D, UP); if (R.lengthSq() < .01) R.set(1, 0, 0); R.normalize(); U.crossVectors(R, D);
      for (let k = 0; k <= SG; k++) { const a = k / SG * 6.28318, r = l.rad(t, a), s = Math.sin(a) * r, c = -Math.cos(a) * r; P.setXYZ(i++, Q.x + R.x * s + U.x * c, Q.y + R.y * s + U.y * c, Q.z + R.z * s + U.z * c); }
    }
    P.needsUpdate = true; l.g.computeVertexNormals();
  }
  const crease = (t, a) => (Math.sin(t * 46 + Math.sin(a) * 2.2 + Math.sin(a * 2 + 1)) * .0048 + Math.sin(t * 27 - Math.cos(a) * 3) * .004) * (.35 + ss(.2, .5, t) * ss(.85, .55, t));
  const sleeve = droop => (t, a) => mix(.083, .058, ss(0, .75, t)) + crease(t, a) + droop * ss(.4, 1, t) * (.6 + .5 * Math.max(0, Math.cos(a)));
  const gaunt = (t, a) => mix(.078, .047, ss(.5, .93, t)) + .0018 * Math.sin(t * 60 + Math.sin(a) * 2) + (t < .53 ? .004 : 0);
  const left = { s: -1, l: [limb(robeM, 0, .72, sleeve(0)), limb(gloveM, .5, .99, gaunt)] }, right = { s: 1, l: [limb(robeM, 0, .95, sleeve(.02))] };
  // こぶし
  const cap = new THREE.CapsuleGeometry(1, 1.6, 4, 8), fistGeo = (c, k) => merge([[sph, c, [0, 0, 0], [.047 * k, .04 * k, .05 * k]], ...[0, 1, 2, 3].map(i => [cap, c, [(-.031 + i * .0205) * k, (.012 - Math.abs(i - 1.3) * .004) * k, -.04 * k], [.0125 * k, .0135 * k, .0135 * k], [.35, 0, 0]]), ...[0, 1, 2, 3].map(i => [cap, c, [(-.031 + i * .0205) * k, -.022 * k, -.036 * k], [.012 * k, .0125 * k, .0125 * k], [-.9, 0, 0]]), [cap, c, [.036 * k, .012 * k, -.022 * k], [.0135 * k, .0145 * k, .0135 * k], [1.25, 0, .45]]]);
  const lf = new THREE.Mesh(fistGeo(0x6f4022, 1.12), lit({ vertexColors: true }, .3)), rf = new THREE.Mesh(fistGeo(0xa9764f, .82), lit({ vertexColors: true }, .3)); root.add(lf, rf);
  function setArm(a, hand, down, up, k, drop) {
    S.set(a.s * .188, 1.375, 0); F.lerpVectors(down, up, k); F.y -= drop;
    E.addVectors(S, F).multiplyScalar(.5); E.x += a.s * .06; E.y -= .13 * k + .02; E.z += .05;
    C.copy(E).multiplyScalar(2).addScaledVector(S, -.5).addScaledVector(F, -.5);
    for (const l of a.l) bend(l);
    hand.position.copy(F); D.subVectors(F, C); hand.rotation.set(Math.atan2(D.y, Math.hypot(D.x, D.z)) * .75, Math.atan2(-D.x, -D.z), 0, 'YXZ');
  }
  const LD = new THREE.Vector3(-.31, .9, -.08), LU = new THREE.Vector3(-.4, 1.52, -.56), RD = new THREE.Vector3(.31, .88, -.05), RU = new THREE.Vector3(.05, 1.575, -.165);
  const fist = new THREE.Vector3(), w2 = new THREE.Vector3(), tmp = new THREE.Vector3();
  function update(raise, whistle, drop) {
    root.updateMatrixWorld();
    setArm(left, lf, LD, LU, raise, drop); fist.copy(F); fist.y += .05;
    setArm(right, rf, RD, RU, whistle, 0);
    return root.localToWorld(w2.copy(fist));
  }
  const upFist = () => root.localToWorld(tmp.copy(LU).setY(LU.y + .05));
  return { root, head, update, upFist, dress };
}
