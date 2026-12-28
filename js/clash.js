// Tempat konduit dan paip bertembung dalam dinding yang sama. Fail ini tulen (tiada DOM).
// Larian atas siling dan bawah lantai tidak disemak di sini: di situ ada ruang untuk melintas.
import { elecFaces, elecOnFace } from './wiring.js';
import { pipeFaces, pipeOnFace, sysName } from './pipe.js';
import { t, addEN } from './i18n.js';

const TIGHT = 50, // garis selari lebih rapat daripada ini berkongsi alur yang sama
  SHARED = 100, // panjang kongsi minimum sebelum dikira
  UNITS = ['dalam', 'luar', 'pemanas'], // konduit ke unit ini memang sampai di belakangnya
  LISTED = 4; // tempat yang disebut dalam satu amaran
const flat = q => q.kind === 'mendatar',
  inWall = q => flat(q) || q.kind === 'turun',
  low = q => Math.min(q.h0, q.h1),
  high = q => Math.max(q.h0, q.h1);

// Satu garis konduit c dan satu garis paip q: { kind, s, h } atau null.
function meet(c, q) {
  if (flat(c) !== flat(q)) {
    const [x, y] = flat(c) ? [c, q] : [q, c],
      cross = y.s0 > x.s0 - 1 && y.s0 < x.s1 + 1 && x.h0 > low(y) - 1 && x.h0 < high(y) + 1;
    return cross ? { kind: 'silang', s: y.s0, h: x.h0 } : null;
  }
  const near = flat(c) ? Math.abs(c.h0 - q.h0) : Math.abs(c.s0 - q.s0),
    [a, b] = flat(c)
      ? [Math.max(c.s0, q.s0), Math.min(c.s1, q.s1)]
      : [Math.max(low(c), low(q)), Math.min(high(c), high(q))];
  if (near >= TIGHT || b - a < SHARED) return null;
  return flat(c) ? { kind: 'selari', s: (a + b) / 2, h: c.h0 } : { kind: 'selari', s: c.s0, h: (a + b) / 2 };
}
// Konduit yang lalu di belakang titik paip.
function behind(c, q) {
  if (UNITS.includes(q.pt.kind)) return null;
  const [s0, s1, h0, h1] = [q.s - q.w / 2, q.s + q.w / 2, q.h - q.hh / 2, q.h + q.hh / 2],
    hit = c.s1 > s0 && c.s0 < s1 && high(c) > h0 && low(c) < h1;
  return hit ? { kind: 'titik', s: q.s, h: q.h } : null;
}
function spotsOn(p, f) {
  const E = elecOnFace(p, f),
    L = pipeOnFace(p, f),
    out = [];
  const add = (z, circuit, systems) => {
    if (!z) return;
    const s = Math.round(z.s),
      h = Math.round(z.h),
      same = out.find(o => o.kind === z.kind && Math.abs(o.s - s) < 30 && Math.abs(o.h - h) < 30),
      o = same || { kind: z.kind, s, h, circuits: new Set(), systems: new Set() };
    if (!same) out.push(o);
    o.circuits.add(circuit);
    systems.forEach(k => o.systems.add(k));
  };
  for (const c of E.conduits.filter(inWall)) {
    for (const q of L.lines.filter(inWall)) add(meet(c, q), c.circuit.id, [q.system]);
    for (const q of L.points) add(behind(c, q), c.circuit.id, []);
  }
  return out.sort((a, b) => a.s - b.s || b.h - a.h).map(o => ({ ...o, circuits: [...o.circuits], systems: [...o.systems] }));
}

let memo = {};
// [{ f, spots: [{ kind: 'silang' | 'selari' | 'titik', s, h, circuits, systems }] }] untuk setiap muka dinding yang ada pertembungan.
export function clashes(p) {
  if (!p.elec?.points.length || !p.pipe?.points.length) return [];
  const key = JSON.stringify([p.walls, p.openings, p.height, p.rooms, p.elec, p.pipe]);
  if (memo.key === key) return memo.val;
  const F = elecFaces(p),
    side = f => f.walls.join() + (f.n[0] * 2 + f.n[1] > 0),
    known = new Set(F.map(side)),
    faces = [...F, ...pipeFaces(p).filter(f => f.extra && !known.has(side(f)))];
  const val = faces.map(f => ({ f, spots: spotsOn(p, f) })).filter(q => q.spots.length);
  memo = { key, val };
  return val;
}
// Kedudukan [x, y] setiap pertembungan pada pelan.
export const clashMarks = p =>
  clashes(p).flatMap(({ f, spots }) => spots.map(({ s }) => [f.p[0] + f.d[0] * s, f.p[1] + f.d[1] * s]));

const TEXT = {
  silang: ['nota', 'Dinding {0}: konduit bersilang dengan paip di {1} tempat. Rancang yang mana lalu di belakang: {2}.'],
  selari: ['amaran', 'Dinding {0}: konduit dan paip berkongsi alur yang sama di {1} tempat. Jarakkan: {2}.'],
  titik: ['amaran', 'Dinding {0}: konduit lalu di belakang titik paip di {1} tempat. Alihkan salah satu: {2}.'],
};
export const clashName = kind => t({ silang: 'Bersilang', selari: 'Satu alur', titik: 'Belakang titik paip' }[kind]);
export const clashSystems = q => q.systems.map(sysName).join(', ');
// Amaran dalam bentuk yang sama dengan checks() dan pipeChecks(). onFace = elecOnFace atau pipeOnFace: titik siapa yang dipilih bila diklik.
export function clashChecks(p, onFace) {
  return clashes(p).flatMap(({ f, spots }) =>
    Object.entries(TEXT).flatMap(([kind, [level, text]]) => {
      const S = spots.filter(q => q.kind === kind);
      if (!S.length) return [];
      const where = S.slice(0, LISTED).map(q => t('{0} mm dari kiri pada tinggi {1} mm', q.s, q.h)),
        more = S.length > LISTED ? [t('{0} lagi', S.length - LISTED)] : [],
        ids = onFace(p, f)
          .points.filter(q => S.some(z => Math.abs(z.s - q.s) < 2))
          .map(q => q.pt.id);
      return [{ level, code: kind, ids, items: [], msg: t(text, f.label, S.length, [...where, ...more].join('; ')) }];
    }),
  );
}

addEN({
  'Dinding {0}: konduit bersilang dengan paip di {1} tempat. Rancang yang mana lalu di belakang: {2}.':
    'Wall {0}: conduit crosses pipes (places: {1}). Plan which one goes behind: {2}.',
  'Dinding {0}: konduit dan paip berkongsi alur yang sama di {1} tempat. Jarakkan: {2}.':
    'Wall {0}: conduit and pipe share the same chase (places: {1}). Space them apart: {2}.',
  'Dinding {0}: konduit lalu di belakang titik paip di {1} tempat. Alihkan salah satu: {2}.':
    'Wall {0}: conduit runs behind a pipe point (places: {1}). Move one of them: {2}.',
  '{0} mm dari kiri pada tinggi {1} mm': '{0} mm from left at height {1} mm',
  '{0} lagi': '{0} more',
  Bersilang: 'Crossing',
  'Satu alur': 'Same chase',
  'Belakang titik paip': 'Behind a pipe point',
});
