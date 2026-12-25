import * as THREE from '../vendor/three.min.js';
import { FLIGHT, LOOK, ANNOY, RETURN, LAND, SHARE_URL } from './config.js';
import { LANGS, detect, setLang, lang, t, num } from './i18n.js';
import * as snd from './audio.js';
import { createFalcon } from './falcon.js';
import { createWorld, createFalconer, ground } from './world.js';

const $ = id => document.getElementById(id);
const store = { get(k) { try { return localStorage.getItem('takagari.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('takagari.' + k, v); } catch {} } };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, u) => a + (b - a) * u;
const ss = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const damp = (r, dt) => 1 - Math.exp(-r * dt);
const mobile = matchMedia('(pointer:coarse)').matches;
const desktop = matchMedia('(hover:hover) and (pointer:fine)').matches;
const calmMotion = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- 画面 ---------- */
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile || devicePixelRatio < 2.5, powerPreference: 'high-performance' });
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .1, 900);
// 描く細かさ。重い時は自動で下げる
const levels = mobile ? [1.5, 1.2, 1, .8] : [2, 1.5, 1, .8];
let level = 0;
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, levels[level]));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

const world = createWorld(scene, mobile), man = createFalconer(), bird = createFalcon();
scene.add(man.root, bird.root);
const halo = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, depthTest: false, fog: false })); halo.renderOrder = 5; scene.add(halo);
// 乗った時に舞う羽根
const puff = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.CircleGeometry(.028, 6).scale(.35, 1, 1), new THREE.MeshBasicMaterial({ color: 0xf3e6cf, side: THREE.DoubleSide, transparent: true })); m.visible = false; m.v = V(0, 0, 0); scene.add(m); return m; });

/* ---------- 状態 ---------- */
// mode: circle 輪 / back 帰る / perch 腕の上 / launch 飛び立つ
const s = {
  screen: 'title', mode: 'circle', time: 0, clock: 0, ang: 0, R: FLIGHT.radius,
  look: 'away', left: 2.5, press: false, pressFor: 0, pressAt: -9, valid: false, annoyed: 0,
  u: 0, dur: 1, p0: V(0, 0, 0), v0: V(0, 0, 0), raise: 0, whistle: 0,
  dip: 0, dipV: 0, armDrop: 0, armV: 0, yaw: 0, perchT: 0, roused: false, shown: false, bellT: 0,
};
const pos = V(0, FLIGHT.height, -20), vel = V(0, 0, 0), prev = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), fist = V(0, 1.6, -.6);
const center = V(0, 0, 0), X = V(0, 0, 0), Y = V(0, 0, 0), Z = V(0, 0, 1), UP = V(0, 1, 0), look = V(0, 8, -20), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
let roll = 0;
const far = () => clamp((s.R - FLIGHT.radius) / (FLIGHT.radiusMax - FLIGHT.radius), 0, 1);

function circlePoint(ang, out) {
  const f = far();
  center.set(0, FLIGHT.height + FLIGHT.farExtraHeight * f, -(FLIGHT.centerDist + FLIGHT.farExtraDist * f));
  return out.set(center.x + Math.cos(ang) * s.R, center.y + Math.sin(ang * 2) * .8, center.z + Math.sin(ang) * s.R);
}
const bezier = (o, p0, p1, p2, p3, u) => { const w = 1 - u; return o.set(0, 0, 0).addScaledVector(p0, w * w * w).addScaledVector(p1, 3 * w * w * u).addScaledVector(p2, 3 * w * u * u).addScaledVector(p3, u * u * u); };
const panOf = () => clamp((pos.x * Math.cos(s.yaw) - pos.z * Math.sin(s.yaw)) / 25, -.7, .7);
// 近いほど鈴を大きくする
const bellVol = () => clamp(1.5 / (1 + pos.distanceTo(fist) * .32), .07, .9);

