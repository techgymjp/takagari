// 舞う羽根、砂ぼこり、急降下の風の筋、押した所の印
import * as THREE from '../vendor/three.min.js';
import { canvasTex, ss } from './kit.js';

export function createFx(scene, camera, low, dustColor = () => 0xdcb083) {
  const soft = canvasTex(64, 64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
  const dust = Array.from({ length: low ? 9 : 16 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xdcb083, transparent: true, depthWrite: false })); m.visible = false; m.v = new THREE.Vector3(); scene.add(m); return m; });
  const fg = new THREE.CircleGeometry(.05, 8).scale(.32, 1, 1), feathers = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: i % 3 ? 0xe6d2b0 : 0x9a7650, side: THREE.DoubleSide, transparent: true })); m.visible = false; m.v = new THREE.Vector3(); scene.add(m); return m; });
  const N = low ? 26 : 44, sp = new Float32Array(N * 6), sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const seeds = Array.from({ length: N }, () => { const a = Math.random() * 6.28, r = 1.1 + Math.random() * 4; return [Math.cos(a) * r, Math.sin(a) * r, Math.random() * 24]; });
  const streak = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false })); streak.frustumCulled = false; camera.add(streak); scene.add(camera);
  const mark = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff2c8, transparent: true, depthWrite: false, depthTest: false, fog: false })); mark.visible = false; mark.renderOrder = 4; scene.add(mark);
  let few = false; const R = k => (Math.random() - .5) * k;
  return {
    mark, lite() { few = true; },
    burst(p, big, n = 9) {
      const hue = dustColor(p.x, p.z);
      if (big) dust.slice(0, few ? 4 : 99).forEach(m => { m.visible = true; m.material.color.setHex(hue); m.life = m.max = 1 + Math.random() * .6; m.position.set(p.x + R(1.5), p.y + .1, p.z + R(1.5)); m.v.set(R(5), 1 + Math.random() * 2.4, R(5)); m.size = big * (.8 + Math.random() * .7); });
      feathers.slice(0, n).forEach(m => { const s = big ? 5 : 1; m.visible = true; m.life = big ? 2.4 : 1.6; m.scale.setScalar(big ? 4 : .6); m.position.set(p.x + R(.3 * s), p.y + .2 + Math.random() * .2 * s, p.z + R(.2 * s)); m.v.set(R(1.6 * s), (.5 + Math.random() * .6) * (big ? 3.5 : 1), R(.9 * s)); });
    },
    step(dt, dive) {
      for (const m of dust) if (m.visible) { m.life -= dt; m.v.multiplyScalar(1 - 2.6 * dt); m.position.addScaledVector(m.v, dt); const u = 1 - m.life / m.max; m.scale.setScalar(m.size * (.5 + 2.2 * Math.sqrt(u))); m.material.opacity = .6 * (1 - u); if (m.life <= 0) m.visible = false; }
      for (const m of feathers) if (m.visible) { m.life -= dt; m.v.multiplyScalar(1 - 1.8 * dt); m.v.y -= .5 * dt * m.scale.x; m.position.addScaledVector(m.v, dt); m.rotation.x += dt * 2; m.rotation.z += dt * 3; m.material.opacity = Math.min(1, Math.max(0, m.life)); if (m.life <= 0) m.visible = false; }
      streak.visible = dive > .02 && !few; streak.material.opacity = dive * .4;
      if (streak.visible) { seeds.forEach((s, i) => { s[2] = (s[2] + dt * 70) % 24; const z = -24 + s[2], k = i * 6; sp[k] = sp[k + 3] = s[0]; sp[k + 1] = sp[k + 4] = s[1]; sp[k + 2] = z; sp[k + 5] = z - 1.6 - dive * 2; }); sg.attributes.position.needsUpdate = true; }
    },
  };
}
