// 音はすべて計算で作り、開始ボタンが押せるようになる前に用意し終える。
// 通信も復号も起きないので、最初の1音から遅れない。
import { STEMS } from './music.js';
import { MUSIC } from './config.js';
const R = 24000, TAU = Math.PI * 2;
const buf = {};
let ctx, master, wind, windF, whistle, stream, bus, startAt = 0, stems = [], sets = [], place = 0, muted = false;

function make(sec, fn) {
  const n = Math.floor(sec * R), d = new Float32Array(n);
  fn(d, n);
  return d;
}
const normal = (d, peak) => { let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); if (m) for (let i = 0; i < d.length; i++) d[i] *= peak / m; return d; };
const bell = f => make(1.1, (d, n) => {
  const p = [[1, 1, 5], [2.41, .6, 7], [3.9, .4, 10], [5.7, .2, 16]];
  for (let i = 0; i < n; i++) { const t = i / R; let v = 0; for (const [m, a, k] of p) v += Math.sin(TAU * f * m * t) * a * Math.exp(-k * t); d[i] = v * Math.min(1, t * 900); }
  normal(d, .6);
});
const SYN = {
  bell0: () => bell(1850), bell1: () => bell(2080), bell2: () => bell(1660),
  flap: () => make(.26, (d, n) => { let l = 0; for (let i = 0; i < n; i++) { const u = i / n; l += (Math.random() * 2 - 1 - l) * (.05 + .13 * Math.sin(Math.PI * u)); d[i] = l * Math.sin(Math.PI * Math.pow(u, .6)) ** 2; } normal(d, .8); }),
  land: () => make(.6, (d, n) => { let l = 0, ph = 0; for (let i = 0; i < n; i++) { const t = i / R; ph += TAU * (55 + 60 * Math.exp(-t * 22)) / R; l += (Math.random() * 2 - 1 - l) * .22; d[i] = Math.sin(ph) * Math.exp(-t * 11) + l * 1.3 * Math.exp(-t * 20); } normal(d, .95); }),
  // 草むらのざわめき
  rustle: () => make(.8, (d, n) => { let l = 0; for (let i = 0; i < n; i++) { const t = i / R; l += (Math.random() * 2 - 1 - l) * .6; d[i] = (l - .5 * (d[i - 1] || 0)) * Math.pow(Math.max(0, Math.sin(t * 34) * Math.sin(t * 11 + .5)), .7) * (1 - i / n); } normal(d, .6); }),
  // 乗ったあとの、息をつくような静かな和音
  calm: () => make(3.2, (d, n) => { [[261.6, 0], [329.6, .09], [392, .18], [523.3, .3]].forEach(([f, s]) => { for (let i = Math.floor(s * R); i < n; i++) { const t = i / R - s; d[i] += (Math.sin(TAU * f * t) + .25 * Math.sin(TAU * f * 2 * t)) * Math.min(1, t * 12) * Math.exp(-t * 1.5); } }); for (let i = n - 2400; i < n; i++) d[i] *= (n - i) / 2400; normal(d, .5); }),
  // 継ぎ目が出ないよう、周波数を長さ1秒にちょうど収める
  whistle: () => make(1, (d, n) => { for (let i = 0; i < n; i++) { const t = i / R; d[i] = Math.sin(TAU * 2100 * t + 5 * Math.sin(TAU * 13 * t)) * (.75 + .25 * Math.sin(TAU * 13 * t)); } normal(d, .5); }),
  // 川の流れ。低い流れの音に、水のはねる高い音をまぜる
  stream: () => { const x = 9600; const raw = make(5.4, (d, n) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a += (w - a) * .22; b += (a - b) * .05; d[i] = (a - b) * .5; } for (let k = 0; k < 330; k++) { const at = Math.random() * (n - 2400) | 0, f = 420 + Math.random() * 1100, g = .05 + Math.random() * .1; for (let i = 0, p = 0; i < 2000; i++) { const u = i / 2000; p += TAU * f * (1 + u * .5) / R; d[at + i] += Math.sin(p) * g * Math.sin(Math.PI * u) ** 2; } } }); const n = raw.length - x, o = raw.slice(0, n); for (let i = 0; i < x; i++) { const u = i / x; o[i] = raw[i] * Math.sqrt(u) + raw[n + i] * Math.sqrt(1 - u); } return normal(o, .6); },
  wind: () => { const x = 9600; const raw = make(4.4, (d, n) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { a += (Math.random() * 2 - 1 - a) * .07; b += (a - b) * .12; d[i] = b; } }); const n = raw.length - x, o = raw.slice(0, n); for (let i = 0; i < x; i++) { const u = i / x; o[i] = raw[i] * Math.sqrt(u) + raw[n + i] * Math.sqrt(1 - u); } return normal(o, .8); },
};

