// Pelan lantai pada kertas: perabot, dinding, huruf dinding, ukuran dan nama bilik. Dikongsi oleh pelan lantai dan pelan wiring.
import { swings, doorLines, doorArea } from './doors.js';
import { rooms, openingsOnFace, wallDir, toWorld, wallLen, corners, inside } from './model.js';
import { defOf, symbol, nameOf } from './catalog.js';
import { t as tr, addEN } from './i18n.js';
import { PW, PH, MX, TB, INK, DIM, SOFT, DASH, tw, wrap, square, gapOf, touch, box, pick, pen, placeTag } from './draw-kit.js';

addEN({
  'Pelan lantai': 'Floor plan',
  'Dinding yang tidak menutup bilik diukur ke garis tengah dinding.':
    'Walls that do not enclose a room are dimensioned to the wall centre line.',
});
const BLOCK = '#33353c';
const onWall = (w, u, v = 0) => {
  const d = wallDir(w);
  return [w.a[0] + d[0] * u - d[1] * v, w.a[1] + d[1] * u + d[0] * v];
};
const edges = o => [o.pos - o.w / 2, o.pos + o.w / 2];
const wallOpenings = (p, w) => p.openings.filter(o => o.wall === w.id);

// [engsel, ...lengkung daun] dalam mm bilik; sama arah dengan scene.js dan plan.js
function swingOf(w, o) {
  const h = w.t / 2,
    v = o.swing ? -1 : 1,
    k = o.flip ? -1 : 1,
    e = o.pos - (k * o.w) / 2;
  const leaf = i => {
    const t = (i * Math.PI) / 36;
    return onWall(w, e + k * Math.cos(t) * o.w, v * (h + Math.sin(t) * o.w));
  };
  return [onWall(w, e, v * h), ...Array.from({ length: 19 }, (_, i) => leaf(i))];
}
// Kawasan pintu dalam mm bilik, untuk dielak oleh teks
const doorZone = (w, o) => (swings(o) ? swingOf(w, o) : doorArea(o, w.t / 2).map(([u, v]) => onWall(w, u, v)));
function drawDoor(P, at, w, o) {
  if (swings(o)) {
    const [z, ...arc] = swingOf(w, o).map(at);
    P.line(...z, ...arc.at(-1), 0.3);
    for (let i = 1; i < arc.length; i++) P.line(...arc[i - 1], ...arc[i], 0.12);
    return;
  }
  for (const L of doorLines(o, w.t / 2)) {
    const pts = L.map(([u, v]) => at(onWall(w, u, v)));
    for (let i = 1; i < pts.length; i++) P.line(...pts[i - 1], ...pts[i], 0.25);
  }
}
export function looseWalls(p) {
  const used = new Set(rooms(p).flatMap(r => r.faces.flatMap(f => f.walls)));
  return p.walls.filter(w => !used.has(w.id));
}
// Sekatan yang bercantum pada muka f, sebagai julat dari kiri.
export function stubs(p, f) {
  return looseWalls(p)
    .flatMap(w => [
      [w, w.a, w.b],
      [w, w.b, w.a],
    ])
    .flatMap(([w, a, b]) => {
      const r = [a[0] - f.p[0], a[1] - f.p[1]],
        u = r[0] * f.d[0] + r[1] * f.d[1],
        k = r[0] * f.n[0] + r[1] * f.n[1];
      const sn = ((b[0] - a[0]) * f.n[0] + (b[1] - a[1]) * f.n[1]) / wallLen(w),
        touches = k <= 0 && k > -251 && u > 0 && u < f.len && sn > 0.5;
      return touches ? [[Math.round(u - w.t / 2 / sn), Math.round(u + w.t / 2 / sn)]] : [];
    });
}

