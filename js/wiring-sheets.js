// Lukisan wiring untuk wireman: pelan laluan, pandangan dinding, jadual titik, jadual litar dan semakan.
// Semua kedudukan datang dari wiring.js, jadi sama dengan 3D. Garis selari dan garis naik hanya dijarakkan untuk dibaca.
import { t as tr, addEN } from './i18n.js';
import {
  KINDS,
  kindName,
  pointName,
  circuitName,
  label,
  planSymbol,
  elevSymbol,
  pointPos,
  routes,
  elecFaces,
  elecOnFace,
  checks,
  schedule,
} from './wiring.js';
import { PW, PH, MX, TB, INK, DIM, SOFT, GHOST, wrap, pen, tableSheets, pairSheets } from './draw-kit.js';
import { planLayout, planItems, planWalls } from './draw-plan.js';
import { wallData, denseWall } from './draw-wall.js';
import { takeoffSheets } from './takeoff-sheets.js';
import { DASHED, RISK, drawSymbol, laneGap, planLayer, ring, wallLayer } from './draw-points.js';
export { drawSymbol };

const LEGEND = 82;
const FIXED =
  'Kedudukan dan laluan sahaja. Saiz kabel, MCB, beban dan pematuhan ditentukan oleh wireman berdaftar. Uji wiring dan ambil gambar laluan sebelum plaster.';
addEN({
  [FIXED]:
    'Positions and routes only. Cable sizes, MCBs, loads and compliance are decided by the registered wireman. Test the wiring and photograph the routes before plastering.',
  'Pelan wiring': 'Wiring plan',
  'Wiring dinding {0}': 'Wiring elevation {0}',
  'Jadual titik elektrik': 'Electrical point schedule',
  'Jadual litar': 'Circuit schedule',
  Litar: 'Circuit',
  'Litar dan semakan': 'Circuits and checks',
  Semakan: 'Checks',
  Simbol: 'Symbols',
  Laluan: 'Routes',
  'Peraturan laluan': 'Route rules',
  'Dalam dinding': 'In the wall',
  'Atas siling': 'Above ceiling',
  'Turun ke titik': 'Drop to point',
  'Tembus dinding': 'Through the wall',
  'No. dan kod titik': 'Point no. and code',
  '{0} lagi: lihat jadual litar': '{0} more: see circuit schedule',
  '1. Larian mendatar pada satu aras sahaja: {0} mm dari lantai ({1} mm di bawah siling).':
    '1. Horizontal runs at one level only: {0} mm above floor ({1} mm below ceiling).',
  '2. Dari aras itu, turun menegak sahaja, terus ke titik.': '2. From that level, vertical drops only, straight to the point.',
  '3. Garis selari dijarakkan supaya boleh dibaca. Di tapak semuanya pada aras yang sama.':
    '3. Parallel lines are spread apart for reading only. On site they all run at the same level.',
  '4. Di bawah tingkap: turun di sebelah tingkap, kemudian mendatar pada tinggi titik.':
    '4. Below windows: drop beside the window, then run level at the height of the point.',
  '{0} ralat dan {1} amaran perlu disemak: lihat helaian semakan.': 'To be checked: {0} errors and {1} warnings. See the checks sheet.',
  'atas: mm dari kiri · kanan: mm dari lantai': 'top: mm from left · right: mm above floor',
  '{0} dari kiri · tinggi {1}': '{0} from left · height {1}',
  'Kawasan berjalur: konduit di belakang barang. Jangan gerudi atau skru di situ.':
    'Hatched area: conduit behind an item. Do not drill or screw there.',
  Tahap: 'Level',
  Ralat: 'Error',
  Amaran: 'Warning',
  Nota: 'Notes',
  'Titik no.': 'Point no.',
  Perkara: 'Issue',
  'No.': 'No.',
  Kod: 'Code',
  '{0} titik belum bersambung': 'not connected: {0}',
});

