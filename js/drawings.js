// Set lukisan tukang. Setiap helaian { title, scale, o } ialah senarai primitif dalam mm kertas (A3 landskap).
// Senarai yang sama dilukis ke skrin (toSVG) dan ke PDF (toPDF), jadi kedua-duanya sentiasa sama.
import { wallGaps } from './model.js';
import { finishOf, nameOf } from './catalog.js';
import { STYLES, styleOf } from './styles.js';
import { t as tr, addEN } from './i18n.js';
import { PW, PH, MX, TB, SOFT, wrap, pen, tableSheets } from './draw-kit.js';
import { planSheet } from './draw-plan.js';
import { wallSheets } from './draw-wall.js';
import { ceilingSheets } from './draw-ceiling.js';
import { tileSheets } from './draw-tile.js';
import { finishSheets } from './draw-finish.js';
import { cabinetSheets } from './draw-cabinet.js';
import { wiringSheets } from './wiring-sheets.js';
import { pipeSheets } from './pipe-sheets.js';
import { clashSheets } from './clash-sheets.js';
import { shotSheets } from './shot-sheets.js';

const FOOTER =
  'Semua ukuran dalam mm. Skala betul hanya jika dicetak pada A3, 100%. Sahkan ukuran di tapak sebelum memotong. Jangan ukur terus dari kertas.';
addEN({
  Projek: 'Project',
  Client: 'Client',
  'Tajuk lukisan': 'Drawing title',
  'Skala (A3)': 'Scale (A3)',
  Tarikh: 'Date',
  Helaian: 'Sheet',
  'Projek baru': 'New project',
  [FOOTER]:
    'All dimensions in mm. Scale is correct only when printed on A3 at 100%. Verify all dimensions on site before cutting. Do not scale from this drawing.',
  'Senarai barang': 'Item schedule',
  'No.': 'No.',
  Barang: 'Item',
  'L × T × D (mm)': 'W × H × D (mm)',
  'Dari lantai': 'Above floor',
  Kemasan: 'Finish',
  Nota: 'Notes',
  'Kedudukan (jarak ke dinding, mm)': 'Position (distance to wall, mm)',
  'masuk dinding {0}': '{0} into wall',
  'Di luar bilik': 'Outside room',
  'pusing {0}°': 'rotated {0}°',
});

/* ---------- senarai barang ---------- */
// Dua jarak yang berserenjang, supaya kedudukan barang boleh ditanda di lantai.
export function fixPoint(p, it) {
  const [a, ...g] = wallGaps(p, it).sort((a, b) => a.gap - b.gap);
  if (!a) return [];
  const b = g.find(q => Math.abs(q.f.d[0] * a.f.d[0] + q.f.d[1] * a.f.d[1]) < 0.7);
  return b ? [a, b] : [a];
}
function placeText(p, it) {
  const gap = v => (v < -3 ? tr('masuk dinding {0}', -v) : Math.max(0, v)),
    turn = Math.round((((it.rot % 360) + 360) % 360) * 10) / 10;
  const place =
    fixPoint(p, it)
      .map(q => `${q.f.label}: ${gap(q.gap)}`)
      .join(' · ') || tr('Di luar bilik');
  return turn % 90 ? `${place} · ${tr('pusing {0}°', turn)}` : place;
}
const itemText = it => nameOf(it.name) + (STYLES[it.type]?.length > 1 ? ' · ' + tr(STYLES[it.type][styleOf(it)]) : '');
function scheduleSheets(p) {
  const col = [
    ['No.', 12],
    ['Barang', 72],
    ['L × T × D (mm)', 42],
    ['Dari lantai', 22],
    ['Kemasan', 36],
    ['Kedudukan (jarak ke dinding, mm)', 62],
    ['Nota', 150],
  ];
  const row = (it, i) => [
    i + 1,
    itemText(it),
    `${it.w} × ${it.h} × ${it.d}`,
    it.z || '–',
    nameOf(finishOf(it.color).name),
    placeText(p, it),
    it.note,
  ];
  return tableSheets(tr('Senarai barang'), [{ col: col.map(([t, w]) => [tr(t), w]), data: p.items.map(row) }]);
}

