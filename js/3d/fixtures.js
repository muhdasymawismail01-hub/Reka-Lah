// Perkakas dapur, bilik air dan TV.
import * as THREE from 'three';
import { finishOf } from '../catalog.js';
import { bothSides, DARK, finish, GLASS, METAL, paint, STONE, WHITE } from './materials.js';
import { bulb, corners4, handle, PAIR } from './shapes.js';

const KICK = () => paint('#2a2a2c');

export function tv(k, { w, h, d }) {
  k.soft(w, h, d - 1, 5, DARK()); k.box(w - 16, h - 24, 2, paint('#12151b', .14, 0, { envMapIntensity: 1.1 }), 0, 14, d / 2 - 1);
}

/* ---------- dapur ---------- */
export function fridge(k, { w, h, d, color }) {
  const m = paint(finishOf(color).hex, .38, .3, { envMapIntensity: 1.2 }), split = h * .36, x = -w / 2 + 48;
  k.box(w - 40, 30, d - 90, DARK(), 0, 0, -20); k.soft(w, h - 25, d - 60, 14, m, 0, 25, -30);
  k.soft(w - 2, h - split - 12, 54, 12, m, 0, split + 10, d / 2 - 27); k.soft(w - 2, split - 28, 54, 12, m, 0, 28, d / 2 - 27);
  for (const [y, len] of [[split + 60, Math.min(480, h * .27)], [split - 60 - h * .15, h * .15]]) {
    k.bev(16, len, 12, METAL(), x, y, d / 2 + 26);
    for (const q of [y + 20, y + len - 32]) k.box(12, 12, 24, METAL(), x, q, d / 2 + 10);
  }
}
function burner(k, R, x, y, z) {
  k.cyl(R * .055, R * .05, 14, METAL(), x, y, z); k.hoop(R * .115, 5, DARK(), x, y + 14, z, 8, 32);
  for (const a of [0, Math.PI / 2]) k.box(R * .23, 6, 7, DARK(), x, y + 11, z).rotation.y = a;
}
export function hob(k, { w, h, d, color }) {
  const zf = d / 2;
  k.box(w, h - 140, d - 20, finish(color), 0, 100, -10); k.box(w - 20, 100, d - 60, KICK(), 0, 0, -20);
  k.bev(w, 40, d + 15, STONE(), 0, h - 40, 7, 4); k.bev(w - 60, 8, d - 90, paint('#0e0e10', .12), 0, h, 0);
  k.bev(w - 8, h - 268, 20, paint('#17171a', .16, .3), 0, 112, zf - 11); k.bev(w - 8, 92, 20, METAL(), 0, h - 148, zf - 11);
  for (let i = 0; i < 4; i++) k.knob(18, 16, 22, DARK(), (i - 1.5) * w * .19, h - 100, zf + 10);
  k.box(w - 120, 14, 14, METAL(), 0, h - 210, zf + 26); // palang ketuhar
  for (const s of PAIR) k.box(12, 14, 28, METAL(), s * (w / 2 - 70), h - 210, zf + 12);
  corners4((x, z) => burner(k, Math.min(w, d), x * w * .22, h + 8, z * d * .19));
}
function funnel(w, d, h, topW, topD, topZ) { // kotak yang mengecil ke atas
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) {
    p.setX(i, Math.sign(p.getX(i)) * topW / 2); p.setZ(i, topZ + Math.sign(p.getZ(i)) * topD / 2);
  }
  const out = g.toNonIndexed();
  out.computeVertexNormals(); g.dispose();
  return out;
}
export function hood(k, { w, h, d }) { // badan nipis, corong condong, cerobong ke atas
  const m = METAL(), cw = Math.min(300, w * .5), cd = Math.min(270, d * .55), t = Math.min(160, h * .3), z = (cd - d) / 2;
  k.bev(w, 45, d, m); k.add(funnel(w - 4, d - 4, t, cw, cd, z), m, 0, 45 + t / 2, 0); k.box(cw, h - 45 - t, cd, m, 0, 45 + t, z);
  k.box(w - 80, 3, d - 80, paint('#6d7075', .5, .6), 0, -2, 0); k.box(Math.min(120, w * .4), 10, 3, DARK(), 0, 18, d / 2);
  for (const s of PAIR) bulb(k.cyl(28, 28, 3, null, s * w * .28, -4, d * .3));
}

