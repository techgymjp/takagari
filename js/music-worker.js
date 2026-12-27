// もう一つの舞台の曲を、画面を止めずに裏で作る
import { STEMS } from './music.js';
onmessage = e => { for (const [k, r, f] of STEMS) { const d = f(r, e.data); postMessage([k, r, d], [d.buffer]); } };
