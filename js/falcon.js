// 鷹の形と、体の動き。鼻先が +Z、上が +Y。寸法は実物のハヤブサに近づけてある（メートル）。
import * as THREE from '../vendor/three.min.js';
import { mix, ss, rng, noise, canvasTex, pixelTex, lit, sweep, smooth, merge } from './kit.js';

const rgb = (c, k = 1) => `rgb(${c.map(v => Math.round(Math.min(255, v * k)))})`;
const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
// 羽の色。[若い（茶色、縦の斑）, 年長（青灰色、横の縞）, 白いシロハヤブサ]
const PAL = [
  { SLATE: [112, 88, 68], DARK: [58, 43, 34], CREAM: [238, 216, 180], BUFF: [220, 184, 134], MARK: [74, 50, 34], CAP: [70, 52, 40], EDGE: .5 },
  { SLATE: [78, 88, 104], DARK: [34, 38, 47], CREAM: [240, 228, 205], BUFF: [226, 200, 160], MARK: [62, 50, 46], CAP: [40, 44, 54], EDGE: .32 },
  { SLATE: [226, 224, 218], DARK: [150, 148, 146], CREAM: [250, 248, 242], BUFF: [242, 236, 224], MARK: [66, 64, 66], CAP: [228, 225, 218], EDGE: .7 },
];
let { SLATE, DARK, CREAM, BUFF, MARK, CAP, EDGE } = PAL[1], kind = 1;

// うろこのように重なる小羽。u=.5 が腹、0と1が背。上が頭
function plumage(w, h, rows, cols, pick) {
  const r = rng(17);
  return canvasTex(w, h, g => {
    const cw = w / cols, ch = h / rows;
    for (let j = rows; j >= -1; j--) for (let i = -1; i <= cols; i++) {
      const x = (i + (j & 1 ? .5 : 0) + .5 + (r() - .5) * .22) * cw, y = (j + (r() - .5) * .22) * ch, u = ((x / w) % 1 + 1) % 1, v = 1 - (j + .5) / rows;
      const f = pick(u, v, r()), W = cw * .72, L = ch * 2.1;
      g.save(); g.translate(x, y); g.rotate((r() - .5) * .16);
      g.beginPath(); g.moveTo(-W * .8, -ch * .3); g.bezierCurveTo(-W, L * .6, -W * .5, L, 0, L); g.bezierCurveTo(W * .5, L, W, L * .6, W * .8, -ch * .3); g.closePath();
      const gr = g.createLinearGradient(0, 0, 0, L); gr.addColorStop(0, rgb(f.c, .72)); gr.addColorStop(.6, rgb(f.c, 1)); gr.addColorStop(.86, rgb(f.c, 1.04)); gr.addColorStop(1, rgb(f.e)); g.fillStyle = gr; g.fill();
      g.clip();
      if (f.bar) { g.fillStyle = rgb(MARK); g.globalAlpha = f.bar; g.beginPath(); g.ellipse(0, L * .73, W * .85, ch * .2, 0, 0, 7); g.fill(); }
      if (f.drop) { g.fillStyle = rgb(MARK); g.globalAlpha = f.drop; g.beginPath(); g.ellipse(0, L * .72, W * .16, ch * .34, 0, 0, 7); g.fill(); }
      g.globalAlpha = .13; g.strokeStyle = '#000'; g.lineWidth = Math.max(.6, w / 900); g.beginPath(); for (let k = -4; k <= 4; k++) { g.moveTo(k * W * .05, 0); g.lineTo(k * W * .24, L); } g.stroke();
      g.restore();
    }
  });
}
// 長い羽根の絵。横に4種類：風切の表、風切の裏、雨覆の表、雨覆の裏。上が先
function featherAtlas(s) {
  return pixelTex(s, s, (x, y) => {
    const cell = Math.min(3, Math.floor(x * 4)), u = x * 4 - cell, v = y, d = Math.abs(u - (cell < 2 ? .4 : .5));
    const barb = noise((u * .25 + v * (u < .4 ? -.35 : .35) + 2) % 1, v, 64, 8) * .22 + .89, grain = noise(x, y, 128) * .1 + .95;
    const wav = v * 9 + d * .9 + noise(x, y, 16) * .25, band = ss(.28, .42, Math.abs((wav % 1) - .5));
    const edge = ss(.38, .5, Math.abs(u - .5)), tip = ss(.93, .99, v);
    let c;
    if (cell === 0) c = blend(blend(blend(SLATE, DARK, .35 + v * .5), SLATE, band * .25), CREAM, Math.max(edge * .14, tip * .45));
    if (cell === 1) c = blend(blend([196, 184, 166], [96, 88, 86], band * (.85 - .2 * v)), DARK, ss(.75, 1, v) * .6);
    if (cell === 2) c = blend(blend(SLATE, DARK, band * .42 + .1), CREAM, Math.max(edge, ss(.86, 1, v)) * .3);
    if (cell === 3) c = blend(blend(CREAM, MARK, band * .55), CREAM, tip * .6);
    const shaft = 1 - ss(.0, .035, d); c = blend(c, cell & 1 ? [236, 226, 206] : [24, 24, 28], shaft * .7);
    return c.map(q => q * barb * grain);
  });
}
function headTex() {
  return pixelTex(256, 256, (u, v) => {
    const a = Math.min(u, 1 - u) * Math.PI * 2, n = noise(u, v, 24, 20) - .5, f = noise(u, v, 90, 26);
    const cap = 1 - ss(1.22, 1.42, a + n * .3 - ss(.35, 0, v) * .5), nape = 1 - ss(.05, .2, v + n * .1);
    const malar = ss(.4, .47, v + n * .05) * (1 - ss(.6, .68, v + n * .05 + (a - 1.4) * .08)) * (1 - ss(1.95, 2.3, a + n * .3));
    let c = blend(CREAM, BUFF, ss(1.2, 1.9, a) * .25 * (1 - ss(2, 2.6, a)));
    c = blend(c, CAP, Math.max(cap, malar * (kind === 2 ? .2 : 1), nape * (1 - ss(1.9, 2.4, a))));
    return c.map(q => q * (.82 + f * .3));
  });
}

