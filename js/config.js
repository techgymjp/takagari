// 遊びの調整値は、すべてここにまとめる。長さはメートル、時間は秒。
export const CLIMB = {
  time: 27,             // いちばん高くなるまでの時間
  lowM: 40, highM: 250, // 画面に出す高さ（いちばん低い時、高い時）
  height: [17, 48],     // 3D空間での高さ
  dist: [32, 58],       // 鷹匠から輪の中心までの距離
  radius: [9, 14],      // 輪の大きさ
};

export const WANDER = {
  start: 0.022,         // 遠くへ行きたい気持ちのたまる速さ（低い時、毎秒）
  high: 0.075,          // 同じく、いちばん高い時
  day: 1.12,            // 昼、夕と進むたびに、たまる速さへ掛ける
  calm: 0.42,           // こちらを向いた時に笛を吹くと下がる量
  annoy: 0.22,          // 向いていない時に吹くと増える量（毎秒）
};

export const PREY = {
  first: 5,             // 放してから最初の獲物が飛び出すまで
  gap: 5.5,             // 次の獲物が出るまで
  count: 4,             // 1回に出る数。すべて逃すと呼び戻しへ進む
  rustle: 0.9,          // 飛び出す前に草が鳴る長さ
  stay: 6.5,            // 逃げている長さ
  speed: [4.6, 5.4, 6], // 逃げる速さ（朝、昼、夕）
  weave: [0, 0.35, 0.8],// 曲がりながら逃げる度合い（朝、昼、夕）
  dist: [24, 31],       // 飛び出す所までの距離
  // speed 速さ、weave 曲がり方、stay 逃げている長さ、grip つかみやすさ、pts 捕まえた点の倍率、trait 図鑑の一言（i18n.js の habits の番号）、cm 体の長さ
  // at：0 は砂漠だけ、1 は河原だけに出る。書かなければ、どちらにも出る
  // zig と every：every 秒ごとに急に折れる。run：地面を走る（跳ねる速さ）
  kinds: [
    { speed: 1, weave: 0, stay: 1, grip: 1, pts: 1, trait: 0, cm: 80 }, // キジ
    { speed: 1.15, weave: 0, stay: 1, grip: 1, pts: 1.1, trait: 0, cm: 58, at: 1 }, // カモ
    { speed: 0.85, weave: 0, stay: 0.72, grip: 1.2, pts: 0.8, trait: 3, cm: 80, at: 1 }, // ガン
    { speed: 1.05, weave: 0.45, stay: 1, grip: 0.9, pts: 1.3, trait: 1, cm: 17 }, // ヒバリ
    { speed: 1.2, weave: 0.6, stay: 1, grip: 0.88, pts: 1.5, trait: 1, cm: 14 }, // スズメ
    { speed: 1.05, weave: 0, stay: 1, grip: 1.05, pts: 1.4, trait: 4, cm: 45, zig: .4, every: 1.1, run: 13 }, // ウサギ
    { speed: 1.1, weave: 0, stay: 0.68, grip: 0.92, pts: 1.3, trait: 3, cm: 20 }, // ウズラ
    { speed: 1.25, weave: 0.1, stay: 1, grip: 1, pts: 1.2, trait: 0, cm: 33 }, // ハト
    { speed: 1.28, weave: 0.25, stay: 1, grip: 1, pts: 1.3, trait: 1, cm: 35, at: 0 }, // サケイ
    { speed: 1, weave: 0, stay: 0.75, grip: 1, pts: 1.1, trait: 3, cm: 30, at: 0 }, // ヤマウズラ
    { speed: 0.72, weave: 0, stay: 1, grip: 1.25, pts: 0.7, trait: 5, cm: 95, at: 1 }, // サギ
    { speed: 0.92, weave: 0.45, stay: 1, grip: 1.1, pts: 1, trait: 1, cm: 50 }, // カラス
    { speed: 0.95, weave: 0.55, stay: 1, grip: 1, pts: 1.1, trait: 1, cm: 45 }, // カササギ
    { speed: 1.15, weave: 0.5, stay: 1, grip: 0.92, pts: 1.3, trait: 1, cm: 24 }, // ムクドリ
    { speed: 1.1, weave: 0.4, stay: 1, grip: 0.92, pts: 1.3, trait: 1, cm: 24 }, // ツグミ
    { speed: 1.15, weave: 0, stay: 1, grip: 1, pts: 1.6, trait: 2, cm: 27, zig: .42, every: .95, at: 1 }, // シギ
    { speed: 0.82, weave: 0, stay: 0.7, grip: 1.05, pts: 0.9, trait: 3, cm: 32, at: 1 }, // バン
    { speed: 1, weave: 0, stay: 0.9, grip: 1, pts: 1.6, trait: 4, cm: 22, zig: .42, every: .85, run: 17 }, // リス
  ],
};

