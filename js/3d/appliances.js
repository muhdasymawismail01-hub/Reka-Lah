// Mesin, alat dapur, kipas, aircond, bangku dan katil dua tingkat.
import { finishOf } from '../catalog.js';
import { DARK, fabric, finish, isWood, METAL, paint, WHITE } from './materials.js';
import { PAIR } from './shapes.js';

const GLOSS = () => paint('#101114', .12, .1, { envMapIntensity: 1.3 });
const shell = color => paint(finishOf(color).hex, .35, .15, { envMapIntensity: 1.1 });

/* ---------- mesin ---------- */
function body(k, { w, h, d, color }) {
  k.box(w - 40, 20, d - 60, DARK(), 0, 0, 0);
  k.soft(w, h - 20, d - 20, 12, shell(color), 0, 20, -10);
}
function machine(k, it, drawer) { // pintu bulat, panel kawalan di atas
  const { w, h, d } = it, z = d / 2 - 20, r = Math.min(w * .33, h * .24), y = h * .44;
  body(k, it);
  k.knob(r, r, 22, METAL(), 0, y, z + 9, 48); k.knob(r * .8, r * .72, 26, GLOSS(), 0, y, z + 12, 48);
  k.box(w - 24, 90, 4, GLOSS(), 0, h - 115, z + 1);
  k.knob(26, 24, 22, METAL(), drawer ? 0 : w * .28, h - 70, z + 12, 28);
  if (drawer) k.bev(w * .28, 66, 6, shell(it.color), -w * .31, h - 103, z + 3);
}
export const washer = (k, it) => machine(k, it, true);
export const dryer = (k, it) => machine(k, it, false);
export function dishwasher(k, it) {
  const { w, h, d } = it, z = d / 2 - 20;
  body(k, it);
  k.box(w - 8, 90, 5, GLOSS(), 0, h - 98, z + 1); k.box(w - 8, 3, 5, DARK(), 0, h - 104, z);
  k.box(w - 120, 14, 14, METAL(), 0, h - 150, z + 32);
  for (const s of PAIR) k.box(12, 14, 34, METAL(), s * (w / 2 - 72), h - 150, z + 15);
}
export function microwave(k, { w, h, d, color }) {
  const z = d / 2 - 14, door = w * .74, x = (door - w) / 2;
  k.soft(w, h - 8, d - 14, 8, shell(color), 0, 8, -7);
  k.box(door - 14, h - 28, 6, GLOSS(), x + 7, 18, z + 1); k.box(10, h - 90, 12, METAL(), x + door / 2 - 14, 50, z + 14);
  k.box(w - door - 16, h - 28, 5, paint('#26272b', .4), x + door / 2 + (w - door) / 2, 18, z + 1);
  k.knob(18, 16, 16, METAL(), x + door / 2 + (w - door) / 2, h * .32, z + 10);
}
// Muka ketuhar built-in dalam bukaan kabinet. (x, y) = tengah bawah, z = permukaan depan.
export function ovenFace(k, w, h, x, y, z) {
  const strip = Math.min(100, h * .2);
  k.bev(w - 6, h - 6, 20, GLOSS(), x, y + 3, z - 9); k.box(w - 6, 3, 3, METAL(), x, y + h - strip, z + 1);
  k.box(w * .56, h * .42, 2, paint('#2b221c', .2), x, y + h * .18, z + 2);
  k.box(w - 90, 14, 14, METAL(), x, y + h - strip - 38, z + 30);
  for (const s of PAIR) { k.box(12, 14, 30, METAL(), x + s * (w / 2 - 60), y + h - strip - 38, z + 15); k.knob(17, 15, 20, METAL(), x + s * w * .3, y + h - strip / 2, z + 10); }
}
export function cooktop(k, { w, h, d }) { // kaca di atas kaunter, empat zon
  k.bev(w, h, d, GLOSS(), 0, 0, 0, 3);
  for (const x of PAIR) for (const z of PAIR) {
    const r = Math.min(w, d) * (x === z ? .17 : .13);
    k.hoop(r, 1.5, METAL(), x * w * .23, h, z * d * .2 - 20, 6, 40);
  }
  for (let i = 0; i < 4; i++) k.cyl(6, 6, 1.5, METAL(), (i - 1.5) * 40, h, d / 2 - 28, 12);
}

