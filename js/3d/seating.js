// Sofa, kerusi santai, kerusi makan, bangku dan kerusi pejabat. Setiap senarai: gaya 0, 1, 2 (rujuk styles.js).
import * as THREE from 'three';
import { finishOf } from '../catalog.js';
import { BRASS, CANE, DARK, fabric, finish, isWood, METAL, paint } from './materials.js';
import { corners4, PAIR, scaleUV, TURNED, V3 } from './shapes.js';

const LIGHTER = 1.06, DARKER = .72;
const seatCount = (def, width) => Math.max(1, Math.min(8, def.seats > 1 ? Math.round(width / 640) : 1));
const spread = (n, width, f, centre = 0) => { for (let i = 0; i < n; i++) f(centre - width / 2 + width * (i + .5) / n, width / n); };
const woodLegs = (k, w, d, h, z0 = 0) => corners4((x, z) =>
  k.cyl(14, 20, h + 4, finish('walnut'), x * (w / 2 - Math.min(70, w * .2)), 0, z0 + z * (d / 2 - Math.min(70, d * .2)), 12));
const turnedLeg = (k, h, r, x, z) => k.lathe(TURNED(h, r), finish('walnut'), x, 0, z, 20);
// satu kusyen duduk (s) dengan satu kusyen sandar (b)
function cushion(k, m, x, width, s, b) {
  k.soft(width - 5, s.h, s.d, s.r || 42, m, x, s.y, s.z);
  k.lean(width - 10, b.h, b.d, b.r, m, x, b.y, b.z, b.a);
}
const throwPillow = (k, w, h, d, mat, x, y, z, turn) => { k.lean(w, h, d, Math.round(d / 2 - 2), mat, x, y, z, .3).rotation.y = turn; };

