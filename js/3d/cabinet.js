// Kabinet. Pembahagian petak datang daripada cabinetParts() sahaja, sama seperti lukisan tukang.
import { cabinetParts, frameWidth, gapSpans, gripAt, gripColour, GRIP_COLOURS, isCorner, PANEL as P } from '../model.js';
import { styleOf } from '../styles.js';
import { fabric, finish, GLASS, METAL, paint, pick, rand, reseed, STONE } from './materials.js';
import { PAIR, vase } from './shapes.js';
import { ovenFace } from './appliances.js';
import { corner } from './corner.js';

const GAP = 3; // celah antara muka
const TALL = 1300; // pintu lebih tinggi daripada ini: pemegang di paras tangan
const BOOKS = ['#b5654a', '#93a08a', '#2c3b57', '#d8cbb6', '#7c6a58', '#c9a35a'];

// Satu pintu, laci atau pintu angkat dengan pemegangnya.
function drawFront(c, f) {
  const q = { x: -c.w / 2 + f.x + f.w / 2, w: f.w - GAP, h: f.h - GAP, y: f.y + GAP / 2 };
  (f.glass ? glazed : [flat, shaker, handleless][styleOf(c.it)])(c, f, q);
  const g = gripAt(c.it, f); if (!g) return;
  const m = paint(GRIP_COLOURS.find(q => q.id === gripColour(c.it)).hex, .35, .7), x = -c.w / 2 + g.x;
  if (g.k === 'tombol') c.k.knob(7, 14, 24, m, x, g.y, c.zf + 13);
  else c.k.box(g.up ? 12 : g.len, g.up ? g.len : 12, 12, m, x, g.y - (g.up ? g.len / 2 : 6), c.zf + 14);
}
export function cabinet(k, it, def, group) {
  if (isCorner(it)) return corner(k, group, it, drawFront);
  const { w, d } = it, m = finish(it.color), dark = finish(it.color, .82), { bays, fronts, y0, y1 } = cabinetParts(it);
  carcass(k, it, m, dark, bays, y0, y1);
  const c = { k, it, m, w, d, y0, y1, zf: d / 2 };
  for (const f of fronts) {
    const x = -w / 2 + f.x + f.w / 2;
    if (f.t === 'shelf') { if (!f.hidden) k.box(f.w, f.h, d - 40, m, x, f.y, -10); }
    else if (f.t === 'open') openBay(c, f, x);
    else if (f.t === 'rail') rail(c, f, x);
    else if (f.t === 'oven') ovenFace(k, f.w, f.h, x, f.y, c.zf);
    else if (f.t !== 'gap') drawFront(c, f);
    if (f.glass) dishes(k, f, x, it.bays[f.bay].m);
  }
}
// Bahagian berturutan di antara ruang mesin menjadi satu kotak yang lengkap.
function runs(w, gaps) {
  const cuts = [0, ...gaps.flat(), w], out = [];
  for (let i = 0; i < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > 1) out.push([cuts[i], cuts[i + 1]]);
  return out;
}
function carcass(k, it, m, dark, bays, y0, y1) {
  const { w, d, top } = it, H = y1 - y0;
  for (const [a, b] of runs(w, gapSpans(it))) {
    const x = (a + b - w) / 2, W = b - a;
    if (y0) k.box(W - 4, y0, d - 50, paint('#2a2a2c', .7), x, 0, -25);
    k.box(W, P, d - P, dark, x, y0, -P / 2); k.box(W, P, d - P, m, x, y1 - P, -P / 2);
    k.box(W - 2, H, 8, dark, x, y0, -d / 2 + 4);
    for (const s of PAIR) k.box(P, H, d, m, x + s * (W - P) / 2, y0, 0);
    for (const q of bays) if (q.x > a + 1 && q.x < b - 1) k.box(P, H - 2 * P, d - P - 2, dark, -w / 2 + q.x, y0 + P, -P / 2 - 1);
  }
  if (top) k.bev(w, top, d + 15, STONE(), 0, y1, 7, 4);
}

