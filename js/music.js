// BGM。撥弦（ウードのような音）、笛（葦笛のような音）、枠太鼓、低い持続音の4つを計算で作る。
// 4つは同じ長さで同時に鳴り続け、場面ごとに音量だけを変える。歌や祈りの節は使わない。
const BEAT = .8, BARS = 12, LEN = BEAT * 4 * BARS;   // 38.4秒でひとまわり。イ短調
const TAU = Math.PI * 2, hz = n => 440 * Math.pow(2, (n - 69) / 12);
const CHORD = [[45, 52, 57], [45, 52, 57], [41, 53, 57], [43, 50, 59], [45, 52, 60], [48, 52, 55], [43, 50, 59], [45, 52, 57], [41, 53, 57], [48, 52, 60], [43, 50, 59], [45, 52, 57]];

// 撥弦：[小節, 拍, 音, 強さ]
const PLUCK = [
  [0, 0, 45, 1], [0, 1, 57, .6], [0, 1.5, 60, .55], [0, 2, 64, .8], [0, 3, 62, .55], [0, 3.5, 60, .5], [1, 0, 57, .8], [1, 1.5, 52, .5], [1, 2, 55, .5], [1, 2.5, 57, .7],
  [2, 0, 41, .95], [2, 1, 57, .55], [2, 1.5, 60, .55], [2, 2, 65, .8], [2, 3, 64, .55], [2, 3.5, 60, .45], [3, 0, 43, .9], [3, 1, 59, .55], [3, 2, 62, .75], [3, 3, 59, .5], [3, 3.5, 55, .45],
  [4, 0, 45, 1], [4, 1, 64, .7], [4, 1.5, 65, .4], [4, 1.75, 64, .4], [4, 2, 62, .6], [4, 3, 60, .55], [5, 0, 48, .9], [5, 1, 60, .55], [5, 1.5, 64, .55], [5, 2, 67, .8], [5, 3, 64, .5],
  [6, 0, 43, .9], [6, 1, 62, .6], [6, 1.5, 59, .5], [6, 2, 55, .55], [6, 3, 59, .5], [7, 0, 45, 1], [7, 1, 60, .5], [7, 1.5, 59, .45], [7, 2, 57, .75],
  [8, 0, 41, .95], [8, 1, 60, .55], [8, 2, 69, .8], [8, 3, 67, .5], [8, 3.5, 65, .45], [9, 0, 48, .9], [9, 1, 64, .6], [9, 2, 67, .7], [9, 3, 64, .5], [9, 3.5, 62, .45],
  [10, 0, 43, .9], [10, 1, 62, .6], [10, 1.5, 64, .4], [10, 1.75, 62, .4], [10, 2, 59, .6], [10, 3, 55, .5], [11, 0, 45, 1], [11, 1, 52, .5], [11, 2, 57, .7],
];
// 笛：[小節, 拍, 長さ（拍）, 音]。つながる音はなめらかに移る
const REED = [
  [[0, 2, 2, 69], [1, 0, 1, 72], [1, 1, .5, 71], [1, 1.5, 2, 69]], [[2, 1, 1.5, 72], [2, 2.5, .5, 74], [2, 3, 1, 72], [3, 0, 2.5, 71]],
  [[4, 1, 1, 72], [4, 2, 1, 74], [4, 3, 1, 76], [5, 0, 2, 79], [5, 2, 1, 76], [5, 3, .5, 74], [5, 3.5, .5, 72], [6, 0, 2.5, 74]], [[7, 0, 1, 72], [7, 1, .5, 71], [7, 1.5, 2, 69]],
  [[8, 2, 1, 72], [8, 3, 1, 74], [9, 0, 2.5, 76]], [[10, 0, 1.5, 74], [10, 1.5, .5, 72], [10, 2, 1, 71], [10, 3, 1, 67], [11, 0, 3, 69]],
];
// 太鼓：1小節（8分音符8つ）。D 低い、t 縁
const DRUM = ['D..tD.t.', 'D..tD.tt', 'D..tD.t.', 'D.ttD.t.'];