/* ---------- sofa lurus ---------- */
function sofaModern(k, { w, h, d, color }, def) {
  const m = fabric(color), arm = Math.min(180, w * .16), leg = Math.min(90, h * .11), seat = h * .52, iw = w - 2 * arm;
  const back = Math.min(150, d * .17), cu = Math.min(150, h * .18), thick = Math.min(180, d * .2), zb = -d / 2 + back, y = seat - cu;
  k.soft(w - 20, y - leg, d - 20, 24, m, 0, leg, 0); k.soft(iw + 20, h * .86 - leg, back, 50, m, 0, leg, zb - back / 2);
  for (const s of PAIR) k.soft(arm, h * .74 - leg, d, 48, m, s * (w - arm) / 2, leg, 0);
  spread(seatCount(def, iw), iw, (x, cw) => cushion(k, fabric(color, LIGHTER), x, cw,
    { h: cu, d: d - back - 6, y, z: back / 2 + 3 }, { h: h - seat + 8, d: thick, r: 62, y: seat - 8, z: zb - 6, a: .13 }));
  woodLegs(k, w, d, leg);
  if (def.seats < 2 || iw <= 1100) return;
  throwPillow(k, 400, 380, 120, fabric('terakota'), -iw / 2 + 225, seat - 6, zb + thick - 10, .16);
  throwPillow(k, 380, 360, 115, fabric('krim', .96), iw / 2 - 215, seat - 6, zb + thick - 10, -.14);
}
function sofaScandi(k, { w, h, d, color }, def) { // rangka kayu nipis, kusyen longgar
  const f = finish('oak'), t = Math.min(50, w * .08), seat = h * .52, cu = Math.min(150, h * .19), y = seat - cu;
  const armY = h * .72, armW = t + 14 > w / 4 ? t : t + 14, iw = w - 2 * t - 8, zb = -d / 2 + 40;
  k.bev(w - 2 * t, 60, d - 60, f, 0, y - 60, 0);
  for (const v of [.84, .66]) k.bev(w - 2 * t, 46, 26, f, 0, h * v - 46, -d / 2 + 24);
  for (const s of PAIR) {
    const x = s * (w - t) / 2;
    k.soft(armW, 32, d, 14, f, s * (w - t - 14) / 2, armY - 32, 0);
    k.cyl(13, 20, armY - 20, f, x, 0, d / 2 - 60, 16); k.cyl(13, 20, h * .84, f, x, 0, -d / 2 + 34, 16);
  }
  spread(seatCount(def, iw), iw, (x, cw) => cushion(k, fabric(color, LIGHTER), x, cw,
    { h: cu, d: d / 2 - zb - 6, r: 36, y, z: (d / 2 + zb) / 2 },
    { h: h - seat + 6, d: Math.min(170, d * .19), r: 58, y: seat - 6, z: zb, a: .15 }));
}
function rolledArm(k, color, R, x, y0, top, len, z, inset) { // lengan bergulung dengan butang di hujung
  const m = fabric(color);
  k.soft(2 * R - inset, top - R - y0, len - 20, 24, m, x, y0, z); k.roll(R, len, m, x, top - R, z, 'z');
  k.knob(R * .5, R * .5, 6, fabric(color, DARKER), x, top - R, z + len / 2 - 1, 24);
}
function sofaClassic(k, { w, h, d, color }, def) { // lengan dan belakang bergulung, berbutang
  const m = fabric(color), R = Math.min(85, w * .09), leg = Math.min(80, h * .1), seat = h * .52, cu = Math.min(140, h * .17);
  const iw = w - 4 * R, back = Math.min(170, d * .2), z0 = -d / 2 + back + 8, n = Math.max(2, Math.round(iw / 190));
  k.soft(w - 24, seat - cu - leg, d - 20, 20, m, 0, leg, 0);
  k.soft(iw + 2 * R, h - leg - R, back, 40, m, 0, leg, z0 - back / 2); k.roll(R, w - R, m, 0, h - R, -d / 2 + R, 'x');
  for (const s of PAIR) rolledArm(k, color, R, s * (w / 2 - R), leg, h * .78, d, 0, 24);
  spread(seatCount(def, iw), iw, (x, cw) =>
    k.soft(cw - 4, cu, d / 2 - z0 - 4, 34, fabric(color, LIGHTER), x, seat - cu, (d / 2 + z0) / 2));
  for (const [row, v] of [[0, .78], [1, .28]]) for (let i = 0; i < n - row; i++) {
    k.ball(12, fabric(color, DARKER), -iw / 2 + iw * (i + .5 + row / 2) / n, seat + (h - 2 * R - seat) * v + 10, z0);
  }
  corners4((x, z) => turnedLeg(k, leg, 30, x * (w / 2 - 60), z * (d / 2 - 60)));
}

