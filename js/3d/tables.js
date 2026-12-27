// Meja makan, meja kopi, meja kerja dan meja solek. Setiap senarai: gaya 0, 1, 2 (rujuk styles.js).
import * as THREE from 'three';
import { BRASS, CANE, CLAY, DARK, finish, METAL, MIRROR, paint, SCREEN } from './materials.js';
import { bowl, brassKnob, corners4, handle, mapUV, PAIR, scaleUV, TURNED, vase } from './shapes.js';

const book = (k, w, h, d, hex, x, y, z) => k.bev(w, h, d, paint(hex, .8), x, y, z);
const slab = (k, { w, d, h }, t, m, r = 6) => k.soft(w, t, d, r, m, 0, h - t, 0);
const roomy = ({ w, d }) => w >= 700 && d >= 400; // cukup besar untuk hiasan
function dress(k, it, low) { // hiasan atas meja
  const { w, h } = it;
  if (!roomy(it)) return;
  if (!low) { bowl(k, -110, h, 0, 130); vase(k, 120, h, -20, .9); return; }
  book(k, 250, 28, 180, '#8f9c8f', -w * .2, h, 0); bowl(k, w * .2, h, 10, 95);
}

/* ---------- meja segi empat ---------- */
function tableModern(k, it) {
  const { w, h, d, color } = it, m = finish(color), ix = Math.min(80, w * .15), iz = Math.min(80, d * .15), rail = Math.min(55, h * .2);
  slab(k, it, 32, m, 8); k.box(w - 2 * ix, rail, d - 2 * iz, finish(color, .85), 0, h - 31 - rail, 0);
  corners4((x, z) => k.cyl(15, 25, h - 31, m, x * (w / 2 - ix), 0, z * (d / 2 - iz), 16).rotation.set(-z * .04, 0, x * .04));
  if (roomy(it) && h < 500) book(k, 215, 24, 160, '#e4d9c6', -w * .2 + 6, h + 28, 4).rotation.y = .12;
  dress(k, it, h < 500);
}
function diningIndustrial(k, it) { // papan tebal di atas rangka besi U
  const { w, h, d, color } = it, D = DARK(), x0 = Math.min(220, w * .16), t = Math.min(50, d * .1);
  slab(k, it, 48, finish(color)); k.box(w - 2 * x0, 26, 26, D, 0, h - 88, 0);
  corners4((x, z) => k.box(t, h - 48, 28, D, x * (w / 2 - x0), 0, z * (d / 2 - 70)));
  for (const q of PAIR) for (const [y, th] of [[0, 28], [h - 62, 14]]) k.box(t, th, d - 120, D, q * (w / 2 - x0), y, 0);
  dress(k, it);
}
function diningClassic(k, it) { // kaki larik, rel bawah meja berukir
  const { w, h, d, color } = it, m = finish(color), ix = Math.min(75, w * .14);
  const iz = Math.min(75, d * .14), H = h - 34, rail = Math.min(100, h * .14);
  slab(k, it, 24, m); k.bev(w - 40, 14, d - 40, m, 0, h - 36, 0, 4);
  k.bev(w - 2 * ix, rail, d - 2 * iz, finish(color, .92), 0, H - rail, 0);
  corners4((sx, sz) => {
    const x = sx * (w / 2 - ix), z = sz * (d / 2 - iz);
    k.bev(76, H * .2, 76, m, x, H * .8, z); k.lathe(TURNED(H * .8, 40), m, x, 0, z, 28);
  });
  dress(k, it);
}
function coffeeIndustrial(k, it) {
  const { w, h, d, color } = it, m = finish(color), D = DARK(), shelf = h * .24;
  slab(k, it, 36, m); k.bev(w - 60, 22, d - 60, m, 0, shelf, 0);
  corners4((x, z) => k.box(24, h - 36, 24, D, x * (w / 2 - 22), 0, z * (d / 2 - 22)));
  for (const q of PAIR) for (const [y, t] of [[h - 56, 20], [shelf - 18, 18]]) k.box(w - 40, t, t, D, 0, y, q * (d / 2 - 22));
  if (w > 700 && d > 400) {
    ['#b5654a', '#e4d9c6', '#2c3b57'].forEach((c, i) => book(k, 260 - i * 15, 24, 190, c, w * .16, shelf + 22 + i * 25, 0));
  }
  dress(k, it, true);
}
function coffeeCane(k, it) { // badan rotan dalam bingkai kayu
  const { w, h, d, color } = it, m = finish(color), t = 34, y0 = Math.min(70, h * .18);
  slab(k, it, 32, m); k.box(w - 60, h - y0 - 30, d - 60, CANE(), 0, y0, 0);
  for (const y of [y0, h - 32 - t]) for (const q of PAIR) {
    k.box(w - 36, t, 24, m, 0, y, q * (d / 2 - 30)); k.box(24, t, d - 36, m, q * (w / 2 - 30), y, 0);
  }
  corners4((x, z) => k.bev(t, h - 30, t, m, x * (w / 2 - 33), 0, z * (d / 2 - 33)));
  dress(k, it, true);
}

