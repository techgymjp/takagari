# 鷹狩り（仮）

鷹を放し、昇らせ、急降下させ、笛で腕へ呼び戻す縦画面の3Dゲーム。朝・昼・夕の3回で1日。舞台は砂漠と日本の河原、鷹は3羽から選べ、全員が同じ風と獲物で飛ぶ「今日の空」があります。

- 遊ぶ：https://techgymjp.github.io/takagari/
- GitHub Pages：`main` ブランチの `/ (root)` をそのまま公開。ビルドは不要
- 手元で動かす：`python3 -m http.server` を実行し、`http://localhost:8000/` を開く

| ファイル | 中身 |
|---|---|
| `js/config.js` | **遊びの調整値**（鷹の性格、なつき方、風、輪の大きさ、点など） |
| `js/i18n.js` | 20言語の文字 |
| `js/main.js` | ゲームの流れ、カメラ、画面 |
| `js/falcon.js` / `js/world.js` / `js/river.js` | 鷹／空・砂漠・鷹匠／日本の河原 |
| `js/prey.js` / `js/fx.js` / `js/kit.js` | 獲物18種類／羽根や砂ぼこり／形と模様を作る道具 |
| `js/audio.js` | 音（計算で作るため音声ファイルなし） |
| `js/music.js` / `js/music-worker.js` | BGM（舞台ごとの楽譜、楽器の音、場面ごとの音量）／もう一つの舞台の曲を裏で作る |
| `js/photo.js` | 腕に降りる瞬間の写真 |
| `sw.js` / `manifest.webmanifest` | 電波がなくても遊べるようにする／ホーム画面に置く |
| `js/ads.js` | 広告（アプリのみ。ウェブ版では何もしない） |
| `android/` / `capacitor.config.json` / `scripts/build-web.js` | Androidアプリ（Capacitor） |
| `docs/store/` | ストアの文と画像 |
| `vendor/` | three.js 0.188.0（MIT）のうち、使う機能だけをesbuildでまとめたもの。新しい `THREE.○○` を使う時は作り直す |

日本語以外は仮の訳です。とくにアラビア語は、広く知らせる前に分かる人の確認が必要です。

## Android アプリ

パッケージ名は `jp.techgym.takagari`。[Capacitor](https://capacitorjs.com/) でゲームのファイルをアプリの中に入れるので、通信がなくても遊べます。構成は techgymjp/jet-fighter の `docs/ANDROID_PORTING.md` に合わせています。

- 動作確認用アプリ（テスト広告）：https://github.com/techgymjp/takagari/releases/tag/android-latest
- APK を直接：https://github.com/techgymjp/takagari/releases/latest/download/takagari.apk

![リリース画面のQRコード](docs/apk-qr.png)

main へ push すると `.github/workflows/android.yml` が APK を作り、上のリリースに載せます。GitHub の Secrets に `ANDROID_KEYSTORE_BASE64`、`ANDROID_KEYSTORE_PASSWORD`、`ANDROID_KEY_ALIAS`、`ANDROID_KEY_PASSWORD` を入れると、Google Play 用の AAB（`takagari-release-aab`）も作ります。

| 広告 | 出す場面（アプリのみ） |
|---|---|
| バナー | タイトル、遊び方、ポーズ、結果の画面の下 |
| 全画面 | 遊びを始める時、遊び方・ポーズ・結果からタイトルへ戻る時、ポーズからの再開、もう1回 |
| リワード | 獲物を逃した回を、同じ条件で飛ばし直す（1日の遊びで3回まで。「今日の空」では出さない） |

本番の広告ユニットID は `js/ads.js`、AdMob のアプリID は `android/app/src/main/res/values/strings.xml` に入れます。空の間は、本番のビルドに広告は出ません。

`@web-only` と書いた行は、アプリに入れるファイルから取り除かれます。

## ライセンス

著作権はテックジム株式会社にあります。許可のない複製、改変、再配布、公開、販売はできません（受講生の学習目的は除く）。くわしくは `LICENSE` を見てください。three.js などは、それぞれのライセンスに従います。