function nextWait(min = 0) { s.look = 'away'; s.left = Math.max(min, mix(LOOK.waitMin, LOOK.waitMax, Math.random())); }
function begin() {
  s.clock = 0; s.annoyed = 0; s.valid = false; s.press = false;
  if (s.mode === 'perch') { s.mode = 'launch'; s.u = 0; s.p0.copy(pos); s.R = FLIGHT.radius; s.ang = -.9; snd.play('flap', .7); snd.ring(.5, 0); }
  else if (s.mode !== 'circle') { s.mode = 'circle'; s.R = FLIGHT.radius; }
  nextWait();
  setScreen('play');
}
function press() {
  if (s.screen !== 'play' || s.press || s.mode === 'perch') return;
  s.press = true; s.pressFor = 0; s.pressAt = s.time;
  s.valid = s.mode === 'circle' && (s.look === 'open' || (s.look === 'tell' && s.left <= LOOK.early));
  snd.setWhistle(true);
}
function release() { if (!s.press) return; s.press = false; snd.setWhistle(false); }

function called() {
  s.mode = 'back'; s.u = 0; s.p0.copy(pos); s.v0.copy(vel);
  s.dur = pos.distanceTo(man.upFist()) / RETURN.speed + RETURN.extra;
  snd.ring(.3, panOf());
}
function landed() {
  s.mode = 'perch'; s.perchT = 0; s.roused = false; s.shown = false;
  release();
  s.dipV = -LAND.dip * (calmMotion ? .3 : 1); s.armV = 1.5;
  snd.play('land', 1); snd.play('flap', .9, .8); snd.ring(.9, 0); setTimeout(() => snd.ring(.5, 0), 130);
  setTimeout(() => snd.play('calm', .42), 420);
  try { navigator.vibrate?.(LAND.vibrate); } catch {}
  puff.forEach(m => { m.visible = true; m.life = 1.6; m.position.copy(fist).add(a.set((Math.random() - .5) * .3, .2 + Math.random() * .2, .1)); m.v.set((Math.random() - .5) * .9, .5 + Math.random() * .5, Math.random() * .3); });
}

