// Kemasan permukaan: dinding (jubin, panel, wainscoting), susunan jubin lantai, dan siling kapur. Tiada DOM atau three.js.
// Data:  wall.skin = { 1: skin, '-1': skin }   sisi 1 = arah [-d[1], d[0]] dari dinding a→b (sama seperti `side` dalam wiring)
//        skin = { k, color, h, w, t, start }    k: SKINS; color: id FINISHES atau #hex; h = tinggi dari lantai, 0 = sampai siling
//                                               w × t = saiz jubin, atau w = lebar jalur panel / petak wainscoting
//        p.rooms[].tile = { w, t, start }       susunan jubin lantai;  p.rooms[].ceil = { k, drop, band, cove }  siling
import { sub, dot, cross, along, area, inside, clamp } from './geometry.js';
import { wallDir, wallById, openingsOnFace } from './walls.js';
import { rooms } from './rooms.js';
import { matOf } from './mats.js';
import { addEN } from './i18n.js';

export const GROUT = 3; // mm
export const SKINS = {
  jubin: { name: 'Jubin', tiled: true, color: 'putih', h: 0, w: 300, t: 600 },
  marmar: { name: 'Jubin marmar', tiled: true, color: 'putih', h: 0, w: 600, t: 1200 },
  panel: { name: 'Panel kayu berjalur', color: 'oak', h: 0, w: 40, t: 0 },
  kertas: { name: 'Wallpaper', color: 'krim', h: 0, w: 530, t: 0 },
  wainscot: { name: 'Wainscoting', color: 'putih', h: 1000, w: 600, t: 0 },
};
export const STARTS = [{ id: 'tengah', name: 'Dari tengah' }, { id: 'kiri', name: 'Dari penjuru' }];
export const CEILINGS = [{ id: 'rata', name: 'Siling biasa' }, { id: 'turun', name: 'Siling kapur rata' }, { id: 'kotak', name: 'Siling kapur keliling' }];
const TILE = { w: 600, t: 600, start: 'tengah' }, CEIL = { k: 'rata', drop: 150, band: 500, cove: true };
export const isTiledFloor = id => ['jubinputih', 'jubinkelabu', 'marmar'].includes(id) || matOf(id)?.k === 'jubin';

/* ---------- baca fail ---------- */
const num = (v, d, lo, hi) => Number.isFinite(+v) && v !== null && v !== '' ? Math.round(clamp(+v, lo, hi)) : d;
const startOf = v => v === 'kiri' ? 'kiri' : 'tengah';
// colour(v) memulangkan id kemasan yang sah bagi v, atau undefined.
export function readSkin(s, colour = v => v) {
  if (!s || typeof s !== 'object' || !Object.hasOwn(SKINS, s.k)) return null;
  const d = SKINS[s.k], color = /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : colour(s.color) || d.color;
  return { k: s.k, color, h: num(s.h, d.h, 0, 6000), w: num(s.w, d.w, 20, 3000), t: num(s.t, d.t, d.tiled ? 20 : 0, 3000), start: startOf(s.start) };
}
export function readSkins(o, colour) {
  const out = {};
  for (const side of ['1', '-1']) { const s = readSkin(o?.[side], colour); if (s) out[side] = s; }
  return Object.keys(out).length ? out : null;
}
export const readTile = o => o && typeof o === 'object' ? { w: num(o.w, TILE.w, 50, 3000), t: num(o.t, TILE.t, 50, 3000), start: startOf(o.start) } : null;
export const readCeil = o => o && typeof o === 'object' && CEILINGS.some(c => c.id === o.k)
  ? { k: o.k, drop: num(o.drop, CEIL.drop, 50, 1000), band: num(o.band, CEIL.band, 150, 3000), cove: o.cove !== false } : null;

