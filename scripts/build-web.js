// ゲームのファイルを www/ にまとめる。アプリに入れる時は --app を付ける（Web 版だけの部分を取り除く）。
// GitHub Pages は main の直下をそのまま公開しているので、このスクリプトは使わない
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..'), out = path.join(root, 'www'), app = process.argv.includes('--app');
fs.rmSync(out, { recursive: true, force: true });
for (const item of ['index.html', 'css', 'js', 'vendor', 'icon.svg', 'img', ...(app ? [] : ['manifest.webmanifest', 'sw.js', 'og.jpg'])]) fs.cpSync(path.join(root, item), path.join(out, item), { recursive: true });

// Google Play 用のビルドでだけ本番の広告を使う
const mode = process.env.ADMOB_MODE === 'production' ? 'production' : 'test';
fs.writeFileSync(path.join(out, 'js', 'ads-config.js'), `// ビルド時に生成\nwindow.AD_MODE = '${mode}';\n`);
// 遊び方の画面の下に出すバージョン（CI では VERSION_NAME / VERSION_CODE を使う）
const version = process.env.VERSION_CODE ? `v${process.env.VERSION_NAME || require('../package.json').version} (build ${process.env.VERSION_CODE})` : app ? 'dev' : '';
fs.writeFileSync(path.join(out, 'js', 'build-info.js'), `// ビルド時に生成\nwindow.APP_VERSION = '${version}';\n`);

// 隠すだけだと「審査で見えない機能」が入ったままになるので、@web-only の行はアプリに入れない
if (app) {
  for (const file of ['index.html', 'js/main.js']) {
    const f = path.join(out, file), lines = fs.readFileSync(f, 'utf8').split('\n'), kept = lines.filter(l => !l.includes('@web-only'));
    if (kept.length === lines.length) throw new Error(`@web-only not found in ${file}`);
    fs.writeFileSync(f, kept.join('\n'));
    if (/shareAlt|window\.game|serviceWorker|x\.com|line\.me/.test(kept.join('\n'))) throw new Error(`Web 版だけの部分が ${file} に残っています`);
  }
}
console.log(`built www/ (${app ? 'app' : 'web'}, ads: ${mode}, version: ${version || '-'})`);