/* ---------- set helaian ---------- */
function titleBlock(p, date, sheet, no) {
  const P = pen(),
    y = PH - MX - TB + 4;
  const cell = (x, label, t, w, b) => {
    // teks panjang dikecilkan dan dipecahkan, tidak dipotong
    let size = 3.8,
      L;
    do L = wrap(t, size, w, b);
    while (L.length * size * 1.12 > 9.8 && (size -= 0.2) > 1.4);
    P.text(x, y + 4.4, label, 2.4, { c: SOFT });
    L.forEach((t, i) => P.text(x, y + 4.4 + (L.length > 1 ? 1 : 2.6) + size * (1 + i * 1.12), t, size, { b }));
  };
  P.rect(MX - 4, MX - 4, PW - 2 * MX + 8, PH - 2 * MX + 8, 0.5);
  P.line(MX - 4, y, PW - MX + 4, y, 0.5);
  cell(MX, tr('Projek'), nameOf(p.name), 100, 1);
  cell(118, tr('Client'), nameOf(p.client || '') || '–', 60);
  cell(182, tr('Tajuk lukisan'), sheet.title, 84, 1);
  cell(270, tr('Skala (A3)'), sheet.scale, 32);
  cell(305, tr('Tarikh'), date || '–', 60);
  cell(PW - 32, tr('Helaian'), no, 26, 1);
  P.text(MX, y + 19.4, tr(FOOTER), 2.5, { c: SOFT });
  return P.all();
}
// Semua helaian dalam bahasa semasa, termasuk wiring jika projek ada titik elektrik. extra = helaian tambahan pemanggil.
export function sheets(p, date = '', extra = []) {
  const plan = p.walls.length ? [planSheet(p)] : [],
    list = p.items.length ? scheduleSheets(p) : [];
  const surfaces = [...ceilingSheets(p), ...tileSheets(p), ...finishSheets(p)]; // hanya jika projek ada kemasan atau siling
  const out = [...plan, ...wallSheets(p), ...surfaces, ...cabinetSheets(p), ...list, ...wiringSheets(p), ...pipeSheets(p), ...clashSheets(p), ...shotSheets(p), ...extra];
  out.forEach((q, i) => q.o.push(...titleBlock(p, date, q, `${i + 1} / ${out.length}`)));
  return out;
}

/* ---------- keluaran ---------- */
const esc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`),
  f2 = n => +n.toFixed(2);
function svgShape(q) {
  if (q.k === 'text') {
    const look = `font-size="${q.size}" fill="${q.c}" text-anchor="${q.a}"${q.b ? ' font-weight="700"' : ''}`,
      x = f2(q.x),
      y = f2(q.y);
    const turn = q.r ? ` transform="rotate(${f2(q.r)} ${x} ${y})"` : '';
    return `<text x="${x}" y="${y}" font-family="Helvetica,Arial,sans-serif" ${look}${turn}>${esc(q.s)}</text>`;
  }
  const dash = q.dash ? ` stroke-dasharray="${q.dash}"` : '',
    st = `stroke="${q.w ? q.c : 'none'}" stroke-width="${q.w}" fill="${q.fill || 'none'}"${dash}`;
  if (q.k === 'image') return `<image x="${f2(q.x)}" y="${f2(q.y)}" width="${f2(q.w)}" height="${f2(q.h)}" href="${esc(q.src)}"/>`;
  if (q.k === 'line') return `<line x1="${f2(q.x1)}" y1="${f2(q.y1)}" x2="${f2(q.x2)}" y2="${f2(q.y2)}" ${st}/>`;
  if (q.k === 'poly') return `<polygon points="${q.pts.map(a => a.map(f2)).join(' ')}" ${st}/>`;
  return `<circle cx="${f2(q.x)}" cy="${f2(q.y)}" r="${f2(q.r)}" ${st}/>`;
}
export function toSVG(sh) {
  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PW} ${PH}" role="img" aria-label="${esc(sh.title)}">`;
  return `${open}<rect width="${PW}" height="${PH}" fill="#fff"/>${sh.o.map(svgShape).join('')}</svg>`;
}

// Fon asas PDF hanya ada huruf Latin; aksara lain ditukar supaya tak jadi simbol rosak.
const LATIN = [
  [/[–—−]/g, '-'],
  [/[‘’]/g, "'"],
  [/[“”]/g, '"'],
  [/…/g, '...'],
  [/•/g, '·'],
  [/[^\x20-\xff]/g, '?'],
];
const latin = s => LATIN.reduce((q, [from, to]) => q.replace(from, to), s);
function pdfText(d, q) {
  d.setFont('helvetica', q.b ? 'bold' : 'normal');
  d.setFontSize((q.size * 72) / 25.4);
  d.setTextColor(q.c);
  const t = latin(q.s),
    w = q.a === 'start' ? 0 : d.getTextWidth(t) / (q.a === 'middle' ? 2 : 1),
    r = (q.r * Math.PI) / 180;
  d.text(t, q.x - Math.cos(r) * w, q.y - Math.sin(r) * w, { angle: -q.r });
}
const pdfImage = (d, q) => d.addImage(q.src, /^data:image\/(\w+)/.exec(q.src)[1].toUpperCase(), q.x, q.y, q.w, q.h);
const PDF = { text: pdfText, image: pdfImage };
function pdfShape(d, q) {
  const mode = q.fill && q.w ? 'FD' : q.fill ? 'F' : 'S';
  d.setLineDashPattern(q.dash || [], 0);
  if (q.w) {
    d.setLineWidth(q.w);
    d.setDrawColor(q.c);
  }
  if (q.fill) d.setFillColor(q.fill);
  if (q.k === 'line') d.line(q.x1, q.y1, q.x2, q.y2);
  if (q.k === 'circle') d.circle(q.x, q.y, q.r, mode);
  if (q.k === 'poly')
    d.lines(
      q.pts.slice(1).map((a, j) => [a[0] - q.pts[j][0], a[1] - q.pts[j][1]]),
      ...q.pts[0],
      [1, 1],
      mode,
      true,
    );
}
export function toPDF(list, jsPDF) {
  const d = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3', compress: true });
  list.forEach((sh, i) => {
    if (i) d.addPage('a3', 'landscape');
    for (const q of sh.o) (PDF[q.k] || pdfShape)(d, q);
  });
  return d;
}
