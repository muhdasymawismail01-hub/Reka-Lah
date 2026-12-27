// Kabinet. Pembahagian petak datang daripada cabinetParts() sahaja, sama seperti lukisan tukang.
import { cabinetParts, PANEL as P } from '../model.js';
import { styleOf } from '../styles.js';
import { finish, paint, pick, rand, reseed, STONE } from './materials.js';
import { brassKnob, handle, PAIR, vase } from './shapes.js';

const GAP = 3; // celah antara muka
const TALL = 1300; // pintu lebih tinggi daripada ini: pemegang di paras tangan
const BOOKS = ['#b5654a', '#93a08a', '#2c3b57', '#d8cbb6', '#7c6a58', '#c9a35a'];

export function cabinet(k, it) {
  const { w, d } = it, m = finish(it.color), dark = finish(it.color, .82), { bays, fronts, y0, y1 } = cabinetParts(it);
  carcass(k, it, m, dark, bays, y0, y1);
  const c = { k, it, m, w, d, y0, y1, zf: d / 2 }, front = [flat, shaker, handleless][styleOf(it)];
  for (const f of fronts) {
    const x = -w / 2 + f.x + f.w / 2;
    if (f.t === 'shelf') { if (!f.hidden) k.box(f.w, f.h, d - 40, m, x, f.y, -10); }
    else if (f.t === 'open') openBay(c, f, x);
    else front(c, f, { x, w: f.w - GAP, h: f.h - GAP, y: f.y + GAP / 2 });
  }
}
function carcass(k, { w, d, top }, m, dark, bays, y0, y1) {
  const H = y1 - y0;
  if (y0) k.box(w - 4, y0, d - 50, paint('#2a2a2c', .7), 0, 0, -25);
  k.box(w, P, d - P, dark, 0, y0, -P / 2); k.box(w, P, d - P, m, 0, y1 - P, -P / 2);
  k.box(w - 2, H, 8, dark, 0, y0, -d / 2 + 4);
  for (const s of PAIR) k.box(P, H, d, m, s * (w - P) / 2, y0, 0);
  bays.slice(1).forEach(b => k.box(P, H - 2 * P, d - P - 2, dark, -w / 2 + b.x, y0 + P, -P / 2 - 1));
  if (top) k.bev(w, top, d + 15, STONE(), 0, y1, 7, 4);
}

/* ---------- muka pintu dan laci: q = kotak muka selepas celah ---------- */
const atHand = (f, y0, dy) => f.y + dy - y0;
function flat({ k, it, m, w, zf, y0 }, f, q) {
  k.bev(q.w, q.h, P, m, q.x, q.y, zf - P / 2 + 1);
  if (f.t === 'drawer') { handle(k, false, Math.min(160, f.w * .4), q.x, f.y + f.h * .75, zf); return; }
  const x = -w / 2 + (f.hinge === 'l' ? f.x + f.w - 40 : f.x + 40), len = Math.min(180, f.h * .3);
  const y = f.h > TALL ? atHand(f, y0, 950) : it.z > 1000 ? f.y + 40 : f.y + f.h - 40 - len;
  handle(k, true, len, x, y, zf);
}
function shaker({ k, it, m, w, zf, y0 }, f, q) { // bingkai timbul dengan panel dalam yang rendah
  const r = Math.min(62, q.w * .2, q.h * .24), t = 9, z = zf + 1 - t / 2;
  k.box(q.w - 2, q.h - 2, P - t, m, q.x, q.y + 1, zf + 1 - t - (P - t) / 2);
  for (const s of PAIR) {
    k.bev(r, q.h, t, m, q.x + s * (q.w - r) / 2, q.y, z, 1.5);
    k.bev(q.w - 2 * r, r, t, m, q.x, s < 0 ? q.y : q.y + q.h - r, z, 1.5);
  }
  if (f.t === 'drawer') { brassKnob(k, 7, 14, 24, q.x, f.y + f.h / 2, zf + 13); return; }
  const x = -w / 2 + (f.hinge === 'l' ? f.x + f.w - r / 2 - 2 : f.x + r / 2 + 2);
  const y = f.h > TALL ? atHand(f, y0, 1000) : it.z > 1000 ? f.y + 90 : f.y + f.h - 90;
  brassKnob(k, 7, 14, 24, x, y, zf + 13);
}
function handleless({ k, it, m, zf }, f, q) { // alur gelap di tepi yang dibuka, saiz muka kekal
  const g = Math.min(24, Math.min(q.w, q.h) * .2), groove = paint('#1f1d1c', .8), z = zf - P / 2 + 1, zg = zf - P + 3;
  if (f.t === 'door' && f.h > TALL) {
    const side = f.hinge === 'l' ? 1 : -1;
    k.bev(q.w - g, q.h, P, m, q.x - side * g / 2, q.y, z); k.box(g, q.h, 4, groove, q.x + side * (q.w - g) / 2, q.y, zg);
    return;
  }
  const above = f.t === 'drawer' || it.z <= 1000;
  k.bev(q.w, q.h - g, P, m, q.x, q.y + (above ? 0 : g), z); k.box(q.w, g, 4, groove, q.x, above ? q.y + q.h - g : q.y, zg);
}

/* ---------- rak terbuka ---------- */
function openBay({ k, it, m, w, d, y1, zf }, f, x) { // tepi panel diteruskan ke depan supaya tiada takuk di sebelah pintu
  const z = zf - P / 2, side = s => k.box(P / 2, f.h, P, m, x + s * (f.w / 2 - P / 4), f.y, z);
  if (f.x > 1) side(-1);
  if (f.x + f.w < w - 1) side(1);
  if (f.y + f.h > y1 - 2) k.box(f.w - P, P, P, m, x, y1 - P, z);
  k.box(f.w - P, P, P, m, x, f.y, z);
  decorate(k, f, x, it.bays[f.bay].n, d);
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
