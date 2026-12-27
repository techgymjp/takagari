import * as THREE from '../vendor/three.min.js';
import { CLIMB, WANDER, PREY, DIVE, RECALL, LOOK, ANNOY, RETURN, SCORE, LAND, KINDS, BOND, WIND, REDO, SHARE_URL } from './config.js';
import { LANGS, detect, setLang, lang, t, num, unit } from './i18n.js';
import * as snd from './audio.js';
import { scene as musicFor } from './music.js';
import { mix, ss, rng } from './kit.js';
import { createFalcon } from './falcon.js';
import { createWorld, createFalconer, ground } from './world.js';
import { near } from './river.js';
import { createPrey } from './prey.js';
import { createFx } from './fx.js';
import * as photo from './photo.js';
import { Ads } from './ads.js';

const $ = id => document.getElementById(id);
const store = { get(k) { try { return localStorage.getItem('takagari.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('takagari.' + k, v); } catch {} } };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), pick = (r, u) => mix(r[0], r[1], u);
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
let level = clamp((+store.get('level') || 0) - 1, 0, 3), lite = false;   // 前に重かった端末は、低めから始める
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, levels[level]));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); aside();
}
addEventListener('resize', resize);
// 横向きのスマホでは枠が右に出るので、その分だけ絵を左へずらし、鷹が隠れないようにする
const flat = matchMedia('(max-height:520px)'); let off = 0, shift = 0;
function aside() { const e = s.screen === 'select' || s.screen === 'result' ? $(s.screen) : $('card'); off = flat.matches && !e.hidden ? e.offsetWidth / 2 + 8 : 0; shift = shift || .01; }

const world = createWorld(scene, mobile), man = createFalconer(mobile), kind0 = clamp(+(store.get('kind') ?? 1) || 0, 0, 2) | 0, bird = createFalcon(mobile, kind0), prey = createPrey(), fx = createFx(scene, camera, mobile, world.dust);
scene.add(man.root, bird.root, prey.root);
const halo = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, depthTest: false, fog: false })); halo.renderOrder = 5; scene.add(halo);

function ease() { if (level > 1 && !lite) { lite = true; world.lite(); fx.lite(); } }   // 弱い端末では、草と砂ぼこりも減らす
ease();

/* ---------- 状態 ---------- */
// phase: ready 放す前 / climb 昇る / dive 急降下 / recall 呼び戻す / card 点を見る
// mode（鷹の動き）: perch 腕の上 / launch 輪へ入る / circle 輪 / dive 急降下 / back 帰る
const s = {
  screen: 'title', phase: '', mode: 'circle', time: 0, clock: 0, slowmo: 0,
  ang: 0, R: RECALL.radius, H: RECALL.height, D: RECALL.dist,
  high: 0, wander: 0, look: 'away', left: 2.5, press: false, pressFor: 0, valid: false, used: false, annoyed: 0,
  u: 0, dur: 1, p0: V(), v0: V(), raise: 0, whistle: 0, dip: 0, dipV: 0, armDrop: 0, armV: 0, yaw: 0, chase: 0, shake: 0,
  perchT: 0, roused: false, bellT: 0, hood: 0,
  kind: kind0, K: KINDS[kind0], redo: 0, daily: '', rnd: Math.random, plan: null, wind: V(), bond: 0,
  place: +store.get('place') === 1 ? 1 : 0, flight: 0, tod: 0, todTo: 0, log: [], cur: null,
  prey: { on: false, wait: 0, n: 0, k: 0, K: PREY.kinds[0], t: 0, x: 0, z: 0, dir: 0, spd: 5, rustled: false, flapT: 0 },
};
const pos = V(0, RECALL.height, -20), vel = V(), prev = V(), a = V(), b = V(), c = V(), fist = V(0, 1.6, -.6), target = V(), chaseDir = V(0, 0, -1);
const center = V(), X = V(), Y = V(), Z = V(0, 0, 1), UP = V(0, 1, 0), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
let roll = 0;
const far = () => clamp((s.R - RECALL.radius) / (RECALL.radiusMax - RECALL.radius));
const metres = () => mix(CLIMB.lowM, CLIMB.highM, s.high);

function circlePoint(ang, out) {
  center.set(0, s.H, -s.D);
  return out.set(Math.cos(ang) * s.R, s.H + Math.sin(ang * 2) * .8, -s.D + Math.sin(ang) * s.R);
}
const bezier = (o, p0, p1, p2, p3, u) => { const w = 1 - u; return o.set(0, 0, 0).addScaledVector(p0, w * w * w).addScaledVector(p1, 3 * w * w * u).addScaledVector(p2, 3 * w * u * u).addScaledVector(p3, u * u * u); };
const panOf = (p = pos) => clamp((p.x * Math.cos(s.yaw) - p.z * Math.sin(s.yaw)) / 25, -.7, .7);
const bellVol = () => clamp(1.5 / (1 + pos.distanceTo(fist) * .32), .07, .9);   // 近いほど鈴を大きくする
const after = (ms, f) => setTimeout(() => s.screen === 'play' && f(), ms);

function nextWait(min = 0) { s.look = 'away'; s.used = false; s.left = Math.max(min, mix(LOOK.waitMin, LOOK.waitMax, s.rnd()) * s.K.wait); }
function sit() {   // 腕の上へ置く
  s.mode = 'perch'; s.perchT = 9; s.roused = true; s.raise = 1; s.yaw = 0; s.chase = 0; prey.root.visible = false; s.prey.on = false; fx.mark.visible = false;
  Object.assign(bird.pose, { fold: 1, pitch: 1, legs: 1, flap: 0, fan: 0 });
}
const bondOf = k => BOND.steps.filter(n => (+store.get('bond' + k) || 0) >= n).length;
function wear(k) { s.kind = k; s.K = KINDS[k]; bird.wear(k); s.bond = s.daily ? 0 : bondOf(k); }
// 「今日の空」：日付から、鷹、風、獲物の出方を決める。同じ日なら全員同じ
const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
function plan(key) {
  const r = rng(key * 7 % 2147483646 + 1); for (let i = 0; i < 9; i++) r();
  const place = s.daily ? (key % 100 + Math.floor(key / 100)) % 2 : s.place;   // 「今日の空」の舞台は、日替わり
  return { place, kind: Math.floor(r() * 3), seed: Math.floor(r() * 1e9) + 1, wind: [0, 1, 2].map(() => { const a = r() * 6.283, v = mix(WIND.min, WIND.max, r()); return [Math.cos(a) * v, Math.sin(a) * v]; }), prey: [0, 1, 2].flatMap(() => draw(r, place)) };
}
// 1回の飛行に出る獲物を、重ならないように選ぶ。ふだんの日は、まだ図鑑にない獲物が出やすい
function draw(r, place) {
  const bag = PREY.kinds.map((_, i) => i).filter(i => (PREY.kinds[i].at ?? place) === place);
  return Array.from({ length: 6 }, () => { const side = r(), far = r(); let i = Math.floor(r() * bag.length); const j = Math.floor(r() * bag.length); if (!s.daily && book[bag[i]] && !book[bag[j]]) i = j; return [side, far, bag.splice(i, 1)[0]]; });
}
let book = []; try { book = JSON.parse(store.get('book')) || []; } catch {}
book = PREY.kinds.map((_, i) => +book[i] || 0);
// 舞台を替える。景色、服、曲、川の音がそろって替わる
function setPlace(p) { s.place = p; world.setPlace(p); man.dress(p); snd.setPlace(p); }
const myPlace = () => +store.get('place') === 1 ? 1 : 0;
function setWind() { const w = s.daily ? s.plan.wind[s.flight] : [0, 0]; s.wind.set(w[0], 0, w[1]); }
function begin(daily, log = []) {   // 1日の始まり
  s.daily = daily ? today() : ''; s.redo = 0; if (!daily) setPlace(myPlace()); s.plan = plan(daily ? s.daily : Math.floor(Math.random() * 1e8)); if (daily) setPlace(s.plan.place);
  wear(daily ? s.plan.kind : clamp(+(store.get('kind') ?? 1) || 0, 0, 2) | 0);
  photo.reset(); s.log = [...log]; s.flight = s.todTo = s.tod = log.length; world.setTime(s.tod); sit(); s.hood = 1; bird.hood.visible = true; ready();
  setScreen('play');
}
function ready() {
  // 飛ばすたびに乱数の種を決め直す。飛ばし直しでは、同じ条件がもう一度出る
  s.rnd = rng((s.plan.seed + s.flight * 104729) % 2147483645 + 1); for (let i = 0; i < 4; i++) s.rnd();
  setWind(); s.sulked = false; s.phase = 'ready'; s.readyT = 0; s.high = 0; s.wander = 0; s.clock = 0; s.annoyed = 0; release();
  s.cur = { m: 0, hit: 3, ret: 0, pts: 0 };
  $('card').hidden = true; aside(); setHud();
}
function cast() {   // 鷹を放す
  if (s.phase !== 'ready' || s.hood > 0) return;
  s.phase = 'climb'; s.R = CLIMB.radius[0]; s.H = CLIMB.height[0]; s.D = CLIMB.dist[0];
  launch(RETURN.launch, -.9); s.armV = -3; s.dipV = .35;
  Object.assign(s.prey, { on: false, wait: PREY.first, n: 0, rustled: false });
  nextWait(1.5); snd.play('flap', .9); snd.play('flap', .6, .8); snd.ring(.6, 0); fx.burst(fist, 0, 3); setHud();
}
function launch(dur, ang) { s.mode = 'launch'; s.u = 0; s.dur = dur; s.p0.copy(pos); s.v0.copy(s.phase === 'climb' || s.screen === 'title' ? a.set(0, 1.2, -8) : a.set(vel.x * .16, 9, vel.z * .16)); if (ang !== undefined) s.ang = ang; }