/* ---------- sofa L: s = dalam badan utama, c = lebar bahagian panjang di kanan, ext = unjuran ke depan ---------- */
const planL = ({ w, d }) => { const s = Math.min(950, d); return { s, c: Math.min(950, w / 2), ext: d - s, z0: (s - d) / 2 }; };
const chaiseLegs = ({ w }, { c, ext }, inset, leg) => { if (ext > 200) for (const x of [w / 2 - inset, w / 2 - c + inset]) leg(x); };
function sofaLModern(k, it) {
  const { w, h, d, color } = it, L = planL(it), { s, c, ext, z0 } = L, m = fabric(color), m2 = fabric(color, LIGHTER);
  const arm = Math.min(170, w * .12), leg = Math.min(90, h * .11), seat = h * .52;
  const back = Math.min(150, s * .17), cu = Math.min(150, h * .18);
  const y = seat - cu, iw = w - c - arm, cw = c - arm, xc = (w - c - arm) / 2, thick = Math.min(180, s * .2), zb = -d / 2 + back;
  k.soft(w - c, y - leg, s - 20, 24, m, -c / 2 + 14, leg, z0); k.soft(c - 10, y - leg, d - 10, 24, m, (w - c) / 2 - 5, leg, 0);
  k.soft(w - 40, h * .86 - leg, back, 50, m, 0, leg, zb - back / 2);
  for (const q of PAIR) k.soft(arm, h * .74 - leg, s, 48, m, q * (w - arm) / 2, leg, z0);
  const rest = { h: h - seat + 8, d: thick, r: 62, y: seat - 8, z: zb - 6, a: .13 };
  const main = { h: cu, d: s - back - 6, y, z: z0 + back / 2 + 3 };
  spread(Math.max(1, Math.round(iw / 760)), iw, (x, q) => cushion(k, m2, x, q, main, rest), (arm - c) / 2);
  const long = ext > 60 ? { h: cu, d: s - back - 3, y, z: z0 + back / 2 } : { h: cu, d: d - back - 6, y, z: back / 2 + 3 };
  cushion(k, m2, xc, cw, long, rest);
  if (ext > 60) k.soft(c - 8, cu, ext - 4, 42, m2, (w - c) / 2 - 3, y, (d - ext) / 2 - 3);
  woodLegs(k, w, s, leg, z0); chaiseLegs(it, L, 60, x => k.cyl(14, 20, leg + 4, finish('walnut'), x, 0, d / 2 - 60, 12));
  if (iw > 700) throwPillow(k, 400, 380, 120, fabric('sage'), -w / 2 + arm + 225, seat - 6, zb + thick - 10, .16);
}
function cushionsL(k, { w, h, d, color }, { s, c, ext }, arm, seat, cu, back) {
  const m = fabric(color, LIGHTER), iw = w - c - arm, y = seat - cu;
  const base = { h: cu, d: s - back - 6, y, z: (s + back - d) / 2 };
  const rest = { h: h - seat + 6, d: Math.min(170, s * .2), r: 58, y: seat - 6, z: -d / 2 + back, a: .15 };
  spread(Math.max(1, Math.round(iw / 760)), iw, (x, q) => cushion(k, m, x, q, base, rest), (arm - c) / 2);
  cushion(k, m, (w - c - arm) / 2, c - arm, base, rest);
  if (ext > 30) k.soft(c - 8, cu, ext - 2, 42, m, (w - c) / 2 - 2, y, (d - ext) / 2 - 2);
}
function sofaLScandi(k, it) { // pelantar kayu rendah, lengan nipis
  const { w, h, d } = it, L = planL(it), { s, c, ext, z0 } = L, f = finish('oak');
  const t = Math.min(56, w * .06), seat = h * .5, cu = Math.min(160, h * .2), y = seat - cu;
  const leg = (x, z) => k.cyl(14, 22, y - 60, f, x, 0, z, 16);
  k.bev(w, 62, s, f, 0, y - 62, z0); k.bev(w - 2 * t, h * .8 - y, 30, f, 0, y, -d / 2 + 17);
  if (ext > 30) k.bev(c, 62, ext + 4, f, (w - c) / 2, y - 62, s / 2 - 2);
  for (const q of PAIR) k.bev(t, h * .7 - y, s - 20, f, q * (w - t) / 2, y, z0 - 10);
  corners4((x, z) => leg(x * (w / 2 - 70), z0 + z * (s / 2 - 70))); chaiseLegs(it, L, 70, x => leg(x, d / 2 - 70));
  cushionsL(k, it, L, t, seat, cu, 36);
}
function sofaLClassic(k, it) {
  const { w, h, d, color } = it, L = planL(it), { s, c, ext, z0 } = L, m = fabric(color), R = Math.min(80, w * .05);
  const leg = Math.min(80, h * .1), seat = h * .52, cu = Math.min(150, h * .18), H = seat - cu - leg, back = Math.min(165, s * .2);
  k.soft(w - 24, H, s - 20, 20, m, 0, leg, z0);
  if (ext > 30) k.soft(c - 20, H, d - 20, 20, m, (w - c) / 2 - 8, leg, 0);
  k.soft(w - 60, h * .86 - R - leg, back, 36, m, 0, leg, (back - d) / 2 + 6); k.roll(R, w - R, m, 0, h * .88 - R, -d / 2 + R, 'x');
  for (const q of PAIR) rolledArm(k, color, R, q * (w / 2 - R), leg, h * .76, s, z0, 20);
  corners4((x, z) => turnedLeg(k, leg, 30, x * (w / 2 - 60), z0 + z * (s / 2 - 60)));
  chaiseLegs(it, L, 70, x => turnedLeg(k, leg, 30, x, d / 2 - 60));
  cushionsL(k, it, L, 2 * R, seat, cu, back);
}