/* ---------- 鷹 ---------- */
function stepBird(dt) {
  const P = bird.pose;
  prev.copy(pos);
  let flap = 0, rate = 3, dih = .1, sweep = .12, fold = 0, pitch = 0, fan = .1, legs = 0, wantRoll = 0, watch = 0;

  if (s.mode === 'circle') {
    const speed = FLIGHT.speed * (s.annoyed > 0 ? 1.35 : s.look === 'open' ? .8 : 1);
    s.ang += speed / s.R * dt;
    circlePoint(s.ang, pos);
    if (s.screen === 'play' && s.press) {
      s.pressFor += dt;
      if (s.valid && s.look === 'open' && s.pressFor >= LOOK.hold) { vel.subVectors(pos, prev).divideScalar(dt); called(); return; }
      if (!s.valid && s.look !== 'open' && s.pressFor > ANNOY.grace) {
        s.annoyed = .6; s.R = Math.min(FLIGHT.radiusMax, s.R + ANNOY.spread * dt);
        if (s.look === 'away') s.left = Math.max(s.left, ANNOY.waitMore);
      }
    }
    s.annoyed = Math.max(0, s.annoyed - dt);
    if (!s.press) s.R = Math.max(FLIGHT.radius, s.R - ANNOY.calm * dt);
    s.left -= dt;
    if (s.left <= 0) {
      if (s.look === 'away') { s.look = 'tell'; s.left = LOOK.tell; if (s.screen === 'play') { snd.ring(.34, panOf()); setTimeout(() => s.screen === 'play' && snd.ring(.3, panOf()), 170); } }
      else if (s.look === 'tell') { s.look = 'open'; s.left = mix(LOOK.open, LOOK.openFar, far()); }
      else nextWait();
    }
    // ふだんは内へ傾く。前ぶれで水平に戻り、向く時は深く傾いて鷹匠を見る
    X.set(1, 0, 0).applyQuaternion(bird.root.quaternion);
    const inward = Math.sign(a.subVectors(center, pos).dot(X)) || 1, toMan = Math.sign(a.subVectors(fist, pos).dot(X)) || 1;
    const tell = s.look === 'tell' ? 1 - s.left / LOOK.tell : 0;
    if (s.look === 'away') { wantRoll = -inward * .42; flap = s.annoyed > 0 ? .95 : .55 * ss(.1, .5, Math.sin(s.time * 1.3)); rate = s.annoyed > 0 ? 5 : 3.4; }
    if (s.look === 'tell') { wantRoll = -inward * .42 * (1 - ss(0, .5, tell)) - toMan * .35 * ss(.6, 1, tell); fan = .5; watch = ss(.55, 1, tell); }
    if (s.look === 'open') { wantRoll = -toMan * .8; fan = 1; dih = .2; watch = 1; }
  } else if (s.mode === 'back') {
    s.u = Math.min(1, s.u + dt / s.dur);
    const e = 1 - Math.pow(1 - s.u, 1.65);
    const end = man.upFist(); c.copy(end); c.y += .165;
    a.copy(s.p0).addScaledVector(s.v0, .7);
    b.subVectors(s.p0, c).setY(0).normalize().multiplyScalar(6).add(c); b.y -= .35;      // 低く入り、最後にふわりと上がる
    bezier(pos, s.p0, a, b, c, e);
    const fl = ss(RETURN.flareAt, RETURN.flareAt + .12, s.u);
    watch = 1;
    flap = mix(s.u < .45 ? .7 : .18, .95, fl); rate = mix(4, 5.2, fl); dih = mix(.06, .3, fl); sweep = mix(.3, -.28, fl); pitch = .95 * fl; fan = mix(.05, 1, fl); legs = fl;
    if (s.u >= 1) { landed(); }
  } else if (s.mode === 'launch') {
    s.u = Math.min(1, s.u + dt / RETURN.launch);
    s.ang += FLIGHT.speed / s.R * dt;
    circlePoint(s.ang, c); circlePoint(s.ang - .12, b).sub(c).normalize().multiplyScalar(9).add(c);
    a.copy(s.p0).add(V(0, 1.2, -8));
    bezier(pos, s.p0, a, b, c, mix(s.u * s.u, s.u, .45));
    flap = 1; rate = 5; dih = .15; pitch = .3 * (1 - s.u); fan = .4; legs = 1 - ss(.1, .4, s.u);
    if (s.u >= 1) s.mode = 'circle';
  }
  if (s.mode === 'perch') {
    s.perchT += dt;
    pos.copy(fist); pos.y += .165;
    flap = .8 * (1 - ss(0, .45, s.perchT)); rate = 5; dih = .35; sweep = -.1; fold = ss(.3, 1, s.perchT); pitch = 1.0; fan = 1 - fold; legs = 1; watch = 1;
    // ひと息ついて、体をふるわせる
    const r = s.perchT - 1.25, sh = r > 0 && r < .55 ? Math.sin(r / .55 * Math.PI) : 0;
    if (r > 0 && !s.roused) { s.roused = true; snd.ring(.45, 0); setTimeout(() => snd.ring(.35, 0), 120); setTimeout(() => snd.ring(.25, 0), 260); }
    bird.body.rotation.y = sh * Math.sin(s.perchT * 55) * .16;
    bird.torso.scale.set(1 + sh * .14 + Math.sin(s.perchT * 2.4) * .012, 1 + sh * .14, 1);
    P.headZ = Math.sin(clamp((s.perchT - 2.4) % 5, 0, 1.4) / 1.4 * Math.PI) * .4;
  } else { P.headZ = 0; bird.body.rotation.y = 0; bird.torso.scale.set(1, 1, 1); }

  // 向き
  if (dt > 0) vel.subVectors(pos, prev).divideScalar(dt);
  if (s.mode === 'perch') Z.set(Math.sin(s.yaw - .45), 0, Math.cos(s.yaw - .45)); else if (vel.lengthSq() > .5) Z.copy(vel).normalize();
  if (watch && s.mode === 'circle') Z.lerp(a.subVectors(fist, pos).normalize(), watch * .5).normalize();   // 体ごとこちらへ向ける
  const fl = s.mode === 'back' ? ss(RETURN.flareAt - .05, 1, s.u) : 0;
  if (fl) { Z.y *= 1 - fl; Z.normalize(); }
  X.crossVectors(UP, Z).normalize(); Y.crossVectors(Z, X);
  roll += (wantRoll - roll) * damp(5, dt);
  q.setFromRotationMatrix(m4.makeBasis(X, Y, Z)).multiply(q2.setFromAxisAngle(a.set(0, 0, 1), roll));
  bird.root.quaternion.slerp(q, damp(9, dt));
  bird.root.position.copy(pos);
  // 遠いほど少し大きく描き、小さくて見えなくなるのを防ぐ
  bird.root.scale.setScalar(mix(1, 3.4, ss(4, 30, pos.distanceTo(fist))));

  const k = damp(9, dt);
  P.flap = mix(P.flap, flap, k); P.rate = rate; P.dihedral = mix(P.dihedral, dih, k); P.sweep = mix(P.sweep, sweep, k); P.fold = s.mode === 'perch' ? fold : mix(P.fold, 0, damp(14, dt)); P.pitch = mix(P.pitch, pitch, k); P.fan = mix(P.fan, fan, k); P.legs = mix(P.legs, legs, damp(12, dt));
  bird.update(dt);
  bird.root.updateMatrixWorld();
  a.copy(pos).addScaledVector(Z, 5); if (watch) a.lerp(camera.position, watch);
  bird.aim(a, damp(watch ? 10 : 5, dt));

  const vol = bellVol();
  if (P.beat && s.screen === 'play' && s.mode !== 'perch') { if (s.mode === 'back' && s.u > .4 || s.mode === 'launch') snd.play('flap', vol * .8, .9 + Math.random() * .2, panOf()); }
  s.bellT -= dt;
  if (s.bellT < 0 && s.mode !== 'perch' && s.screen !== 'title') { snd.ring(vol * .75, panOf()); s.bellT = s.mode === 'back' ? mix(.3, .13, s.u) : 1.1 + Math.random() * .8; }
}