/* ---------- sinki ---------- */
function vanityTop(k, { w, h, d }, m, y0) { // mangkuk di atas kaunter
  const r = Math.min(w * .3, d * .36), z = d * .06;
  const profile = [[0, 0], [r * .62, 0], [r * .86, 50], [r, 115], [r - 8, 118], [r * .8, 60], [r * .5, 24], [0, 20]];
  k.box(w, h - y0 - 40, d - 20, m, 0, y0, -10); k.bev(w, 40, d, STONE(), 0, h - 40, 0, 4);
  k.lathe(profile, bothSides(paint('#f7f6f3', .2)), 0, h, z, 56); k.cyl(18, 18, 3, METAL(), 0, h + 21, z, 20);
}
function sinkTop(k, { w, h, d }, m, y0) { // besen betul-betul berlubang
  const ow = Math.min(w * .7, 760), od = d * .6, z = 20, floor = h - 210, steel = paint('#b9bcc0', .34, .75, { envMapIntensity: 1.4 });
  k.box(w - 20, y0, d - 60, KICK(), 0, 0, -20);
  k.frame(w - 2, d - 21, ow + 20, od + 20, y0, h - y0 - 41, m, -10, z);
  for (const q of PAIR) k.box(18, h - y0 - 40, d - 20, m, q * (w / 2 - 9), y0, -10);
  k.frame(w, d + 15, ow, od, h - 40, 40, STONE(), 7, z);
  k.frame(ow + 18, od + 18, ow - 6, od - 6, floor + 4, 194, steel, z); k.frame(ow + 26, od + 26, ow - 6, od - 6, h, 3, steel, z);
  k.box(ow, 4, od, steel, 0, floor + 2, z); k.cyl(38, 38, 4, DARK(), 0, floor + 6, z, 24);
}
function tap(k, y, z, height) {
  const m = METAL();
  k.cyl(24, 24, 8, m, 0, y, z, 24); k.cyl(13, 12, height, m, 0, y, z, 20); k.box(60, 9, 14, m, 34, y + 60, z);
  k.add(new THREE.TorusGeometry(70, 11, 12, 24, Math.PI), m, 0, y + height, z + 70).rotation.y = -Math.PI / 2;
  k.cyl(11, 11, 40, m, 0, y + height - 40, z + 140, 16);
}
export function sink(k, it) {
  const { w, h, d, color } = it, m = finish(color), basin = it.type === 'basin', y0 = Math.min(basin ? 300 : 100, h * .4);
  (basin ? vanityTop : sinkTop)(k, it, m, y0);
  for (const s of PAIR) {
    k.bev(w / 2 - 4, h - y0 - 46, 18, m, s * w / 4, y0 + 2, d / 2 - 11); handle(k, true, 140, s * 40, h - 230, d / 2 - 2);
  }
  basin ? tap(k, h, -d / 2 + 45, 250) : tap(k, h, -d / 2 + 50, 300);
}

/* ---------- bilik air ---------- */
export function toilet(k, { w, h, d }) {
  const m = WHITE(), r = w * .47, stretch = Math.min(1.35, d * .3 / r), z = d / 2 - r * 1.03 * stretch;
  const seat = Math.min(400, h * .52), td = d * .26, zt = (td - d) / 2;
  const oval = (profile, y) => { k.lathe(profile.map(([q, v]) => [q * r, v]), m, 0, y, z, 56).scale.z = stretch; };
  k.soft(w * .62, seat - 30, z + d / 2 - 20, 40, m, 0, 0, (z - d / 2) / 2 + 6); // badan rapat ke dinding
  oval([[0, 0], [.62, 0], [.64, 40], [.66, seat * .4], [.82, seat * .68], [.97, seat * .88], [1, seat], [0, seat]], 0);
  oval([[0, 0], [1.02, 0], [1.03, 10], [1.01, 20], [0, 20]], seat + 3);
  oval([[0, 0], [.99, 0], [1, 8], [.95, 20], [.6, 26], [0, 28]], seat + 27);
  k.soft(w * .96, h - seat - 34, td, 28, m, 0, seat - 4, zt); k.soft(w, 34, td + 6, 12, m, 0, h - 36, zt + 3); // tangki
  k.cyl(24, 24, 5, METAL(), 0, h - 3, zt, 24);
}
export function shower(k, { w, h, d }) {
  const y = 40, H = h - y, zf = d / 2 - 8, xr = w / 2 - 8, door = w * .08, bar = 16, D = DARK();
  k.soft(w, y, d, 10, WHITE()); k.cyl(45, 45, 3, METAL(), 0, y, 0, 28);
  for (const [gw, gd, x, z] of [[8, d - 24, xr, 0], [w - 24, 8, 0, zf]]) {
    const pane = k.box(gw, H - 12, gd, GLASS(), x, y, z);
    pane.castShadow = false; pane.userData.glass = true;
  }
  for (const [x, z] of [[xr, zf], [xr, -zf], [-xr, zf], [door, zf]]) k.box(bar, H, bar, D, x, y, z);
  for (const q of [y, h - bar]) { k.box(w, bar, bar, D, 0, q, zf); k.box(bar, bar, d, D, xr, q, 0); }
  k.box(14, 300, 14, METAL(), door - 70, 900, d / 2 + 12);
  for (const q of [915, 1175]) k.box(12, 12, 20, METAL(), door - 70, q, d / 2 + 2);
  showerHead(k, h, -d / 2, Math.min(300, d * .4));
}
function showerHead(k, h, zb, reach) {
  const m = METAL();
  k.cyl(10, 10, h - 950, m, 0, 900, zb + 40, 16); k.box(18, 18, reach, m, 0, h - 62, zb + 30 + reach / 2);
  k.cyl(115, 115, 10, m, 0, h - 84, zb + 30 + reach, 40); k.box(230, 46, 46, m, 0, 960, zb + 26);
  k.cyl(20, 26, 130, m, 90, 1150, zb + 70, 20).rotation.x = .5;
}