// Skala dan kedudukan pelan. at([x, y]) menukar mm bilik kepada mm kertas; reserve = lebar kosong di kanan untuk petunjuk.
// frame = kawasan kertas [x, y, lebar, tinggi].
// taken = pusat nombor dan huruf, solid = bentuk yang patut dielak oleh huruf dan nama bilik.
export function planLayout(p, reserve = 0, frame = [MX, MX, PW - 2 * MX, PH - TB - 2 * MX]) {
  const doors = p.openings
    .filter(o => o.kind === 'door')
    .map(o =>
      doorZone(
        p.walls.find(w => w.id === o.wall),
        o,
      ),
    );
  const ends = p.walls.flatMap(w => [w.a, w.b]),
    A = box(ends),
    C = box([...ends, ...doors.flat(), ...p.items.flatMap(corners)]);
  const [X0, Y0, , H] = frame,
    W = frame[2] - reserve;
  const extent = s => [
    Math.min(A[0] / s - 24, C[0] / s - 6),
    Math.min(A[1] / s - 22, C[1] / s - 4),
    Math.max(A[2] / s + 24, C[2] / s + 6),
    Math.max(A[3] / s + 22, C[3] / s + 4),
  ];
  const s = pick(s => {
      const e = extent(s);
      return e[2] - e[0] <= W && e[3] - e[1] <= H;
    }),
    e = extent(s);
  const ox = X0 + (W - e[2] - e[0]) / 2,
    oy = Y0 + (H - e[3] - e[1]) / 2,
    at = q => [ox + q[0] / s, oy + q[1] / s];
  const solid = [...p.items.filter(i => !defOf(i.type).flat).map(i => corners(i).map(at)), ...doors.map(D => D.map(at))];
  return { p, s, at, R: rooms(p), A, taken: [], solid };
}

export function planItems(P, { p, at, s }, color) {
  const draw = (it, c) => {
    const w = (x, y) => at(toWorld(it, x, y)),
      dash = it.z > 1000 ? DASH : undefined;
    for (const [k, ...a] of symbol(it)) {
      if (k === 'r')
        P.poly([w(a[0], a[1]), w(a[0] + a[2], a[1]), w(a[0] + a[2], a[1] + a[3]), w(a[0], a[1] + a[3])], 0.16, c, undefined, dash);
      if (k === 'p')
        P.poly(
          a[0].map(q => w(...q)),
          0.16,
          c,
        );
      if (k === 'c') P.circle(...w(a[0], a[1]), a[2] / s, 0.16, c);
      if (k === 'l') P.line(...w(a[0], a[1]), ...w(a[2], a[3]), 0.12, c, dash);
    }
  };
  const flat = it => defOf(it.type).flat;
  for (const it of p.items) if (flat(it)) draw(it, color || SOFT);
  for (const it of p.items) if (!flat(it)) draw(it, color || (defOf(it.type).hang ? SOFT : INK));
}