/* ---------- 指の操作 ---------- */
function press() {
  if (s.press || !(s.phase === 'climb' || s.phase === 'recall') || s.mode === 'perch' || s.screen !== 'play') return;
  s.press = true; s.pressFor = 0;
  s.valid = s.mode === 'circle' && !s.used && (s.look === 'open' || (s.look === 'tell' && s.left <= LOOK.early));
  snd.setWhistle(true);
}
function release() { if (!s.press) return; s.press = false; snd.setWhistle(false); }
// 画面の点から砂地の点を求める
function groundAt(cx, cy) {
  camera.updateMatrixWorld();
  a.set(cx / innerWidth * 2 - 1, 1 - cy / innerHeight * 2, .5).unproject(camera).sub(camera.position).normalize();
  for (let d = 3, o = 0; d < 95; o = d, d += .8) { b.copy(camera.position).addScaledVector(a, d); if (b.y < ground(b.x, b.z)) { let lo = o, hi = d; for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2; b.copy(camera.position).addScaledVector(a, m); b.y < ground(b.x, b.z) ? hi = m : lo = m; } return b.clone(); } }
  return null;
}
function dive(p) {
  release(); s.phase = 'dive'; s.mode = 'dive'; s.u = 0; s.dur = pick(DIVE.time, s.high) * s.K.dive; s.p0.copy(pos); s.v0.copy(vel); s.cur.m = Math.round(metres()); saveDay({ ...s.cur, hit: 2 });
  target.copy(p); target.y = ground(p.x, p.z);
  fx.mark.position.copy(target).y += .1; fx.mark.visible = true;
  chaseDir.subVectors(target, pos).normalize(); snd.ring(.5, panOf()); setHud();
}
function strike() {
  const P = s.prey, d = P.on ? Math.hypot(P.x - target.x, P.z - target.z) : 99, w = s.K.grip * P.K.grip, k = d <= DIVE.center * w ? 0 : d <= DIVE.graze * w ? 1 : 2;
  s.cur.hit = k; if (k < 2) { s.cur.q = P.k; s.cur.isNew = !book[P.k]; book[P.k]++; store.set('book', JSON.stringify(book)); } fx.mark.visible = false; s.shake = calmMotion ? 0 : k ? .5 : 1;
  if (k < 2) { a.set(P.x, ground(P.x, P.z) + .8, P.z); fx.burst(a, 2.6, P.K.run ? 0 : k ? 4 : 9); s.slowmo = DIVE.stop; snd.play('land', k ? .7 : 1, 1.25); snd.play('flap', 1, .7); try { navigator.vibrate?.(k ? 20 : 45); } catch {} }
  else { fx.burst(target, 1.8, 0); snd.play('flap', .9, .7); }
  if (!k) { P.on = false; prey.root.visible = false; }   // つかんだら、羽根が舞って終わり
  recall(k, RETURN.rise);
}
function recall(k, dur) {
  s.phase = 'recall'; s.clock = 0; s.used = false; saveDay(s.cur);
  s.R = Math.min(RECALL.radiusMax, RECALL.after[k] + s.wander * 4); s.H = RECALL.height + RECALL.farHeight * far(); s.D = RECALL.dist + RECALL.farDist * far();
  if (dur) { launch(dur); s.ang = Math.atan2(pos.z + s.D, pos.x) + .5; }
  nextWait(.6); setHud();
}
// 点の計算
function points(r) {
  const h = r.hit < 3 ? SCORE.height * (r.m - CLIMB.lowM) / (CLIMB.highM - CLIMB.lowM) * (r.hit === 2 ? .5 : 1) : 0;
  return Math.round(h + [SCORE.center, SCORE.graze, 0, 0][r.hit] * (r.q === undefined ? 1 : PREY.kinds[r.q].pts) + SCORE.ret * mix(1, .1, clamp((r.ret - SCORE.retFast) / (SCORE.retSlow - SCORE.retFast))));
}
// 「今日の空」は1回ごとに保存し、開き直しても続きから始める。
// 急降下を始めたら、その回は飛び終えたことにする（戻る前に閉じると、外れ・一番遅い戻りの点になる）
function saveDay(cur) {
  if (!s.daily) return;
  const log = [...s.log]; if (cur) { const r = { ...cur, ret: SCORE.retSlow }; r.pts = points(r); log.push(r); }
  store.set('daily', JSON.stringify({ day: s.daily, log }));
}
function called() {
  s.mode = 'back'; s.snapped = false; s.u = 0; s.p0.copy(pos); s.v0.copy(vel);
  s.dur = pos.distanceTo(man.upFist()) / (RETURN.speed * s.K.back) + RETURN.extra; s.prey.on = false; prey.root.visible = false;
  snd.ring(.3, panOf());
}
function landed() {
  s.mode = 'perch'; s.phase = 'card'; s.perchT = 0; s.roused = false; release();
  s.dipV = -LAND.dip * (calmMotion ? .3 : 1); s.armV = 1.5;
  snd.play('land', 1); snd.play('flap', .9, .8); snd.ring(.9, 0); after(130, () => snd.ring(.5, 0)); after(420, () => snd.play('calm', .42));
  try { navigator.vibrate?.(LAND.vibrate); } catch {}
  fx.burst(a.copy(fist).setY(fist.y + .1), 0, 5);
  const r = s.cur; r.ret = Math.round(s.clock * 10) / 10;
  r.pts = points(r);
  photo.keep(r.pts); s.log.push(r); saveDay(); if (!s.daily) { store.set('bond' + s.kind, (+store.get('bond' + s.kind) || 0) + 1); s.bond = bondOf(s.kind); } setHud();
}

