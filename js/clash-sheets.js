// Pandangan dinding yang menunjukkan konduit dan paip bersama, dengan setiap pertembungan bernombor.
import { t as tr, addEN } from './i18n.js';
import { clashName, clashSystems, clashes } from './clash.js';
import { elecOnFace } from './wiring.js';
import { SYSTEMS, pipeOnFace } from './pipe.js';
import { MX, PH, TB, INK, pairSheets, pen } from './draw-kit.js';
import { denseWall, wallData } from './draw-wall.js';
import { wallLayer } from './draw-points.js';

const WIRE = '#c62828',
  LOOK = { symbol: () => [['c', 0, 0, 30]], heavy: ['silang'] };
// Konduit beberapa litar pada garis yang sama dilukis sekali.
function onlyOnce(lines) {
  const seen = new Set();
  return lines.filter(q => {
    const key = [q.kind, q.s0, q.h0, q.s1, q.h1].map(v => (typeof v === 'number' ? Math.round(v) : v)).join();
    return !seen.has(key) && seen.add(key);
  });
}
export const linesOn = (p, f) => [
  ...onlyOnce(elecOnFace(p, f).conduits).map(q => ({ ...q, color: WIRE, code: 'W' })),
  ...pipeOnFace(p, f).lines.map(q => ({ ...q, ...SYSTEMS[q.system] })),
];
function wall(p, { f, spots }, no) {
  const D = wallData(p, f, false);
  D.key = spots.map((q, i) => ({
    n: no + i,
    name: clashName(q.kind),
    info: [clashSystems(q), tr('{0} dari kiri · tinggi {1}', q.s, q.h)].filter(Boolean).join(' · '),
  }));
  D.low = [...D.low, ...D.high];
  D.high = [];
  return D;
}
export function clashSheets(p) {
  let next = 1;
  const list = clashes(p).map(q => {
    const no = next;
    next += q.spots.length;
    return { ...q, D: wall(p, q, no), no };
  });
  const draw = (p, { f, spots, D, no }, P, X0, Y0, W, H) =>
    wallLayer(P, X0, Y0, W, H, {
      D,
      points: spots.map((q, i) => ({ pt: { kind: 'silang' }, no: no + i, s: q.s, h: q.h, w: 60, hh: 60, label: '' })),
      lines: () => linesOn(p, f),
      risky: new Set(),
      lane: () => 1.6,
      look: LOOK,
      sub: tr('atas: mm dari kiri · kanan: mm dari lantai'),
      holes: [],
      levels: [],
    });
  const title = L => tr('Wiring bertemu paip, dinding {0}', L.map(q => q.f.label).join(' & '));
  return pairSheets(p, list, title, draw, q => denseWall(q.D)).map(s => {
    const P = pen();
    P.text(MX, PH - MX - TB + 2, tr('W = konduit wiring. Bulatan = tempat konduit dan paip bertemu. Wireman dan tukang paip setuju dahulu sebelum menebuk.'), 2.5, { c: INK });
    return { ...s, o: [...s.o, ...P.all()] };
  });
}

addEN({
  'Wiring bertemu paip, dinding {0}': 'Wiring meets pipes, wall {0}',
  'W = konduit wiring. Bulatan = tempat konduit dan paip bertemu. Wireman dan tukang paip setuju dahulu sebelum menebuk.':
    'W = wiring conduit. Circles = where conduit and pipes meet. Wireman and plumber agree first, before chasing the wall.',
});