// 羽根を並べて1枚の翼にする
class Feathers {
  constructor() { this.p = []; this.n = []; this.t = []; this.i = []; }
  add(x, y, z, ang, len, wid, { cell = 0, seg = 7, top = 1, bot = 1, curl = .03, droop = 0, point = .3 } = {}) {
    const dx = Math.sin(ang), dz = -Math.cos(ang), sx = -dz, sz = dx;
    for (const face of [1, -1]) {
      if (face > 0 ? !top : !bot) continue;
      const base = this.p.length / 3, c = cell + (face > 0 ? 0 : 1);
      for (let k = 0; k <= seg; k++) {
        const u = k / seg, w = wid * (u < 1 - point ? .62 + .38 * Math.sin(Math.min(1, u / .45) * Math.PI / 2) : Math.sqrt(Math.max(.012, 1 - ((u - 1 + point) / point) ** 2)));
        for (let j = 0; j < 3; j++) {
          const s = j - 1, q = s * w * .5, yy = y - curl * u * u * (len / .2) - droop * u + (j === 1 ? wid * .07 : 0) + s * wid * .035;
          this.p.push(x + dx * len * u + sx * q, yy + face * .0004, z + dz * len * u + sz * q);
          this.n.push(sx * s * .35 * face, face, sz * s * .35 * face); this.t.push((c + .04 + (s + 1) * .46) / 4, .01 + u * .98);
          if (k < seg && j < 2) { const a = base + k * 3 + j, b = a + 3; face > 0 ? this.i.push(a, a + 1, b, a + 1, b + 1, b) : this.i.push(a, b, a + 1, a + 1, b, b + 1); }
        }
      }
    }
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setIndex(this.i); return g; }
}

