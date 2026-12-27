// Lukisan wiring untuk wireman: pelan laluan, pandangan dinding, jadual titik, jadual litar dan semakan.
// Semua kedudukan datang dari wiring.js, jadi sama dengan 3D. Garis selari dan garis naik hanya dijarakkan untuk dibaca.
import { inside } from './model.js';
import { t as tr, addEN } from './i18n.js';
import {
  KINDS,
  kindName,
  pointName,
  circuitName,
  label,
  plate,
  planSymbol,
  elevSymbol,
  pointPos,
  routes,
  elecFaces,
  elecOnFace,
  checks,
  schedule,
} from './wiring.js';
import {
  PW,
  PH,
  MX,
  TB,
  INK,
  DIM,
  SOFT,
  GHOST,
  DASH,
  tw,
  wrap,
  square,
  gapOf,
  touch,
  box,
  pen,
  placeTag,
  tableSheets,
  pairSheets,
} from './draw-kit.js';
import { planLayout, planItems, planWalls, planLetters, planNames, inRoomOf } from './draw-plan.js';
import { wallData, wallLayout, wallFrame, wallItems, wallDims, inWall, denseWall } from './draw-wall.js';

const LANE = 1.7,
  SPREAD = 11,
  LEGEND = 82,
  SYMBOL = 4,
  DASHED = [1.6, 1],
  RISK = '#b3261e'; // LANE = jarak garis selari pada kertas, SPREAD = lebar berkas maksimum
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

/* ---------- kecil ---------- */
const codes = p => new Map(p.elec.circuits.map((c, i) => [c.id, 'C' + (i + 1)])); // C1, C2, … pada garis: litar dapat dibeza tanpa warna
const thick = ([x1, y1], [x2, y2], r) => {
  // garis sebagai segi empat, untuk semakan pertindihan
  const L = Math.hypot(x2 - x1, y2 - y1) || 1,
    n = [(-(y2 - y1) / L) * r, ((x2 - x1) / L) * r];
  return [
    [x1 + n[0], y1 + n[1]],
    [x2 + n[0], y2 + n[1]],
    [x2 - n[0], y2 - n[1]],
    [x1 - n[0], y1 - n[1]],
  ];
};
const clearOf = (boxes, c) => {
  const B = square(c, 3);
  return !boxes.some(b => touch(b, B, 0));
};
const textBox = (c, s, size, r) => {
  // kotak teks yang ditulis selari dengan garis
  const w = tw(s, size, 1) / 2 + 0.5,
    e = [Math.cos(r), Math.sin(r)],
    h = size * 0.45;
  return thick([c[0] - e[0] * w, c[1] - e[1] * w], [c[0] + e[0] * w, c[1] + e[1] * w], h);
};
// Kotak sebenar simbol pelan: [x0, y0, x1, y1] dalam unit simbol.
function symbolBox(q, u) {
  return box(
    planSymbol(q, u).flatMap(([t, a, b, c, d]) =>
      t === 'c'
        ? [
            [a - c, b - c],
            [a + c, b + c],
          ]
        : t === 'r'
          ? [
              [a, b],
              [a + c, b + d],
            ]
          : [
              [a, b],
              [c, d],
            ],
    ),
  );
}
// Lukis simbol wiring.js. put(x, y) menukar koordinat simbol kepada kertas; k = skala.
function drawSymbol(P, list, put, k, c = INK, w = 0.28) {
  for (const [t, ...a] of list) {
    if (t === 'r')
      P.poly([put(a[0], a[1]), put(a[0] + a[2], a[1]), put(a[0] + a[2], a[1] + a[3]), put(a[0], a[1] + a[3])], w, c, '#ffffff');
    if (t === 'c') P.circle(...put(a[0], a[1]), a[2] * k, w, c);
    if (t === 'l') P.line(...put(a[0], a[1]), ...put(a[2], a[3]), w, c);
  }
}
// Tulis kod litar di atas garis yang cukup panjang, di tempat yang tak menutup garis atau kod lain.
function labelLines(P, lines, avoid = [], size = 2) {
  const used = [...avoid],
    all = lines.map(q => thick(q.a, q.b, 0.1));
  for (const [i, { a, b, code, c }] of lines.entries()) {
    const L = gapOf(a, b),
      need = tw(code, size, 1) + 3;
    if (L < need) continue;
    let r = Math.atan2(b[1] - a[1], b[0] - a[0]);
    if (r > 1.58) r -= Math.PI;
    if (r <= -1.56) r += Math.PI;
    for (let k = 0, n = Math.max(1, Math.round(L / 70)); k < n; k++) {
      const at = f => {
        const u = Math.min(1 - need / 2 / L, Math.max(need / 2 / L, (k + f) / n));
        return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      };
      const cost = B => 5 * used.filter(z => touch(z, B, 0)).length + all.filter((z, j) => j !== i && touch(z, B, 0)).length;
      const best = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.1, 0.9]
        .map(f => {
          const m = at(f),
            B = textBox(m, code, size, r);
          return { m, B, v: cost(B) };
        })
        .reduce((x, y) => (y.v < x.v ? y : x));
      if (best.v >= 5) continue;
      used.push(best.B);
      const [x, y] = best.m,
        d = size * 0.36;
      P.note(x - Math.sin(r) * d, y + Math.cos(r) * d, code, size, { a: 'middle', b: 1, r: (r * 180) / Math.PI, c });
    }
  }
}
const laneOf = p => Math.max(1.1, Math.min(LANE, SPREAD / Math.max(1, ...routes(p).map(r => r.lane + 1))));
const codeSize = lane => Math.max(1.6, Math.min(2, lane * 1.25));
const ring = (P, x, y, c) => P.circle(x, y, 0.95, 0.35, c, '#ffffff');