/* ---------- udara ---------- */
export function ac(k, { w, h, d }) { // belakang pada dinding, bilah hembusan di bawah
  const m = WHITE();
  k.soft(w, h - 30, d, 34, m, 0, 30, 0); k.bev(w - 60, 36, d - 60, paint('#d8dadb', .5), 0, 6, -10);
  k.box(w - 90, 6, 60, paint('#eceded', .4), 0, 12, d / 2 - 36).rotation.x = .5;
  k.box(w - 40, 3, 3, paint('#c9cbcc', .5), 0, h * .34, d / 2); k.box(26, 5, 2, paint('#7fd0a0', .4), w / 2 - 80, h * .42, d / 2);
}
export function fan(k, { w, h, color }) { // empat bilah
  const m = finish(color), D = DARK(), y = 40;
  k.cyl(60, 45, 40, D, 0, h - 40, 0); k.cyl(12, 12, h - y - 100, D, 0, y + 70, 0, 16); k.cyl(95, 80, 80, D, 0, y, 0, 40);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + .4, len = w / 2 - 80, r = 80 + len / 2, b = k.bev(len, 9, 125, m, Math.cos(a) * r, y + 22, -Math.sin(a) * r, 3);
    b.rotation.order = 'YXZ'; b.rotation.y = a; b.rotation.x = .18;
  }
}

/* ---------- perabot ---------- */
export function bench(k, { w, h, d, color }) {
  const wood = finish(isWood(color) ? color : 'oak'), seat = isWood(color) ? fabric('krim') : fabric(color);
  k.bev(w, 40, d, wood, 0, h - 100, 0, 6); k.soft(w - 16, 64, d - 16, 26, seat, 0, h - 62, 0);
  for (const x of PAIR) for (const z of PAIR) k.box(45, h - 100, 45, wood, x * (w / 2 - 40), 0, z * (d / 2 - 35));
  k.box(w - 120, 30, 30, wood, 0, h * .3, 0);
}
export function bunk(k, { w, h, d, color }) { // tangga di hujung kaki, pagar di sisi depan
  const m = finish(color), t = 70, X = w / 2 - t / 2, Z = d / 2 - t / 2, decks = [Math.min(330, h * .2), h * .68];
  for (const x of PAIR) for (const z of PAIR) k.bev(t, h, t, m, x * X, 0, z * Z, 4);
  for (const y of decks) {
    for (const x of PAIR) k.bev(26, 130, d - 2 * t, m, x * X, y, 0);
    for (const z of PAIR) k.bev(w - 2 * t, 130, 26, m, 0, y, z * Z);
    k.box(w - 2 * t, 18, d - 2 * t, m, 0, y + 40, 0);
    k.soft(w - 2 * t + 10, 170, d - 2 * t + 10, 45, fabric('putih'), 0, y + 60, 0);
    k.soft(w - 2 * t + 20, 90, (d - 2 * t) * .62, 38, fabric('sage'), 0, y + 160, d * .17);
    k.soft(w - 2 * t - 110, 110, 360, 48, fabric('putih'), 0, y + 215, -d / 2 + t + 215);
  }
  for (const x of PAIR) for (const y of [h - 60, h - 190]) k.bev(24, 60, d - 2 * t, m, x * X, y, 0);
  for (const z of PAIR) k.bev(w - 2 * t, 60, 24, m, 0, h - 60, z * Z);
  for (let y = decks[0] + 200; y < h - 80; y += 260) k.bev(w - 2 * t, 40, 34, m, 0, y, Z);
}