/* ---------- kerusi santai ---------- */
function caneShell(k, w, h, d) { // tempurung melengkung, tinggi di belakang; pulangkan garis bibirnya
  const sweep = 1.18 * Math.PI, y0 = h * .2, sz = (d - 16) / (w - 16), lip = [];
  const g = new THREE.CylinderGeometry(w / 2 - 8, w / 2 - 34, h, 48, 6, true, Math.PI - sweep / 2, sweep), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), rear = Math.max(0, -z / Math.hypot(x, z)), H = h * (.66 + .33 * rear ** 1.3);
    p.setY(i, y0 + (p.getY(i) / h + .5) * (H - y0)); p.setZ(i, z * sz);
    if (i <= 48) lip.push(V3(p.getX(i), p.getY(i) - 5, p.getZ(i)));
  }
  g.computeVertexNormals(); scaleUV(k.add(g, CANE()), sweep * w / 2, h * .7);
  return lip;
}
const PUFF = [[0, 0], [.4, 0], [.43, 25], [.43, 80], [.4, 110], [0, 118]];
function armchairCane(k, { w, h, d, color }) {
  const f = finish('oak'), seat = h * .46, sz = (d - 16) / (w - 16), lip = caneShell(k, w, h, d);
  k.tube(lip, 13, f, 60, 10);
  for (const q of [lip[0], lip[48]]) k.cyl(13, 13, q.y, f, q.x, 0, q.z, 14);
  for (const s of PAIR) k.cyl(13, 15, h * .3, f, s * w * .27, 0, -d * .3, 14);
  k.cyl(w / 2 - 40, w / 2 - 40, 34, f, 0, seat - 150, 0, 48).scale.z = sz;
  k.lathe(PUFF.map(([r, y]) => [r * w, y]), fabric(color), 0, seat - 116, 8, 48).scale.z = sz * .98;
  k.lean(w * .6, h * .4, 130, 58, fabric(color, LIGHTER), 0, seat - 4, -d / 2 + 62, .2);
}
function armchairWing(k, { w, h, d, color }) { // sandaran tinggi bersayap
  const m = fabric(color), leg = h * .16, s = h * .5, a = Math.min(120, w * .16), iw = w - 2 * a;
  k.soft(w - 40, s - 110 - leg, d - 40, 22, m, 0, leg, 0);
  k.soft(iw - 4, 125, d - 130, 45, fabric(color, LIGHTER), 0, s - 115, 55);
  k.lean(w - 60, h - s + 40, 130, 50, m, 0, s - 40, -d / 2 + 4, .1);
  for (const q of PAIR) {
    const x = q * (w - a) / 2;
    k.soft(a, h * .22, d - 60, 30, m, x, s - 115, 20); k.roll(a / 2, d - 60, m, x, s + h * .2 - 60, 20, 'z');
    k.soft(a * .62, h - s - h * .06, d * .36, 30, m, q * (w / 2 - a * .5), s + h * .04, -d * .27).rotation.y = q * .12;
  }
  for (const [x, y] of [[-1, .35], [0, .35], [1, .35], [-.5, .65], [.5, .65]]) {
    k.ball(10, fabric(color, DARKER), x * iw * .28, s + (h - s) * y + 30, -d / 2 + 150 - y * 55);
  }
  corners4((x, z) => turnedLeg(k, leg, 26, x * (w / 2 - 65), z * (d / 2 - 65)));
}

