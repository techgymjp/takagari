// 獲物は18種類。鷹狩りの対象になってきた、身近な生き物だけにする（ツルやノガンのように希少な種を含むものは入れない）。
// 並びは config.js の PREY.kinds と、i18n.js の quarry と同じ：キジ、カモ、ガン、ヒバリ、スズメ、ウサギ、ウズラ、ハト、
// サケイ、ヤマウズラ、サギ、カラス、カササギ、ムクドリ、ツグミ、シギ、バン、リス
import * as THREE from '../vendor/three.min.js';
import { lit, sweep, smooth, merge, noise, mix } from './kit.js';

const col = h => new THREE.Color(h).toArray(), blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const paint = o => Object.fromEntries(Object.entries(o).map(([k, h]) => [k, col(h)]));
// rings: 尾から頭への輪 [前後, 高さ, 横の太さ, 縦の太さ]。skin(z, c, n): 前後の位置、上下（1 背、-1 腹）、むら
const BIRDS = [
  (p => ({   // キジ：緑の胸、赤い顔、長いしま模様の尾
    scale: 2.9, beat: 46, rings: [[-.62, .06, .006, .004], [-.45, .045, .022, .007], [-.26, .025, .036, .014], [-.14, .015, .055, .045], [-.03, 0, .085, .085], [.08, .015, .072, .076], [.15, .06, .036, .04], [.2, .1, .032, .034], [.24, .1, .024, .024], [.255, .098, .008, .008]],
    skin: (z, c, n) => z < -.2 ? (Math.sin(z * 95) > .45 ? p.bar : p.tail) : z > .185 ? (Math.abs(c) < .55 && z > .2 ? p.face : p.head) : z > -.02 ? blend(p.green, p.blue, n) : c > 0 ? (n > .55 ? p.pale : p.back) : p.green,
    beak: [.262, .096, .034, .01, 0xc9b98a], eye: [.026, .108, .222], wing: [.25, .15, 0x6b4a2c, 0xa58a63],
  }))(paint({ bar: 0x3a2618, tail: 0xb08d5c, face: 0xb01c1c, head: 0x16402f, green: 0x1f5a38, blue: 0x1f3f63, back: 0x6e4a2b, pale: 0xc2a173 })),
  (p => ({   // カモ：緑の頭、白い首の輪、灰色の体
    scale: 2.8, beat: 50, rings: [[-.22, .035, .012, .006], [-.17, .025, .05, .025], [-.08, 0, .085, .07], [.02, -.005, .092, .08], [.11, .015, .066, .062], [.17, .05, .036, .038], [.23, .075, .036, .038], [.265, .072, .024, .024], [.28, .068, .012, .012]],
    skin: (z, c) => z < -.15 ? (c > 0 ? p.black : p.white) : z > .17 ? p.head : z > .15 ? p.white : z > .06 ? p.chest : c > .3 ? p.back : p.grey,
    beak: [.31, .062, .06, .013, 0xd9a52a, .5], eye: [.03, .085, .245], wing: [.27, .12, 0x6f6a62, 0x2e4d8a],
  }))(paint({ black: 0x1b1b1b, white: 0xf0ece2, head: 0x145238, chest: 0x5e3220, back: 0x7a7066, grey: 0xb9b4aa })),
  (p => ({   // ガン：大きく、首が長い
    scale: 3.7, beat: 24, rings: [[-.24, .03, .014, .006], [-.18, .02, .05, .028], [-.08, 0, .085, .075], [.03, -.005, .09, .085], [.12, .015, .055, .055], [.18, .035, .026, .028], [.27, .055, .02, .022], [.32, .066, .027, .028], [.35, .06, .016, .016]],
    skin: (z, c, n) => z < -.17 ? p.white : z > .2 ? p.neck : c < -.25 ? blend(p.belly, p.bar, z > -.05 && n > .62 ? .7 : 0) : Math.sin(z * 130) > .5 ? p.edge : p.back,
    beak: [.372, .054, .05, .012, 0xd9822b, .7], eye: [.023, .075, .325], wing: [.36, .14, 0x5b5046, 0x2e2a26],
  }))(paint({ white: 0xeee9df, neck: 0x6a5a4a, belly: 0xbdb0a0, bar: 0x3a3029, back: 0x6b5d50, edge: 0x9c8d7c })),
  (p => ({   // ヒバリ：すじの入った茶色、立った冠羽
    scale: 2.5, beat: 58, rings: [[-.2, .03, .024, .006], [-.12, .02, .036, .024], [-.05, 0, .062, .058], [.03, 0, .068, .068], [.1, .025, .05, .052], [.15, .055, .038, .04], [.185, .06, .026, .026], [.2, .058, .008, .008]],
    skin: (z, c, n) => z < -.12 && Math.abs(c) < .3 ? p.pale : c < -.1 ? (z > .05 && n > .6 ? p.dark : p.pale) : n > .56 ? p.dark : p.brown,
    beak: [.212, .055, .034, .008, 0x8a7350], eye: [.031, .066, .165], wing: [.22, .11, 0x6d5233, 0xb39a70], crest: p.dark,
  }))(paint({ pale: 0xe9dcc2, dark: 0x4a341f, brown: 0xa3824f })),
  (p => ({   // スズメ：丸く小さい。茶色の頭、白いほお、黒いのど
    scale: 2.3, beat: 64, rings: [[-.17, .02, .022, .006], [-.1, .012, .034, .024], [-.04, 0, .068, .064], [.03, 0, .076, .076], [.09, .025, .06, .06], [.14, .05, .05, .05], [.18, .05, .03, .03], [.195, .046, .01, .01]],
    skin: (z, c, n) => z > .1 ? (c > .35 ? p.cap : c < -.55 ? p.black : z > .12 && z < .15 && c < 0 ? p.black : p.white) : c > .1 ? (n > .56 ? p.black : p.back) : p.belly,
    beak: [.206, .044, .03, .012, 0x2a221c], eye: [.041, .062, .155], wing: [.19, .11, 0x7a4c28, 0xc9a877],
  }))(paint({ cap: 0x6e3820, black: 0x231b16, white: 0xf2ece0, back: 0x8a5a30, belly: 0xd6cbb8 })),
  (p => ({   // ウズラ：丸い体、白い眉
    scale: 2.6, beat: 66, rings: [[-.14, .02, .02, .008], [-.1, .015, .05, .045], [-.03, 0, .085, .08], [.05, .005, .076, .076], [.1, .045, .045, .048], [.14, .07, .038, .04], [.17, .068, .024, .024], [.182, .064, .008, .008]],
    skin: (z, c, n) => z > .1 && c > .1 && c < .5 ? p.pale : c < -.2 ? p.buff : Math.sin(z * 120) > .7 ? p.pale : n > .55 ? p.dark : p.brown,
    beak: [.19, .06, .026, .009, 0x5a4a3a], eye: [.035, .076, .148], wing: [.19, .11, 0x6b4c2e, 0xb8986a],
  }))(paint({ pale: 0xeadcb8, buff: 0xc79a62, dark: 0x3c2817, brown: 0x80592f })),
  (p => ({   // ハト：灰色、首がつやのある緑と紫
    scale: 2.8, beat: 44, rings: [[-.22, .03, .045, .006], [-.13, .02, .042, .028], [-.05, 0, .075, .07], [.04, 0, .08, .08], [.1, .035, .046, .05], [.145, .075, .032, .034], [.175, .078, .024, .024], [.188, .074, .008, .008]],
    skin: (z, c, n) => z < -.18 ? p.dark : z > .125 ? p.head : z > .06 ? (n > .5 ? p.green : p.purple) : p.grey,
    beak: [.198, .07, .028, .008, 0x2a2624], eye: [.027, .086, .158], wing: [.27, .12, 0x9aa2ac, 0x4b525c],
  }))(paint({ dark: 0x3a4048, head: 0x5f6c7c, green: 0x2f6b56, purple: 0x6a4569, grey: 0x98a1ac })),
  (p => ({   // サケイ：砂漠の鳥。砂色、細い尾、黒い腹
    scale: 2.8, beat: 56, rings: [[-.32, .035, .005, .004], [-.2, .03, .018, .008], [-.12, .015, .05, .04], [-.03, 0, .08, .075], [.05, .005, .074, .074], [.1, .04, .042, .046], [.14, .065, .034, .036], [.17, .062, .022, .022], [.182, .058, .008, .008]],
    skin: (z, c, n) => z > .11 ? p.orange : z > .045 && z < .065 ? p.dark : c < -.35 && z < .03 ? p.dark : c > .1 && n > .6 ? p.dark : p.sand,
    beak: [.19, .054, .024, .008, 0x6b6459], eye: [.03, .072, .148], wing: [.27, .1, 0xb99a68, 0x6a5a44],
  }))(paint({ orange: 0xc98a3c, dark: 0x3c2a1c, sand: 0xc7a873 })),
  (p => ({   // ヤマウズラ：橙の顔、灰色の胸
    scale: 2.8, beat: 54, rings: [[-.17, .02, .03, .008], [-.12, .015, .055, .048], [-.03, 0, .09, .085], [.05, .005, .082, .082], [.1, .05, .046, .05], [.145, .08, .037, .04], [.175, .078, .024, .024], [.187, .073, .008, .008]],
    skin: (z, c, n) => z < -.13 ? p.rust : z > .115 ? (c > .45 ? p.brown : p.rust) : z > .02 ? p.grey : c < -.4 ? p.pale : Math.sin(z * 110) > .5 ? p.rust : n > .5 ? p.brown : p.grey,
    beak: [.196, .068, .027, .01, 0x8d8872], eye: [.034, .086, .15], wing: [.22, .12, 0x7a6248, 0xb09a7a],
  }))(paint({ rust: 0xb0602c, brown: 0x6b4c30, grey: 0x9b948a, pale: 0xdcd0bb })),
  (p => ({   // サギ：とても大きく、ゆっくり飛ぶ。長いくちばしと脚
    scale: 4, beat: 11, rings: [[-.2, .03, .03, .008], [-.12, .02, .052, .045], [-.02, 0, .072, .07], [.07, -.005, .055, .065], [.12, .0, .03, .045], [.17, .04, .022, .028], [.22, .065, .024, .025], [.26, .063, .014, .014]],
    skin: (z, c) => z > .19 ? (c > .3 ? p.black : p.white) : z > .1 ? p.white : c > -.2 ? p.grey : p.white,
    beak: [.32, .06, .14, .012, 0xd0a040], eye: [.021, .072, .235], wing: [.44, .18, 0x9ba4ae, 0x2f343b], legs: [-.33, .0, .3, 0x5d5336],
  }))(paint({ black: 0x22252b, white: 0xeef0f0, grey: 0x98a2ad })),
  (p => ({   // カラス：全身が黒い
    scale: 3.1, beat: 26, rings: [[-.25, .025, .055, .008], [-.15, .015, .045, .032], [-.05, 0, .075, .07], [.04, 0, .076, .074], [.11, .025, .05, .052], [.17, .05, .042, .044], [.215, .046, .024, .026], [.228, .042, .01, .01]],
    skin: (z, c, n) => n > .55 ? p.gloss : p.black,
    beak: [.25, .038, .075, .018, 0x151517, .8], eye: [.036, .062, .19], wing: [.35, .16, 0x1f232b, 0x101115],
  }))(paint({ gloss: 0x2c3346, black: 0x17181c })),
  (p => ({   // カササギ：白と黒、長い尾
    scale: 2.9, beat: 36, rings: [[-.44, .04, .02, .004], [-.3, .035, .032, .008], [-.17, .02, .034, .02], [-.07, 0, .066, .062], [.03, 0, .07, .07], [.1, .03, .044, .046], [.15, .052, .036, .038], [.185, .048, .022, .022], [.197, .044, .008, .008]],
    skin: (z, c) => z < -.14 ? p.green : z > .06 ? p.black : c < .3 ? p.white : Math.abs(z + .01) < .05 ? p.white : p.black,
    beak: [.212, .04, .05, .012, 0x151517], eye: [.031, .062, .165], wing: [.25, .13, 0xe9e7e0, 0x1d2f4a],
  }))(paint({ green: 0x17403f, black: 0x17181c, white: 0xf3f1ea })),
  (p => ({   // ムクドリ：黒っぽく、つやと白い点、黄色いくちばし
    scale: 2.5, beat: 60, rings: [[-.15, .02, .03, .006], [-.1, .012, .036, .026], [-.04, 0, .064, .06], [.03, 0, .068, .068], [.09, .025, .05, .052], [.14, .048, .038, .04], [.175, .044, .022, .022], [.187, .04, .008, .008]],
    skin: (z, c, n) => n > .66 ? p.dot : n > .5 ? p.purple : p.green,
    beak: [.21, .038, .056, .009, 0xe0b23a], eye: [.032, .058, .155], wing: [.21, .1, 0x3b332e, 0x6e5a44],
  }))(paint({ dot: 0xd9cfae, purple: 0x3a2947, green: 0x1c3a35 })),
  (p => ({   // ツグミ：胸に黒い斑点
    scale: 2.6, beat: 52, rings: [[-.2, .025, .028, .006], [-.12, .015, .036, .026], [-.05, 0, .064, .06], [.03, 0, .07, .07], [.09, .028, .05, .052], [.14, .052, .037, .039], [.175, .05, .022, .022], [.187, .046, .008, .008]],
    skin: (z, c, n) => c > .1 ? (z > .1 ? p.brown : n > .6 ? p.rust : p.brown) : n > .54 && z > -.08 && z < .11 ? p.dark : p.pale,
    beak: [.202, .044, .036, .009, 0x6b5a33], eye: [.031, .062, .152], wing: [.23, .11, 0x7d4a28, 0x5a4430],
  }))(paint({ brown: 0x5f4a35, rust: 0x9a5a30, dark: 0x2c2119, pale: 0xefe5cf })),
  (p => ({   // シギ：とても長いくちばし。左右へ折れながら飛ぶ
    scale: 2.6, beat: 62, rings: [[-.16, .02, .026, .006], [-.1, .012, .042, .032], [-.03, 0, .068, .064], [.04, .003, .064, .064], [.09, .035, .038, .042], [.135, .062, .034, .037], [.165, .06, .02, .02], [.178, .056, .008, .008]],
    skin: (z, c, n) => z > .1 && c > .2 ? (Math.abs(c - .6) < .2 ? p.pale : p.dark) : c > 0 ? (Math.sin(c * 14) > .5 ? p.pale : n > .5 ? p.dark : p.brown) : z > .02 && n > .5 ? p.brown : p.white,
    beak: [.255, .04, .17, .0075, 0x6b543a, 1, 1.72], eye: [.03, .072, .14], wing: [.24, .095, 0x5e4630, 0x9a8261],
  }))(paint({ pale: 0xe3cf9f, dark: 0x33241a, brown: 0x7e5e3c, white: 0xefe7d6 })),
  (p => ({   // バン：黒っぽい体、赤いくちばし
    scale: 2.8, beat: 38, rings: [[-.16, .045, .018, .01], [-.12, .03, .05, .045], [-.03, 0, .08, .075], [.05, .003, .07, .07], [.1, .04, .04, .044], [.145, .07, .033, .035], [.175, .067, .022, .022], [.187, .063, .008, .008]],
    skin: (z, c) => z < -.11 ? p.white : c > .3 && z < .06 ? p.brown : p.slate,
    beak: [.198, .062, .045, .012, 0xc4281c], eye: [.029, .078, .152], wing: [.22, .11, 0x4a3d2e, 0x2b2a2c], legs: [-.2, -.03, .16, 0x9a9a3a],
  }))(paint({ white: 0xf0ece2, brown: 0x4d3f2f, slate: 0x343b45 })),
];
const sph = new THREE.SphereGeometry(1, 8, 6);
const body = (rings, skin) => { const r = smooth(rings, 4), n = r.length - 1; return sweep(r, 14, (u, c) => { const k = noise(u, c * .2 + .5, 30, 12); return skin(r[Math.round(u * n)][0], c, k).map(v => v * (.82 + k * .36)); }); };
function wing(len, chord, h1, h2) {
  const p = [], c = [], ix = [], N = 9, a = col(h1), b = col(h2);
  for (let i = 0; i <= N; i++) { const u = i / N, x = u * len, w = chord * Math.sqrt(Math.max(.02, 1 - u * u * u)) * (i % 2 ? 1 : .88), k = mix(1, .75, u); p.push(x, 0, .05 - u * u * .06, x + .01, -.012, .05 - u * u * .06 - w); c.push(...a.map(v => v * k), ...b.map(v => v * k)); if (i < N) { const q = i * 2; ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function createBird(d, m) {
  const root = new THREE.Group(), [bz, by, bl, br, bc, flat = 1, tilt = 1.6] = d.beak, [ex, ey, ez] = d.eye;
  const parts = [[body(d.rings, d.skin), null, [0, 0, 0]], [new THREE.ConeGeometry(br, bl, 8), bc, [0, by, bz], [1, 1, flat], [tilt, 0, 0]], [sph, 0x0a0706, [ex, ey, ez], .0075], [sph, 0x0a0706, [-ex, ey, ez], .0075]];
  if (d.crest) parts.push([new THREE.ConeGeometry(.018, .06, 6), 0x5d4327, [0, .105, .135], [.7, 1, 1], [-.9, 0, 0]]);
  if (d.legs) for (const s of [1, -1]) parts.push([new THREE.ConeGeometry(.007, d.legs[2], 5), d.legs[3], [.022 * s, d.legs[1], d.legs[0]], 1, [-1.5, 0, 0]]);
  root.add(new THREE.Mesh(merge(parts), m));
  const g = wing(...d.wing), w = [1, -1].map(s => { const o = new THREE.Group(), e = new THREE.Mesh(g, m); o.scale.x = s; e.position.set(.05, .035, .03); o.add(e); root.add(o); return e; });
  root.scale.setScalar(d.scale);
  const back = Math.min(d.rings[0][0], d.legs ? d.legs[0] - d.legs[2] / 2 : 0), len = bz + bl / 2 - back;
  return { root, view: [(back + len / 2) * d.scale, .04 * d.scale, len * d.scale], move(t) { for (const e of w) e.rotation.z = Math.sin(t * d.beat) * .95 + .25; } };
}
// ウサギ：地面を跳ねる。長い耳、白い尾
function createRabbit(m) {
  const root = new THREE.Group(), fur = col(0x9a7650), pale = col(0xe8dcc6), dark = col(0x5b4029);
  const b = body([[-.2, .06, .02, .02], [-.17, .05, .075, .08], [-.08, .045, .095, .1], [.02, .04, .078, .08], [.09, .05, .058, .06], [.14, .09, .052, .055], [.19, .1, .05, .05], [.235, .085, .03, .03], [.25, .08, .008, .008]], (z, c, n) => c < -.45 ? pale : n > .62 ? dark : fur);
  const ears = [1, -1].flatMap(s => [[sph, 0x9a7650, [.026 * s, .2, .125], [.02, .085, .012], [-.42, 0, -.16 * s]], [sph, 0xd9a58c, [.027 * s, .2, .133], [.012, .066, .009], [-.42, 0, -.16 * s]]]);
  root.add(new THREE.Mesh(merge([[b, null, [0, 0, 0]], ...ears, [sph, 0xf5efe3, [0, .09, -.205], .036], [sph, 0x4a2a24, [0, .092, .25], .009], [sph, 0x0a0706, [.044, .115, .195], .011], [sph, 0x0a0706, [-.044, .115, .195], .011]]), m));
  const leg = (z, y, l, r) => { const o = new THREE.Group(); o.position.set(0, y, z); o.add(new THREE.Mesh(merge([1, -1].flatMap(s => [[sph, 0x8d6b47, [r * 1.5 * s, -l * .45, 0], [r * .55, l * .6, r]], [sph, 0xd9c8ab, [r * 1.5 * s, -l, .03], [r * .5, .014, .045]]])), m)); root.add(o); return o; };
  const back = leg(-.11, .02, .11, .055), front = leg(.08, .02, .1, .026);
  root.scale.setScalar(2.9);
  return { root, view: [.02 * 2.9, .08 * 2.9, .52 * 2.9], move(t) { const k = Math.sin(t * 13); back.rotation.x = .3 + k * .95; front.rotation.x = -.1 - k * .8; } };
}
// リス：地面を走る。ふさふさの尾
function createSquirrel(m) {
  const root = new THREE.Group(), fur = col(0x9c5a2e), pale = col(0xf0e2c8), dark = col(0x6b3a1e);
  const b = body([[-.13, .04, .02, .02], [-.1, .035, .05, .052], [-.03, .03, .06, .062], [.04, .035, .048, .05], [.09, .065, .036, .038], [.13, .08, .035, .036], [.165, .072, .02, .02], [.177, .068, .007, .007]], (z, c, n) => c < -.4 ? pale : n > .62 ? dark : fur);
  const tail = body([[-.36, .15, .012, .012], [-.31, .155, .042, .05], [-.24, .12, .052, .062], [-.17, .07, .038, .042], [-.11, .04, .014, .014]], (z, c, n) => n > .5 ? dark : fur);
  root.add(new THREE.Mesh(merge([[b, null, [0, 0, 0]], [tail, null, [0, 0, 0]], ...[1, -1].flatMap(s => [[new THREE.ConeGeometry(.014, .05, 6), 0x7a4424, [.02 * s, .125, .115], 1, [-.2, 0, -.15 * s]], [sph, 0x0a0706, [.031 * s, .087, .138], .008]])]), m));
  const leg = (z, l) => { const o = new THREE.Group(); o.position.set(0, .015, z); o.add(new THREE.Mesh(merge([1, -1].map(s => [sph, 0x8a4e28, [.036 * s, -l * .5, 0], [.014, l * .62, .02]])), m)); root.add(o); return o; };
  const back = leg(-.07, .075), front = leg(.06, .065);
  root.scale.setScalar(2.8);
  return { root, view: [-.09 * 2.8, .07 * 2.8, .54 * 2.8], move(t) { const k = Math.sin(t * 17); back.rotation.x = .3 + k * .95; front.rotation.x = -.1 - k * .8; } };
}
export function createPrey() {
  const root = new THREE.Group(), m = lit({ vertexColors: true, side: THREE.DoubleSide }, .5), all = BIRDS.map(d => createBird(d, m)); all.splice(5, 0, createRabbit(m)); all.push(createSquirrel(m));
  let cur = all[0]; for (const a of all) { a.root.visible = a === cur; root.add(a.root); }
  root.visible = false;
  return { root, wear(k) { cur.root.visible = false; cur = all[k]; cur.root.visible = true; }, move: t => cur.move(t), get view() { return cur.view; } };
}
