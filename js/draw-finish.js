// Kemasan dinding untuk tukang: sambungan jubin, jalur panel, petak wainscoting, nota dan jadual kemasan.
// Kiraan jubin datang dari surfaces.js; fail ini hanya melukis dan menulisnya.
import {
  rooms,
  openingsOnFace,
  wallById,
  ceilingOf,
  wallTiles,
  floorTiles,
  faceSkin,
  skinTop,
  slatSpan,
  panelSpan,
  SKINS,
  matOf,
  BASE,
  RAIL,
  MARGIN,
  STARTS,
  GROUT,
  CEILINGS,
} from './model.js';
import { finishOf, floorOf, nameOf } from './catalog.js';
import { t as tr, addEN } from './i18n.js';
import { INK, tableSheets } from './draw-kit.js';

export const JOINT = '#9a9ea8', // garis jubin: lebih pudar daripada barang dan ukuran
  LOW = '#e4e7ec'; // siling yang turun
addEN({
  'Jadual kemasan': 'Finish schedule',
  'Siling kapur +{0}': 'Plaster ceiling +{0}',
  Bilik: 'Room',
  Bahagian: 'Part',
  Kemasan: 'Finish',
  'Luas (m²)': 'Area (m²)',
  'Jubin penuh': 'Full tiles',
  'Jubin potong': 'Cut tiles',
  'Jubin perlu dipesan': 'Tiles to order',
  Lantai: 'Floor',
  Siling: 'Ceiling',
  'Dinding {0}': 'Wall {0}',
  'Dinding {0}, atas kemasan': 'Wall {0}, above finish',
  '{0} jalur × {1} mm, celah {2} mm': '{0} slats × {1} mm, {2} mm gaps',
  '{0} petak × {1} mm': '{0} panels × {1} mm',
  'di atasnya {0}': '{0} above it',
  'tinggi {0} mm': 'height {0} mm',
  'sampai siling': 'up to ceiling',
  'Kemasan: {0}': 'Finish: {0}',
  'hujung kiri {0}, hujung kanan {1}, baris atas {2} mm': 'left end {0}, right end {1}, top row {2} mm',
  'siling kapur pada aras {0} mm': 'plaster ceiling at {0} mm',
  '1 garis = {0} jalur atau jubin': '1 line = {0} slats or tiles',
  'aras {0} mm': 'height {0} mm',
  'Luas dinding ialah luas bersih sampai siling, tanpa pintu dan tingkap. Bilangan pesanan jubin termasuk 10% lebih untuk pecah dan potongan.':
    'Wall areas are net areas up to the ceiling, without doors and windows. Tile order quantities include 10% extra for breakage and cuts.',
});
const m2 = v => (v / 1e6).toFixed(2),
  width = ([a, b]) => Math.round(b - a),
  colour = c => nameOf(finishOf(c).name);
export const gridNote = every => (every > 1 ? ' · ' + tr('1 garis = {0} jalur atau jubin', every) : '');
export const startName = id => tr(STARTS.find(s => s.id === id).name);

/* ---------- garis ---------- */
// Kedudukan sambungan antara jubin (tengah grout). Garis yang terlalu rapat pada kertas dijarangkan: 1 garis = every jubin.
export function joints(spans, s) {
  const at = spans.slice(1).map((q, i) => (q[0] + spans[i][1]) / 2),
    gap = at.length > 1 ? (at.at(-1) - at[0]) / (at.length - 1) / s : 9,
    every = Math.ceil(0.9 / gap);
  return { at: at.filter((_, i) => i % every === 0), every };
}
const PARTS = { panel: slatSpan, wainscot: panelSpan };
export const wallFinish = (p, f) => {
  const skin = faceSkin(p, f),
    low = ceilingOf(p, f.room).low;
  return { skin, tiles: wallTiles(p, f), parts: skin && PARTS[skin.k]?.(f.len, skin.w), top: skin ? skinTop(skin, low) : 0, low };
};
// Kemasan di belakang bukaan dan barang; kedua-duanya dilukis kemudian di atasnya.
// Pulangkan bilangan jalur atau jubin bagi setiap garis.
export function drawSkin(P, C, { skin, tiles, parts, top, low }) {
  if (!skin) return 1;
  const { x, y, s, len } = C,
    level = v => P.line(x(0), y(v), x(len), y(v), 0.1, JOINT),
    up = joints(tiles?.xs || parts || [], s),
    across = joints(tiles?.ys || [], s);
  if (skin.k === 'wainscot') drawPanels(P, C, parts, top, level);
  else {
    for (const u of up.at) P.line(x(u), y(0), x(u), y(top), 0.1, JOINT);
    across.at.forEach(level);
  }
  if (top < low) P.line(x(0), y(top), x(len), y(top), 0.35, INK);
  return skin.k === 'wainscot' ? 1 : Math.max(up.every, across.every);
}
// Papan bawah, palang atas dan bingkai dalam setiap petak yang cukup besar.
function drawPanels(P, { x, y, s }, parts, top, level) {
  const h = top - RAIL - BASE - 2 * MARGIN;
  [BASE, top - RAIL].filter(v => v > 0 && v < top).forEach(level);
  for (const [a, b] of parts) {
    const w = b - a - 2 * MARGIN;
    if (Math.min(w, h) > 100) P.rect(x(a + MARGIN), y(top - RAIL - MARGIN), w / s, h / s, 0.12, JOINT);
  }
}