/* ---------- kerusi makan ---------- */
function chairModern(k, { w, h, d, color }) {
  const m = fabric(color), leg = finish('walnut'), s = h * .56, x0 = w / 2 - 38;
  k.soft(w, 62, d - 45, 26, m, 0, s - 40, 20); k.lean(w - 30, h - s - 60, 46, 22, m, 0, s + 60, -d / 2 + 2, .11);
  for (const x of PAIR) {
    k.cyl(12, 17, s - 30, leg, x * x0, 0, d / 2 - 45, 12); k.cyl(12, 13, h * .8, leg, x * (x0 - 8), 0, -d / 2 + 48, 12).rotation.x = -.03;
    k.box(16, 22, d - 100, leg, x * x0, s - 62, 0);
  }
}
function chairCane(k, { w, h, d, color }) { // bingkai kayu, sandaran anyaman
  const f = finish(isWood(color) ? color : 'oak'), s = h * .56, t = 30, y0 = s + 70, z = -d / 2 + 22;
  k.soft(w, 26, d - 40, 10, f, 0, s - 60, 20); k.soft(w - 30, 48, d - 75, 20, fabric(color), 0, s - 38, 22);
  k.box(w - 2 * t, h - y0 - 2 * t, 10, CANE(), 0, y0 + t, z);
  for (const y of [h - t, y0]) k.bev(w, t, 26, f, 0, y, z);
  for (const x of PAIR) {
    k.bev(t, h - 2, 28, f, x * (w - t) / 2, 0, z); k.cyl(13, 17, s - 58, f, x * (w / 2 - 30), 0, d / 2 - 32, 16);
    k.box(14, 20, d - 70, f, x * (w / 2 - 24), s * .4, 0);
  }
}
function chairIndustrial(k, { w, h, d, color }) { // besi hitam dengan tempat duduk papan
  const m = finish(color), iron = DARK(), s = h * .56, bh = Math.min(170, h * .22), rear = -d / 2 + 34, front = d / 2 - 14;
  k.soft(w - 20, 26, d - 50, 12, m, 0, s - 26, 15); k.soft(w - 30, bh, 20, 9, m, 0, h - bh, -d / 2 + 18).rotation.x = -.06;
  for (const q of PAIR) {
    const x = q * (w / 2 - 12);
    k.box(22, h - 40, 22, iron, x, 0, rear); k.box(22, s - 26, 22, iron, x, 0, front);
    k.box(22, 22, d - 50, iron, x, s - 48, 10); k.box(18, 18, d - 50, iron, x, s * .3, 10);
  }
  for (const z of [rear, front]) k.box(w - 30, 20, 20, iron, 0, s - 47, z);
}

/* ---------- bangku bar ---------- */
function stoolIndustrial(k, { w, h, d, color }) {
  const r = Math.min(w, d) / 2;
  k.cyl(r, r, 40, finish(color), 0, h - 40, 0); k.hoop(r * .72, 8, DARK(), 0, h * .3, 0, 8, 40);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + .78;
    k.cyl(10, 13, h - 40, DARK(), Math.cos(a) * r * .72, 0, Math.sin(a) * r * .72, 10);
  }
}
const PAD = [[0, 0], [.82, 0], [.9, 18], [.9, 48], [.8, 66], [0, 72]];
function stoolPadded(k, { w, h, d, color }) { // kusyen dan sandaran rendah, kaki kayu
  const r = Math.min(w, d) / 2, R = r * .82, s = h - Math.min(190, h * .26), wood = isWood(color);
  const m = fabric(wood ? 'krim' : color), leg = finish(wood ? color : 'oak');
  const arc = (tube, rs, mat, y) => k.add(new THREE.TorusGeometry(R, tube, rs, 32, Math.PI).rotateX(-Math.PI / 2), mat, 0, y, 0);
  k.lathe(PAD.map(([q, y]) => [q * r, y]), m, 0, s - 66, 0); k.cyl(r * .72, r * .72, 16, leg, 0, s - 80, 0, 36);
  arc(Math.min(26, r * .14), 12, m, h - 28).scale.y = 1.05; arc(9, 10, leg, s + 34);
  for (const a of [-1.25, 0, 1.25]) k.cyl(8, 8, h - s - 20, leg, Math.sin(a) * R, s - 10, -Math.cos(a) * R, 10);
  for (let i = 0; i < 4; i++) {
    const a = (i + .5) * Math.PI / 2, sin = Math.sin(a), cos = Math.cos(a);
    k.cyl(10, 15, s - 78, leg, sin * r * .68, 0, cos * r * .68, 14).rotation.set(-cos * .07, 0, sin * .07);
  }
  k.hoop(r * .72, 7, BRASS(), 0, s * .34, 0, 8, 40);
}