/* ---------- 獲物 ---------- */
function stepPrey(dt) {
  const P = s.prey;
  if (s.phase === 'climb' && !P.on && s.mode === 'circle') {
    P.wait -= dt;
    if (P.wait < PREY.rustle && !P.rustled && s.look !== 'away') P.wait = Math.max(P.wait, PREY.rustle);   // 笛の合図とは重ねない
    else if (P.wait < PREY.rustle && !P.rustled) {
      const g = s.plan.prey[s.flight * 6 + P.n];
      P.rustled = true; P.k = g[2]; P.K = PREY.kinds[P.k]; prey.wear(P.k); P.dir = g[0] < .5 ? 1 : -1; const d = pick(PREY.dist, g[1]);
      P.a = s.yaw * .3 + -P.dir * .2; P.x = -Math.sin(P.a) * d - P.dir * 2; P.z = -Math.cos(P.a) * d;
      a.set(P.x, ground(P.x, P.z), P.z); fx.burst(a, .7, 0); snd.play('rustle', .8, 1, panOf(a)); after(330, () => snd.play('rustle', .7, 1.15, panOf(a.set(P.x, 0, P.z))));
    }
    if (P.wait <= 0 && P.rustled) { P.on = true; P.t = 0; P.n++; P.spd = PREY.speed[s.flight] * P.K.speed; prey.root.visible = true; P.K.run ? snd.play('rustle', .8, 1.3, panOf(a.set(P.x, 0, P.z))) : snd.play('flap', .7, 1.7, panOf(a.set(P.x, 0, P.z))); }
  }
  if (!P.on) return;
  P.t += dt;
  const out = s.phase === 'climb' || s.phase === 'dive' ? 1 : 1.6, zz = P.K.zig ? P.t / P.K.every : 0, zi = Math.floor(zz);
  // 決まった間隔で左右へ急に折れるものと、なめらかに曲がるものがいる
  const turn = P.K.zig ? P.K.zig * (zi % 2 ? -1 : 1) * mix(-1, 1, zi ? ss(0, .16, zz - zi) : 1) : .3 * Math.sin(P.t * 1.7 + P.n) * (Math.max(PREY.weave[s.flight], P.K.weave) + P.K.weave * .2) * 2, w = P.dir * (1.35 + turn);
  const vx = Math.sin(w), vz = -Math.cos(w), sp = P.spd * out * ss(-.3, .5, P.t);
  P.x += vx * sp * dt; P.z += vz * sp * dt;
  if (P.K.run && s.place) P.z = Math.max(P.z, near(P.x) + 5);   // 地面を走るものは、川へ入らない
  const g = ground(P.x, P.z), up = ss(0, .6, P.t) * (s.phase === 'recall' ? 1 + P.t * .5 : 1);
  const hop = Math.max(0, Math.sin(P.t * P.K.run - .6));
  if (P.K.run) { prey.root.position.set(P.x, g + .22 + hop * .5, P.z); prey.root.rotation.set(-Math.cos(P.t * P.K.run - .6) * .28, Math.atan2(vx, vz), 0, 'YXZ'); }
  else { prey.root.position.set(P.x, g + .35 + up * 1.1 + Math.sin(P.t * 7) * .1, P.z); prey.root.rotation.set(-.12, Math.atan2(vx, vz), -P.dir * .12, 'YXZ'); }
  prey.move(P.t);
  if ((P.flapT -= dt) < 0) { P.flapT = P.K.run ? 6.283 / P.K.run : .13; P.K.run ? snd.play('rustle', .3, 1.5, panOf(prey.root.position)) : snd.play('flap', .16, 1.8, panOf(prey.root.position)); }
  if (P.t > PREY.stay * P.K.stay && s.phase !== 'dive') {   // 草むらへ隠れる
    P.on = false; prey.root.visible = false; P.rustled = false; P.wait = PREY.gap; fx.burst(a.set(P.x, g, P.z), .7, 0);
    if (s.phase === 'climb' && P.n >= PREY.count) recall(2, 0), s.cur.hit = 3;
  }
}