/* ---------- 1. pelan ---------- */
function planRoutes(P, C, p, code, lane) {
  const lines = [],
    drops = [],
    rings = [];
  for (const {
    circuit: { id, color: c },
    segs,
  } of routes(p, { gap: lane * C.s }))
    for (const q of segs) {
      const a = C.at(q.a),
        b = C.at(q.b);
      if (q.kind === 'turun') {
        drops.push([a, c]);
        continue;
      }
      if (gapOf(a, b) < 0.3) continue;
      P.line(...a, ...b, 0.4, c, q.kind === 'siling' ? DASHED : undefined);
      lines.push({ a, b, c, code: code.get(id) });
      if (q.kind === 'tembus') rings.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, c]);
    }
  for (const [a, c] of drops) P.circle(...a, 0.65, 0.1, c, c);
  for (const q of rings) ring(P, ...q);
  return { lines, rings: rings.map(([x, y]) => square([x, y], 1)) };
}
// Simbol titik dinding berdiri di hadapan berkas laluan, dengan garis halus ke kedudukan sebenar pada dinding.
function placeSymbol(C, q, pos, depth, taken) {
  const u = SYMBOL * C.s,
    n = pos.n,
    d = [-n[1], n[0]],
    [x0, y0, x1, y1] = symbolBox(q, u);
  const to = (x, y) => C.at([pos.x + d[0] * x + n[0] * y, pos.y + d[1] * x + n[1] * y]),
    room = C.R.find(r => inside([pos.x + n[0] * 30, pos.y + n[1] * 30], r.poly));
  let best = null;
  for (const y of [0, 1.35, 2.7])
    for (const x of [0, 1.2, -1.2, 2.4, -2.4, 3.6, -3.6]) {
      const o = [x * u, depth + y * u],
        B = [
          [x0, y0],
          [x1, y0],
          [x1, y1],
          [x0, y1],
        ].map(([a, b]) => to(o[0] + a, o[1] + b));
      const out = room && !inside([pos.x + d[0] * o[0] + n[0] * (o[1] + u), pos.y + d[1] * o[0] + n[1] * (o[1] + u)], room.inner);
      const v = Math.abs(x) + y * 1.5 + (out ? 12 : 0) + 20 * taken.filter(z => touch(z, B, -0.3)).length;
      if (!best || v < best.v) best = { v, o, B };
    }
  taken.push(best.B);
  return {
    ...best,
    put: (x, y) => to(best.o[0] + x, best.o[1] + y),
    foot: to(0, 0),
    base: to(...best.o),
    c: to(best.o[0] + (x0 + x1) / 2, best.o[1] + (y0 + y1) / 2),
  };
}
function planPoints(P, C, p, lane) {
  const u = SYMBOL * C.s,
    lanes = new Map(),
    out = [],
    taken = [],
    side = (w, s) => w + '|' + s;
  for (const r of routes(p))
    for (const q of r.segs) if (q.wall) lanes.set(side(q.wall, q.side), Math.max(lanes.get(side(q.wall, q.side)) || 0, r.lane + 1));
  const ceiling = q => KINDS[q.kind].on === 'siling',
    pts = p.elec.points.map((q, i) => ({ q, no: i + 1, pos: pointPos(p, q) })).filter(q => q.pos);
  for (const e of pts.filter(e => ceiling(e.q))) {
    const c = C.at([e.pos.x, e.pos.y]),
      B = square(c, SYMBOL * (e.q.kind === 'kipas' ? 0.8 : 0.55)),
      r = SYMBOL / 2;
    P.circle(...c, r, 0, INK, '#ffffff');
    drawSymbol(P, planSymbol(e.q, u), (x, y) => C.at([e.pos.x + x, e.pos.y + y]), 1 / C.s);
    taken.push(B);
    out.push({ ...e, c, B });
  }
  for (const e of pts.filter(e => !ceiling(e.q))) {
    const depth = ((lanes.get(side(e.q.wall, e.q.side)) || 0) * lane + 1.2) * C.s,
      { put, B, foot, base, c } = placeSymbol(C, e.q, e.pos, depth, taken);
    P.line(...foot, ...base, 0.15, INK);
    drawSymbol(P, planSymbol(e.q, u), put, 1 / C.s);
    if (e.q.kind === 'db') P.poly(B, 0.6, INK);
    out.push({ ...e, B, c });
  }
  return out.sort((a, b) => a.no - b.no);
}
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
  const { lines, rings } = planRoutes(P, C, p, code, lane),
    pts = planPoints(P, C, p, lane),
    hard = lines.map(q => thick(q.a, q.b, 0.3));
  const walls = p.walls.map(w => thick(C.at(w.a), C.at(w.b), w.t / 2 / C.s));
  labelLines(P, lines, [...pts.map(q => q.B), ...rings, ...walls], codeSize(lane));
  const keep = [...P.boxes, ...pts.map(q => q.B)]; // kod litar dan simbol tak boleh ditutup nombor
  P.boxes.push(...pts.map(q => q.B), ...hard);
  C.solid = P.boxes;
  const letters = elecFaces(p).filter(f => f.extra || f.len > 300);
  planLetters(P, C, letters);
  for (const { q, no, c, B, pos } of pts) {
    const home = inRoomOf(C, [pos.x + pos.n[0] * 60, pos.y + pos.n[1] * 60], 3);
    placeTag(P, C.taken, c, B, no, q => home(q) && clearOf(keep, q), label(q));
  }
  planNames(P, C);
  legend(P, p, code);
  footNote(P);
  return { title: tr('Pelan wiring'), scale: '1:' + C.s, o: P.all() };
}