export const DIVE = {
  time: [1.15, 1.5],    // 地面に着くまで（低い時、高い時）
  kmh: [130, 310],      // 画面に出す速さ（低い時、高い時）
  center: 1.7,          // ど真ん中になる、押した所と獲物の差
  graze: 3.8,           // かすめる差
  stop: 0.13,           // 当たった瞬間に時間をゆるめる長さ
};

export const RECALL = {   // 急降下のあと、呼び戻す時の輪
  height: 17, dist: 32, radius: 10, radiusMax: 27,
  farDist: 24, farHeight: 10,
  after: [11, 14, 18, 25], // 始まりの輪の大きさ（ど真ん中、かすめた、外れ、狩らずに離れた）
  speed: 11,            // 輪を描く速さ（m/秒）
};

export const LOOK = {
  waitMin: 1.8, waitMax: 3.6, // 次に向くまでの間
  tell: 0.8,            // 前ぶれの長さ（傾きが変わり、鈴が鳴る）
  open: 1.3, openFar: 0.85, // こちらを向いている長さ（近い時、遠い時）
  early: 0.3,           // 向く直前に吹いても許す長さ
  hold: 0.18,           // 気付くまでに吹き続ける長さ
};

export const ANNOY = {
  grace: 0.35,          // 向いていない時に吹いても、うるさがらない長さ
  spread: 6.5,          // 吹き続けた時に輪が広がる速さ（m/秒）
  relax: 0.7,           // 静かにしていると輪が戻る速さ（m/秒）
  waitMore: 1.0,        // うるさがったあと、次に向くまで最低限あける時間
};

export const RETURN = {
  speed: 13, extra: 1.0, // 帰ってくる速さと、着地前に速さを落とす時間
  flareAt: 0.74,        // 帰り道のどこで翼を広げるか（0〜1）
  launch: 1.9, rise: 2.1, // 腕から輪に入るまで、急降下のあと輪に戻るまで
  card: 1.9, cardStay: 4.5, // 腕に乗ってから点を出すまで、出しておく長さ
};

// 鷹ごとの性格。1がふつう。[若いハヤブサ, 年長のハヤブサ, 白いシロハヤブサ]
export const KINDS = [
  { climb: 1.3, wander: 1.35, back: 1.2, open: 1, wait: 1, grip: 1, dive: 1, sulk: 0, size: .95 },
  { climb: .8, wander: .62, back: 1, open: 1.35, wait: .8, grip: 1, dive: 1, sulk: 0, size: 1 },
  { climb: 1, wander: 1, back: 1.05, open: 1, wait: 1, grip: 1.35, dive: .85, sulk: 2.6, size: 1.14 },
];                      // sulk: 笛を間違えた時、次に向くまで余分に空く秒数

export const BOND = {   // 腕に戻った回数で、なつき度が1つずつ上がる
  steps: [1, 4, 9, 18, 30],
  open: 0.09,           // 1段ごとに、こちらを向く時間が伸びる割合
};

export const WIND = { min: 0.6, max: 2.4 }; // 「今日の空」の風の強さ（m/秒）。急降下が流される

export const SCORE = {  // 1回あたり1000点。捕れなくても、きれいに戻れば半分は入る
  height: 230, center: 220, graze: 115, ret: 550,
  retFast: 6.5, retSlow: 32, // 満点になる秒数、最低点になる秒数
};

export const LAND = { dip: 1.35, stiff: 95, damp: 11, vibrate: 35 }; // 乗った時の沈み、ばね、揺れの収まり、振動（ミリ秒）

export const MUSIC = 0.42; // BGM全体の大きさ（0〜1）。鈴と笛の合図が聞こえる大きさにする

export const REDO = { max: 3, stay: 9 }; // 広告を見て飛ばし直せる回数（1日）と、案内を出しておく秒数

export const SHARE_URL = 'https://techgymjp.github.io/takagari/';