/* ---------- 鷹 ---------- */
function stepBird(dt) {
  const P = bird.pose, hunting = s.phase === 'climb';
  prev.copy(pos);
  let flap = 0, rate = 3, dih = .1, sweep = .12, fold = 0, pitch = 0, fan = .1, legs = 0, wantRoll = 0, watch = 0;

  if (hunting && s.mode === 'circle') {
    // 昇るほど急降下は速い。でも、昇るほど遠くへ行きたくなる
    s.high = Math.min(1, s.high + dt / CLIMB.time * s.K.climb);
    s.wander = clamp(s.wander + dt * mix(WANDER.start, WANDER.high, s.high) * s.K.wander * Math.pow(WANDER.day, s.flight));
    s.H = pick(CLIMB.height, s.high); s.D = pick(CLIMB.dist, s.high); s.R = pick(CLIMB.radius, s.high) + s.wander * 6;
    if (s.wander >= 1 && !s.prey.on) { recall(3, 0); s.annoyed = .8; snd.ring(.3, panOf()); }
  }
  if (s.mode === 'circle') {
    const k = damp(.8, dt), f = far();
    if (s.phase === 'recall' || s.screen !== 'play') { s.H = mix(s.H, RECALL.height + RECALL.farHeight * f, k); s.D = mix(s.D, RECALL.dist + RECALL.farDist * f, k); }
    s.ang += RECALL.speed * (s.annoyed > 0 ? 1.35 : s.look === 'open' ? .8 : 1) / s.R * dt;
    circlePoint(s.ang, a); pos.lerp(a, damp(8, dt));
    if (s.press) {
      s.pressFor += dt;
      if (s.valid && s.look === 'open' && s.pressFor >= LOOK.hold) {
        if (hunting) { s.valid = false; s.used = true; s.soothed = .6; s.wander = Math.max(0, s.wander - WANDER.calm); s.left = Math.min(s.left, .35); s.pressFor = -9; snd.ring(.5, panOf()); }
        else { vel.subVectors(pos, prev).divideScalar(dt); called(); return; }
      }
      if (!s.valid && s.look !== 'open' && s.pressFor > ANNOY.grace) {
        if (s.K.sulk && !s.sulked) { s.sulked = true; if (s.look === 'tell') s.look = 'away'; s.left += s.K.sulk; }
        s.annoyed = .6;
        if (hunting) s.wander = clamp(s.wander + WANDER.annoy * dt); else s.R = Math.min(RECALL.radiusMax, s.R + ANNOY.spread * dt);
        if (s.look === 'away') s.left = Math.max(s.left, ANNOY.waitMore);
      }
    } else if (!hunting) s.R = Math.max(RECALL.radius, s.R - ANNOY.relax * dt);
    s.annoyed = Math.max(0, s.annoyed - dt); s.soothed = Math.max(0, (s.soothed || 0) - dt);
    if (!(hunting && (s.prey.on || s.prey.rustled) && s.look === 'away')) s.left -= dt;   // 獲物が出ている間は、向かない
    if (s.left <= 0) {
      if (s.look === 'away') { s.look = 'tell'; s.left = LOOK.tell; if (s.screen === 'play') { snd.ring(.34, panOf()); after(170, () => snd.ring(.3, panOf())); } }
      else if (s.look === 'tell') { s.look = 'open'; s.left = mix(LOOK.open, LOOK.openFar, hunting ? 0 : f) * s.K.open * (1 + BOND.open * s.bond); s.sulked = false; }
      else nextWait();
    }
    // ふだんは内へ傾く。前ぶれで水平に戻り、向く時は深く傾いて鷹匠を見る
    X.set(1, 0, 0).applyQuaternion(bird.root.quaternion);
    const inward = Math.sign(a.subVectors(center, pos).dot(X)) || 1, toMan = Math.sign(a.subVectors(fist, pos).dot(X)) || 1, tell = s.look === 'tell' ? 1 - s.left / LOOK.tell : 0;
    if (s.look === 'away') { wantRoll = -inward * .42; flap = s.annoyed > 0 ? .95 : .55 * ss(.1, .5, Math.sin(s.time * 1.3)); rate = s.annoyed > 0 ? 5 : 3.4; }
    if (s.look === 'tell') { wantRoll = -inward * .42 * (1 - ss(0, .5, tell)) - toMan * .35 * ss(.6, 1, tell); fan = .5; watch = ss(.55, 1, tell); }
    if (s.look === 'open') { wantRoll = -toMan * .8; fan = 1; dih = .2; watch = 1; }
  } else if (s.mode === 'dive') {
    s.u = Math.min(1, s.u + dt / s.dur);
    const e = Math.pow(s.u, 2.1) * .8 + s.u * .2;
    target.addScaledVector(s.wind, dt); target.y = ground(target.x, target.z); fx.mark.position.copy(target).y += .1;   // 風で流される
    a.copy(s.p0).addScaledVector(s.v0, .35); a.y += 2.5;
    c.copy(target); c.y += .9; b.subVectors(s.p0, c).multiplyScalar(.45).add(c); b.y += 4;
    bezier(pos, s.p0, a, b, c, e);
    fold = .55 * ss(.08, .3, s.u) * (1 - ss(.9, 1, s.u)); sweep = .95 * ss(.05, .3, s.u); dih = -.05; legs = ss(.86, 1, s.u); fan = ss(.9, 1, s.u); flap = .5 * (1 - ss(0, .15, s.u)); rate = 5;
    if (s.u >= 1) strike();
  } else if (s.mode === 'back') {
    s.u = Math.min(1, s.u + dt / s.dur);
    const e = 1 - Math.pow(1 - s.u, 1.65);
    c.copy(man.upFist()); c.y += .165;
    a.copy(s.p0).addScaledVector(s.v0, .7);
    b.subVectors(s.p0, c).setY(0).normalize().multiplyScalar(6).add(c); b.y -= .35;      // 低く入り、最後にふわりと上がる
    bezier(pos, s.p0, a, b, c, e);
    const fl = ss(RETURN.flareAt, RETURN.flareAt + .12, s.u);
    watch = 1;
    flap = mix(s.u < .45 ? .7 : .18, .95, fl); rate = mix(4, 5.2, fl); dih = mix(.06, .3, fl); sweep = mix(.3, -.28, fl); pitch = .95 * fl; fan = mix(.05, 1, fl); legs = fl;
    if (s.u >= 1) landed();
  } else if (s.mode === 'launch') {
    s.u = Math.min(1, s.u + dt / s.dur);
    s.ang += RECALL.speed / s.R * dt;
    circlePoint(s.ang, c); circlePoint(s.ang - .12, b).sub(c).normalize().multiplyScalar(9).add(c);
    a.copy(s.p0).add(s.v0);
    bezier(pos, s.p0, a, b, c, mix(s.u * s.u, s.u, .45));
    flap = 1; rate = 5; dih = .15; pitch = .3 * (1 - s.u); fan = .4; legs = 1 - ss(.1, .4, s.u);
    if (s.u >= 1) s.mode = 'circle';
  }
  if (s.mode === 'perch') {
    s.perchT += dt;
    pos.copy(fist); pos.y += .165;
    flap = .8 * (1 - ss(0, .45, s.perchT)); rate = 5; dih = .35; sweep = -.1; fold = ss(.3, 1, s.perchT); pitch = 1.0; fan = 1 - fold; legs = 1; watch = s.phase === 'ready' ? 0 : 1;
    // ひと息ついて、体をふるわせる
    const r = s.perchT - 1.25, sh = r > 0 && r < .55 ? Math.sin(r / .55 * Math.PI) : 0;
    if (r > 0 && !s.roused) { s.roused = true; snd.ring(.45, 0); after(120, () => snd.ring(.35, 0)); after(260, () => snd.ring(.25, 0)); }
    bird.body.rotation.y = sh * Math.sin(s.perchT * 55) * .16;
    bird.torso.scale.set(1 + sh * .14 + Math.sin(s.perchT * 2.4) * .012, 1 + sh * .14, 1);
    P.headZ = Math.sin(clamp((s.perchT - 2.4) % 5, 0, 1.4) / 1.4 * Math.PI) * .4 * watch;
  } else { P.headZ = 0; bird.body.rotation.y = 0; bird.torso.scale.set(1, 1, 1); }

  // 向き
  if (dt > 0) vel.subVectors(pos, prev).divideScalar(dt);
  if (s.mode === 'perch') { const y = s.yaw - (s.phase === 'ready' ? 1.9 : .75); Z.set(Math.sin(y), 0, Math.cos(y)); } else if (vel.lengthSq() > .5) Z.copy(vel).normalize();
  if (watch && s.mode === 'circle') Z.lerp(a.subVectors(fist, pos).normalize(), watch * .5).normalize();   // 体ごとこちらへ向ける
  const fl = s.mode === 'back' ? ss(RETURN.flareAt - .05, 1, s.u) : 0;
  if (fl) { Z.y *= 1 - fl; Z.normalize(); }
  X.crossVectors(UP, Z).normalize(); Y.crossVectors(Z, X);
  roll += (wantRoll - roll) * damp(5, dt);
  q.setFromRotationMatrix(m4.makeBasis(X, Y, Z)).multiply(q2.setFromAxisAngle(a.set(0, 0, 1), roll));
  bird.root.quaternion.slerp(q, damp(s.mode === 'perch' && s.phase === 'ready' ? 3 : 9, dt));
  bird.root.position.copy(pos);
  // 遠いほど少し大きく描き、小さくて見えなくなるのを防ぐ
  bird.root.scale.setScalar(mix(1, 3.4, ss(4, 30, pos.distanceTo(fist))) * s.K.size);

  const k = damp(9, dt);
  P.flap = mix(P.flap, flap, k); P.rate = rate; P.dihedral = mix(P.dihedral, dih, k); P.sweep = mix(P.sweep, sweep, k); P.fold = s.mode === 'perch' ? fold : mix(P.fold, fold, damp(14, dt)); P.pitch = mix(P.pitch, pitch, k); P.fan = mix(P.fan, fan, k); P.legs = mix(P.legs, legs, damp(12, dt));
  bird.update(dt);
  bird.root.updateMatrixWorld();
  // 顔の向き：放す前は遠くの空、急降下は獲物、それ以外は進む先か鷹匠
  if (s.phase === 'ready') a.set(pos.x - 14 + Math.sin(s.time * .7) * 8, pos.y + 7, pos.z - 30); else if (s.mode === 'dive') a.copy(target); else { a.copy(pos).addScaledVector(Z, 5); if (hunting && s.prey.on) a.copy(prey.root.position); if (watch) a.lerp(camera.position, watch); }
  bird.aim(a, damp(watch ? 10 : 5, dt));
  if (s.hood > 0 && s.phase === 'ready') {   // 革帽子を外す
    const h0 = s.hood; s.hood = Math.max(0, s.hood - dt / 1.3); const h = 1 - s.hood, l = ss(.5, 1, h);
    if (h0 > .5 && s.hood <= .5) { snd.play('rustle', .25, 1.6); snd.ring(.4, 0); }
    bird.hood.position.set(l * .12, l * .16, l * .05); bird.hood.rotation.z = -l * 1.2; bird.hood.scale.setScalar(1 - ss(.75, 1, h) * .98); bird.hood.visible = s.hood > 0;
  }

  const vol = bellVol();
  if (P.beat && s.screen === 'play' && ((s.mode === 'back' && s.u > .4) || s.mode === 'launch')) snd.play('flap', vol * .8, .9 + Math.random() * .2, panOf());
  s.bellT -= dt;
  if (s.bellT < 0 && s.mode !== 'perch' && s.screen === 'play') { snd.ring(vol * .75, panOf()); s.bellT = s.mode === 'back' ? mix(.3, .13, s.u) : 1.1 + Math.random() * .8; }
}

