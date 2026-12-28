// Lukisan titik dan laluan atas kertas, dikongsi oleh wiring dan paip: garis, simbol, kod, nombor dan ukuran pada pelan dan pandangan dinding.
// Tiada teks tetap di sini; pemanggil memberi kod, petunjuk dan nota.
import { inside } from './model.js';
import { INK, DIM, GHOST, DASH, tw, square, gapOf, touch, box, placeTag } from './draw-kit.js';
import { planLetters, planNames, inRoomOf } from './draw-plan.js';
import { wallLayout, wallFrame, wallItems, wallDims, inWall } from './draw-wall.js';

const LANE = 1.7,
  SPREAD = 11,
  SYMBOL = 4,
  RISK = '#b3261e'; // LANE = jarak garis selari pada kertas, SPREAD = lebar berkas maksimum
export const DASHED = [1.6, 1];
export { RISK };

/* ---------- kecil ---------- */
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
function symbolBox(symbol) {
  return box(
    symbol.flatMap(([t, a, b, c, d]) =>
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
// Lukis simbol titik (planSymbol, elevSymbol). put(x, y) menukar koordinat simbol kepada kertas; k = skala.
export function drawSymbol(P, list, put, k, c = INK, w = 0.28) {
  for (const [t, ...a] of list) {
    if (t === 'r')
      P.poly([put(a[0], a[1]), put(a[0] + a[2], a[1]), put(a[0] + a[2], a[1] + a[3]), put(a[0], a[1] + a[3])], w, c, '#ffffff');
    if (t === 'c') P.circle(...put(a[0], a[1]), a[2] * k, w, c);
    if (t === 'l') P.line(...put(a[0], a[1]), ...put(a[2], a[3]), w, c);
  }
}
// Tulis kod litar atau sistem di atas garis yang cukup panjang, di tempat yang tak menutup garis atau kod lain.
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
// Jarak garis selari: lebih rapat apabila banyak lorong.
export const laneGap = lanes => Math.max(1.1, Math.min(LANE, SPREAD / Math.max(1, ...lanes.map(n => n + 1))));
const codeSize = lane => Math.max(1.6, Math.min(2, lane * 1.25));
export const ring = (P, x, y, c) => P.circle(x, y, 0.95, 0.35, c, '#ffffff');

/* ---------- pelan ---------- */
// Laluan pada pelan. runs = [{ color, code, segs, arrows }]; pulangkan garis untuk labelLines() dan kotak tanda tembus.
function planRuns(P, C, runs) {
  const lines = [],
    drops = [],
    rings = [];
  for (const { color: c, code, segs, arrows = [], dash } of runs) {
    for (const q of segs) {
      const a = C.at(q.a),
        b = C.at(q.b);
      if (q.kind === 'turun') {
        drops.push([a, c]);
        continue;
      }
      if (gapOf(a, b) < 0.3) continue;
      P.line(...a, ...b, 0.4, c, dash || (q.kind === 'siling' ? DASHED : undefined));
      lines.push({ a, b, c, code });
      if (q.kind === 'tembus') rings.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, c]);
    }
    for (const q of arrows) fallArrow(P, C.at(q.at), q.dir, c);
  }
  for (const [a, c] of drops) P.circle(...a, 0.65, 0.1, c, c);
  for (const q of rings) ring(P, ...q);
  return { lines, rings: rings.map(([x, y]) => square([x, y], 1)) };
}
// Anak panah arah jatuh di atas garis.
export function fallArrow(P, [x, y], [dx, dy], c) {
  const to = (f, s) => [x + dx * f - dy * s, y + dy * f + dx * s];
  P.poly([to(1.5, 0), to(-0.9, 1), to(-0.9, -1)], 0.1, c, c);
}
// Simbol titik dinding berdiri di hadapan berkas laluan, dengan garis halus ke kedudukan sebenar pada dinding.
function placeSymbol(C, symbol, pos, depth, taken) {
  const u = SYMBOL * C.s,
    n = pos.n,
    d = [-n[1], n[0]],
    [x0, y0, x1, y1] = symbolBox(symbol);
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
// Titik pada pelan. points = [{ q, pos }] mengikut nombor; runs = [{ lane, segs }]; look = { symbol, heavy, wide } (jenis bergaris tebal, jenis lebar).
function planPoints(P, C, points, runs, lane, look) {
  const u = SYMBOL * C.s,
    lanes = new Map(),
    out = [],
    taken = [],
    side = (w, s) => w + '|' + s;
  for (const r of runs)
    for (const q of r.segs) if (q.wall) lanes.set(side(q.wall, q.side), Math.max(lanes.get(side(q.wall, q.side)) || 0, r.lane + 1));
  const pts = points.filter(q => q.pos);
  for (const e of pts.filter(e => !e.pos.wall)) {
    const c = C.at([e.pos.x, e.pos.y]),
      B = square(c, SYMBOL * (look.wide?.includes(e.q.kind) ? 0.8 : 0.55));
    P.circle(...c, SYMBOL / 2, 0, INK, '#ffffff');
    drawSymbol(P, look.symbol(e.q, u), (x, y) => C.at([e.pos.x + x, e.pos.y + y]), 1 / C.s);
    taken.push(B);
    out.push({ ...e, c, B });
  }
  for (const e of pts.filter(e => e.pos.wall)) {
    const depth = ((lanes.get(side(e.q.wall, e.q.side)) || 0) * lane + 1.2) * C.s,
      symbol = look.symbol(e.q, u),
      { put, B, foot, base, c } = placeSymbol(C, symbol, e.pos, depth, taken);
    P.line(...foot, ...base, 0.15, INK);
    drawSymbol(P, symbol, put, 1 / C.s);
    if (look.heavy.includes(e.q.kind)) P.poly(B, 0.6, INK);
    out.push({ ...e, B, c });
  }
  return out.sort((a, b) => a.no - b.no);
}
// Laluan, titik, kod garis, huruf dinding, nombor dan nama bilik atas satu pelan. view = { points, runs, real, lane, look, faces, tag }
//   runs = laluan yang sudah dijarakkan untuk paparan; real = laluan dengan lorongnya; tag(q) = kod di bawah nombor
export function planLayer(P, C, { points, runs, real, lane, look, faces, tag }) {
  const { lines, rings } = planRuns(P, C, runs),
    pts = planPoints(P, C, points, real, lane, look),
    hard = lines.map(q => thick(q.a, q.b, 0.3)),
    walls = C.p.walls.map(w => thick(C.at(w.a), C.at(w.b), w.t / 2 / C.s));
  labelLines(P, lines, [...pts.map(q => q.B), ...rings, ...walls], codeSize(lane));
  const keep = [...P.boxes, ...pts.map(q => q.B)]; // kod garis dan simbol tak boleh ditutup nombor
  P.boxes.push(...pts.map(q => q.B), ...hard);
  C.solid = P.boxes;
  planLetters(P, C, faces);
  for (const { q, no, c, B, pos } of pts) {
    const home = inRoomOf(C, [pos.x + pos.n[0] * 60, pos.y + pos.n[1] * 60], 3);
    placeTag(P, C.taken, c, B, no, q => home(q) && clearOf(keep, q), tag(q));
  }
  planNames(P, C);
}

/* ---------- pandangan dinding ---------- */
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
// conduits = [{ kind, s0, h0, s1, h1, color, code }]
function wallRuns(P, C, conduits) {
  const { x, y } = C,
    lines = [];
  for (const q of conduits) {
    const a = [x(q.s0), y(q.h0)],
      b = [x(q.s1), y(q.h1)],
      c = q.color;
    if (q.kind === 'tembus' || gapOf(a, b) < 0.3) continue;
    P.line(...a, ...b, 0.4, c, q.dash || (q.kind === 'siling' ? DASHED : undefined));
    lines.push({ a, b, c, code: q.code });
  }
  for (const q of conduits) if (q.kind === 'tembus') ring(P, x(q.s0), y(q.h0), q.color);
  return lines;
}
// Titik pada pandangan dinding; w dan hh = saiz sebenar plat.
function wallPoints(P, C, points, look) {
  return points.map(q => {
    const { w, hh: h } = q,
      k = Math.max(1, (3 * C.s) / h),
      c = [C.x(q.s), C.y(q.h)],
      W = (w * k) / C.s / 2,
      H = (h * k) / C.s / 2; // simbol kecil dibesarkan kepada 3 mm kertas
    drawSymbol(
      P,
      look.symbol(q.pt),
      (a, b) => [c[0] + (a * k) / C.s, c[1] - (b * k) / C.s],
      k / C.s,
      INK,
      look.heavy.includes(q.pt.kind) ? 0.5 : 0.22,
    );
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
// Satu pandangan dinding dengan titik dan laluan. view = { D, points, lines, risky, lane, look, sub, holes, levels }
//   D = wallData() yang sudah diberi petunjuk; lines(C) = laluan untuk paparan; holes, levels = ukuran tambahan dari kiri dan dari lantai
export function wallLayer(P, X0, Y0, W, H, { D, points, lines: shown, risky, lane, look, sub, holes, levels }) {
  const C = wallLayout(D, X0, Y0, W, H, { t: 7, r: 14 }),
    { x, y, len, ht, s } = C,
    gap = lane(s),
    conduits = shown(gap * s);
  wallFrame(P, C, ' · ' + sub);
  wallItems(P, C, GHOST);
  riskZones(P, C, risky, conduits);
  const lines = wallRuns(P, C, conduits),
    pts = wallPoints(P, C, points, look);
  labelLines(
    P,
    lines,
    pts.map(q => q.B),
    codeSize(gap),
  );
  const keep = [...P.boxes, ...pts.map(q => q.B)];
  wallDims(P, C, '');
  ordinates(P, [...points.map(q => q.s), ...holes], v => [x(v), y(ht)], [0, -1], s);
  ordinates(P, [...points.map(q => q.h), ...levels], v => [x(len), y(v)], [1, 0], s);
  P.boxes.push(...pts.map(q => q.B), ...lines.map(q => thick(q.a, q.b, 0.3)));
  const taken = [],
    home = inWall(C, 3);
  for (const q of pts) placeTag(P, taken, q.c, q.B, q.no, c => home(c) && clearOf(keep, c), q.label);
  return C;
}
