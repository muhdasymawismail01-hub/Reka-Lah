// Katil: rangka ikut gaya, tilam dan bantal sama untuk semua. Bahagian menegak berskala dengan tinggi kepala katil (q).
import { CANE, DARK, fabric, finish, isWood } from './materials.js';
import { corners4, PAIR } from './shapes.js';

const scaleOf = h => Math.min(1, h / 850);

function frameModern(k, { w, h, d, color }) {
  const q = scaleOf(h), m = isWood(color) ? finish(color) : fabric(color);
  k.soft(w, h, 90, 28, m, 0, 0, -d / 2 + 45); k.soft(w, 230 * q, d - 70, 22, m, 0, 70 * q, 35);
  k.box(w - 120, 80 * q, d - 210, DARK(), 0, 0, 35);
  if (isWood(color) || w <= 900) return;
  const n = Math.round(w / 330); // jahitan kepala katil
  for (let i = 1; i < n; i++) k.box(5, h - 300 * q - 50, 3, fabric(color, .72), -w / 2 + w * i / n, 300 * q, -d / 2 + 90);
}
function frameCane(k, { w, h, d, color }) { // rangka kayu, kepala katil rotan, kaki nampak
  const q = scaleOf(h), m = finish(isWood(color) ? color : 'oak'), t = 70, n = w > 1300 ? 3 : 2, z = -d / 2 + 45;
  const y0 = 300 * q, ph = h - y0 - t, pitch = (w - t) / n;
  for (const y of [y0, h - t]) k.soft(w, t, 60, 14, m, 0, y, z);
  for (let i = 0; i <= n; i++) k.box(t, ph, 56, m, (t - w) / 2 + i * pitch, y0 + 35, z);
  for (let i = 0; i < n; i++) k.box(pitch - t + 6, ph, 24, CANE(), (t - w) / 2 + (i + .5) * pitch, y0 + 35, z);
  for (const x of PAIR) {
    k.box(t, y0 + 20, 60, m, x * (w - t) / 2, 0, z); k.cyl(18, 28, 175 * q, m, x * (w / 2 - 60), 0, d / 2 - 70, 16);
  }
  k.soft(w, 130 * q, d - 70, 16, m, 0, 170 * q, 35);
}
function frameClassic(k, { w, h, d, color }) { // kepala katil berbutang dengan sayap sisi
  const q = scaleOf(h), m = fabric(color), y0 = 470 * q, cols = Math.max(3, Math.round(w / 300));
  const rows = Math.max(1, Math.round((h - y0) / 210));
  k.soft(w, h, 80, 34, m, 0, 0, -d / 2 + 40); k.soft(w, 60, 110, 28, m, 0, h - 60, -d / 2 + 55);
  for (const x of PAIR) k.soft(70, h, 150, 32, m, x * (w / 2 - 35), 0, -d / 2 + 75);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols - j % 2; i++) {
    const x = -w / 2 + 70 + (w - 140) * (i + .5 + j % 2 / 2) / cols;
    k.ball(11, fabric(color, .8), x, y0 + (h - y0 - 60) * (j + .5) / rows, -d / 2 + 79);
  }
  k.soft(w, 250 * q, d - 70, 40, m, 0, 60 * q, 35);
  const foot = [[0, 0], [16, 0], [24, 25 * q], [18, 40 * q], [30, 70 * q], [0, 70 * q]];
  corners4((x, z) => k.lathe(foot, finish('walnut'), x * (w / 2 - 70), 0, z < 0 ? -d / 2 + 90 : d / 2 - 70, 20));
}
function bedding(k, { w, h, d, color }) {
  const q = scaleOf(h), D = d - 90, sheet = fabric('putih');
  const cover = fabric(color === 'putih' ? 'kelabu' : 'putih', .97), sage = fabric('sage');
  const pillows = Math.min(620, D * .32), cd = D - pillows - 20, throwD = Math.min(420, D * .2);
  const two = w > 1300, pw = two ? w / 2 - 90 : w - 180;
  k.soft(w - 50, 230 * q, D - 40, 58, sheet, 0, 280 * q, 35); // tilam
  k.soft(w - 12, 190 * q, cd, 60, cover, 0, 345 * q, d / 2 - cd / 2 - 24); // selimut
  k.soft(w - 16, 60 * q, 150, 30, sheet, 0, 492 * q, -d / 2 + 150 + pillows); // lipatan cadar
  k.soft(w, 197 * q, throwD, 58, sage, 0, 342 * q, d / 2 - 90 - throwD / 2);
  if (d < 1200) return;
  for (const s of two ? PAIR : [0]) {
    const x = s * (w / 4 - 8);
    k.lean(pw, 330 * q, 150, 72, sheet, x, 495 * q, -d / 2 + 88, .55);
    if (two) k.lean(pw * .66, 290 * q, 120, 58, sage, x, 495 * q, -d / 2 + 262, .6);
  }
}
export const bed = [frameModern, frameCane, frameClassic].map(frame => (k, it) => { frame(k, it); bedding(k, it); });