/* ---------- 光の輪と影 ---------- */
function stepMarks(dt) {
  const calm = s.soothed > 0, on = s.screen === 'play' && s.mode === 'circle' && s.look !== 'away' && !s.used, d = camera.position.distanceTo(pos), hit = s.mode === 'back' && s.u < .12 ? s.u / .12 : calm ? 1 - s.soothed / .6 : -1;
  halo.visible = on || hit >= 0;
  if (halo.visible) {
    const u = s.look === 'tell' ? 1 - s.left / LOOK.tell : 1;
    halo.position.copy(pos); halo.quaternion.copy(camera.quaternion);
    halo.scale.setScalar(d * (hit >= 0 ? .055 + hit * .06 : mix(.12, .055, u)));
    halo.material.opacity = hit >= 0 ? 1 - hit : s.look === 'open' ? 1 : u * .7;
    halo.material.color.setHex(s.look === 'open' || hit >= 0 ? 0xffe27a : 0xffffff);
  }
  if (fx.mark.visible) fx.mark.scale.setScalar(mix(3.4, DIVE.center, ss(0, .5, s.u)));
  // 影は手前へずらし、丘に隠れず、いつも鷹の真下に見えるようにする
  const hd = Math.hypot(pos.x, pos.z) || 1, k = s.mode === 'dive' ? mix(Math.min(hd * .62, 23) / hd, 1, s.u) : Math.min(hd * .62, 23) / hd;
  const sh = world.shadow, near = ss(4, 25, pos.distanceTo(fist)), gx = mix(pos.x - 1.6, pos.x * k, near), gz = mix(pos.z, pos.z * k, near);
  sh.position.set(gx, ground(gx, gz) + .12, gz);
  a.set(ground(gx - 1, gz) - ground(gx + 1, gz), 2, ground(gx, gz - 1) - ground(gx, gz + 1)).normalize();
  sh.quaternion.setFromUnitVectors(UP, a).multiply(q2.setFromAxisAngle(UP, Math.atan2(Z.x, Z.z) + Math.PI));
  sh.scale.setScalar(mix(1.2, 5.4, near)); sh.visible = s.mode !== 'perch';
  fx.step(dt, s.mode === 'dive' && !calmMotion ? ss(.2, .6, s.u) : 0);
}

/* ---------- 鷹匠とカメラ ---------- */
const eyePrey = () => s.phase === 'climb' && (s.prey.on || s.prey.rustled);
function stepMan(dt) {
  const P = s.prey, ph = s.phase === 'dive';
  let yaw = s.yaw, rate = 2.2;
  if (ph) { yaw = Math.atan2(-target.x, -target.z); rate = 4; }
  else if (eyePrey()) { yaw = Math.atan2(-(P.x + P.dir * 2.6), -P.z); rate = 4.5; }   // 行く先が見えるように、少し先を見る
  else if (s.mode !== 'perch') yaw = Math.atan2(-pos.x, -pos.z) * (s.mode === 'back' ? 1 : .8), rate = s.mode === 'back' ? 3 : 2.2;
  // 腕の近くでは体を回さず、狙いを安定させる
  if (s.mode !== 'back' || s.u < .6) s.yaw += Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw)) * damp(rate, dt);
  const up = s.press || s.mode === 'back' || s.mode === 'perch' || (s.mode === 'launch' && s.phase === 'climb' && s.u < .3);
  s.raise += ((up ? 1 : 0) - s.raise) * damp(9, dt);
  s.whistle += ((s.press ? 1 : 0) - s.whistle) * damp(12, dt);
  for (let k = 0; k < 2; k++) { const h = dt / 2; s.dipV += (-LAND.stiff * s.dip - LAND.damp * s.dipV) * h; s.dip += s.dipV * h; s.armV += (-120 * s.armDrop - 10 * s.armV) * h; s.armDrop += s.armV * h; }
  man.root.rotation.y = s.yaw;
  fist.copy(man.update(s.raise, s.whistle, s.armDrop));
  man.head.rotation.x = s.mode === 'perch' || eyePrey() ? 0 : .08; man.head.rotation.y = s.mode === 'perch' ? .35 : 0;
}
const cam = { p: V(0, 2, 2), pit: .2 };
function stepCam(dt, snap) {
  const near = s.mode === 'perch' ? 1 : s.mode === 'back' ? ss(.45, .95, s.u) : s.mode === 'launch' && s.phase !== 'recall' ? 1 - ss(0, .6, s.u) : 0;
  const cs = Math.cos(s.yaw), sn = Math.sin(s.yaw), lx = mix(-.62, -.52, near), lz = mix(2.15, 1.75, near);
  a.set(lx * cs + lz * sn, mix(1.95, 1.88, near), -lx * sn + lz * cs);
  const k = snap ? 1 : damp(7, dt);
  cam.p.lerp(a, k);
  if (shift !== off) { shift = snap || Math.abs(off - shift) < .5 ? off : mix(shift, off, k); shift ? camera.setViewOffset(innerWidth, innerHeight, shift, 0, innerWidth, innerHeight) : camera.clearViewOffset(); }
  // 鷹と、影の落ちる地面の両方が入る高さを見る。獲物が出たら地面へ目を下ろす
  const el = Math.atan2(pos.y - 1.9, Math.hypot(pos.x, pos.z) || 1), pit = eyePrey() ? .1 : mix(clamp(el * .52, .1, .42), s.screen === 'result' || s.screen === 'select' ? -.24 : -.05, near);
  cam.pit = snap ? pit : mix(cam.pit, pit, damp(4, dt));
  camera.position.copy(cam.p); camera.position.y += s.dip;
  camera.rotation.set(cam.pit + s.dip * .35, s.yaw, s.dip * .12, 'YXZ');
  let fov = mix(62, 52, near);
  // 急降下の時だけ、鷹のすぐ後ろへ移る
  s.chase = mix(s.chase, s.mode === 'dive' && !calmMotion ? 1 : 0, damp(s.mode === 'dive' ? 9 : 3.2, dt)); if (s.chase < .003 && s.mode !== 'dive') s.chase = 0;
  if (s.mode === 'dive') { chaseDir.lerp(a.copy(vel).normalize(), damp(7, dt)).normalize(); cam.c = b.copy(pos).addScaledVector(chaseDir, -5.2).addScaledVector(UP, 1.1).clone(); cam.c.y = Math.max(cam.c.y, ground(cam.c.x, cam.c.z) + 1.2); }
  if (s.chase && cam.c) { const w = ss(0, 1, s.chase); 
    // 位置をずらしたあと、鷹が必ず画面に入るように見直す（傾きは付けない）
    camera.getWorldDirection(c); camera.position.lerp(cam.c, w);
    a.copy(pos).addScaledVector(chaseDir, s.mode === 'dive' ? 5 : 0).sub(camera.position).normalize(); c.lerp(a, w).normalize();
    camera.quaternion.setFromRotationMatrix(m4.lookAt(camera.position, a.copy(camera.position).add(c), UP)); fov = mix(fov, 74, w); }
  if (s.shake > .01) { s.shake *= Math.exp(-6 * dt); camera.position.x += (Math.random() - .5) * s.shake * .3; camera.position.y += (Math.random() - .5) * s.shake * .3; }
  if (Math.abs(fov - camera.fov) > .05) { camera.fov = snap ? fov : mix(camera.fov, fov, k); camera.updateProjectionMatrix(); }
}