/* ---------- 1. pelan ---------- */
const codes = p => new Map(p.elec.circuits.map((c, i) => [c.id, 'C' + (i + 1)])); // C1, C2, … pada garis: litar dapat dibeza tanpa warna
const laneOf = p => laneGap(routes(p).map(r => r.lane));
const PLAN = { symbol: planSymbol, heavy: ['db'], wide: ['kipas'] },
  ELEVATION = { symbol: elevSymbol, heavy: ['db'] };
function legend(P, p, code) {
  const x = PW - MX - LEGEND + 6,
    W = LEGEND - 8,
    bottom = PH - MX - TB - 4,
    E = checks(p),
    n = k => E.filter(c => c.level === k).length;
  let y = MX + 4;
  const head = t => {
    y += 3;
    P.text(x, y, t, 3.4, { b: 1, c: DIM });
    y += 5.4;
  };
  const line = (draw, t) => {
    draw(y - 1);
    P.text(x + 13, y, t, 2.6);
    y += 4.8;
  };
  head(tr('Laluan'));
  line(v => P.line(x, v, x + 10, v, 0.4), tr('Dalam dinding'));
  line(v => P.line(x, v, x + 10, v, 0.4, INK, DASHED), tr('Atas siling'));
  line(v => P.circle(x + 5, v, 0.65, 0.1, INK, INK), tr('Turun ke titik'));
  line(v => ring(P, x + 5, v, INK), tr('Tembus dinding'));
  head(tr('Simbol'));
  for (const k of Object.keys(KINDS)) {
    const q = p.elec.points.find(q => q.kind === k);
    if (!q) continue;
    const up = KINDS[k].on === 'siling' ? 0 : 1.7;
    drawSymbol(
      P,
      planSymbol({ ...q, gang: 1 }, 3.4),
      (a, b) => [x + 5, y - 1 + up].map((v, i) => v + (i ? -b : a)),
      1,
      INK,
      k === 'db' ? 0.5 : 0.25,
    );
    P.text(x + 13, y, KINDS[k].code, 2.6, { b: 1 });
    P.text(x + 20, y, kindName(k), 2.6);
    y += 5.8;
  }
  P.circle(x + 5, y - 1, 2.4, 0.2);
  P.text(x + 5, y - 0.9, '12', 2, { a: 'middle', b: 1 });
  P.text(x + 5, y + 0.8, 'SK2', 1.4, { a: 'middle' });
  P.text(x + 13, y, tr('No. dan kod titik'), 2.6);
  y += 6;
  const Z = p.height - p.elec.drop,
    low = routes(p).some(r => r.segs.some(q => q.low)),
    bad = [n('ralat'), n('amaran')];
  const rules = [
      tr('1. Larian mendatar pada satu aras sahaja: {0} mm dari lantai ({1} mm di bawah siling).', Z, p.elec.drop),
      tr('2. Dari aras itu, turun menegak sahaja, terus ke titik.'),
      tr('3. Garis selari dijarakkan supaya boleh dibaca. Di tapak semuanya pada aras yang sama.'),
      low && tr('4. Di bawah tingkap: turun di sebelah tingkap, kemudian mendatar pada tinggi titik.'),
    ]
      .filter(Boolean)
      .map(t => wrap(t, 2.6, W)),
    alert = bad[0] + bad[1] ? wrap(tr('{0} ralat dan {1} amaran perlu disemak: lihat helaian semakan.', ...bad), 2.6, W, 1) : [];
  const need = 8.4 + (rules.flat().length + alert.length) * 3.5 + rules.length + 3;
  head(tr('Litar'));
  const used = p.elec.circuits.filter(c => p.elec.points.some(q => q.circuit === c.id)),
    room = bottom - need - y,
    max = Math.floor(room / 3.4);
  const show = used.length > max ? used.slice(0, max - 1) : used,
    step = Math.min(5, room / Math.max(1, show.length));
  for (const c of show) {
    const name = wrap(circuitName(c), 2.6, W - 20)[0];
    P.line(x, y - 1, x + 10, y - 1, 0.5, c.color);
    P.text(x + 13, y, code.get(c.id), 2.6, { b: 1, c: c.color });
    P.text(x + 20, y, name, 2.6);
    y += step;
  }
  if (show.length < used.length) {
    P.text(x + 13, y, tr('{0} lagi: lihat jadual litar', used.length - show.length), 2.6, { c: SOFT });
    y += 3.4;
  }
  head(tr('Peraturan laluan'));
  for (const L of rules) {
    for (const t of L) {
      P.text(x, y, t, 2.6);
      y += 3.5;
    }
    y += 1;
  }
  for (const t of alert) {
    P.text(x, y + 1, t, 2.6, { b: 1, c: RISK });
    y += 3.5;
  }
}
const footNote = (P, extra = '') => P.text(MX, PH - MX - TB + 2, tr(FIXED) + (extra && ' ' + extra), 2.5, { c: INK });
function planSheet(p) {
  const P = pen(),
    C = planLayout(p, LEGEND),
    code = codes(p),
    lane = laneOf(p);
  planItems(P, C, GHOST);
  planWalls(P, C);
  planLayer(P, C, {
    points: p.elec.points.map((q, i) => ({ q, no: i + 1, pos: pointPos(p, q) })),
    runs: routes(p, { gap: lane * C.s }).map(r => ({ color: r.circuit.color, code: code.get(r.circuit.id), segs: r.segs })),
    real: routes(p),
    lane,
    look: PLAN,
    faces: elecFaces(p).filter(f => f.extra || f.len > 300),
    tag: label,
  });
  legend(P, p, code);
  footNote(P);
  return { title: tr('Pelan wiring'), scale: '1:' + C.s, o: P.all() };
}

