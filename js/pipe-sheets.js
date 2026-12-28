// Lukisan paip & aircond untuk tukang paip dan kontraktor aircond: pelan paip, pelan aircond, pandangan dinding, jadual dan semakan.
// Semua kedudukan datang dari pipe.js, jadi sama dengan 3D. Garis selari hanya dijarakkan untuk dibaca.
import { t as tr, addEN } from './i18n.js';
import {
  COOLING,
  PIPES,
  SYSTEMS,
  WATER,
  elevPipe,
  label,
  pipeChecks,
  pipeFaces,
  pipeName,
  pipeOnFace,
  pipePos,
  pipeRoutes,
  pipeSchedule,
  planPipe,
  sysName,
  systemsOf,
} from './pipe.js';
import { PW, PH, MX, TB, INK, GHOST, pen, pairSheets, sidebar, tableSheets, wrap } from './draw-kit.js';
import { planLayout, planItems, planWalls } from './draw-plan.js';
import { wallData, denseWall } from './draw-wall.js';
import { DASHED, RISK, drawSymbol, fallArrow, laneGap, planLayer, ring, wallLayer } from './draw-points.js';
import { checkTable } from './wiring-sheets.js';

const LEGEND = 82;
const FIXED =
  'Kedudukan dan laluan sahaja. Saiz paip, tekanan, kelulusan, kapasiti aircond (HP) dan pematuhan ditentukan oleh tukang paip dan kontraktor aircond berlesen. Uji tekanan dan ambil gambar laluan sebelum plaster.';
const PLAN = { symbol: planPipe, heavy: ['meter', 'tegak'], wide: [] },
  ELEVATION = { symbol: elevPipe, heavy: ['meter', 'tegak'] };
const footNote = (P, extra = '') => P.text(MX, PH - MX - TB + 2, tr(FIXED) + (extra && ' ' + extra), 2.4, { c: INK });
const laneOf = R => laneGap(R.map(r => r.lane));

/* ---------- pelan ---------- */
const PLANS = [
  { title: 'Pelan paip air dan buangan', systems: WATER },
  { title: 'Pelan aircond', systems: COOLING },
];
function planSheet(p, { title, systems }) {
  const P = pen(),
    C = planLayout(p, LEGEND),
    real = pipeRoutes(p, { systems }),
    lane = laneOf(real),
    runs = pipeRoutes(p, { gap: lane * C.s, systems });
  planItems(P, C, GHOST);
  planWalls(P, C);
  planLayer(P, C, {
    points: p.pipe.points
      .map((q, i) => ({ q, no: i + 1, pos: pipePos(p, q) }))
      .filter(({ q }) => systemsOf(q).some(s => systems.includes(s))),
    runs: runs.map(r => ({ ...SYSTEMS[r.system], segs: r.segs, arrows: r.arrows })),
    real,
    lane,
    look: PLAN,
    faces: pipeFaces(p).filter(f => f.extra || f.len > 300),
    tag: label,
  });
  legend(P, p, systems, real);
  footNote(P);
  return { title: tr(title), scale: '1:' + C.s, o: P.all() };
}
function legend(P, p, systems, R) {
  const x = PW - MX - LEGEND + 6,
    S = sidebar(P, x, MX + 4, LEGEND - 8),
    used = systems.filter(id => p.pipe.points.some(q => systemsOf(q).includes(id))),
    has = kind => R.some(r => r.segs.some(q => q.kind === kind));
  S.head(tr('Sistem'));
  for (const id of used) S.row((a, v) => P.line(a - 5, v, a + 5, v, 0.5, SYSTEMS[id].color), `${SYSTEMS[id].code} · ${sysName(id)}`);
  S.head(tr('Laluan'));
  if (has('siling')) S.row((a, v) => P.line(a - 5, v, a + 5, v, 0.4, INK, DASHED), tr('Merentas bilik (siling atau bawah lantai)'));
  S.row((a, v) => P.circle(a, v, 0.65, 0.1, INK, INK), tr('Naik atau turun ke titik'));
  if (has('tembus')) S.row((a, v) => ring(P, a, v, INK), tr('Tembus dinding'));
  if (R.some(r => r.arrows.length)) S.row((a, v) => fallArrow(P, [a, v], [1, 0], INK), tr('Arah jatuh'));
  S.head(tr('Simbol'));
  for (const [kind, k] of Object.entries(PIPES)) {
    if (!p.pipe.points.some(q => q.kind === kind) || !systemsOf({ kind }).some(s => systems.includes(s))) continue;
    const up = k.on === 'dinding' ? 1.5 : 0;
    S.row((a, v) => drawSymbol(P, planPipe({ kind }, 3.4), (m, n) => [a + m, v + up - n], 1, INK, 0.25), `${k.code} · ${pipeName(kind)}`);
  }
  S.head(tr('Peraturan laluan'));
  rules(p, systems).forEach((r, i) => S.para(`${i + 1}. ${r}`));
  const E = pipeChecks(p),
    n = k => E.filter(c => c.level === k).length;
  if (n('ralat') + n('amaran'))
    for (const line of wrap(
      tr('{0} ralat dan {1} amaran perlu disemak: lihat helaian semakan.', n('ralat'), n('amaran')),
      2.6,
      LEGEND - 8,
      1,
    )) {
      P.text(x, S.y + 1, line, 2.6, { b: 1, c: RISK });
      S.y += 3.5;
    }
}
function rules(p, systems) {
  const { drop, fall, acfall } = p.pipe,
    level = tr('larian mendatar pada {0} mm dari lantai ({1} mm di bawah siling), kemudian menegak ke titik.', p.height - drop, drop),
    apart = tr('Garis selari dijarakkan supaya boleh dibaca sahaja.');
  if (systems === WATER)
    return [
      tr('Paip air: {0}', level),
      tr('Buangan di bawah lantai, jatuh ke paip tegak pada 1:{0} (nilai biasa).', fall),
      tr('Kod + pada titik: perlu air panas juga.'),
      tr('Injap tutup dan perangkap lantai mesti boleh dicapai untuk servis.'),
      apart,
    ];
  return [
    tr('Paip gas: {0}', level),
    tr('Paip air aircond sentiasa jatuh ke hujungnya pada 1:{0} (nilai biasa), tanpa naik semula.', acfall),
    tr('Tinggi unit ialah ke tengah unit. Ikut ruang servis dalam manual pengeluar.'),
    apart,
  ];
}