/* ---------- 画面の文字 ---------- */
let hudTxt = '', hudBar = -1, hudPrey = '';
function setHud() {
  const p = s.phase; $('meter').hidden = p !== 'climb'; $('flick').toggleAttribute('hidden', p !== 'ready' || s.hood > 0); $('dayName').textContent = p === 'ready' ? t('day')[s.flight] : ''; $('wind').hidden = !s.daily || p === 'recall' || p === 'card'; $('windV').textContent = unit(s.wind.length(), 'meter-per-second', 1); $('clock').textContent = hudTxt = '';
}
function drawHud() {
  let x = '';
  if (s.phase === 'climb') x = unit(Math.round(metres()), 'meter');
  else if (s.phase === 'dive') x = unit(Math.round(pick(DIVE.kmh, s.high) * ss(-.1, .85, s.u) / 5) * 5, 'kilometer-per-hour');
  else if (s.phase === 'recall' || s.phase === 'card') x = num(s.clock);
  if (x !== hudTxt) $('clock').textContent = hudTxt = x;
  // 獲物の名前と、捕まえた時の点の倍率
  const q = (s.phase === 'climb' || s.phase === 'dive') && s.prey.on ? `${book[s.prey.k] ? '' : '★ '}${t('quarry')[s.prey.k]} ×${num(s.prey.K.pts)}` : '';
  if (q !== hudPrey) { $('preyName').textContent = hudPrey = q; }
  if (s.daily) $('windA').style.transform = `rotate(${(Math.atan2(s.wind.x, -s.wind.z) + s.yaw).toFixed(2)}rad)`;
  if (s.phase === 'climb') { const w = Math.round(s.wander * 50); if (w !== hudBar) { hudBar = w; $('meterIn').style.transform = `scaleX(${w / 50})`; $('meter').classList.toggle('hot', s.wander > .7); } }
}
function row(k, v) { const d = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = k; y.textContent = v; d.append(x, y); return d; }
const lines = r => [...(r.hit < 3 ? [row(t('dive'), unit(r.m, 'meter'))] : []), row(t('prey'), (r.q === undefined ? '' : (r.isNew ? '★ ' : '') + t('quarry')[r.q] + ' · ') + t('hit')[r.hit]), row(t('ret'), t('sec', num(r.ret)))];
function showCard() { const r = s.cur; $('cardPts').textContent = t('pts', num(r.pts, 0)); $('cardList').replaceChildren(...lines(r));
  // 獲物を逃した回だけ、広告を見て飛ばし直せる（アプリのみ）。「今日の空」は全員同じ条件なので出さない
  const left = REDO.max - s.redo; s.offer = Ads.canReward && !s.daily && r.hit > 1 && left > 0;
  $('redo').hidden = !s.offer; $('redo').disabled = false; $('redo').textContent = `▶ ${t('redo')} (${num(left, 0)})`;
  $('card').hidden = false; aside(); }
$('redo').onclick = async e => {
  e.stopPropagation(); if (busy || s.phase !== 'card') return;
  busy = true; sync(); $('redo').disabled = true; $('redo').textContent = t('loading');
  const r = await Ads.showRewarded(); busy = false; sync();
  if (r !== 'rewarded') return nextFlight();   // 最後まで見なかった、または読み込めなかった時は、そのまま先へ
  s.redo++; s.log.pop(); photo.undo(); store.set('bond' + s.kind, Math.max(0, (+store.get('bond' + s.kind) || 0) - 1)); s.bond = bondOf(s.kind); ready();
};
function nextFlight() {
  if (s.phase !== 'card' || $('card').hidden) return;
  if (s.flight === 2) { $('card').hidden = true; return showResult(); }
  s.flight++; s.todTo = s.flight; ready();
}

/* ---------- 毎コマ ---------- */
let last = 0, slow = 0, count = 0, paused = false, held = false, busy = false, frozen = false, ok = false, windT = 0;
function step(dt) {
  if (s.slowmo > 0) { s.slowmo -= dt; dt *= .12; }
  s.time += dt;
  if (s.tod !== s.todTo) { const d = s.todTo - s.tod; s.tod = Math.abs(d) < .005 ? s.todTo : s.tod + Math.sign(d) * Math.min(Math.abs(d), dt * .7); world.setTime(s.tod); }
  world.step(s.time); stepMan(dt); stepPrey(dt); stepBird(dt); stepCam(dt); stepMarks(dt);
  if (s.screen === 'play') {
    if (s.phase === 'recall' && s.mode !== 'launch') s.clock += dt;
    if (s.phase === 'ready') { s.readyT += dt; if ($('flick').hasAttribute('hidden') && s.hood <= 0) setHud(); }
    if (s.phase === 'card') { if (s.perchT > RETURN.card && $('card').hidden) showCard(); if (s.perchT > RETURN.card + (s.offer ? REDO.stay : RETURN.cardStay)) nextFlight(); }
    drawHud();
  }
  if ((windT -= dt) < 0) {
    windT = .1;
    const cue = s.screen === 'play' && s.mode === 'circle' && s.look !== 'away' ? .65 : 1;   // 鷹が向く合図の間は、曲を引く
    snd.setMusic(musicFor(s).map(v => v * cue));
    // 近づくと風切り音が強まり、乗った瞬間に静まる
    if (s.mode === 'perch') snd.setWind(.06, 0); else if (s.mode === 'dive') snd.setWind(mix(.2, .95, s.u), .3 + s.u * .7); else if (s.mode === 'back') snd.setWind(mix(.16, .5, ss(.2, .75, s.u)), mix(.1, 1, s.u)); else snd.setWind(.16 + s.high * .12, .1);
  }
}
// 腕に乗る直前、翼が大きく広がったコマを写す
function capture() {
  if (s.screen !== 'play' || s.snapped || s.mode !== 'back' || s.u < .93) return;
  if (s.u < .985 && Math.abs(Math.sin(bird.pose.ph) - .15) > .35) return;
  s.snapped = true; a.copy(pos).project(camera); photo.snap(canvas, a.x / 2 + .5, .5 - a.y / 2 + .02, .24);
}
function frame(now) {
  requestAnimationFrame(frame);
  if (paused || !ok) { last = now; return; }
  const raw = (now - last) / 1000;
  if (mobile && s.screen !== 'play' && raw < .03) return;      // 遊んでいない間は控えめに描く
  last = now;
  step(clamp(raw, .001, .05));
  renderer.render(scene, camera); capture();
  if (s.screen === 'play' && raw < .25) {
    slow += raw; if (++count === 45) { if (slow / 45 > 1 / 45 && level < levels.length - 1) { level++; store.set('level', level); resize(); ease(); } slow = count = 0; }
  }
}