/* ---------- 2. pandangan dinding ---------- */
// Data dinding dengan titik sebagai petunjuk; bukaan semua diukur di bawah supaya bahagian atas bebas untuk titik.
function elecWall(p, f, code) {
  const D = wallData(p, f, false),
    E = elecOnFace(p, f);
  D.key = [...E.points]
    .sort((a, b) => a.no - b.no)
    .map(q => ({
      n: q.no,
      name: `${q.label} · ${pointName(q.pt)}`,
      info: [code.get(q.pt.circuit), tr('{0} dari kiri · tinggi {1}', q.s, q.h), q.pt.note && tr(q.pt.note)].filter(Boolean).join(' · '),
    }));
  D.low = [...D.low, ...D.high];
  D.high = [];
  return { D, E };
}
// Di dinding yang ada DB, semua garis turun mesti muat dalam lebar DB.
function wallLane(p, E, s) {
  const db = E.points.find(q => q.pt.kind === 'db'),
    n = new Set(E.conduits.map(q => q.circuit)).size;
  return db ? Math.max(0.9, Math.min(laneOf(p), db.w / s / (n + 0.5))) : laneOf(p);
}
function elevation(p, f, P, X0, Y0, W, H, risky, code) {
  const { D, E } = elecWall(p, f, code);
  wallLayer(P, X0, Y0, W, H, {
    D,
    points: E.points,
    lines: rise =>
      elecOnFace(p, f, { rise }).conduits.map(({ circuit, ...q }) => ({ ...q, color: circuit.color, code: code.get(circuit.id) })),
    risky,
    lane: s => wallLane(p, E, s),
    look: ELEVATION,
    sub: tr('atas: mm dari kiri · kanan: mm dari lantai'),
    holes: E.conduits.filter(q => ['turun', 'tembus'].includes(q.kind)).map(q => q.s0),
    levels: E.conduits.some(q => q.kind !== 'siling') ? [p.height - p.elec.drop] : [],
  });
}
function wallSheets(p) {
  const code = codes(p),
    risky = new Set(
      checks(p)
        .filter(c => c.code === 'gerudi')
        .flatMap(c => c.items),
    );
  const F = elecFaces(p).filter(f => {
    const E = elecOnFace(p, f);
    return E.points.length || E.conduits.length;
  });
  const title = q => tr('Wiring dinding {0}', q.map(f => f.label).join(' & ')),
    draw = (p, f, P, ...a) => elevation(p, f, P, ...a, risky, code);
  const S = pairSheets(p, F, title, draw, f => denseWall(elecWall(p, f, code).D)),
    note = risky.size ? tr('Kawasan berjalur: konduit di belakang barang. Jangan gerudi atau skru di situ.') : '';
  return S.map(q => {
    const P = pen();
    footNote(P, note);
    return { ...q, o: [...q.o, ...P.all()] };
  });
}