/* ---------- kemasan dinding ---------- */
export function sideOf(w, f) { const d = wallDir(w); return dot([-d[1], d[0]], f.n) > 0 ? 1 : -1; }
export const skinOf = (w, side) => w.skin?.[side] || null;
export const skinTop = (skin, H) => skin.h ? Math.min(skin.h, H) : H;
// Tetapkan (atau buang, skin = null) kemasan pada seluruh muka f.
export function setSkin(p, f, skin) {
  for (const id of f.walls) {
    const w = wallById(p, id), all = { ...w.skin };
    if (skin) all[sideOf(w, f)] = { ...skin }; else delete all[sideOf(w, f)];
    if (Object.keys(all).length) w.skin = all; else delete w.skin;
  }
}
export const faceSkin = (p, f) => { const w = wallById(p, f.walls[0]); return skinOf(w, sideOf(w, f)); };

/* ---------- jubin ---------- */
// Potongan sepanjang L: [[mula, tamat], …], tidak termasuk ruang grout. 'tengah' = dua hujung sama lebar dan tidak terlalu nipis.
export function tileSpan(L, size, start = 'tengah') {
  const step = size + GROUT;
  let at = 0;
  if (start === 'tengah') { // sambungan di tengah, atau jubin di tengah: pilih yang memberi hujung lebih lebar
    const first = mid => { const k = ((L / 2 + mid) % step + step) % step; return k < .01 ? 0 : k - step + size > .5 ? k - step : k; };
    const seen = q => q <= 0 ? q + size : size;
    at = [first(GROUT / 2), first(-size / 2)].reduce((m, q) => seen(q) > seen(m) ? q : m);
  }
  const out = [];
  for (; at < L - .5; at += step) { const a = Math.max(0, at), b = Math.min(L, at + size); if (b - a > .5) out.push([a, b]); }
  return out;
}
// Panel berjalur: jalur penuh di kedua-dua hujung, celah diselaraskan. Wainscoting: petak sama lebar. Kedua-duanya [[mula, tamat], …].
export const SLIT = 12, BASE = 90, RAIL = 45, MARGIN = 65; // celah jalur; papan bawah, palang atas, jarak bingkai dari tepi petak
export function slatSpan(L, w) {
  const n = Math.max(1, Math.round((L + SLIT) / (w + SLIT))), step = n > 1 ? (L - w) / (n - 1) : 0;
  return Array.from({ length: n }, (_, i) => [i * step, i * step + w]);
}
export function panelSpan(L, w) {
  const n = Math.max(1, Math.round(L / w));
  return Array.from({ length: n }, (_, i) => [i * L / n, (i + 1) * L / n]);
}
const slack = (w, t) => 2 * GROUT * (w + t); // kurang beberapa mm diserap oleh grout, bukan potongan
const boxArea = ([a, b], [c, d]) => (b - a) * (d - c);
const shared = ([a, b], [c, d]) => Math.max(0, Math.min(b, d) - Math.max(a, c));
const order = n => Math.ceil(n * 1.1); // 10% lebih untuk pecah dan potongan
// Jubin pada muka f: { skin, top, xs, ys, full, cut, order } atau null. xs dari kiri, ys dari lantai.
export function wallTiles(p, f) {
  const skin = faceSkin(p, f); if (!skin || !SKINS[skin.k].tiled) return null;
  const top = skinTop(skin, ceilingOf(p, f.room).low), xs = tileSpan(f.len, skin.w, skin.start), ys = tileSpan(top, skin.t, 'kiri');
  const holes = openingsOnFace(p, f).map(({ o, s }) => [[s - o.w / 2, s + o.w / 2], [o.sill, o.sill + o.h]]), whole = skin.w * skin.t;
  let full = 0, cut = 0;
  for (const x of xs) for (const y of ys) {
    const left = boxArea(x, y) - holes.reduce((n, [hx, hy]) => n + shared(x, hx) * shared(y, hy), 0);
    if (left < 100) continue;
    if (left > whole - slack(skin.w, skin.t)) full++; else cut++;
  }
  return { skin, top, xs, ys, full, cut, order: order(full + cut) };
}
// Luas poligon di dalam segi empat (Sutherland–Hodgman), dalam paksi [u, v].
function clipArea(P, [u0, u1], [v0, v1]) {
  for (const [i, k, sign] of [[0, u0, 1], [0, u1, -1], [1, v0, 1], [1, v1, -1]]) {
    const out = [], on = q => (q[i] - k) * sign;
    P.forEach((a, j) => {
      const b = P[(j + 1) % P.length], m = on(a), n = on(b);
      if (m >= 0) out.push(a);
      if (m * n < 0) out.push(along(a, sub(b, a), m / (m - n)));
    });
    P = out;
    if (!P.length) return 0;
  }
  return Math.abs(area(P));
}
// Jubin lantai bilik r: { tile, o, u, v, xs, ys, full, cut, order } atau null.
// Titik dunia bagi (x, y) dalam grid = o + u·x + v·y. Grid selari dengan dinding pertama bilik.
export function floorTiles(r) {
  if (!isTiledFloor(r.floor)) return null;
  const m = matOf(r.floor), tile = { ...TILE, ...(m && { w: m.w, t: m.t }), ...r.tile }, u = r.faces[0].d, v = [-u[1], u[0]], P = r.inner.map(q => [dot(q, u), dot(q, v)]);
  const U = P.map(q => q[0]), V = P.map(q => q[1]), u0 = Math.min(...U), v0 = Math.min(...V);
  const xs = tileSpan(Math.max(...U) - u0, tile.w, tile.start), ys = tileSpan(Math.max(...V) - v0, tile.t, tile.start);
  const Q = P.map(([a, b]) => [a - u0, b - v0]), whole = tile.w * tile.t;
  let full = 0, cut = 0;
  for (const x of xs) for (const y of ys) {
    const a = clipArea(Q, x, y);
    if (a > whole - slack(tile.w, tile.t)) full++; else if (a > 100) cut++;
  }
  return { tile, o: along(along([0, 0], u, u0), v, v0), u, v, xs, ys, full, cut, order: order(full + cut) };
}