/* ---------- pandangan dinding ---------- */
function pipeWall(p, f) {
  const D = wallData(p, f, false),
    E = pipeOnFace(p, f);
  D.key = [...E.points]
    .sort((a, b) => a.no - b.no)
    .map(q => ({
      n: q.no,
      name: `${q.label} · ${pipeName(q.pt.kind)}`,
      info: [tr('{0} dari kiri · tinggi {1}', q.s, q.h), q.pt.note && tr(q.pt.note)].filter(Boolean).join(' · '),
    }));
  D.low = [...D.low, ...D.high];
  D.high = [];
  return { D, E };
}
function wallSheets(p) {
  const risky = new Set(
      pipeChecks(p)
        .filter(c => c.code === 'gerudi')
        .flatMap(c => c.items),
    ),
    lane = laneOf(pipeRoutes(p));
  const F = pipeFaces(p).filter(f => {
    const E = pipeOnFace(p, f);
    return E.points.length || E.lines.length;
  });
  const draw = (p, f, P, X0, Y0, W, H) => {
    const { D, E } = pipeWall(p, f),
      flat = E.lines.filter(q => q.kind === 'mendatar');
    wallLayer(P, X0, Y0, W, H, {
      D,
      points: E.points,
      lines: rise => pipeOnFace(p, f, { rise }).lines.map(q => ({ ...q, ...SYSTEMS[q.system] })),
      risky,
      lane: () => lane,
      look: ELEVATION,
      sub: tr('atas: mm dari kiri · kanan: mm dari lantai'),
      holes: E.lines.filter(q => ['turun', 'tembus'].includes(q.kind)).map(q => q.s0),
      levels: flat.map(q => q.h0),
    });
  };
  const title = q => tr('Paip & aircond dinding {0}', q.map(f => f.label).join(' & ')),
    note = risky.size ? tr('Kawasan berjalur: paip di belakang barang. Jangan gerudi atau skru di situ.') : '';
  return pairSheets(p, F, title, draw, f => denseWall(pipeWall(p, f).D)).map(q => {
    const P = pen();
    footNote(P, note);
    return { ...q, o: [...q.o, ...P.all()] };
  });
}