/* ---------- 光の輪、影、羽根 ---------- */
function stepMarks(dt) {
  const on = s.screen === 'play' && s.mode === 'circle' && s.look !== 'away', d = camera.position.distanceTo(pos), caught = s.mode === 'back' && s.u < .12;
  halo.visible = on || caught;
  if (halo.visible) {
    const u = s.look === 'tell' ? 1 - s.left / LOOK.tell : 1;
    halo.position.copy(pos); halo.quaternion.copy(camera.quaternion);
    halo.scale.setScalar(d * (caught ? .055 + s.u * .5 : mix(.12, .055, u)));
    halo.material.opacity = caught ? 1 - s.u / .12 : s.look === 'open' ? 1 : u * .7;
    halo.material.color.setHex(s.look === 'open' || caught ? 0xffe27a : 0xffffff);
  }
  // 影は手前へずらし、丘に隠れず、いつも鷹の真下に見えるようにする
  const hd = Math.hypot(pos.x, pos.z) || 1, k = Math.min(hd * .62, 23) / hd;
  const sh = world.shadow, sx = pos.x * k, sz = pos.z * k, near = ss(4, 25, pos.distanceTo(fist));
  const gx = mix(pos.x - 1.6, sx, near), gz = mix(pos.z, sz, near), h = ground(gx, gz);
  sh.position.set(gx, h + .12, gz);
  a.set(ground(gx - 1, gz) - ground(gx + 1, gz), 2, ground(gx, gz - 1) - ground(gx, gz + 1)).normalize();
  sh.quaternion.setFromUnitVectors(UP, a).multiply(q2.setFromAxisAngle(UP, Math.atan2(Z.x, Z.z) + Math.PI));
  sh.scale.setScalar(mix(1.2, 5.4, near)); sh.visible = s.mode !== 'perch';
  for (const m of puff) if (m.visible) { m.life -= dt; m.v.multiplyScalar(1 - 1.8 * dt); m.v.y -= .5 * dt; m.position.addScaledVector(m.v, dt); m.rotation.x += dt * 2; m.rotation.z += dt * 3; m.material.opacity = clamp(m.life, 0, 1); if (m.life <= 0) m.visible = false; }
}