/* ---------- dinding ---------- */
// Isi bahagian luar penjuru w–v pada hujung a/b supaya sudut serong pun tertutup.
function wallCorner(P, at, w, v, a, b) {
  const c = a ? w.b : w.a;
  if (gapOf(c, b ? v.b : v.a) >= 2) return;
  const d1 = wallDir(w).map(q => (a ? -q : q)),
    d2 = wallDir(v).map(q => (b ? -q : q)),
    cr = d1[0] * d2[1] - d1[1] * d2[0];
  if (Math.abs(cr) < 0.17) return;
  const g = Math.sign(cr),
    m1 = [d1[1] * g, -d1[0] * g],
    m2 = [-d2[1] * g, d2[0] * g],
    h1 = w.t / 2,
    h2 = v.t / 2;
  const k = m1[0] * m2[0] + m1[1] * m2[1],
    z = 1 - k * k,
    f = (h1 - k * h2) / z,
    j = (h2 - k * h1) / z;
  const to = (i, l) => at([c[0] + m1[0] * i + m2[0] * l, c[1] + m1[1] * i + m2[1] * l]);
  P.poly([to(0, 0), to(h1, 0), to(f, j), to(0, h2)], 0.1, BLOCK, BLOCK);
}
function wallBody(P, p, at, w) {
  const h = w.t / 2,
    q = (u, v) => at(onWall(w, u, v)),
    O = wallOpenings(p, w).sort((a, b) => a.pos - b.pos);
  const block = (a, b, ...ink) => P.poly([q(a, -h), q(b, -h), q(b, h), q(a, h)], ...ink);
  let u = 0;
  for (const [a, b] of [...O.map(edges), [wallLen(w)]]) {
    if (a > u) block(u, a, 0.1, BLOCK, BLOCK);
    u = b;
  }
  for (const o of O) {
    const [a, b] = edges(o);
    if (o.kind === 'window') {
      block(a, b, 0.2, INK, '#ffffff');
      P.line(...q(a, 0), ...q(b, 0), 0.2);
      continue;
    }
    drawDoor(P, at, w, o);
  }
}
// Dinding, pintu dan tingkap sahaja.
export function planWalls(P, { p, at }) {
  p.walls.forEach((w, i) => {
    for (const v of p.walls.slice(i + 1)) for (const a of [0, 1]) for (const b of [0, 1]) wallCorner(P, at, w, v, a, b);
  });
  for (const w of p.walls) wallBody(P, p, at, w);
}
// Huruf dinding (A, B, …), di tempat yang tiada barang.
export function planLetters(P, { at, R, taken, solid }, faces = R.flatMap(r => r.faces)) {
  for (const f of faces) {
    const I = f.room.inner?.map(at),
      { n, d } = f;
    let c,
      cost = 1e9;
    for (const k of [5.6, 10, 15])
      for (const t of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82, 0.1, 0.9]) {
        const m = at([f.p[0] + d[0] * f.len * t, f.p[1] + d[1] * f.len * t]),
          q = [m[0] + n[0] * k, m[1] + n[1] * k],
          B = square(q, 3);
        const crowd =
          30 * solid.filter(z => touch(z, B, 0)).length + (taken.some(z => gapOf(z, q) < 6) ? 200 : 0) + (!I || inside(q, I) ? 0 : 90);
        const v = Math.abs(t - 0.5) * 10 + k + crowd;
        if (v < cost) {
          cost = v;
          c = q;
        }
      }
    P.poly(
      [
        [c[0] - n[0] * 5, c[1] - n[1] * 5],
        [c[0] + d[0] * 2.6, c[1] + d[1] * 2.6],
        [c[0] - d[0] * 2.6, c[1] - d[1] * 2.6],
      ],
      0.1,
      DIM,
      DIM,
    );
    taken.push(c);
    P.circle(...c, 2.8, 0.2, DIM, '#ffffff');
    P.text(c[0], c[1] + 1, f.label, f.label.length > 1 ? 2.4 : 2.9, { a: 'middle', b: 1, c: DIM });
  }
}

/* ---------- ukuran ---------- */
// openings = false: panjang dinding sahaja, tanpa pintu, tingkap dan sekatan.
export function planDims(P, { p, s, at, R, A }, openings = true) {
  const outer = [],
    inner = [],
    seen = new Set();
  const along = f => u => at([f.p[0] + f.d[0] * u, f.p[1] + f.d[1] * u]);
  const cuts = f => (openings ? [...openingsOnFace(p, f).flatMap(({ o, s: u }) => [u - o.w / 2, u + o.w / 2]), ...stubs(p, f).flat()] : []);
  const shared = (r, f) => R.some(q => q !== r && q.faces.some(g => g.walls.some(w => f.walls.includes(w))));
  for (const r of R) for (const f of r.faces) (shared(r, f) ? inner : outer).push([r, f]);
  for (const [, f] of outer) {
    const n = [-f.n[0], -f.n[1]],
      O = cuts(f),
      at = along(f);
    let g = p.walls.find(w => w.id === f.walls[0]).t / s + 2;
    if (O.length) g = P.chain([0, f.len, ...O], at, n, g, s);
    P.dim(at(0), at(f.len), n, g, f.len);
  }
  for (const [r, f] of inner) {
    // dinding dikongsi: diukur dari dalam bilik, sekali sahaja
    const span = R.indexOf(r) + '/' + f.len,
      parallel = g => Math.abs(g.d[0] * f.d[0] + g.d[1] * f.d[1]) > 0.99;
    const known = seen.has(span) || outer.some(([q, g]) => q === r && g.len === f.len && parallel(g));
    const fresh = openings ? openingsOnFace(p, f).filter(({ o }) => !seen.has(o.id)) : [];
    if (known && !fresh.length) continue;
    fresh.forEach(({ o }) => seen.add(o.id));
    seen.add(span);
    P.chain([0, f.len, ...cuts(f)], along(f), f.n, 9, s);
  }
  for (const w of looseWalls(p)) {
    const d = wallDir(w),
      L = Math.round(wallLen(w)),
      O = openings ? wallOpenings(p, w).flatMap(edges) : [],
      pt = u => at(onWall(w, u));
    let n = [-d[1], d[0]],
      g = w.t / 2 / s + 1; // di sebelah luar pelan
    if (n[0] * (A[0] + A[2] - w.a[0] - w.b[0]) + n[1] * (A[1] + A[3] - w.a[1] - w.b[1]) > 0) n = n.map(q => -q);
    if (O.length) g = P.chain([0, L, ...O], pt, n, g, s);
    P.dim(pt(0), pt(L), n, g, L);
  }
}

