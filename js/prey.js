// 獲物は架空の野鳥（実在の種にしない）。砂色の丸い体に、青緑の尾の帯。
import * as THREE from '../vendor/three.min.js';
import { lit, sweep, smooth, merge, noise, mix } from './kit.js';

export function createPrey() {
  const root = new THREE.Group(), m = lit({ vertexColors: true, side: THREE.DoubleSide }, .5);
  const body = sweep(smooth([[-.2, .03, .03, .008], [-.13, .02, .045, .03], [-.06, 0, .075, .07], [.03, -.005, .085, .085], [.1, .015, .06, .062], [.15, .05, .036, .04], [.19, .065, .032, .033], [.215, .062, .012, .012]], 4), 14, (u, c) => {
    const n = noise(u, c * .2 + .5, 30, 12), k = .75 + n * .5, a = c > .1 ? [.42, .27, .14] : [.74, .56, .36];
    return u < .16 && u > .07 ? [.05, .3, .3] : a.map(v => v * k);
  });
  const sph = new THREE.SphereGeometry(1, 8, 6);
  root.add(new THREE.Mesh(merge([[body, null, [0, 0, 0]], [new THREE.ConeGeometry(.011, .035, 6), 0x3a2a20, [0, .06, .225], 1, [1.5, 0, 0]], [sph, 0x0a0706, [.028, .072, .19], .0065], [sph, 0x0a0706, [-.028, .072, .19], .0065]]), m));
  const p = [], c = [], ix = [], N = 9;
  for (let i = 0; i <= N; i++) { const u = i / N, x = u * .27, w = .13 * Math.sqrt(Math.max(.02, 1 - u * u * u)) * (i % 2 ? 1 : .88); p.push(x, 0, .05 - u * u * .06, x + .01, -.012, .05 - w); const k = mix(.9, .55, u); c.push(.45 * k, .3 * k, .17 * k, .62 * k, .47 * k, .3 * k); if (i < N) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
  const wings = [1, -1].map(s => { const o = new THREE.Group(), w = new THREE.Mesh(g, m); o.scale.x = s; w.position.set(.05, .035, .03); o.add(w); root.add(o); return w; });
  root.scale.setScalar(3.2); root.visible = false;
  return { root, flap(t) { for (const w of wings) w.rotation.z = Math.sin(t * 62) * .95 + .25; } };
}
