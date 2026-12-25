// 朝の砂漠と鷹匠。光は頂点の色に焼き込み、影の計算をしない（スマホで軽くするため）。
import * as THREE from '../vendor/three.min.js';

const ss = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const ridge = t => { t -= Math.floor(t); return t < .68 ? ss(0, .68, t) : 1 - ss(.68, 1, t); };
export function ground(x, z) {
  const r = Math.hypot(x, z), wx = x + 9 * Math.sin(z * .037) + 4 * Math.sin(z * .09 + 1), wz = z + 8 * Math.sin(x * .031 + 2);
  let h = 4.2 * ridge((wx * .55 + wz * .83) / 47 + .3) + 1.3 * ridge((wx * .9 - wz * .3) / 21);
  h *= ss(7, 45, r);
  h += ss(12, 90, -z) * 4 + ss(90, 210, r) * (6 + 15 * ridge((x * .8 + wz * .5) / 118 + .12));
  return h;
}
export function createWorld(scene, low) {
  const horizon = new THREE.Color(0xf7cfa2);
  scene.fog = new THREE.Fog(horizon, 45, 290);

  // 空
  const sky = new THREE.SphereGeometry(420, 24, 24), sp = sky.attributes.position, sc = [];
  const stops = [[-1, 0xf7cfa2], [.0, 0xf9d3a4], [.09, 0xf6c7a0], [.22, 0xb9c4c4], [.42, 0x6fa3bd], [.7, 0x3c7ba3], [1, 0x2a6390]].map(([u, c]) => [u, new THREE.Color(c)]);
  const c = new THREE.Color();
  for (let i = 0; i < sp.count; i++) { const u = sp.getY(i) / 420; let k = 0; while (k < stops.length - 2 && u > stops[k + 1][0]) k++; c.copy(stops[k][1]).lerp(stops[k + 1][1], ss(0, 1, (u - stops[k][0]) / (stops[k + 1][0] - stops[k][0]))); sc.push(c.r, c.g, c.b); }
  sky.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
  const skyM = new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); skyM.renderOrder = -10; scene.add(skyM);

  const cv = (s, fn) => { const e = document.createElement('canvas'); e.width = e.height = s; fn(e.getContext('2d'), s); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const sunT = cv(128, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, '#fffdf0'); r.addColorStop(.17, '#fff6d6'); r.addColorStop(.21, 'rgba(255,226,160,.55)'); r.addColorStop(1, 'rgba(255,214,150,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunT, fog: false, depthWrite: false, transparent: true })); sun.position.set(95, 62, -370); sun.scale.setScalar(150); sun.renderOrder = -9; scene.add(sun);

  // 砂地。手前ほど細かい網目にする
  const N = low ? 72 : 110, pos = [], col = [], uv = [], idx = [];
  const map = u => Math.sign(u) * Math.pow(Math.abs(u), 1.9) * 330;
  const L = new THREE.Vector3(.82, .5, -.1).normalize(), lit = new THREE.Color(0xf6bd78), shade = new THREE.Color(0xa9654c), n = new THREE.Vector3();
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = map(i / N * 2 - 1), z = map(j / N * 2 - 1), h = ground(x, z), e = .6 + Math.hypot(x, z) * .012;
    n.set(ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)).normalize();
    c.copy(shade).lerp(lit, ss(.18, .72, n.dot(L)));
    pos.push(x, h, z); col.push(c.r, c.g, c.b); uv.push(x / 5, z / 5);
    if (i < N && j < N) { const a = j * (N + 1) + i; idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
  }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.setIndex(idx);
  const rip = cv(256, (g, s) => { const d = g.createImageData(s, s); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const a = Math.PI * 2 / s, w = Math.sin(a * (y * 7 + 9 * Math.sin(a * x) + 5 * Math.sin(a * (2 * x + y)))), v = 236 + 15 * w + Math.random() * 7, k = (y * s + x) * 4; d.data[k] = d.data[k + 1] = d.data[k + 2] = v; d.data[k + 3] = 255; } g.putImageData(d, 0, 0); });
  rip.wrapS = rip.wrapT = THREE.RepeatWrapping; rip.anisotropy = low ? 2 : 6;
  scene.add(new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, map: rip })));

  // 岩と枯れ草
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler();
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0xa8704f, flatShading: true }), 16);
  for (let i = 0; i < 16; i++) { const a = (rnd() - .5) * 2.4, r = 14 + rnd() * 60, x = Math.sin(a) * r, z = -Math.cos(a) * r, s = .25 + rnd() * .9; m4.compose(new THREE.Vector3(x, ground(x, z) + s * .1, z), q.setFromEuler(eu.set(rnd() * 3, rnd() * 3, 0)), new THREE.Vector3(s * 1.5, s * .8, s)); rocks.setMatrixAt(i, m4); }
  rocks.frustumCulled = false; scene.add(rocks);
  const gp = [], tufts = low ? 26 : 60;
  for (let i = 0; i < tufts; i++) { const a = (rnd() - .5) * 2.6, r = 6 + rnd() * 34, x = Math.sin(a) * r, z = -Math.cos(a) * r, y = ground(x, z) - .02; for (let k = 0; k < 9; k++) { const b = rnd() * 6.28, l = .25 + rnd() * .4, w = .014, dx = Math.cos(b), dz = Math.sin(b); gp.push(x - dz * w, y, z + dx * w, x + dz * w, y, z - dx * w, x + dx * l * .5, y + l, z + dz * l * .5); } }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
  scene.add(new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ color: 0x8a6a3c, side: THREE.DoubleSide })));

  scene.add(new THREE.HemisphereLight(0xcfe4f2, 0xf0bd8c, 2.0));
  const dl = new THREE.DirectionalLight(0xffe2b4, 2.6); dl.position.set(8, 7, 5); scene.add(dl);

  // 鷹の影（鳥の形）と、鷹匠の足もとの影
  const birdT = cv(128, (g, s) => { g.translate(s / 2, s / 2); g.fillStyle = '#fff'; g.filter = 'blur(1px)'; g.beginPath(); g.ellipse(0, 2, 6, 24, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(0, -14); g.quadraticCurveTo(30, -26, 60, 8); g.quadraticCurveTo(28, 2, 0, 12); g.quadraticCurveTo(-28, 2, -60, 8); g.quadraticCurveTo(-30, -26, 0, -14); g.fill(); });
  const sh = (t, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4a2430, alphaMap: t, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.renderOrder = 1; scene.add(m); return m; };
  const shadow = sh(birdT, .6);
  const blob = cv(64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, '#fff'); r.addColorStop(.5, '#999'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
  const foot = sh(blob, .5); foot.position.set(-1.5, .03, 0); foot.scale.set(4.6, 1, 1.1);
  return { shadow };
}

// 鷹匠。衣装は飾りのない無地にする
export function createFalconer() {
  const root = new THREE.Group();
  const M = c => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });
  const robe = M(0xe9dcc4), vest = M(0x6a4632), cloth = M(0xf4ecdd), glove = M(0x6b3a20), skin = M(0xb98260);
  const lathe = (pts, m, sz) => { const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 18), m); o.scale.z = sz; root.add(o); return o; };
  lathe([[.33, 0], [.3, .35], [.25, .85], [.235, 1.05], [.245, 1.3], [.2, 1.43], [.07, 1.5]], robe, .72);
  lathe([[.262, .86], [.25, 1.05], [.262, 1.28], [.215, 1.437], [.08, 1.507]], vest, .78);
  const head = new THREE.Group(); head.position.y = 1.64; root.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(.105, 14, 12), skin); face.scale.set(.92, 1.15, 1); face.position.z = -.012; head.add(face);
  // 頭に巻いた無地の布。後ろへ垂れ、顔の側は開ける
  const drape = new THREE.Mesh(new THREE.LatheGeometry([[.001, .15], [.06, .143], [.105, .1], [.123, .03], [.128, -.05], [.15, -.14], [.185, -.22]].map(p => new THREE.Vector2(...p)), 22, -Math.PI * .72, Math.PI * 1.44), cloth); drape.scale.z = 1.05; head.add(drape);
  const band = new THREE.Mesh(new THREE.TorusGeometry(.119, .011, 6, 22), M(0xcdb58c)); band.rotation.x = Math.PI / 2; band.position.y = .055; head.add(band);

  const cyl = (r0, r1, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 1, 10).rotateX(Math.PI / 2).translate(0, 0, .5), m); root.add(o); return o; };
  const ball = (r, m) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), m); root.add(o); return o; };
  const arm = (s, gl) => ({ s, up: cyl(.075, .068, robe), lo: cyl(.074, .06, robe), el: ball(.079, robe), fist: ball(gl ? .07 : .046, gl ? glove : skin), cuff: gl ? cyl(.09, .066, glove) : null });
  const left = arm(-1, true), right = arm(1, false);
  const S = new THREE.Vector3(), E = new THREE.Vector3(), F = new THREE.Vector3(), tmp = new THREE.Vector3(), w1 = new THREE.Vector3(), w2 = new THREE.Vector3();
  const span = (o, a, b) => { o.position.copy(a); o.scale.z = a.distanceTo(b); o.lookAt(root.localToWorld(tmp.copy(b))); };
  function setArm(a, down, up, k, drop) {
    S.set(a.s * .215, 1.385, 0); F.lerpVectors(down, up, k); F.y -= drop;
    E.addVectors(S, F).multiplyScalar(.5); E.x += a.s * .05; E.y -= .1 * k + .02; E.z += .03;
    span(a.up, S, E); span(a.lo, E, F); a.el.position.copy(E); a.fist.position.copy(F);
    if (a.cuff) { w1.lerpVectors(E, F, .3); span(a.cuff, w1, F); }
  }
  const LD = new THREE.Vector3(-.33, .9, -.08), LU = new THREE.Vector3(-.4, 1.52, -.56), RD = new THREE.Vector3(.33, .88, -.05), RU = new THREE.Vector3(.05, 1.57, -.16);
  const fist = new THREE.Vector3();
  function update(raise, whistle, drop) {
    root.updateMatrixWorld();
    setArm(left, LD, LU, raise, drop); fist.copy(F); fist.y += .062;
    setArm(right, RD, RU, whistle, 0);
    return root.localToWorld(w2.copy(fist));
  }
  const upFist = () => root.localToWorld(tmp.copy(LU).setY(LU.y + .062));
  return { root, head, update, upFist };
}