let mixed = '';
export async function prepare(first = 0) {
  place = first;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch { return; }
  for (const k in SYN) {
    const d = SYN[k](), b = ctx.createBuffer(1, d.length, R);
    b.getChannelData(0).set(d); buf[k] = b;
    await new Promise(r => setTimeout(r));   // 画面を固めない
  }
  master = ctx.createGain(); master.gain.value = muted ? 0 : 1;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  windF = ctx.createBiquadFilter(); windF.type = 'lowpass'; windF.frequency.value = 700;
  windF.connect(master);
  // BGM。4つの音を同じ時刻に鳴らし始め、ずれないようにする
  bus = ctx.createGain(); bus.gain.value = MUSIC; bus.connect(master);
  for (const [k, r, f] of STEMS) { tune(place, k, r, f(r, place)); await new Promise(z => setTimeout(z)); }
  wind = loop('wind', windF); whistle = loop('whistle', master); stream = loop('stream', master);
  startSet(place); setPlace(place);
}
function tune(p, k, r, d) { const b = buf[k + p] = ctx.createBuffer(1, d.length, r); b.getChannelData(0).set(d); }
function startSet(p) { const at = ctx.currentTime + .1; sets[p] = STEMS.map(([k]) => loop(k + p, bus, at).g); }
// もう一つの舞台の曲を裏で作る。裏で動かせない端末では、間をあけて1つずつ作る
export function prepareOther(p) {
  if (!ctx || sets[p]) return;
  let left = STEMS.length; const got = (k, r, d) => { tune(p, k, r, d); if (!--left) { startSet(p); if (place === p) setPlace(p); } };
  const slow = () => { left = STEMS.length; const q = [...STEMS], next = () => { const s = q.shift(); if (!s) return; got(s[0], s[1], s[2](s[1], p)); setTimeout(next, 600); }; next(); };
  try { const w = new Worker(new URL('music-worker.js', import.meta.url), { type: 'module' }); w.onmessage = e => { got(...e.data); if (!left) w.terminate(); }; w.onerror = () => { w.terminate(); slow(); }; w.postMessage(p); } catch { slow(); }
}
// 舞台に合わせて曲を替える。曲がまだできていない間は、今の曲を続ける。河原では川の音も流す
export function setPlace(p) {
  place = p; if (!ctx || !stream) return;
  stream.g.setTargetAtTime(p ? .16 : 0, ctx.currentTime, .5);
  if (!sets[p] || stems === sets[p]) return;
  const v = mixed ? mixed.split(',').map(Number) : null;
  for (const g of stems) g.setTargetAtTime(0, ctx.currentTime, .3);
  stems = sets[p]; mixed = ''; if (v) setMusic(v);
}
function loop(k, out, at = 0) {
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf[k]; s.loop = true; g.gain.value = 0;
  s.connect(g).connect(out); s.start(at);
  return { g: g.gain };
}
export function unlock() { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); }
export function suspend() { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); }
export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, .02); }
export function play(k, vol = 1, rate = 1, pan = 0) {
  if (!ctx || ctx.state !== 'running' || muted || vol < .004) return;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf[k]; s.playbackRate.value = rate; g.gain.value = vol;
  s.connect(g);
  if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p).connect(master); }
  else g.connect(master);
  s.start();
}
export const ring = (vol, pan) => play('bell' + Math.floor(Math.random() * 3), vol, .97 + Math.random() * .06, pan);
export function setWhistle(on) { if (whistle) whistle.g.setTargetAtTime(on ? .2 : 0, ctx.currentTime, on ? .012 : .035); }
// 場面が変わったら、ゆっくり入れ替える。下げる時は少し速く
export function setMusic(v) {
  const key = v.map(x => x.toFixed(2)).join(); if (!stems.length || key === mixed) return; mixed = key;
  v.forEach((x, i) => stems[i].setTargetAtTime(x, ctx.currentTime, x < stems[i].value ? .22 : .8));
}
export function setWind(v, bright) {
  if (!wind) return;
  wind.g.setTargetAtTime(v, ctx.currentTime, .12);
  windF.frequency.setTargetAtTime(400 + bright * 1800, ctx.currentTime, .12);
}