/* ---------- kerusi pejabat ---------- */
function starBase(k, r, arm) { // lima kaki beroda
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * .4 + .3, x = Math.cos(a), z = Math.sin(a);
    arm(x * r / 2, z * r / 2).rotation.y = -a; k.ball(28, DARK(), x * r, 28, z * r);
  }
}
function officeSimple(k, { w, h, d, color }) {
  const m = fabric(color), D = DARK(), s = h * .43, r = Math.min(w, d) / 2 - 30;
  k.soft(w - 100, 85, d - 110, 38, m, 0, s, 25); k.lean(w - 140, h - s - 90, 62, 28, m, 0, s + 90, -d / 2 + 12, .12);
  k.box(60, 230, 16, D, 0, s + 10, -d / 2 + 62).rotation.x = -.08; k.box(60, 18, 160, D, 0, s - 6, -d / 2 + 130);
  k.cyl(24, 24, s - 80, METAL(), 0, 80, 0); k.cyl(44, 34, 60, D, 0, 50, 0);
  starBase(k, r, (x, z) => k.box(r, 26, 38, D, x, 56, z));
  for (const x of PAIR) {
    k.soft(55, 26, 250, 10, D, x * (w / 2 - 30), s + 215, 0); k.box(22, 215, 34, D, x * (w / 2 - 34), s + 5, 0);
    k.box(60, 18, 34, D, x * (w / 2 - 55), s + 5, 0);
  }
}
function officeExecutive(k, { w, h, d, color }) { // sandaran tinggi berjalur, lengan berkusyen
  const m = isWood(color) ? finish(color) : paint(finishOf(color).hex, .42), D = DARK(), M = METAL();
  const s = h * .42, r = Math.min(w, d) / 2 - 30, bh = h - s - 90;
  k.soft(w - 110, 110, d - 90, 46, m, 0, s - 10, 25);
  for (let i = 0; i < 4; i++) k.lean(w - 130 - i * 8, bh * .27, 95, 44, m, 0, s + 85 + i * bh * .243, -d / 2 + 34 - i * 10, .1);
  k.soft(w - 160, bh - 20, 30, 12, D, 0, s + 90, -d / 2 + 22).rotation.x = -.09;
  k.box(90, 120, 30, M, 0, s + 10, -d / 2 + 60); k.box(70, 20, 150, D, 0, s - 28, -d / 2 + 130); k.cyl(26, 26, s - 90, M, 0, 70, 0);
  starBase(k, r, (x, z) => k.bev(r, 30, 46, M, x, 54, z));
  for (const q of PAIR) {
    const x = q * (w / 2 - 33);
    k.soft(66, 50, 290, 22, m, x, s + 180, 0); k.bev(20, 200, 44, M, x, s - 5, 0); k.box(90, 16, 44, M, q * (w / 2 - 70), s - 10, 0);
  }
}

export const sofa = [sofaModern, sofaScandi, sofaClassic];
export const sofaL = [sofaLModern, sofaLScandi, sofaLClassic];
export const armchair = [sofaModern, armchairCane, armchairWing];
export const chair = [chairModern, chairCane, chairIndustrial];
export const stool = [stoolIndustrial, stoolPadded];
export const office = [officeSimple, officeExecutive];