/* ---------- 鷹匠とカメラ ---------- */
function stepMan(dt) {
  const wantYaw = s.mode === 'perch' ? s.yaw : Math.atan2(-pos.x, -pos.z) * (s.mode === 'back' ? 1 : .8);
  // 腕の近くでは体を回さず、狙いを安定させる
  if (s.mode !== 'back' || s.u < .6) s.yaw += (wantYaw - s.yaw) * damp(s.mode === 'back' ? 3 : 2.2, dt);
  const up = s.press || s.mode === 'back' || s.mode === 'perch' || (s.mode === 'launch' && s.u < .3);
  s.raise += ((up ? 1 : 0) - s.raise) * damp(9, dt);
  s.whistle += ((s.press ? 1 : 0) - s.whistle) * damp(12, dt);
  for (let k = 0; k < 2; k++) { const h = dt / 2; s.dipV += (-LAND.stiff * s.dip - LAND.damp * s.dipV) * h; s.dip += s.dipV * h; s.armV += (-120 * s.armDrop - 10 * s.armV) * h; s.armDrop += s.armV * h; }
  man.root.rotation.y = s.yaw;
  fist.copy(man.update(s.raise, s.whistle, s.armDrop));
  man.head.rotation.x = s.mode === 'perch' ? 0 : .22; man.head.rotation.y = s.mode === 'perch' ? .35 : 0;
}
function stepCam(dt, snap) {
  const near = s.mode === 'perch' ? 1 : s.mode === 'back' ? ss(.45, .95, s.u) : s.mode === 'launch' ? 1 - ss(0, .6, s.u) : 0;
  const cs = Math.cos(s.yaw), sn = Math.sin(s.yaw), lx = mix(-.62, -.52, near), lz = mix(2.15, 1.75, near);
  a.set(lx * cs + lz * sn, mix(1.95, 1.88, near), -lx * sn + lz * cs);
  const k = snap ? 1 : damp(7, dt);
  stepCam.p.lerp(a, k);
  // 鷹と、影の落ちる地面の両方が入る高さを見る
  const hd = Math.hypot(pos.x, pos.z) || 1, el = Math.atan2(pos.y - 1.9, hd), pit = mix(clamp(el * .52, .1, .42), s.screen === 'result' ? -.24 : -.05, near);
  stepCam.pit = snap ? pit : mix(stepCam.pit, pit, damp(4, dt));
  camera.position.copy(stepCam.p); camera.position.y += s.dip;
  camera.rotation.set(stepCam.pit + s.dip * .35, s.yaw, s.dip * .12, 'YXZ');
  const fov = mix(62, 52, near); if (Math.abs(fov - camera.fov) > .05) { camera.fov = mix(camera.fov, fov, k); camera.updateProjectionMatrix(); }
}
stepCam.p = V(0, 2, 2); stepCam.pit = .2;

