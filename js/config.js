// 遊びの調整値は、すべてここにまとめる。長さはメートル、時間は秒。
export const FLIGHT = {
  speed: 11,            // 輪を描く速さ（m/秒）
  height: 17,           // 輪の高さ
  centerDist: 32,       // 鷹匠から輪の中心までの距離
  radius: 10,           // 輪の大きさ（ふだん）
  radiusMax: 27,        // 輪の大きさ（いちばん離れた時）。これ以上は離れない
  farExtraDist: 24,     // いちばん離れた時、中心が遠のく距離
  farExtraHeight: 10,   // いちばん離れた時、高くなる分
};

export const LOOK = {
  waitMin: 1.8,         // 次に向くまでの間（最短）
  waitMax: 3.8,         // 次に向くまでの間（最長）
  tell: 0.8,            // 前ぶれの長さ（傾きが変わり、鈴が鳴る）
  open: 1.3,            // こちらを向いている長さ
  openFar: 0.85,        // いちばん離れた時の、向いている長さ
  early: 0.3,           // 向く直前に吹いても許す長さ
  hold: 0.18,           // 気付くまでに吹き続ける長さ
};

export const ANNOY = {
  grace: 0.35,          // 向いていない時に吹いても、うるさがらない長さ
  spread: 6.5,          // 吹き続けた時に輪が広がる速さ（m/秒）
  calm: 0.7,            // 静かにしていると輪が戻る速さ（m/秒）
  waitMore: 1.0,        // うるさがったあと、次に向くまで最低限あける時間
};

export const RETURN = {
  speed: 13,            // 帰ってくる速さの目安（m/秒）
  extra: 1.0,           // 着地前に速さを落とす分の時間
  flareAt: 0.74,        // 帰り道のどこで翼を広げるか（0〜1）
  launch: 1.9,          // もう1回の時、腕から飛び立って輪に入るまで
  resultDelay: 1.9,     // 腕に乗ってから結果を出すまで
};

export const LAND = {
  dip: 1.35,            // 乗った時に画面が沈む強さ
  stiff: 95,            // 沈みから戻るばねの強さ
  damp: 11,             // 揺れの収まりやすさ
  vibrate: 35,          // 端末の振動（ミリ秒）
};

export const SHARE_URL = 'https://techgymjp.github.io/takagari/';
