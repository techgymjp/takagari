// 鷹の形と、体の動き。鼻先が +Z、上が +Y。
import * as THREE from '../vendor/three.min.js';

const SLATE = [.17, .20, .26], DARK = [.07, .08, .11], CREAM = [.93, .86, .74], BAR = [.36, .30, .27], GOLD = [.96, .70, .16];

class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  v(x, y, z, nx, ny, nz, c) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(...c); return this.p.length / 3 - 1; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
  // 羽根1枚。表は濃く、裏は淡い縞。表裏で別の面にして色を変える
  feather(x, y, z, ang, len, wid, segs = 6) {
    const dx = Math.sin(ang), dz = -Math.cos(ang), sx = -dz, sz = dx;
    for (const top of [1, 0]) {
      const base = this.p.length / 3;
      for (let k = 0; k <= segs; k++) {
        const u = k / segs, w = wid * (u < .7 ? .75 + .25 * Math.sin(u / .7 * Math.PI / 2) : Math.cos((u - .7) / .3 * Math.PI / 2 * .92));
        const c = top ? (u > .8 ? DARK : SLATE.map(q => q * (.9 + .25 * (k % 2)))) : (u > .88 ? BAR : k % 2 ? CREAM : CREAM.map((q, j) => (q + BAR[j]) / 2));
        const cx = x + dx * len * u, cz = z + dz * len * u, cy = y - .02 * u * u;
        for (const s of [-1, 1]) this.v(cx + sx * w * s / 2, cy, cz + sz * w * s / 2, 0, top ? 1 : -1, 0, c);
        if (k < segs) { const a = base + k * 2; top ? this.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) : this.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
    }
  }
  // 前後に並ぶ輪をつないだ胴。rings: [z, y, 横半径, 縦半径]
  tube(rings, color, seg = 12, sub = 1) {
    if (sub > 1) rings = rings.flatMap((r, i) => i === rings.length - 1 ? [r] : Array.from({ length: sub }, (_, j) => r.map((q, h) => q + (rings[i + 1][h] - q) * j / sub)));
    const base = this.p.length / 3;
    rings.forEach(([z, y, rx, ry], r) => {
      for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); this.v(s * rx, y + c * ry, z, s, c, 0, color(c, r / (rings.length - 1), k)); }
    });
    for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < seg; k++) { const a = base + r * (seg + 1) + k, b = a + seg + 1; this.i.push(a, b, a + 1, a + 1, b, b + 1); }
  }
}
const mix = (a, b, t) => a + (b - a) * t;
const ease = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