/* ---------- teks ---------- */
const tenth = v => Math.round(v * 10) / 10;
function skinText({ skin, parts }) {
  const size = {
    panel: () => tr('{0} jalur × {1} mm, celah {2} mm', parts.length, skin.w, parts[1] ? tenth(parts[1][0] - parts[0][1]) : 0),
    wainscot: () => tr('{0} petak × {1} mm', parts.length, tenth(parts[0][1])),
    kertas: () => matOf(skin.color) && `${matOf(skin.color).w} × ${matOf(skin.color).t} mm`,
  }[skin.k];
  return [tr(SKINS[skin.k].name), colour(skin.color), size ? size() : `${skin.w} × ${skin.t} mm`].filter(Boolean).join(' · ');
}
const paintOf = (p, f) => nameOf('Cat ' + (wallById(p, f.walls[0]).color || p.wallColor));
const heightText = ({ top, low }) => (top < low ? tr('tinggi {0} mm', top) : tr('sampai siling'));
// Satu baris di bawah tajuk pandangan dinding.
export function finishNote(p, f, fin) {
  const { skin, tiles, low } = fin,
    L = skin ? [skinText(fin), heightText(fin)] : [paintOf(p, f)];
  if (tiles) {
    const ends = [tiles.xs[0], tiles.xs.at(-1), tiles.ys.at(-1)].map(width);
    L.push(startName(skin.start), `grout ${GROUT} mm`, tr('hujung kiri {0}, hujung kanan {1}, baris atas {2} mm', ...ends));
  }
  if (skin && fin.top < low) L.push(tr('di atasnya {0}', paintOf(p, f)));
  if (low < p.height) L.push(tr('siling kapur pada aras {0} mm', low));
  return tr('Kemasan: {0}', L.join(' · '));
}

/* ---------- jadual ---------- */
// Luas muka antara tinggi z0 dan z1, tanpa bukaan.
function netArea(p, f, z0, z1) {
  const holes = openingsOnFace(p, f).map(({ o }) => o.w * Math.max(0, Math.min(z1, o.sill + o.h) - Math.max(z0, o.sill)));
  return Math.max(0, f.len * (z1 - z0) - holes.reduce((a, b) => a + b, 0));
}
const count = g => (g ? [g.full, g.cut, g.order] : ['–', '–', '–']);
function wallRows(p, f) {
  const fin = wallFinish(p, f),
    { skin, tiles, top, low } = fin,
    name = tr('Dinding {0}', f.label);
  if (!skin) return [[name, paintOf(p, f), m2(netArea(p, f, 0, low)), ...count()]];
  const first = [name, `${skinText(fin)} · ${heightText(fin)}`, m2(netArea(p, f, 0, top)), ...count(tiles)];
  return top < low ? [first, [tr('Dinding {0}, atas kemasan', f.label), paintOf(p, f), m2(netArea(p, f, top, low)), ...count()]] : [first];
}
export const floorName = r => nameOf(floorOf(r.floor).name);
function roomRows(p, r) {
  const g = floorTiles(r),
    c = ceilingOf(p, r),
    floor = g ? `${floorName(r)} · ${g.tile.w} × ${g.tile.t} mm · ${startName(g.tile.start)}` : floorName(r),
    levels = [c.low, c.hole && p.height].filter(Boolean).join(' / ');
  const rows = [
    [tr('Lantai'), floor, m2(r.area), ...count(g)],
    [tr('Siling'), `${ceilingName(c)} · ${tr('aras {0} mm', levels)}`, m2(r.area), ...count()],
    ...r.faces.flatMap(f => wallRows(p, f)),
  ];
  return rows.map((q, i) => [i ? '' : nameOf(r.name), ...q]);
}
export const ceilingName = c => tr(CEILINGS.find(q => q.id === c.k).name);
// Hanya jika ada sesuatu selain cat dan siling asal projek.
export function finishSheets(p) {
  const R = rooms(p),
    any = R.some(r => floorTiles(r) || r.ceil || r.faces.some(f => faceSkin(p, f) || wallById(p, f.walls[0]).color));
  if (!any) return [];
  const col = [
    ['Bilik', 60],
    ['Bahagian', 62],
    ['Kemasan', 150],
    ['Luas (m²)', 26],
    ['Jubin penuh', 28],
    ['Jubin potong', 30],
    ['Jubin perlu dipesan', 40],
  ];
  const note = tr(
    'Luas dinding ialah luas bersih sampai siling, tanpa pintu dan tingkap. Bilangan pesanan jubin termasuk 10% lebih untuk pecah dan potongan.',
  );
  return tableSheets(tr('Jadual kemasan'), [{ note, col: col.map(([t, w]) => [tr(t), w]), data: R.flatMap(r => roomRows(p, r)) }]);
}
