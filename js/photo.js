// 腕に降りる瞬間の写真。遊んだ画面から切り取り、結果に貼る。
import { SHARE_URL } from './config.js';
const N = 640, make = () => Object.assign(document.createElement('canvas'), { width: N, height: N });
let shot = null, best = null, bestPts = -1, blob = null, back = null;

export function reset() { best = null; bestPts = -1; blob = null; }
// 描いた直後の画面から、鷹を中心に正方形で切り取る。cx, cy は 0〜1
export function snap(view, cx, cy, half) {
  const c = shot || (shot = make()), h = Math.min(half * view.height, view.width / 2, view.height / 2), x = Math.min(view.width - 2 * h, Math.max(0, cx * view.width - h)), y = Math.min(view.height - 2 * h, Math.max(0, cy * view.height - h));
  c.getContext('2d').drawImage(view, x, y, 2 * h, 2 * h, 0, 0, N, N);
}
export function keep(pts) { back = null; if (shot && pts > bestPts) { const p = bestPts; back = () => { [best, shot] = [shot, best]; bestPts = p; }; bestPts = pts; [best, shot] = [shot, best]; } }
export function undo() { back?.(); back = null; }   // 飛ばし直す時、その回の写真を取り消す
// 文字は送る時にその言語で書き入れる。画像だけが送られても、点と行き先が分かる
export function show(el, title, score) {
  blob = null; el.hidden = !best; if (!best) return;
  const g = el.querySelector('canvas').getContext('2d'); g.canvas.width = g.canvas.height = N; g.drawImage(best, 0, 0);
  const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1350 }), k = c.getContext('2d'), rtl = document.documentElement.dir === 'rtl', font = 'system-ui,-apple-system,"Hiragino Sans","Noto Sans",sans-serif';
  k.fillStyle = '#fff3df'; k.fillRect(0, 0, 1080, 1350); k.imageSmoothingQuality = 'high'; k.drawImage(best, 50, 50, 980, 980);
  k.fillStyle = '#2b1b17'; k.direction = rtl ? 'rtl' : 'ltr'; k.textAlign = 'center';
  const fit = (t, y, size, w) => { do k.font = `${w} ${size}px ${font}`; while (k.measureText(t).width > 980 && (size -= 4) > 20); k.fillText(t, 540, y); };
  fit(score, 1146, 92, 700); fit(title, 1216, 44, 600); k.direction = 'ltr'; k.fillStyle = '#a8361f'; fit('#techgym  ' + SHARE_URL.replace('https://', ''), 1292, 34, 600);
  c.toBlob(b => { blob = b; }, 'image/jpeg', .9);
}
export const file = () => blob && new File([blob], 'takagari.jpg', { type: 'image/jpeg' });
export const dataURL = () => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
