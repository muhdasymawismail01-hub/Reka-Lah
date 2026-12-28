// Helaian rekod gambar: pandangan dinding dengan laluan yang dirancang, dan gambar sebenar di bawahnya.
import { t as tr, addEN } from './i18n.js';
import { photoOf, shotGroups } from './shots.js';
import { linesOn } from './clash-sheets.js';
import { HALF, INK, MX, PH, PW, SOFT, TB, pen, wrap } from './draw-kit.js';
import { wallData } from './draw-wall.js';
import { wallLayer } from './draw-points.js';

const ACROSS = 3, GAP = 6, WIDE = (PW - 2 * MX - 4 - GAP * (ACROSS - 1)) / ACROSS, WORDS = 25, TAG = 6.4;

const WARN = 'Garis ialah laluan yang dirancang; gambar ialah keadaan di tapak. Sahkan dengan alat pengesan sebelum menggerudi.';

function wall(p, { f, shots }, P) {
  const lines = linesOn(p, f), D = { ...wallData(p, f, false), key: [] };
  D.low = [...D.low, ...D.high];
  D.high = [];
  const C = wallLayer(P, MX + 2, MX - 1, PW - 2 * MX - 4, HALF, {
    D, points: [], lines: () => lines, risky: new Set(), lane: () => 1.6, look: { symbol: () => [], heavy: [] },
    sub: tr('atas: mm dari kiri · kanan: mm dari lantai'),
    holes: lines.filter(q => q.kind === 'turun').map(q => q.s0), levels: lines.filter(q => q.kind === 'mendatar').map(q => q.h0),
  });
  let last = -Infinity;
  for (const { no, s } of shots) { // nombor gambar di atas garis lantai, direnggangkan
    last = Math.max(C.x(s), last + TAG);
    P.tag(last, C.y(0) - 3.6, no);
  }
}
function photo(P, { q, no, s }, x, y, h) {
  const src = photoOf(q.pic), w = Math.min(WIDE, h * q.r), tall = w / q.r;
  if (src) P.image(x, y, w, tall, src);
  else {
    P.rect(x, y, WIDE, h, .2, SOFT);
    wrap(tr('Gambar tiada dalam browser ini'), 2.8, WIDE - 8).forEach((L, i) => P.text(x + 4, y + 8 + i * 3.6, L, 2.8, { c: SOFT }));
  }
  const place = s === undefined ? '' : tr('{0} dari kiri', s), y0 = y + (src ? tall : h) + 4;
  P.text(x, y0, [no, q.date, place].filter(Boolean).join(' · '), 2.8, { b: 1 });
  wrap(q.note, 2.7, WIDE).slice(0, 5).forEach((L, i) => P.text(x, y0 + 3.9 + i * 3.5, L, 2.7));
}
function pages(p, g) {
  const title = g.f ? tr('Rekod gambar dinding {0}', g.f.label) : tr('Rekod gambar belum diletak'), out = [], left = [...g.shots];
  while (left.length) {
    const P = pen(), first = !out.length && g.f, rows = first ? [HALF + 6] : [0, HALF + 3];
    if (first) wall(p, g, P);
    for (const top of rows)
      left.splice(0, ACROSS).forEach((z, i) => photo(P, z, MX + 2 + i * (WIDE + GAP), MX + top, HALF - WORDS - 3));
    P.text(MX, PH - MX - TB + 2, tr(WARN), 2.5, { c: INK });
    out.push({ title, scale: first ? tr('Ikut lukisan') : '–', o: P.all() });
  }
  return out;
}
export const shotSheets = p => shotGroups(p).flatMap(g => pages(p, g));

addEN({
  'Rekod gambar dinding {0}': 'Photo record, wall {0}', 'Rekod gambar belum diletak': 'Photo record, not placed yet',
  'Gambar tiada dalam browser ini': 'Photo is not in this browser', '{0} dari kiri': '{0} from left',
  [WARN]:
    'Lines are the planned routes; photos show the actual site. Confirm with a detector before drilling.',
});