/* ---------- 毎コマ ---------- */
let last = 0, slow = 0, count = 0, paused = false, ready = false, clockTxt = '', windT = 0;
function step(dt) {
  s.time += dt;
  stepMan(dt); stepBird(dt); stepCam(dt); stepMarks(dt);
  if (s.screen === 'play') {
    if (s.mode !== 'perch') s.clock += dt;
    const x = num(s.clock); if (x !== clockTxt) $('clock').textContent = clockTxt = x;
    if (s.mode === 'perch' && s.perchT > RETURN.resultDelay) showResult();
  }
  if ((windT -= dt) < 0) {
    windT = .1;
    // 近づくと風切り音が強まり、乗った瞬間に静まる
    if (s.mode === 'perch') snd.setWind(.05, 0); else if (s.mode === 'back') snd.setWind(mix(.16, .5, ss(.2, .75, s.u)), mix(.1, 1, s.u)); else snd.setWind(.16 + far() * .12, .1);
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  if (paused || !ready) { last = now; return; }
  const raw = (now - last) / 1000;
  if (mobile && s.screen !== 'play' && raw < .03) return;      // 遊んでいない間は控えめに描く
  last = now;
  step(clamp(raw, .001, .05));
  renderer.render(scene, camera);
  if (s.screen === 'play' && raw < .25) {
    slow += raw; if (++count === 45) { if (slow / 45 > 1 / 45 && level < levels.length - 1) { level++; resize(); } slow = count = 0; }
  }
}

/* ---------- 画面の切り替え ---------- */
function setScreen(n) { s.screen = n; document.body.dataset.screen = n; $('result').hidden = n !== 'result'; }
function showResult() {
  const v = Math.round(s.clock * 10) / 10, old = parseFloat(store.get('best')) || Infinity, nb = v < old;
  if (nb) store.set('best', v);
  s.score = v; s.nb = nb; s.best = Math.min(v, old);
  drawResult(); $('shareAlt').hidden = true; setScreen('result');
  if (desktop) $('again').focus({ preventScroll: true });
}
function drawResult() { $('score').textContent = t('sec', num(s.score)); $('best').textContent = s.nb ? t('nb') : t('best', num(s.best)); }
function drawLang() {
  const h = t('how5'), list = [h[0], h[1], desktop ? h[3] : h[2], h[4], h[5]];
  $('steps').replaceChildren(...list.map(x => Object.assign(document.createElement('li'), { textContent: x })));
  $('start').textContent = t(ready ? 'start' : 'loading');
}
function goHome() { if (s.mode === 'perch') { s.mode = 'launch'; s.u = 0; s.p0.copy(pos); s.R = FLIGHT.radius; s.ang = -.9; } nextWait(); setScreen('title'); snd.setWhistle(false); }

const shareText = () => t('st', num(s.score)) + ' #techgym';
$('share').onclick = async () => {
  const text = shareText();
  if (navigator.share && !desktop) { try { await navigator.share({ text, url: SHARE_URL }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  $('sx').href = 'https://x.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(SHARE_URL);
  $('sl').href = 'https://line.me/R/share?text=' + encodeURIComponent(text + '\n' + SHARE_URL);
  $('sc').textContent = t('copy'); $('shareAlt').hidden = false;
};
$('sc').onclick = async () => { try { await navigator.clipboard.writeText(shareText() + '\n' + SHARE_URL); $('sc').textContent = t('copied'); } catch {} };
$('start').onclick = $('again').onclick = () => { snd.unlock(); begin(); };
$('home').onclick = goHome;
$('howBtn').onclick = () => { $('how').hidden = false; paused = true; $('howClose').focus({ preventScroll: true }); $('how').scrollTop = 0; };
const closeHow = () => { $('how').hidden = true; paused = document.hidden; $('howBtn').focus({ preventScroll: true }); };
$('howClose').onclick = closeHow;

let sound = store.get('sound') !== '0';
const drawSound = () => { $('sound').setAttribute('aria-pressed', sound); snd.setMuted(!sound); };
$('sound').onclick = () => { sound = !sound; store.set('sound', sound ? 1 : 0); snd.unlock(); drawSound(); };
$('lang').append(...LANGS.map(([k, n]) => new Option(n, k)));
$('lang').onchange = e => { setLang(e.target.value, true); drawLang(); };

canvas.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch {} press(); });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, release);
addEventListener('pointerup', () => { if (s.screen !== 'title') snd.unlock(); });   // iPhoneで音が中断された後の復帰
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('how').hidden) closeHow();
  if (e.code === 'Space' && s.screen === 'play') { e.preventDefault(); if (!e.repeat) press(); }
});
addEventListener('keyup', e => { if (e.code === 'Space') { if (s.screen === 'play') e.preventDefault(); release(); } });
addEventListener('blur', release);
document.addEventListener('visibilitychange', () => { release(); paused = document.hidden || !$('how').hidden; document.hidden ? snd.suspend() : s.screen !== 'title' && snd.unlock(); });

/* ---------- 準備。音と描画の用意が済んでから、開始ボタンを押せるようにする ---------- */
setLang(detect()); $('lang').value = lang(); drawLang();
resize(); stepMan(.016); stepBird(.016); stepCam(.016, true);
// 隠れている部品も含めて、先に描画の準備をすませる
const all = []; scene.traverse(o => { if (!o.visible) { all.push(o); o.visible = true; } });
renderer.compile(scene, camera); renderer.render(scene, camera);
all.forEach(o => o.visible = false);
requestAnimationFrame(frame);
snd.prepare().catch(e => console.warn('audio', e)).then(() => { drawSound(); ready = true; $('start').disabled = false; drawLang(); });
if (new URLSearchParams(location.search).has('debug')) window.game = { s, press, release, step, snd, pos, renderer, camera, bird, render: () => renderer.render(scene, camera), pause: v => paused = v };