export function createFalcon() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x15120f });
  const both = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x15120f });
  const mesh = (g, m = mat) => new THREE.Mesh(g.build(), m);
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);

  // 胴
  let g = new Geo();
  const belly = (c, u, k) => c > .25 ? SLATE : c > -.1 ? SLATE.map((q, j) => mix(q, CREAM[j], .5)) : CREAM.map((q, j) => mix(q, BAR[j], u < .74 && Math.round(u * 28) % 2 ? .62 : 0));
  g.tube([[-.24, .015, .004, .004], [-.2, .01, .028, .022], [-.13, 0, .05, .045], [-.05, -.006, .068, .066], [.03, -.008, .077, .076], [.1, -.002, .07, .07], [.155, .014, .05, .052], [.19, .022, .036, .038]], belly, 14, 4);
  const torso = mesh(g, both); body.add(torso);

  // 頭
  const head = new THREE.Group(); head.position.set(0, .024, .185); head.rotation.order = 'YXZ';
  g = new Geo();
  const hc = (c, u, k) => c > .1 ? DARK : (u > .3 && u < .75 && Math.abs(Math.sin(k / 14 * Math.PI * 2)) > .55 && c > -.75) ? (u > .5 && u < .68 ? DARK : CREAM) : CREAM;
  g.tube([[-.03, .0, .03, .032], [-.01, .008, .042, .043], [.015, .014, .048, .046], [.038, .014, .045, .043], [.058, .01, .035, .034], [.072, .004, .021, .021], [.08, .001, .006, .006]], hc, 14);
  g.tube([[.066, .003, .014, .013], [.08, .001, .012, .012]], () => GOLD, 8);
  g.tube([[.079, .001, .012, .012], [.092, -.003, .008, .010], [.1, -.012, .003, .006], [.1, -.02, .0005, .001]], () => [.16, .17, .2], 8);
  head.add(mesh(g, both));
  const eyeG = new THREE.SphereGeometry(.0125, 8, 6), eyeM = new THREE.MeshBasicMaterial({ color: 0x0b0705 }), ringM = new THREE.MeshBasicMaterial({ color: 0xf3bd35 }), glM = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const s of [-1, 1]) {
    const r = new THREE.Mesh(eyeG, ringM); r.position.set(s * .0345, .021, .045); r.scale.set(.75, 1.15, 1.15);
    const e = new THREE.Mesh(eyeG, eyeM); e.position.set(s * .0375, .021, .047);
    const h = new THREE.Mesh(eyeG, glM); h.position.set(s * .045, .027, .054); h.scale.setScalar(.27);
    head.add(r, e, h);
  }
  body.add(head);

  // 尾
  const tail = new THREE.Group(); tail.position.set(0, .008, -.19);
  const tailF = [];
  g = new Geo(); g.feather(0, 0, 0, 0, .2, .034);
  const tg = g.build();
  for (let k = -3; k <= 3; k++) { const f = new THREE.Mesh(tg, mat); f.position.y = -Math.abs(k) * .002; tail.add(f); tailF.push([f, k]); }
  body.add(tail);

  // 翼。片側を作り、反対側は鏡写しにする
  const armG = new Geo(), handG = new Geo();
  for (let k = 0; k < 8; k++) armG.feather(.005 + k * .032, -.004 - k * .0006, -.02, .05 + k * .025, .16 + .003 * k, .046);
  for (let k = 0; k < 7; k++) armG.feather(.0 + k * .036, .005, .02, .1, .09, .05, 3);
  armG.tube([[-.03, .004, .001, .001]], () => SLATE, 3);
  for (let k = 0; k < 10; k++) { const u = k / 9; handG.feather(u * .1, -.003 + k * .0008, -.02 + u * .012, .2 + u * 1.13, .17 + .2 * Math.pow(u, 1.2) - (k === 9 ? .025 : 0), .04 - .008 * u); }
  for (let k = 0; k < 4; k++) handG.feather(k * .03, .006, .02 - k * .003, .35 + k * .2, .1, .046, 3);
  const bone = (len, r0, r1, z) => { const b = new THREE.CylinderGeometry(r1, r0, len, 6); b.rotateZ(-Math.PI / 2); b.translate(len / 2, .002, z); const c = []; for (let k = 0; k < b.attributes.position.count; k++) c.push(...(b.attributes.normal.getY(k) > -.2 ? SLATE : CREAM)); b.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return b; };
  const ag = armG.build(), hg = handG.build(), ab = bone(.24, .024, .014, .012), hb = bone(.13, .014, .006, .01);
  const wings = [];
  for (const s of [1, -1]) {
    const side = new THREE.Group(); side.scale.x = s;
    const arm = new THREE.Group(), hand = new THREE.Group();
    arm.position.set(.045, .03, .075); arm.rotation.order = 'YZX';
    hand.position.set(.235, 0, 0); hand.rotation.order = 'YZX';
    arm.add(new THREE.Mesh(ag, mat), new THREE.Mesh(ab, mat), hand);
    hand.add(new THREE.Mesh(hg, mat), new THREE.Mesh(hb, mat));
    side.add(arm); body.add(side); wings.push({ arm, hand });
  }
  // たたんだ翼
  const folded = new THREE.Group();
  g = new Geo();
  g.tube([[-.33, .02, .001, .001], [-.25, .026, .008, .014], [-.14, .02, .016, .034], [-.03, .012, .02, .05], [.06, .012, .019, .05], [.115, .016, .003, .02]], (c, u, k) => u < .3 ? DARK : SLATE.map(q => q * (1 + .28 * ((k + Math.round(u * 5)) % 2))), 8);
  const fg = g.build();
  for (const s of [-1, 1]) { const m = new THREE.Mesh(fg, both); m.position.x = s * .062; m.rotation.y = -s * .12; folded.add(m); }
  body.add(folded);

  // 足と鈴
  const legs = new THREE.Group();
  const legM = new THREE.MeshLambertMaterial({ color: 0xe0a52a }), pantM = new THREE.MeshLambertMaterial({ color: 0xe4d6bd }), bellM = new THREE.MeshLambertMaterial({ color: 0xffcf4a, emissive: 0x5a3c00 }), strapM = new THREE.MeshLambertMaterial({ color: 0x5a2f1b });
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 6), sph = new THREE.SphereGeometry(1, 7, 5);
  const add = (geo, m, x, y, z, sx, sy, sz, p = legs, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.x = rx; p.add(o); return o; };
  for (const s of [-1, 1]) {
    add(sph, pantM, s * .034, -.06, 0, .025, .05, .03);
    add(cyl, legM, s * .034, -.115, .004, .0075, .07, .0075);
    for (const d of [-.014, 0, .014]) add(cyl, legM, s * .034 + d, -.15, .018, .006, .045, .006, legs, 1.35);
    add(sph, bellM, s * .05, -.115, -.006, .013, .013, .013);
    add(cyl, strapM, s * .034, -.17, -.02, .003, .11, .003, legs, .25);
  }
  root.add(legs);

  const q = new THREE.Quaternion(), v = new THREE.Vector3();
  const pose = { flap: .4, rate: 3, ph: 0, dihedral: .08, sweep: .12, fold: 0, pitch: 0, fan: .1, legs: 0, headY: 0, headX: 0, headZ: 0, beat: 0 };
  function update(dt) {
    const p = pose, old = p.ph;
    p.ph += dt * p.rate * Math.PI * 2;
    p.beat = Math.floor((p.ph + 1.57) / 6.283) !== Math.floor((old + 1.57) / 6.283) && p.flap > .15 ? 1 : 0;
    const open = 1 - ease(.25, .85, p.fold);
    for (const w of wings) {
      w.arm.rotation.z = p.dihedral + Math.sin(p.ph) * p.flap * .8 - (1 - open) * .3;
      w.arm.rotation.y = p.sweep + (1 - open) * 1.2;
      w.arm.scale.setScalar(Math.max(.001, .25 + .75 * open)); w.arm.visible = open > .03;
      w.hand.rotation.z = Math.sin(p.ph - 1) * p.flap * .75 - p.dihedral * .3;
      w.hand.rotation.y = p.sweep * .9 + (1 - open) * .5;
    }
    const f = ease(.45, .95, p.fold); folded.visible = f > .02; folded.scale.setScalar(Math.max(.001, f));
    for (const [m, k] of tailF) { m.rotation.y = -k * (.045 + p.fan * .17); }
    body.rotation.x = -p.pitch;
    tail.rotation.x = -p.pitch * .12;
    legs.visible = p.legs > .02; legs.scale.setScalar(Math.max(.01, p.legs)); legs.rotation.x = -(1 - p.fold) * .7;
    head.rotation.set(p.headX, p.headY, p.headZ);
  }
  // 顔を world 上の点へ向ける
  function aim(point, k) {
    body.getWorldQuaternion(q).invert(); head.getWorldPosition(v); v.subVectors(point, v).normalize().applyQuaternion(q);
    const y = Math.max(-2.1, Math.min(2.1, Math.atan2(v.x, v.z))), x = Math.max(-1.1, Math.min(1.35, -Math.asin(v.y)));
    pose.headY = mix(pose.headY, y, k); pose.headX = mix(pose.headX, x, k);
  }
  return { root, body, torso, pose, update, aim };
}
