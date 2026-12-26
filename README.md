# 鷹狩り（仮）

鷹を放し、昇らせ、急降下させ、笛で腕へ呼び戻す縦画面の3Dゲーム。朝・昼・夕の3回で1日。いまは企画書の**段階2**の試作です。

- 遊ぶ：https://techgymjp.github.io/takagari/
- GitHub Pages：`main` ブランチの `/ (root)` をそのまま公開。ビルドは不要
- 手元で動かす：`python3 -m http.server` を実行し、`http://localhost:8000/` を開く

| ファイル | 中身 |
|---|---|
| `js/config.js` | **遊びの調整値**（輪の大きさ、向く間、離れる速さなど） |
| `js/i18n.js` | 20言語の文字 |
| `js/main.js` | ゲームの流れ、カメラ、画面 |
| `js/falcon.js` / `js/world.js` | 鷹／砂漠と鷹匠 |
| `js/prey.js` / `js/fx.js` / `js/kit.js` | 架空の野鳥／羽根や砂ぼこり／形と模様を作る道具 |
| `js/audio.js` | 音（計算で作るため音声ファイルなし） |
| `vendor/` | three.js 0.188.0（MIT）のうち、使う機能だけをesbuildでまとめたもの。新しい `THREE.○○` を使う時は作り直す |

日本語以外は仮の訳です。とくにアラビア語は、広く知らせる前に分かる人の確認が必要です。