/* ---------- 日本の河原の曲。箏のような音、尺八のような音、太鼓。都節の音階（ラ、シ♭、レ、ミ、ファ）---------- */
const CHORD_J = [[45, 52, 57], [45, 52, 57], [50, 57, 62], [46, 53, 58], [45, 52, 57], [50, 57, 65], [46, 53, 62], [45, 52, 57], [50, 57, 62], [46, 53, 65], [45, 52, 58], [45, 52, 57]];
const PLUCK_J = [
  [0, 0, 45, 1], [0, .5, 57, .5], [0, 1, 64, .7], [0, 2, 65, .75], [0, 2.5, 64, .5], [0, 3, 62, .55], [1, 0, 58, .7], [1, 1, 57, .8], [1, 2.5, 52, .45], [1, 3, 57, .5],
  [2, 0, 50, .95], [2, 1, 62, .55], [2, 1.5, 65, .55], [2, 2, 69, .85], [2, 3, 65, .5], [3, 0, 46, .9], [3, 1, 65, .55], [3, 1.5, 64, .5], [3, 2, 62, .65], [3, 3, 58, .55],
  [4, 0, 45, 1], [4, 1, 69, .75], [4, 1.25, 70, .45], [4, 1.5, 69, .5], [4, 2.5, 65, .5], [4, 3, 64, .6], [5, 0, 50, .9], [5, 1, 69, .55], [5, 2, 74, .85], [5, 3, 70, .5], [5, 3.5, 69, .5],
  [6, 0, 46, .9], [6, 1, 70, .6], [6, 1.5, 69, .5], [6, 2, 65, .65], [6, 3, 62, .5], [7, 0, 45, 1], [7, 1, 64, .6], [7, 1.5, 58, .4], [7, 2, 57, .75],
  [8, 0, 50, .95], [8, .5, 57, .45], [8, 1, 62, .55], [8, 1.5, 64, .45], [8, 2, 65, .75], [8, 3, 69, .55], [9, 0, 46, .9], [9, 1, 74, .7], [9, 2, 70, .6], [9, 2.5, 69, .5], [9, 3, 65, .5],
  [10, 0, 45, .9], [10, 1, 64, .65], [10, 1.75, 65, .35], [10, 2, 64, .55], [10, 3, 58, .55], [11, 0, 45, 1], [11, .5, 52, .5], [11, 1, 57, .65], [11, 2, 69, .4],
];
const REED_J = [
  [[0, 2, 3, 76], [1, 1, 1, 74], [1, 2, 2, 69]], [[2, 2, 2, 74], [3, 0, .5, 76], [3, .5, 2.5, 74]],
  [[4, 1, 2.5, 76], [4, 3.5, .5, 77], [5, 0, 1, 76], [5, 1, 1, 74], [5, 2, 2, 81]], [[6, 0, 1, 77], [6, 1, 1.5, 76], [6, 2.5, .5, 74], [7, 0, 3, 69]],
  [[8, 2, 2, 69], [9, 0, 1, 74], [9, 1, 2.5, 77]], [[10, 0, 1.5, 76], [10, 1.5, .5, 74], [10, 2, 2, 70], [11, 0, 3, 69]],
];
const DRUM_J = ['D.......', 'D...D.tt', 'D.......', 'D..tD.D.'];
const SCORE = [{ chord: CHORD, pluck: PLUCK, reed: REED, drum: DRUM, breath: .2, slide: 22, vib: .007, skin: 78 }, { chord: CHORD_J, pluck: PLUCK_J, reed: REED_J, drum: DRUM_J, breath: .42, slide: 13, vib: .012, skin: 60 }];

const buf = r => new Float32Array(Math.round(LEN * r));
function finish(d, r, peak, taps) {   // 響きを足し、大きさをそろえる。端は頭へ回り込むので継ぎ目が出ない
  const n = d.length, dry = d.slice();
  for (const [t, g] of taps) { const o = Math.round(t * r); let l = 0, j = n - o; for (let i = 0; i < n; i++) { l += (dry[j] - l) * .45; if (++j === n) j = 0; d[i] += l * g; } }
  let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] *= peak / m;
  return d;
}
const ROOM = [[.083, .22], [.131, .19], [.197, .16], [.283, .13], [.397, .1], [.541, .07]];