/* ---------- siling ---------- */
// Poligon dalam yang dianjak `by` ke dalam; null kalau bilik terlalu sempit.
function inset(r, by) {
  const E = r.edges, out = E.map((e, i) => {
    const g = E[(i + E.length - 1) % E.length], a = along(g.p, g.n, by), b = along(e.p, e.n, by), k = cross(g.d, e.d);
    return Math.abs(k) < 1e-6 ? b : along(a, g.d, cross(sub(b, a), e.d) / k);
  });
  const kept = out.every((q, i) => inside(q, r.inner) && dot(sub(out[(i + 1) % out.length], q), E[i].d) > 200);
  return kept ? out : null;
}
// Siling sebenar bilik r: { k, drop, band, cove, low, hole }. low = tinggi bahagian turun; hole = kawasan tengah yang kekal tinggi.
export function ceilingOf(p, r) {
  const c = { ...CEIL, ...r.ceil }, drop = Math.min(c.drop, p.height - 1800);
  if (c.k === 'rata') return { ...c, drop: 0, cove: false, low: p.height, hole: null };
  const hole = c.k === 'kotak' ? inset(r, c.band) : null;
  return { ...c, k: hole ? 'kotak' : 'turun', cove: !!hole && c.cove, drop, low: p.height - drop, hole };
}
export function ceilingAt(p, q) {
  const r = rooms(p).find(k => inside(q, k.poly)); if (!r) return p.height;
  const c = ceilingOf(p, r);
  return c.hole && inside(q, c.hole) ? p.height : c.low;
}

addEN({
  'Jubin': 'Tiles', 'Jubin marmar': 'Marble tiles', 'Panel kayu berjalur': 'Slatted wood panel', 'Wainscoting': 'Wainscoting',
  'Wallpaper': 'Wallpaper', 'Dari tengah': 'From the centre', 'Dari penjuru': 'From the corner',
  'Siling biasa': 'Plain ceiling', 'Siling kapur rata': 'Flat plaster ceiling', 'Siling kapur keliling': 'Plaster border ceiling',
});