/* ---------- 画面の切り替え ---------- */
function setScreen(n) { s.screen = n; document.body.dataset.screen = n; $('result').hidden = n !== 'result'; $('select').hidden = n !== 'select'; if (n !== 'play') $('card').hidden = true; aside(); sync(); }
// 動きを止める場面と、バナー広告を出す場面（タイトル、遊び方、ポーズ、結果）をそろえる
function sync() {
  const how = !$('how').hidden, bk = !$('book').hidden; paused = document.hidden || how || bk || held || busy || frozen;
  $('pause').hidden = !held || busy;
  const ad = !busy && !bk && (how || held || s.screen === 'title' || s.screen === 'result'); Ads.setBanner(ad); document.body.classList.toggle('ad', ad && Ads.hasBanner);
}
function hold() { if (s.screen !== 'play' || held || busy) return; held = true; release(); downY = null; snd.setWind(.06, 0); snd.setMusic([.5, .3, 0, 0]); sync(); $('resume').focus({ preventScroll: true }); }
function unhold() { held = false; sync(); }
// 全画面広告（アプリのみ）を見てから次へ進む。広告がなければすぐ進む
async function withAd(next) {
  if (busy) return;
  if (Ads.available) { busy = true; sync(); $('fade').classList.add('on'); await Ads.showInterstitial(3000); busy = false; $('fade').classList.remove('on'); sync(); }
  next();
}
function showResult() {
  const v = s.log.reduce((x, r) => x + r.pts, 0), old = +store.get('bestDay') || 0;
  s.nb = !s.daily && v > old; if (s.nb) store.set('bestDay', v);
  s.score = v; s.best = Math.max(v, old); s.top = Math.max(...s.log.map(r => r.m));
  $('score').textContent = t('pts', num(v, 0)); $('best').textContent = s.daily ? t('done') : s.nb ? t('nb') : t('best', num(s.best, 0));
  $('days').replaceChildren(...s.log.map((r, i) => row(t('day')[i], num(r.pts, 0))));
  photo.show($('photo'), t('title'), t('pts', num(v, 0)));
  $('shareAlt').hidden = true; // @web-only
  $('again').hidden = !!s.daily; $('resT').textContent = t(s.daily ? 'daily' : 'total') + (s.redo ? ' · ' + t('redone', num(s.redo, 0)) : ''); setScreen('result');
  if (desktop && !s.daily) $('again').focus({ preventScroll: true });
}
function drawLang() {
  $('privacy').href = 'https://techgym.jp/privacy-policy' + (lang() === 'ja' ? '/' : '-en/');
  const h = t('steps'), list = [h[desktop ? 1 : 0], h[2], h[3], h[desktop ? 5 : 4] + (/ja|zh|th/.test(lang()) && lang() !== 'th' ? '' : ' ') + h[6], h[7], h[8], t('stepPrey'), t('stepPlace'), t('stepBond'), t('stepDaily')];
  $('steps').replaceChildren(...list.map(x => Object.assign(document.createElement('li'), { textContent: x })));
  $('start').textContent = t(ok ? 'start' : 'loading');
}
function goHome() {
  held = false; s.phase = ''; s.slowmo = 0; s.prey.on = false; prey.root.visible = false; fx.mark.visible = false; if (s.hood) { s.hood = 0; bird.hood.visible = false; }
  if (s.place !== myPlace()) setPlace(myPlace());
  if (s.daily) { s.daily = ''; s.rnd = Math.random; wear(clamp(+(store.get('kind') ?? 1) || 0, 0, 2) | 0); } s.todTo = 0; setScreen('title'); if (s.mode !== 'circle') { s.R = RECALL.radius; s.H = RECALL.height; s.D = RECALL.dist; launch(RETURN.launch, -.9); } nextWait(); snd.setWhistle(false);
}

/* ---------- アプリ（Capacitor）。ウェブ版では native は null ---------- */
const cap = window.Capacitor, native = cap?.isNativePlatform?.() ? cap.Plugins : null;
async function appShare(text, img) {
  let files; if (img) try { files = [(await native.Filesystem.writeFile({ path: 'takagari.jpg', data: img.split(',')[1], directory: 'CACHE' })).uri]; } catch {}   // 写真を置けない時は文だけ送る
  try { await native.Share.share(files ? { text, files } : { text }); } catch {}
}
// 戻るボタン：プレイ中はポーズ、ポーズ中は再開、遊び方は閉じる、鷹選びはタイトルへ、ほかはアプリを終える
native?.App?.addListener('backButton', () => { if (busy) return; if (!$('how').hidden) closeHow(); else if (!$('book').hidden) closeBook(); else if (held) withAd(unhold); else if (s.screen === 'play') hold(); else if (s.screen === 'select') goHome(); else native.App.exitApp(); });
const shareText = () => (s.daily ? t('daily') + ' ' + new Intl.DateTimeFormat(lang() + '-u-nu-latn-ca-gregory', { month: 'numeric', day: 'numeric' }).format(new Date()) + '\n' : '') + t('st', num(s.score, 0), unit(Math.max(s.top, 0), 'meter')) + (s.redo ? ` (${t('redone', num(s.redo, 0))})` : '') + ' #techgym';
$('share').onclick = async () => {
  const text = shareText();
  if (native) return appShare(text + '\n' + SHARE_URL);
  if (navigator.share && !desktop) { try { await navigator.share({ text, url: SHARE_URL }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  $('sx').href = 'https://x.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(SHARE_URL); // @web-only
  $('sl').href = 'https://line.me/R/share?text=' + encodeURIComponent(text + '\n' + SHARE_URL); // @web-only
  $('sc').textContent = t('copy'); $('shareAlt').hidden = false; // @web-only
};
// 写真を押すと、点の入った画像を送る。送れない環境では保存する
$('photo').onclick = async () => {
  const f = photo.file(); if (!f) return; const text = shareText() + '\n' + SHARE_URL;
  if (native) return appShare(text, await photo.dataURL());
  if (navigator.canShare?.({ files: [f] }) && !desktop) { try { await navigator.share({ files: [f], text }); } catch {} return; }
  const l = document.createElement('a'); l.href = URL.createObjectURL(f); l.download = f.name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 5000);
};
$('sc').onclick = async () => { try { await navigator.clipboard.writeText(shareText() + '\n' + SHARE_URL); $('sc').textContent = t('copied'); } catch {} }; // @web-only
function cut(f) { snd.unlock(); $('fade').classList.add('on'); setTimeout(() => { f(); step(.016); stepCam(.016, true); $('fade').classList.remove('on'); }, 260); }
/* ---------- 鷹を選ぶ ---------- */
function drawKind() {
  $('kName').textContent = t('kinds')[s.kind]; $('kTrait').textContent = t('traits')[s.kind];
  $('kBond').replaceChildren(...BOND.steps.map((_, i) => { const e = document.createElement('i'); if (i < s.bond) e.className = 'on'; return e; }));
}
function choose(d) { wear((s.kind + d + 3) % 3); store.set('kind', s.kind); s.perchT = .55; s.roused = true; snd.play('flap', .5); snd.ring(.4, 0); drawKind(); }
function drawPlace() { $('places').replaceChildren(...t('places').map((x, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = x; b.setAttribute('aria-pressed', i === s.place); b.onclick = () => { if (i !== s.place) cut(() => { store.set('place', i); setPlace(i); drawPlace(); }); }; return b; })); }
$('start').onclick = () => cut(() => { drawPlace(); s.daily = ''; s.phase = ''; wear(s.kind); sit(); setHud(); drawKind(); setScreen('select'); });
$('kPrev').onclick = () => choose(-1); $('kNext').onclick = () => choose(1);
$('kGo').onclick = $('again').onclick = () => withAd(() => cut(() => begin(false)));
$('kBack').onclick = () => goHome();
$('dailyBtn').onclick = () => {
  let d; try { d = JSON.parse(store.get('daily')); } catch {}
  const same = d && d.day === today() && Array.isArray(d.log), done = same && d.log.length > 2;
  (done ? f => f() : withAd)(() => cut(() => {
    if (done) { s.daily = d.day; s.plan = plan(d.day); setPlace(s.plan.place); s.log = d.log; s.redo = 0; photo.reset(); s.phase = ''; wear(s.plan.kind); sit(); setHud(); showResult(); }   // 今日の分は済んでいる
    else begin(true, same ? d.log : []);
  }));
};
$('home').onclick = $('quit').onclick = () => withAd(goHome);
$('pauseBtn').onclick = hold; $('resume').onclick = () => withAd(unhold);
$('card').onclick = nextFlight;
$('howBtn').onclick = () => { $('how').hidden = false; sync(); $('howClose').focus({ preventScroll: true }); $('how').scrollTop = 0; };
const closeHow = () => withAd(() => { $('how').hidden = true; sync(); $('howBtn').focus({ preventScroll: true }); });
$('howClose').onclick = closeHow;

/* ---------- 獲物図鑑 ---------- */
// 小さな絵は、図鑑の裏に隠れた画面へ1つずつ描いて写し取る。捕まえていない獲物は影だけ見せる
const studio = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(20, 1.25, .1, 60), dark: new THREE.MeshBasicMaterial({ color: 0xc9ab80 }), pics: {} };
studio.scene.background = new THREE.Color(0xf6e3c3);
{ const h = new THREE.HemisphereLight(0xffffff, 0xd9b48a, 2.4), d = new THREE.DirectionalLight(0xfff0d8, 2.4); d.position.set(3, 5, 4); studio.scene.add(h, d); }
function picture(k, known) {
  const id = k + '|' + known; if (studio.pics[id]) return studio.pics[id];
  if (!studio.prey) { studio.prey = createPrey(); studio.prey.root.visible = true; studio.scene.add(studio.prey.root); }
  const p = studio.prey, W = 200, H = 160, r = renderer.getPixelRatio(), c = Object.assign(document.createElement('canvas'), { width: W * 1.5, height: H * 1.5 });
  p.wear(k); p.move(PREY.kinds[k].run ? .06 : .012); const [z, y, len] = p.view, D = len * 2.75 + .5;
  studio.cam.position.set(D * .86, y + D * .2, z + D * .46); studio.cam.lookAt(0, y + len * .06, z); studio.scene.overrideMaterial = known ? null : studio.dark;
  renderer.setViewport(0, 0, W, H); renderer.setScissor(0, 0, W, H); renderer.setScissorTest(true); renderer.render(studio.scene, studio.cam);
  c.getContext('2d').drawImage(canvas, 0, canvas.height - Math.floor(H * r), Math.floor(W * r), Math.floor(H * r), 0, 0, c.width, c.height);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  return studio.pics[id] = c;
}
const where = K => K.at === undefined ? t('places').join(' / ') : t('places')[K.at];   // 会える場所
function openBook() {
  $('bookN').textContent = `${num(book.filter(Boolean).length, 0)} / ${num(book.length, 0)}`;
  $('bookList').replaceChildren(...PREY.kinds.map((K, k) => {
    const li = document.createElement('li'), n = book[k], add = (tag, x) => { const e = document.createElement(tag); e.textContent = x; li.append(e); };
    li.append(picture(k, n > 0)); if (!n) { li.className = 'yet'; add('b', '？'); add('span', where(K)); return li; }
    add('b', t('quarry')[k]); add('span', t('habits')[K.trait]); add('span', `${unit(K.cm, 'centimeter')} · ×${num(K.pts)}`); add('span', where(K)); add('i', t('caught', num(n, 0))); return li;
  }));
  $('book').hidden = false; sync(); $('bookClose').focus({ preventScroll: true }); $('book').scrollTop = 0;
}
function closeBook() { $('book').hidden = true; sync(); $('bookBtn').focus({ preventScroll: true }); }
$('bookBtn').onclick = openBook; $('bookClose').onclick = closeBook;

let sound = store.get('sound') !== '0';
const drawSound = () => { $('sound').setAttribute('aria-pressed', sound); snd.setMuted(!sound); };
$('sound').onclick = () => { sound = !sound; store.set('sound', sound ? 1 : 0); snd.unlock(); drawSound(); };
$('lang').append(...LANGS.map(([k, n]) => new Option(n, k)));
$('lang').onchange = e => { setLang(e.target.value, true); drawLang(); };

$('ver').textContent = window.APP_VERSION || ''; $('adset').onclick = () => Ads.showPrivacyOptions();
Ads.initDone.then(() => { $('adset').hidden = !Ads.privacyOptionsRequired; });
if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {})); // @web-only