/* ---------- nama bilik ---------- */
// Tempat paling dekat dengan tengah bilik yang bebas untuk nama dan luas; v ≥ 200 bermakna masih bertindih.
function nameSpot(r, { at, taken, solid }, boxes, area) {
  const m = at(r.c),
    I = r.inner.map(at),
    [X0, Y0, X1, Y1] = box(I),
    avoid = [...solid, ...boxes, ...taken.map(t => square(t, 3))];
  let best = null;
  for (const [size, max] of [
    [3.8, 200],
    [3.8, 34],
    [3, 26],
    [2.5, 20],
  ]) {
    // kalau sempit, dipecahkan atau dikecilkan
    const L = wrap(nameOf(r.name), size, max, 1),
      lh = size * 1.2,
      h = (L.length * lh + 4.6) / 2;
    const w = Math.max(...L.map(t => tw(t, size, 1)), tw(area, 2.8)) / 2 + 1;
    for (let i = 1; i < 30; i++)
      for (let j = 1; j < 30; j++) {
        const q = [X0 + ((X1 - X0) * i) / 30, Y0 + ((Y1 - Y0) * j) / 30];
        const B = [
          [q[0] - w, q[1] - h],
          [q[0] + w, q[1] - h],
          [q[0] + w, q[1] + h],
          [q[0] - w, q[1] + h],
        ];
        if (!B.every(z => inside(z, I))) continue;
        const v = gapOf(q, m) + 200 * avoid.filter(z => touch(z, B, 0)).length;
        if (!best || v < best.v) best = { v, q, L, size, lh, h };
      }
    if (best?.v < 200) break;
    if (!best && size === 2.5) best = { q: m, L, size, lh, h };
  }
  return best;
}
export function planNames(P, C) {
  for (const r of C.R) {
    const area = (r.area / 1e6).toFixed(1) + ' m²',
      { q, L, size, lh, h } = nameSpot(r, C, P.boxes, area);
    L.forEach((t, i) => P.note(q[0], q[1] - h + lh * (i + 0.8), t, size, { a: 'middle', b: 1 }));
    P.note(q[0], q[1] + h - 1, area, 2.8, { a: 'middle' });
  }
}
// Untuk placeTag: nombor disukai di dalam bilik titik q itu sendiri.
export function inRoomOf(C, q, half = 2.6) {
  const I = C.R.find(r => inside(q, r.inner))?.inner.map(C.at);
  return c => !I || square(c, half).every(z => inside(z, I));
}

export function planSheet(p) {
  const P = pen(),
    C = planLayout(p);
  planItems(P, C);
  planWalls(P, C);
  planLetters(P, C);
  planDims(P, C);
  p.items.forEach((it, i) => {
    const c = [it.x, it.y];
    placeTag(P, C.taken, C.at(c), corners(it).map(C.at), i + 1, inRoomOf(C, c));
  });
  if (looseWalls(p).length)
    P.text(MX, PH - MX - TB + 2, tr('Dinding yang tidak menutup bilik diukur ke garis tengah dinding.'), 2.5, { c: SOFT });
  planNames(P, C);
  return { title: tr('Pelan lantai'), scale: '1:' + C.s, o: P.all() };
}