/* ---------- jadual dan semakan ---------- */
function tables(p) {
  const S = pipeSchedule(p),
    E = checkTable(pipeChecks(p), p.pipe.points);
  const points = {
    col: [
      [tr('No.'), 12],
      [tr('Kod'), 16],
      [tr('Titik'), 62],
      [tr('Bilik'), 44],
      [tr('Kedudukan (mm)'), 76],
      [tr('Tinggi (mm)'), 28],
      [tr('Sistem'), 64],
      [tr('Nota'), 94],
    ],
    data: S.points.map(q => [q.no, q.label, q.name, q.room, q.place, q.h, q.systems, q.note]),
  };
  const length = r => (r.cut ? `${r.length} (${tr('{0} titik belum bersambung', r.cut)})` : r.length);
  const runs = {
    head: tr('Jadual laluan'),
    note: tr(
      'Panjang ialah anggaran laluan, bukan kuantiti pesanan. Jatuh ialah nilai biasa; tukang paip dan kontraktor aircond tentukan yang sebenar.',
    ),
    col: [
      [tr('Kod'), 16],
      [tr('Laluan'), 110],
      [tr('Titik no.'), 96],
      [tr('Anggaran laluan (mm)'), 60],
      [tr('Dengan elaun (mm)'), 46],
      [tr('Jatuh terbesar (mm)'), 68],
    ],
    data: S.runs.map(r => [SYSTEMS[r.system].code, r.name, r.from, length(r), r.total, r.drop === null ? '–' : `${r.drop} (1:${r.slope})`]),
  };
  const title = E.length ? tr('Laluan paip dan semakan') : tr('Jadual laluan'),
    out = [...tableSheets(tr('Jadual titik paip dan aircond'), [points]), ...tableSheets(title, [runs, ...E])];
  for (const q of out) {
    const P = pen();
    footNote(P);
    q.o.push(...P.all());
  }
  return out;
}

// Semua helaian paip dan aircond dalam bahasa semasa; kosong jika projek tiada titik paip.
export function pipeSheets(p) {
  if (!p.pipe?.points.length || !p.walls.length) return [];
  const plans = PLANS.filter(({ systems }) => p.pipe.points.some(q => systems.includes(PIPES[q.kind].sys)));
  return [...plans.map(q => planSheet(p, q)), ...wallSheets(p), ...tables(p)];
}

addEN({
  [FIXED]:
    'Positions and routes only. Pipe sizes, pressure, approvals, air-cond capacity (HP) and compliance are decided by a licensed plumber and air-cond contractor. Pressure-test and photograph the routes before plastering.',
  'Pelan paip air dan buangan': 'Water and waste plan',
  'Pelan aircond': 'Air-cond plan',
  'Merentas bilik (siling atau bawah lantai)': 'Across the room (ceiling or under floor)',
  'Naik atau turun ke titik': 'Up or down to point',
  'Arah jatuh': 'Direction of fall',
  'larian mendatar pada {0} mm dari lantai ({1} mm di bawah siling), kemudian menegak ke titik.':
    'horizontal runs at {0} mm above floor ({1} mm below ceiling), then vertical to the point.',
  'Paip air: {0}': 'Water pipes: {0}',
  'Paip gas: {0}': 'Refrigerant pipes: {0}',
  'Garis selari dijarakkan supaya boleh dibaca sahaja.': 'Parallel lines are spread apart for reading only.',
  'Buangan di bawah lantai, jatuh ke paip tegak pada 1:{0} (nilai biasa).':
    'Waste runs under the floor and falls to the stack at 1:{0} (typical value).',
  'Kod + pada titik: perlu air panas juga.': 'A + after the code: the point needs hot water too.',
  'Injap tutup dan perangkap lantai mesti boleh dicapai untuk servis.':
    'Isolation valves and floor traps must stay reachable for servicing.',
  'Paip air aircond sentiasa jatuh ke hujungnya pada 1:{0} (nilai biasa), tanpa naik semula.':
    'The air-cond drain always falls to its outlet at 1:{0} (typical value), never rising again.',
  'Tinggi unit ialah ke tengah unit. Ikut ruang servis dalam manual pengeluar.':
    "Unit heights are to the centre of the unit. Follow the service clearances in the maker's manual.",
  'Paip & aircond dinding {0}': 'Pipes & air-cond, wall {0}',
  'Kawasan berjalur: paip di belakang barang. Jangan gerudi atau skru di situ.':
    'Hatched area: pipes behind an item. Do not drill or screw there.',
  'Jadual titik paip dan aircond': 'Pipe and air-cond point schedule',
  'Jadual laluan': 'Route schedule',
  'Laluan paip dan semakan': 'Pipe routes and checks',
  'Jatuh terbesar (mm)': 'Largest fall (mm)',
  'Panjang ialah anggaran laluan, bukan kuantiti pesanan. Jatuh ialah nilai biasa; tukang paip dan kontraktor aircond tentukan yang sebenar.':
    'Lengths are estimated routes, not order quantities. Falls are typical values; the plumber and air-cond contractor decide the actual ones.',
});