function pluck(r, pl = 0) {
  const d = buf(r), n = d.length;
  for (const [bar, beat, note, vel] of SCORE[pl].pluck) for (const cent of [-3, 3]) {
    const f = hz(note + cent / 100), per = r / f - .5, N = Math.floor(per - .2), fr = per - N, C = (1 - fr) / (1 + fr), line = new Float32Array(N);
    let l = 0; const soft = .13 + .22 * vel; for (let i = 0; i < N; i++) { l += (Math.random() * 2 - 1 - l) * soft; line[i] = l; }
    const pick = Math.floor(N * .16), ex = line.slice(); for (let i = 0; i < N; i++) line[i] = ex[i] - ex[(i - pick + N) % N] * .8;
    const hold = Math.exp(-6.9 / ((note < 50 ? 3.4 : 2.2) * f)), dur = Math.floor((note < 50 ? 3 : 2) * r), at = Math.round(((bar * 4 + beat) * BEAT + (cent > 0 ? .006 : 0) + Math.random() * .008) * r);
    let p = 0, last = 0, ax = 0, ay = 0;
    for (let i = 0; i < dur; i++) { const x = line[p], a = (x + last) * .5; last = x; const y = C * (a - ay) + ax; ax = a; ay = y; line[p] = y * hold; if (++p === N) p = 0; d[(at + i) % n] += x * vel * Math.min(1, i / 60, (dur - i) / 2400) * (note < 50 ? 1.1 : .8); }
  }
  finish(d, r, 1, []); let l = 0; for (let i = 0; i < n; i++) { l += (Math.tanh(d[i] * 3.2) - l) * .62; d[i] = l; }   // 出だしの尖りを丸め、鳴りをそろえる
  return finish(d, r, .8, ROOM);
}
function reed(r, pl = 0) {
  const d = buf(r), n = d.length, Q = SCORE[pl];
  for (const ph of Q.reed) {
    const t0 = (ph[0][0] * 4 + ph[0][1]) * BEAT, e = ph[ph.length - 1], t1 = (e[0] * 4 + e[1] + e[2]) * BEAT, m = Math.floor((t1 - t0 + .35) * r);
    const glide = 1 - Math.exp(-Q.slide / r), tone = ph.map(q => hz(q[3]));
    let f = hz(ph[0][3] - .7), a = 0, k = 0, since = 0, p = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < m; i++) {
      const t = t0 + i / r; while (k < ph.length - 1 && t >= (ph[k + 1][0] * 4 + ph[k + 1][1]) * BEAT) { k++; since = 0; }
      since += 1 / r; f += (tone[k] - f) * glide;
      const want = t > t1 - .12 ? 0 : .62 + .38 * Math.exp(-since * 1.1) + .1 * Math.sin(since * 2); a += (want - a) * (want > a ? 11 : 7) / r;
      const v = 1 + Q.vib * Math.min(1, Math.max(0, since - .35) * 2.2) * Math.sin(TAU * 5.1 * t); p += TAU * f * v / r;
      const w = Math.random() * 2 - 1; b1 += (w - b1) * .5; b2 += (b1 - b2) * .16;
      d[(Math.round(t0 * r) + i) % n] += a * (Math.sin(p) + .36 * Math.sin(2 * p + .4) * a + .17 * Math.sin(3 * p + 1) * a + .05 * Math.sin(4 * p) + (b1 - b2) * Q.breath * (1 + 1.5 * Math.exp(-since * 14)));
    }
  }
  return finish(d, r, .6, ROOM.map(([t, g]) => [t * 1.25, g * 1.5]));
}
function pad(r, pl = 0) {
  const d = buf(r), n = d.length, bar = BEAT * 4;
  SCORE[pl].chord.forEach((c, b) => {
    const at = Math.round((b * bar - .5) * r), m = Math.floor((bar + 1) * r);
    for (const [j, note] of c.entries()) for (const cent of [-5, 5]) {
      const w = TAU * hz(note + cent / 100) / r, g = [.5, .3, .24][j], o = Math.random() * 6;
      for (let i = 0; i < m; i++) { const e = Math.min(1, i / r, (m - i) / r), env = e * e * (3 - 2 * e); d[(at + i + n) % n] += g * env * (Math.sin(w * i + o) + .3 * Math.sin(2 * w * i + o) + .1 * Math.sin(3 * w * i)); }
    }
  });
  return finish(d, r, .6, [[.23, .3], [.41, .22]]);
}
function drum(r, pl = 0) {
  const d = buf(r), n = d.length;
  const hit = (t, low, v) => { const at = Math.round(t * r), m = Math.floor((low ? .7 : .16) * r); let p = 0, l = 0, h = 0; for (let i = 0; i < m; i++) { const u = i / r; let x; if (low) { p += TAU * (SCORE[pl].skin + 46 * Math.exp(-u * 30)) / r; l += (Math.random() * 2 - 1 - l) * .2; x = Math.sin(p) * Math.exp(-u * 7) + .22 * Math.sin(p * 1.59) * Math.exp(-u * 13) + l * .5 * Math.exp(-u * 60); } else { p += TAU * 410 / r; const w = Math.random() * 2 - 1; h += (w - h) * .55; x = (h * .7 + Math.sin(p) * .35) * Math.exp(-u * 42); } d[(at + i) % n] += x * v * Math.min(1, i / 12); } };
  for (let b = 0; b < BARS; b++) [...SCORE[pl].drum[b % 4]].forEach((c, i) => { if (c !== '.') hit((b * 4 + i / 2) * BEAT + Math.random() * .012, c === 'D', c === 'D' ? (i ? .75 : 1) : .3 + Math.random() * .12); });
  return finish(d, r, .8, ROOM.slice(0, 4));
}
// 名前、1秒あたりの点の数、作り方。作り方の2つ目の引数は舞台（0 砂漠、1 河原）
export const STEMS = [['pad', 6000, pad], ['pluck', 20000, pluck], ['reed', 12000, reed], ['drum', 12000, drum]];

// 場面ごとの音量 [持続音, 撥弦, 笛, 太鼓]
export function scene(s) {
  if (s.screen === 'title') return [.5, .55, .42, 0];
  if (s.screen === 'select') return [.45, .5, .18, 0];
  if (s.screen === 'result') return [.5, .5, .4, .12];
  if (s.phase === 'ready') return [.5, .3, 0, 0];
  if (s.phase === 'climb') return [.42, .34, 0, .16 + .5 * s.high];       // 昇るほど太鼓が強くなる
  if (s.phase === 'dive') return [.05, 0, 0, 0];                          // 急降下は風の音だけにする
  if (s.phase === 'card') return [.55, .42, .36, 0];                      // 腕に乗ると、笛が戻る
  return s.mode === 'back' ? [.6, .12, 0, 0] : [.45, .2, .12, 0];         // 呼び戻しは鈴を聞かせる
}