const s2 = s => s * .044;
// 1羽分の模様。初めて使う時だけ描き、あとは使い回す
const made = [];
function skin(k, low) {
  if (made[k]) return made[k];
  kind = k; ({ SLATE, DARK, CREAM, BUFF, MARK, CAP, EDGE } = PAL[k]);
  const S = low ? 512 : 1024, spot = k === 2;
  return made[k] = {
    feather: featherAtlas(low ? 256 : 512), head: headTex(),
    body: plumage(S, S, 30, 30, (u, v, r) => {
      const d = Math.abs(u - .5) * 2, back = ss(.5, .64, d + (r - .5) * .08), j = .92 + r * .16;
      if (back > .5) return { c: blend(SLATE, DARK, .1 + r * .25).map(q => q * j), e: blend(SLATE, CREAM, EDGE), drop: spot && r > .3 ? .8 : 0 };
      const chest = k === 0 ? 1 : ss(.62, .78, v), c = blend(CREAM, BUFF, chest * .35 + r * .12).map(q => q * j);
      return { c, e: blend(c, [255, 250, 238], .5), bar: spot ? 0 : (1 - chest) * .82 * ss(.1, .22, v), drop: spot ? (r > .72 ? .5 : 0) : chest * (1 - ss(.86, .93, v)) * (r > (k ? .35 : .12) ? .75 : 0) };
    }),
    mantle: plumage(low ? 256 : 512, 512, 17, 22, (u, v, r) => ({ c: blend(SLATE, DARK, .05 + r * .3), e: blend(SLATE, CREAM, EDGE + .1), bar: spot ? .7 : k ? .28 : .12 })),
  };
}