/* ---------- meja bulat ---------- */
function disc(k, r, h, m) { // tepi larik + permukaan rata dengan urat ikut ukuran sebenar
  k.lathe([[0, 0], [r - 16, 0], [r - 3, 12], [r, 22], [r - 4, 30], [r - 5, 30]], m, 0, h - 30, 0, 72);
  const face = k.add(new THREE.CircleGeometry(r - 5, 72), m, 0, h, 0);
  face.rotation.x = -Math.PI / 2; mapUV(face.geometry, (u, v) => [v * r / 500, u * r / 500]);
}
function dressRound(k, r, h, low) {
  if (r <= 300) return;
  if (!low) { vase(k, 0, h, 0, 1.1); return; }
  bowl(k, -r * .28, h, r * .1, 95); vase(k, r * .3, h, -r * .1, .75);
}
function roundPedestal(k, { w, h, d, color }) {
  const r = Math.min(w, d) / 2, stem = [[r * .16, 34], [Math.min(48, r * .13), 80], [Math.min(42, r * .11), h * .6], [r * .2, h - 30]];
  disc(k, r, h, finish(color));
  k.lathe([[0, 0], [r * .56, 0], [r * .56, 14], [r * .5, 22], ...stem], finish(color, .8), 0, 0, 0, 48);
  dressRound(k, r, h, h < 500);
}
function roundFourLegs(k, { w, h, d, color }) {
  const r = Math.min(w, d) / 2, m = finish(color), R = r * .62;
  disc(k, r, h, m); k.cyl(R, R, 60, finish(color, .88), 0, h - 88, 0, 48);
  for (let i = 0; i < 4; i++) {
    const a = (i + .5) * Math.PI / 2, sin = Math.sin(a), cos = Math.cos(a);
    k.cyl(16, 28, h - 30, m, sin * R, 0, cos * R, 18).rotation.set(-cos * .13, 0, sin * .13);
  }
  dressRound(k, r, h, false);
}
function roundCane(k, { w, h, d, color }) {
  const r = Math.min(w, d) / 2, R = r - 34, H = h - 60, m = finish(color);
  disc(k, r, h, m); scaleUV(k.add(new THREE.CylinderGeometry(R, R, H, 48, 1, true), CANE(), 0, 30 + H / 2, 0), 2 * Math.PI * R, H);
  for (const y of [0, h - 62]) k.cyl(R + 8, R + 8, 34, m, 0, y, 0, 56);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; k.cyl(9, 9, H, m, Math.sin(a) * (R + 4), 30, Math.cos(a) * (R + 4), 10); }
  dressRound(k, r, h, true);
}