let downY = null, touched = false;
canvas.addEventListener('pointerdown', e => {
  if (e.button || s.screen !== 'play' || held || busy) return; e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch {}
  if (s.phase === 'ready') { downY = e.clientY; return; }
  if (s.phase === 'card') return nextFlight();
  // 獲物が出ている時に地面を押したら急降下。空を押したら笛
  if (s.phase === 'climb' && s.prey.on && s.mode === 'circle') { const p = groundAt(e.clientX, e.clientY); if (p) return dive(p); }
  press();
});
canvas.addEventListener('pointermove', e => { if (downY !== null && downY - e.clientY > 34) { downY = null; cast(); } });
canvas.addEventListener('pointerup', () => { if (downY !== null) { downY = null; cast(); } });   // はじけなくても、押せば放せる
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, release);
addEventListener('pointerup', () => { touched = true; if (!Ads.showing) snd.unlock(); });   // 最初に触れた時から曲を鳴らす。iPhoneで音が中断された後の復帰も兼ねる
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('how').hidden) closeHow(); else if (!$('book').hidden) closeBook(); else held ? withAd(unhold) : hold(); }
  if (e.code === 'Space' && s.screen === 'play' && !held && !busy) { e.preventDefault(); if (e.repeat) return; s.phase === 'ready' ? cast() : s.phase === 'card' ? nextFlight() : press(); }
});
addEventListener('keyup', e => { if (e.code === 'Space') { if (s.screen === 'play') e.preventDefault(); release(); } });
addEventListener('blur', release);
document.addEventListener('visibilitychange', () => { release(); if (document.hidden && !Ads.showing) hold(); sync(); document.hidden ? snd.suspend() : touched && !Ads.showing && snd.unlock(); });

/* ---------- 準備。音と描画の用意が済んでから、開始ボタンを押せるようにする ---------- */
setLang(detect()); $('lang').value = lang(); drawLang();
setPlace(s.place); world.step(0); resize(); stepMan(.016); stepBird(.016); stepCam(.016, true); stepMarks(.016);
// 隠れている部品も含めて、先に描画の準備をすませる
const hid = []; scene.traverse(o => { if (!o.visible) { hid.push(o); o.visible = true; } });
renderer.compile(scene, camera); renderer.render(scene, camera);
hid.forEach(o => o.visible = false);
sync(); requestAnimationFrame(frame);
snd.prepare(s.place).catch(e => console.warn('audio', e)).then(() => { drawSound(); ok = true; $('start').disabled = $('dailyBtn').disabled = false; drawLang();
  // ほかの鷹の模様は、題名の画面の間に1羽ずつ描いておく
  // もう一つの舞台も、同じように先に作っておく
  const rest = [() => snd.prepareOther(1 - s.place), () => { const o = world.ready(), v = o.visible; o.visible = true; renderer.compile(scene, camera); o.visible = v; }, ...[0, 1, 2].filter(k => k !== kind0).map(k => () => bird.warm(k))], next = () => { if (!rest.length) return; if (s.screen !== 'play') rest.shift()(); setTimeout(next, 900); }; setTimeout(next, 1200);
});
if (new URLSearchParams(location.search).has('debug')) window.game = { s, setPlace, prey, book, openBook, tt: t, photo, capture, world, ease, setLevel: v => { level = v; resize(); ease(); }, showCard, showResult, plan, begin, choose, setScreen, drawLang, press, release, cast, dive, nextFlight, groundAt, step, snd, pos, renderer, camera, bird, V, render: () => renderer.render(scene, camera), Ads, pause: v => { frozen = v; sync(); } }; // @web-only