export function createFalcon(low, first = 1) {
  const K0 = skin(first, low);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const featherM = lit({ map: K0.feather, emissive: 0x17130f }, .35), dual = lit({ map: featherM.map, emissive: 0x17130f, side: THREE.DoubleSide }, .35);
  const partM = lit({ vertexColors: true, side: THREE.DoubleSide }, .25);

  // 胴
  const bodyM = lit({ emissive: 0x14110e, side: THREE.DoubleSide, map: K0.body }, .4);
  const torso = new THREE.Mesh(sweep(smooth([[-.245, .012, .006, .005], [-.2, .009, .027, .022], [-.13, .002, .049, .046], [-.05, -.007, .066, .066], [.035, -.012, .077, .078], [.1, -.006, .074, .075], [.15, .008, .06, .062], [.19, .02, .05, .051], [.225, .028, .034, .036]], 3), 24), bodyM); body.add(torso);

  const headM = lit({ map: K0.head, emissive: 0x100e0c, side: THREE.DoubleSide }, .35);
  // 頭：平たい頭頂、目の上のひさし、かぎ形のくちばし
  const head = new THREE.Group(); head.position.set(0, .03, .195); head.rotation.order = 'YXZ'; head.scale.setScalar(1.1);
  head.add(new THREE.Mesh(sweep(smooth([[-.045, -.006, .03, .032], [-.022, .006, .0425, .042], [.004, .012, .047, .044], [.028, .013, .0455, .042], [.05, .009, .037, .035], [.066, .004, .025, .0245], [.077, .001, .015, .0155]], 3), 24), headM));
  const sph = new THREE.SphereGeometry(1, 14, 10), bits = [];
  bits.push([sweep(smooth([[.066, .003, .0165, .017], [.074, .002, .0145, .0155], [.081, .001, .0128, .0135]], 2), 12, () => [.78, .52, .06]), null, [0, 0, 0]]);
  bits.push([sweep(smooth([[.079, .001, .0125, .0132], [.088, -.0005, .0112, .0118], [.097, -.006, .0082, .0085], [.1025, -.014, .0046, .005], [.1035, -.0225, .0007, .0009]], 3), 12, u => [mix(.3, .03, u), mix(.36, .03, u), mix(.43, .04, u)]), null, [0, 0, 0]]);
  bits.push([sweep(smooth([[.074, -.009, .0095, .005], [.088, -.0125, .0072, .0035], [.096, -.0145, .002, .001]], 2), 8, () => [.22, .25, .3]), null, [0, 0, 0]]);
  for (const s of [-1, 1]) {
    bits.push([sph, 0xc9921c, [s * .0368, .0165, .0405], [.0052, .0118, .0122], [0, s * .28, 0]]);
    bits.push([sph, 0x23262e, [s * .0355, .0285, .042], [.0085, .0042, .0185], [.16, s * .28, s * -.35]]);
    bits.push([sph, 0x0a0a0c, [s * .0085, .0045, .0815], .0021]);
  }
  head.add(new THREE.Mesh(merge(bits), partM));
  const eyes = [], glints = [];
  for (const s of [-1, 1]) { eyes.push([sph, 0x070403, [s * .0382, .0165, .0418], [.0066, .0098, .0098], [0, s * .28, 0]]); glints.push([sph, 0xffffff, [s * .0443, .0212, .0462], .0021]); }
  // 目隠しの革帽子（フード）
  const hood = new THREE.Group(), hl = 0x6e2f1c;
  hood.add(new THREE.Mesh(merge([[sph, hl, [0, .012, .012], [.0535, .0505, .0585]], [sph, 0x3f1a10, [s2(-1), .012, .036], [.012, .024, .024]], [sph, 0x3f1a10, [s2(1), .012, .036], [.012, .024, .024]], [new THREE.CylinderGeometry(.004, .007, .026, 8), 0xc79a45, [0, .07, .004]], [sph, 0xc79a45, [0, .085, .004], [.008, .01, .008]]]), partM)); hood.visible = false; head.add(hood);
  head.add(new THREE.Mesh(merge([...eyes, ...glints]), new THREE.MeshBasicMaterial({ vertexColors: true })));
  body.add(head);

  // 尾
  const tail = new THREE.Group(); tail.position.set(0, .008, -.19); const tailF = [];
  let f = new Feathers(); f.add(0, 0, 0, 0, .175, .034, { point: .2, curl: .01 }); const tg = f.build();
  for (let k = -5; k <= 5; k++) { const m = new THREE.Mesh(tg, featherM); m.position.y = -Math.abs(k) * .0013; tail.add(m); tailF.push([m, k]); }
  body.add(tail);

  // 翼。片側を作り、反対側は鏡写しにする
  const A = new Feathers(), B = new Feathers();
  for (let k = 0; k < 13; k++) A.add(.002 + k * .0195, -.0012 * (k % 2), -.012, .02 + k * .018, .165 - .002 * k, .037, { point: .16, curl: .028 });
  const covers = (F, n, x0, x1, z, len, wid, y, a0, a1) => { for (let k = 0; k < n; k++) { const u = k / (n - 1), o = { cell: 2, seg: 4, point: .45, curl: .012 }; F.add(mix(x0, x1, u), y + (k % 2) * .0008, z, mix(a0, a1, u), len, wid, { ...o, bot: 0 }); F.add(mix(x0, x1, u), -y - .003 - (k % 2) * .0008, z, mix(a0, a1, u), len, wid, { ...o, top: 0 }); } };
  covers(A, 13, .0, .245, .004, .088, .031, .005, .02, .24); covers(A, 14, -.004, .245, .017, .062, .027, .009, .02, .2); covers(A, 16, -.006, .243, .029, .04, .024, .0125, .02, .15); covers(A, 16, -.006, .243, .036, .027, .022, .0145, 0, .1);
  for (let k = 0; k < 10; k++) { const u = k / 9; B.add(u * .105, .001 * (k % 2) + k * .0006, -.012 + u * .02, .22 + u * 1.12, .165 + .215 * Math.pow(u, 1.15) - (k === 9 ? .02 : 0), .037 - .009 * u, { point: mix(.2, .5, u), curl: .02, seg: 8 }); }
  covers(B, 10, 0, .108, .004, .095, .029, .005, .26, 1.2); covers(B, 9, 0, .1, .016, .062, .025, .009, .26, 1.1); covers(B, 9, 0, .1, .026, .036, .021, .012, .2, 1.0);
  const bone = (len, r0, r1, z) => { const g = sweep(smooth([[0, 0, r0, r0 * .8], [len * .5, 0, mix(r0, r1, .5), mix(r0, r1, .5) * .8], [len, 0, r1, r1 * .7]], 2), 8); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .56 + u.getY(i) * .12, .4 + (u.getX(i) % 1) * .1); g.rotateY(Math.PI / 2); g.translate(0, 0, z); return g; };
  const ag = A.build(), hg = B.build(), ab = bone(.24, .022, .014, .03), hb = bone(.125, .014, .005, .022), wings = [];
  for (const s of [1, -1]) {
    const side = new THREE.Group(), arm = new THREE.Group(), hand = new THREE.Group(); side.scale.x = s;
    arm.position.set(.042, .03, .07); arm.rotation.order = 'YZX'; hand.position.set(.235, 0, 0); hand.rotation.order = 'YZX';
    arm.add(new THREE.Mesh(ag, featherM), new THREE.Mesh(ab, featherM), hand); hand.add(new THREE.Mesh(hg, featherM), new THREE.Mesh(hb, featherM));
    side.add(arm); body.add(side); wings.push({ arm, hand });
  }
  // たたんだ翼：肩から背をおおい、先は尾の近くまで届く
  const folded = new THREE.Group();
  const mantleM = lit({ emissive: 0x100e0c, side: THREE.DoubleSide, map: K0.mantle }, .4);
  const shell = sweep(smooth([[-.2, .008, .004, .012], [-.13, .012, .013, .034], [-.04, .008, .02, .053], [.045, .004, .023, .058], [.105, .006, .019, .046], [.14, .012, .006, .018]], 3), 16);
  f = new Feathers();
  for (let k = 0; k < 7; k++) f.add(.004 - k * .0035, .002 * k, -.06 - .012 * k, 0, .255 - k * .017, .031, { point: .32, curl: .004, seg: 6 });
  const fp = f.build();
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.scale.x = s; g.position.set(s * .056, .006, 0); g.rotation.set(.03, -s * .17, 0);
    const pr = new THREE.Mesh(fp, dual); pr.rotation.z = -1.12; pr.position.set(.004, .022, 0);
    const sh = new THREE.Mesh(shell, mantleM); sh.rotation.z = .12; g.add(sh, pr); folded.add(g);
  }
  body.add(folded);

  // 足：羽毛のもも、黄色い足指、黒いつめ、革ひもと鈴
  const legs = new THREE.Group(), L = [], cone = new THREE.ConeGeometry(1, 1, 6), cyl = new THREE.CylinderGeometry(1, 1, 1, 8);
  for (const s of [-1, 1]) {
    const x = s * .034;
    L.push([sph, 0xdccaa9, [x, -.05, -.002], [.027, .05, .031]], [sph, 0xcfb994, [x, -.085, .001], [.016, .026, .018]]);
    L.push([cyl, 0xd09a22, [x, -.12, .003], [.0072, .05, .0078]], [sph, 0xd09a22, [x, -.147, .004], [.0105, .0085, .012]]);
    for (const [a, l] of [[-.55, .036], [0, .042], [.55, .036], [Math.PI, .026]]) {
      const sx = Math.sin(a), cz = Math.cos(a);
      for (let j = 0; j < 4; j++) { const u = (j + .6) / 4; L.push([sph, j % 2 ? 0xd9a52c : 0xc48f1c, [x + sx * l * u, -.151 - u * u * .010, .005 + cz * l * u], [.0062 - u * .0012, .0056, .0074], [0, a, 0]]); }
      L.push([cone, 0x0f0e10, [x + sx * l * 1.13, -.166, .005 + cz * l * 1.13], [.0036, .018, .0036], [Math.PI - cz * .5, 0, sx * .5]]);
    }
    L.push([cyl, 0x4a2413, [x, -.132, .003], [.0095, .010, .0102]], [cyl, 0x4a2413, [x + s * .004, -.172, -.012], [.0028, .075, .0012], [.35, 0, s * .1]]);
    L.push([sph, 0xe0b04a, [x + s * .014, -.126, -.006], [.0088, .0098, .0088]], [cyl, 0x6a4a12, [x + s * .014, -.127, -.006], [.0092, .0012, .0092]]);
  }
  legs.add(new THREE.Mesh(merge(L), partM)); root.add(legs);

  const q = new THREE.Quaternion(), v = new THREE.Vector3();
  const pose = { flap: .4, rate: 3, ph: 0, dihedral: .08, sweep: .12, fold: 0, pitch: 0, fan: .1, legs: 0, headY: 0, headX: 0, headZ: 0, beat: 0 };
  function update(dt) {
    const p = pose, old = p.ph;
    // 打ちおろしは速く、引き上げはゆっくり
    p.ph += dt * p.rate * Math.PI * 2 * (1 - .22 * Math.cos(p.ph));
    p.beat = Math.floor((p.ph + 1.57) / 6.283) !== Math.floor((old + 1.57) / 6.283) && p.flap > .15 ? 1 : 0;
    const open = 1 - ss(.2, .8, p.fold), up = Math.max(0, Math.cos(p.ph)) * p.flap;   // up：引き上げ中。手首を曲げて翼をすぼめる
    for (const w of wings) {
      w.arm.rotation.z = p.dihedral + Math.sin(p.ph) * p.flap * .8 - (1 - open) * .3;
      w.arm.rotation.y = p.sweep - up * .22 + (1 - open) * 1.25;
      w.arm.rotation.x = Math.cos(p.ph) * p.flap * -.22;
      w.arm.scale.setScalar(Math.max(.001, .35 + .65 * open)); w.arm.visible = open > .04;
      w.hand.rotation.z = Math.sin(p.ph - 1) * p.flap * .7 - p.dihedral * .3;
      w.hand.rotation.y = p.sweep * .9 + up * .62 + (1 - open) * .6;
    }
    const f = ss(.4, .85, p.fold); folded.visible = f > .02; folded.scale.set(mix(1.25, 1, f), Math.max(.05, f), mix(.8, 1, f));
    for (const [m, k] of tailF) m.rotation.y = -k * (.02 + p.fan * .115);
    body.rotation.x = -p.pitch; body.position.y = -Math.sin(p.ph) * p.flap * .012;
    tail.rotation.x = -p.pitch * .16 + p.fold * .1;
    legs.visible = p.legs > .02; legs.scale.setScalar(Math.max(.01, p.legs)); legs.rotation.x = -(1 - p.fold) * .7;
    head.rotation.set(p.headX, p.headY, p.headZ);
  }
  // 顔を world 上の点へ向ける
  function aim(point, k) {
    body.getWorldQuaternion(q).invert(); head.getWorldPosition(v); v.subVectors(point, v).normalize().applyQuaternion(q);
    const y = Math.max(-2.1, Math.min(2.1, Math.atan2(v.x, v.z))), x = Math.max(-1.1, Math.min(1.35, -Math.asin(v.y)));
    pose.headY = mix(pose.headY, y, k); pose.headX = mix(pose.headX, x, k);
  }
  function wear(k) { const w = skin(k, low); featherM.map = dual.map = w.feather; bodyM.map = w.body; headM.map = w.head; mantleM.map = w.mantle; }
  return { root, body, torso, hood, pose, update, aim, wear, warm: k => skin(k, low) };
}