/* ---------- meja kerja dan meja solek ---------- */
function deskFrame(k, it) { // papan, laci nipis dan kaki besi
  const { w, h, d, color } = it, m = finish(color), n = w > 1700 ? 2 : 1, fw = (w - 80) / n;
  slab(k, it, 30, m); k.box(w - 76, 110, d - 60, finish(color, .9), 0, h - 140, -10);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 40 + fw * (i + .5);
    k.bev(fw - 6, 102, 8, m, x, h - 136, d / 2 - 38); handle(k, false, Math.min(140, fw * .4), x, h - 88, d / 2 - 36);
  }
  corners4((x, z) => k.bev(34, h - 30, 34, DARK(), x * (w / 2 - 19), 0, z * (d / 2 - 22)));
}
const fitsDecor = ({ w, d }) => w >= 600 && d >= 350;
function deskMetal(k, it) {
  const { w, h, d } = it, zb = -d / 2;
  deskFrame(k, it);
  if (!fitsDecor(it)) return;
  k.soft(600, 350, 16, 5, DARK(), 0, h + 105, zb + 130); k.box(584, 328, 2, SCREEN(), 0, h + 119, zb + 139); // skrin
  k.box(46, 150, 14, METAL(), 0, h + 4, zb + 116); k.soft(210, 10, 150, 4, METAL(), 0, h, zb + 130);
  k.soft(400, 14, 125, 5, paint('#e6e4df', .6), 0, h, zb + 360); k.soft(62, 24, 100, 10, paint('#e6e4df', .5), 270, h, zb + 360);
  if (w > 1100) vase(k, -w / 2 + 150, h, zb + 150, .8);
}
function dresserMirror(k, it) { // cermin bulat di atas kaki kecil
  const { w, h, d } = it, zb = -d / 2, r = Math.min(270, w * .3), y = h + r + 45, x = w * .3;
  deskFrame(k, it);
  if (!fitsDecor(it)) return;
  brassKnob(k, r, r, 16, 0, y, zb + 60, 64); k.knob(r - 10, r - 10, 3, MIRROR(), 0, y, zb + 69, 64);
  k.box(28, 60, 14, BRASS(), 0, h, zb + 60); k.soft(240, 14, 100, 5, BRASS(), 0, h, zb + 65);
  k.cyl(24, 24, 85, CLAY('#c98f76'), x, h, zb + 120, 24); k.cyl(18, 18, 120, paint('#e9e2d6', .4), x + 58, h, zb + 105, 24);
}
function laptop(k, x, h, z) {
  k.soft(330, 14, 230, 5, METAL(), x, h, z); k.box(280, 1, 100, DARK(), x, h + 14, z - 30);
  const lid = k.soft(330, 215, 9, 4, METAL()), screen = k.box(312, 192, 1, SCREEN());
  for (const [q, o] of [[lid, 0], [screen, 6]]) { q.rotation.x = -.25; q.position.set(x, h + 118 - o * .25, z - 140 + o); }
}
function deskWood(k, it) { // kabinet laci di kanan, kaki kayu di kiri
  const { w, h, d, color } = it, m = finish(color), dark = finish(color, .9), H = h - 32, y0 = Math.min(90, h * .12);
  const pw = Math.min(420, w * .32), x = (w - pw) / 2 - 20, fh = (H - y0) / 3;
  slab(k, it, 32, m); k.bev(pw, H - y0, d - 40, dark, x, y0, -6);
  for (let i = 0; i < 3; i++) {
    k.bev(pw - 4, fh - 5, 16, m, x, y0 + fh * i + 2, d / 2 - 22); brassKnob(k, 7, 13, 22, x, y0 + fh * (i + .5), d / 2 - 5, 18);
  }
  corners4((q, s) => k.cyl(16, 24, y0 + 2, m, x + q * (pw / 2 - 40), 0, s * (d / 2 - 60), 16));
  for (const s of PAIR) k.cyl(16, 26, H + 2, m, -w / 2 + 60, 0, s * (d / 2 - 60), 16).rotation.z = -.05;
  k.box(w - pw - 100, 60, 22, dark, -pw / 2 + 10, H - 60, -d / 2 + 60); k.box(26, 60, d - 120, dark, -w / 2 + 62, H - 60, 0);
  if (w < 1000 || d < 450) return;
  laptop(k, -pw * .4, h, -d / 2 + 330); vase(k, w / 2 - 110, h, -d / 2 + 130, .8);
  book(k, 200, 28, 150, '#b5654a', x - 20, h, 20); book(k, 180, 24, 140, '#e4d9c6', x - 16, h + 28, 24);
}

export const dining = [tableModern, diningIndustrial, diningClassic];
export const coffee = [tableModern, coffeeIndustrial, coffeeCane];
export const diningR = [roundPedestal, roundFourLegs];
export const coffeeR = [roundPedestal, roundCane];
export const desk = [deskMetal, deskWood];
export const dresser = [dresserMirror];