/* ---------- 2. pandangan dinding ---------- */
// Ukuran terus dari satu tepi: setiap nilai ditulis penuh, jadi tak perlu menambah. Nombor direnggangkan supaya tak bertindih.
function ordinates(P, vals, at, n, s) {
  const v = [...new Set(vals.map(Math.round))].sort((a, b) => a - b),
    gap = 2.9,
    pos = v.map(q => q / s),
    along = at(1000),
    zero = at(0);
  const L = gapOf(zero, along),
    d = [(along[0] - zero[0]) / L, (along[1] - zero[1]) / L],
    out = [];
  for (let i = 1; i < pos.length; i++) pos[i] = Math.max(pos[i], pos[i - 1] + gap); // tolak ke hadapan, kemudian tarik semula ke tengah kumpulan
  for (let i = pos.length - 1, max = Infinity; i >= 0; i--) {
    const back = i ? (v[i] - v[i - 1]) / s >= gap : true;
    pos[i] = Math.min(pos[i], max);
    max = pos[i] - gap;
    if (back) max = Infinity;
  }
  v.forEach((q, i) => {
    const a = at(q),
      k = pos[i],
      to = (m, u) => [zero[0] + d[0] * u + n[0] * m, zero[1] + d[1] * u + n[1] * m],
      u = q / s;
    P.line(a[0] + n[0] * 0.8, a[1] + n[1] * 0.8, ...to(2, u), 0.12, DIM);
    P.line(...to(2, u), ...to(4.5, k), 0.12, DIM);
    out.push(k);
    const [x, y] = to(5, k);
    n[0] ? P.text(x, y + 0.85, q, 2.4, { c: DIM }) : P.text(x + 0.85, y, q, 2.4, { c: DIM, r: -90 });
  });
  return out;
}
// Jalur di sepanjang konduit yang tersembunyi di belakang barang yang diskru pada dinding.
function riskZones(P, C, risky, conduits) {
  const { x, y, I } = C,
    pad = 50;
  for (const q of I.filter(q => risky.has(q.it.id)))
    for (const c of conduits) {
      const a = Math.max(q.a, c.s0 - (c.kind === 'turun' ? pad : 0)),
        b = Math.min(q.b, c.s1 + (c.kind === 'turun' ? pad : 0)),
        lo = Math.min(c.h0, c.h1),
        hi = Math.max(c.h0, c.h1);
      const z0 = Math.max(q.z0, lo - (c.kind === 'turun' ? 0 : pad)),
        z1 = Math.min(q.z1, hi + (c.kind === 'turun' ? 0 : pad));
      if (c.kind === 'siling' || b - a < 5 || z1 - z0 < 5) continue;
      const [X, Y, W, H] = [x(a), y(z1), x(b) - x(a), y(z0) - y(z1)];
      P.rect(X, Y, W, H, 0.25, RISK, '#fbe3e0', DASH);
      for (let k = 1.6; k < W + H; k += 1.6)
        P.line(X + Math.max(0, k - H), Y + Math.min(k, H), X + Math.min(k, W), Y + Math.max(0, k - W), 0.1, RISK);
    }
}
function wallRoutes(P, C, conduits, code) {
  const { x, y } = C,
    lines = [];
  for (const q of conduits) {
    const a = [x(q.s0), y(q.h0)],
      b = [x(q.s1), y(q.h1)],
      c = q.circuit.color;
    if (q.kind === 'tembus' || gapOf(a, b) < 0.3) continue;
    P.line(...a, ...b, 0.4, c, q.kind === 'siling' ? DASHED : undefined);
    lines.push({ a, b, c, code: code.get(q.circuit.id) });
  }
  for (const q of conduits) if (q.kind === 'tembus') ring(P, x(q.s0), y(q.h0), q.circuit.color);
  return lines;
}
function wallPoints(P, C, points) {
  return points.map(q => {
    const { w, h } = plate(q.pt),
      k = Math.max(1, (3 * C.s) / h),
      c = [C.x(q.s), C.y(q.h)],
      W = (w * k) / C.s / 2,
      H = (h * k) / C.s / 2; // simbol kecil dibesarkan kepada 3 mm kertas
    drawSymbol(P, elevSymbol(q.pt), (a, b) => [c[0] + (a * k) / C.s, c[1] - (b * k) / C.s], k / C.s, INK, q.pt.kind === 'db' ? 0.5 : 0.22);
    return {
      ...q,
      c,
      B: [
        [c[0] - W, c[1] - H],
        [c[0] + W, c[1] - H],
        [c[0] + W, c[1] + H],
        [c[0] - W, c[1] + H],
      ],
    };
  });
}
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
  const { D, E } = elecWall(p, f, code),
    C = wallLayout(D, X0, Y0, W, H, { t: 7, r: 14 }),
    { x, y, len, ht, s } = C,
    lane = wallLane(p, E, s),
    shown = elecOnFace(p, f, { rise: lane * s }).conduits;
  wallFrame(P, C, ' · ' + tr('atas: mm dari kiri · kanan: mm dari lantai'));
  wallItems(P, C, GHOST);
  riskZones(P, C, risky, shown);
  const lines = wallRoutes(P, C, shown, code),
    pts = wallPoints(P, C, E.points);
  labelLines(
    P,
    lines,
    pts.map(q => q.B),
    codeSize(lane),
  );
  const keep = [...P.boxes, ...pts.map(q => q.B)];
  wallDims(P, C, '');
  const drills = E.conduits.filter(q => ['turun', 'tembus'].includes(q.kind)).map(q => q.s0),
    level = E.conduits.some(q => q.kind !== 'siling') ? [ht - p.elec.drop] : [];
  ordinates(P, [...E.points.map(q => q.s), ...drills], v => [x(v), y(ht)], [0, -1], s);
  ordinates(P, [...E.points.map(q => q.h), ...level], v => [x(len), y(v)], [1, 0], s);
  P.boxes.push(...pts.map(q => q.B), ...lines.map(q => thick(q.a, q.b, 0.3)));
  const taken = [],
    home = inWall(C, 3);
  for (const q of pts) placeTag(P, taken, q.c, q.B, q.no, c => home(c) && clearOf(keep, c), q.label);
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
function checkTable(p) {
  const E = checks(p),
    level = { ralat: tr('Ralat'), amaran: tr('Amaran'), nota: tr('Nota') },
    no = new Map(p.elec.points.map((q, i) => [q.id, i + 1])),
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
    extra = checkTable(p),
    title = extra.length ? tr('Litar dan semakan') : tr('Jadual litar');
  const tables = [...pointTable(p, S, code), ...tableSheets(title, [circuitTable(p, S, code), ...extra])];
  for (const q of tables) {
    const P = pen();
    footNote(P);
    q.o.push(...P.all());
  }
  return [planSheet(p), ...wallSheets(p), ...tables];
}