/* ---------- 3. jadual dan semakan ---------- */
function pointTable(p, S, code) {
  const w = [12, 14, 62, 42, 66, 22, 62, 26, 90],
    cir = new Map(p.elec.points.map(q => [q.id, code.get(q.circuit)]));
  const row = q => [
    q.no,
    q.label,
    q.name,
    q.room,
    q.place,
    q.h,
    [cir.get(q.id), q.circuit].filter(Boolean).join(' · '),
    q.kawal.join(', '),
    q.note,
  ];
  return tableSheets(tr('Jadual titik elektrik'), [{ col: S.heads.points.map((t, i) => [t, w[i]]), data: S.points.map(row) }]);
}
function circuitTable(p, S, code) {
  const [name, count, run, total] = S.heads.circuits,
    no = id =>
      S.points
        .filter(q => p.elec.points[q.no - 1].circuit === id && p.elec.points[q.no - 1].kind !== 'db')
        .map(q => q.no)
        .join(', ');
  const length = c => (c.cut ? `${c.length} (${tr('{0} titik belum bersambung', c.cut)})` : c.length);
  return {
    head: tr('Jadual litar'),
    note: S.note,
    col: [
      [tr('Kod'), 16],
      [name, 90],
      [count, 30],
      [run, 56],
      [total, 44],
      [tr('Titik no.'), 160],
    ],
    data: S.circuits.map(c => [code.get(c.id), c.name, c.count, length(c), c.total, no(c.id)]),
  };
}
// E = senarai semakan, points = titik projek mengikut nombor. Dikongsi dengan helaian paip.
export function checkTable(E, points) {
  const level = { ralat: tr('Ralat'), amaran: tr('Amaran'), nota: tr('Nota') },
    no = new Map(points.map((q, i) => [q.id, i + 1])),
    order = Object.keys(level);
  if (!E.length) return [];
  const data = E.sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level)).map((c, i) => [
    i + 1,
    level[c.level],
    c.ids.map(q => no.get(q)).join(', '),
    c.msg,
  ]);
  return [
    {
      head: tr('Semakan'),
      col: [
        [tr('No.'), 12],
        [tr('Tahap'), 24],
        [tr('Titik no.'), 60],
        [tr('Perkara'), 300],
      ],
      data,
    },
  ];
}

// Semua helaian wiring dalam bahasa semasa; kosong jika projek tiada titik elektrik.
export function wiringSheets(p) {
  if (!p.elec?.points?.length || !p.walls.length) return [];
  const S = schedule(p),
    code = codes(p),
    extra = checkTable(checks(p), p.elec.points),
    title = extra.length ? tr('Litar dan semakan') : tr('Jadual litar');
  const tables = [...pointTable(p, S, code), ...takeoffSheets(p, code), ...tableSheets(title, [circuitTable(p, S, code), ...extra])];
  for (const q of tables) {
    const P = pen();
    footNote(P);
    q.o.push(...P.all());
  }
  return [planSheet(p), ...wallSheets(p), ...tables];
}
