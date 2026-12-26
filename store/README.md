# ストアに出す時の材料

- アプリID：`jp.techgym.takagari`（一度公開すると変えられない）
- ジャンル：シミュレーション
- プライバシーポリシー：https://techgymjp.github.io/takagari/privacy.html
- 画像：`images/`（`feature.jpg` は上部の画像 1024×500、`store-言語-番号.jpg` は画面写真 1080×1920）、アイコンは `../img/icon-512.png`

| 言語 | 題名（30字まで） | 短い説明（80字まで） |
|---|---|---|
| 日本語 | 鷹狩り：鷹を放って腕に呼び戻す3Dゲーム | 高く昇らせ、一気に急降下。そして腕を上げて待つ。放した鷹は戻ってくるか？鷹匠の3Dゲーム |
| 英語 | Falconry: Falcon Hunting 3D | Release, dive, and call it home. Will your falcon return to your arm? |
| アラビア語 | صيد الصقور: لعبة الصقار 3D | أطلق صقرك، وانتظر الانقضاض، ثم ناده ليعود إلى ذراعك |

## 出す前に人が行うこと
1. アラビア語の画面と説明を、分かる人に見てもらう
2. 題名の商標を調べる
3. 署名の鍵を作り、なくさない所に保管する。GitHubの Settings → Secrets and variables → Actions に、`KEYSTORE_BASE64`、`KEYSTORE_PASSWORD`、`KEY_ALIAS`、`KEY_PASSWORD` を入れる
4. Actions の「Android」で作られる `takagari-aab` を Play Console へ上げる