/* ---------- muka pintu dan laci: q = kotak muka selepas celah ---------- */
const flat = ({ k, m, zf }, f, q) => k.bev(q.w, q.h, P, m, q.x, q.y, zf - P / 2 + 1);
function glazed({ k, m, zf }, f, q) {
  const r = Math.min(45, q.w * .16), z = zf - P / 2 + 1;
  for (const s of PAIR) { k.bev(r, q.h, P, m, q.x + s * (q.w - r) / 2, q.y, z); k.bev(q.w - 2 * r, r, P, m, q.x, s < 0 ? q.y : q.y + q.h - r, z); }
  const pane = k.box(q.w - 2 * r, q.h - 2 * r, 5, GLASS(), q.x, q.y + r, z);
  pane.castShadow = false; pane.userData.glass = true;
}
function shaker({ k, m, zf }, f, q) { // bingkai timbul dengan panel dalam yang rendah
  const r = frameWidth(f), t = 9, z = zf + 1 - t / 2;
  k.box(q.w - 2, q.h - 2, P - t, m, q.x, q.y + 1, zf + 1 - t - (P - t) / 2);
  for (const s of PAIR) {
    k.bev(r, q.h, t, m, q.x + s * (q.w - r) / 2, q.y, z, 1.5);
    k.bev(q.w - 2 * r, r, t, m, q.x, s < 0 ? q.y : q.y + q.h - r, z, 1.5);
  }
}
function handleless({ k, it, m, zf }, f, q) { // alur gelap di tepi yang dibuka, saiz muka kekal
  const g = Math.min(24, Math.min(q.w, q.h) * .2), groove = paint('#1f1d1c', .8), z = zf - P / 2 + 1, zg = zf - P + 3;
  if (f.t === 'door' && f.h > TALL) {
    const side = f.hinge === 'l' ? 1 : -1;
    k.bev(q.w - g, q.h, P, m, q.x - side * g / 2, q.y, z); k.box(g, q.h, 4, groove, q.x + side * (q.w - g) / 2, q.y, zg);
    return;
  }
  const above = f.t === 'drawer' || (f.t === 'door' && it.z <= 1000);
  k.bev(q.w, q.h - g, P, m, q.x, q.y + (above ? 0 : g), z); k.box(q.w, g, 4, groove, q.x, above ? q.y + q.h - g : q.y, zg);
}

/* ---------- rel baju dan rak terbuka ---------- */
const CLOTHES = ['sage', 'navy', 'krim', 'terakota', 'kelabu', 'putih'];
function rail({ k, d }, f, x) {
  k.box(f.w, 25, 14, METAL(), x, f.y, -10);
  const n = Math.floor((f.w - 120) / 75), long = Math.min(900, f.y - 60);
  reseed(31 + f.bay);
  for (let i = 0; i < n; i++) {
    const h = Math.min(long, 620 + rand() * 260), at = x - f.w / 2 + 70 + i * 75;
    k.box(4, 70, 4, METAL(), at, f.y - 60, -10); k.soft(34, h, Math.min(430, d - 120), 16, fabric(pick(CLOTHES)), at, Math.max(f.y - 60 - h, 20), -10);
  }
}
function openBay({ k, it, m, w, d, y1, zf }, f, x) { // tepi panel diteruskan ke depan supaya tiada takuk di sebelah pintu
  const z = zf - P / 2, side = s => k.box(P / 2, f.h, P, m, x + s * (f.w / 2 - P / 4), f.y, z);
  if (f.x > 1) side(-1);
  if (f.x + f.w < w - 1) side(1);
  if (f.y + f.h > y1 - 2) k.box(f.w - P, P, P, m, x, y1 - P, z);
  k.box(f.w - P, P, P, m, x, f.y, z);
  if (it.bays[f.bay].k !== 'gantung') decorate(k, f, x, it.bays[f.bay].n, d);
}
function decorate(k, f, x, shelves, d) {
  const pitch = f.h / (shelves + 1), room = pitch - 50;
  reseed(21 + f.bay * 7 + Math.round(f.w));
  if (room < 90) return;
  for (let i = 0; i <= shelves; i++) {
    const y = f.y + pitch * i + (i ? 9 : 19);
    (i + f.bay) % 3 === 2 ? ornaments(k, f, x, y, i, room) : bookRow(k, f, x, y, room, d);
  }
}
function dishes(k, f, x, shelves) { // timbunan pinggan dan mangkuk di belakang kaca
  const pitch = f.h / (shelves + 1), r = Math.min(95, f.w * .2), china = paint('#f1eee8', .25);
  for (let i = 0; i <= shelves; i++) {
    const y = f.y + pitch * i + (i ? 9 : 19), n = Math.min(6, Math.floor((pitch - 60) / 14));
    for (let j = 0; j < n; j++) k.cyl(r * .6, r, 10, china, x - f.w * .2, y + j * 12, -10);
    for (let j = 0; j < Math.min(3, n); j++) k.cyl(r * .35, r * .62, 34, paint(BOOKS[(i + f.bay) % 6], .5), x + f.w * .22, y + j * 20, -10);
  }
}
function ornaments(k, f, x, y, i, room) {
  if (f.w > 220) vase(k, x + f.w * .18, y, -10, Math.min(1, room / 185), room > 420);
  if (f.w <= 420) return;
  k.bev(190, 26, 140, paint(BOOKS[i % 6], .8), x - f.w * .2, y, -10);
  k.bev(165, 22, 125, paint(BOOKS[(i + 2) % 6], .8), x - f.w * .2 + 5, y + 26, -10);
}
function bookRow(k, f, x, y, room, d) {
  const end = x + f.w / 2 - 100, count = 4 + rand() * 6;
  let at = x - f.w / 2 + 50;
  for (let j = 0; j < count && at < end; j++) {
    const b = 22 + rand() * 26, h = Math.min(room, 170 + rand() * 90);
    k.box(b, h, Math.min(170, d * .55), paint(pick(BOOKS), .8), at + b / 2, y, -10);
    at += b + 1;
  }
}
