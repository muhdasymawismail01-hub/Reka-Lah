// Rangkaian pada dinding: muka dinding, kedudukan titik dan laluan paip. Dikongsi oleh wiring.js dan pipe.js. Tulen: tiada DOM atau three.js.
// Titik q berada pada dinding { wall, side, pos, h } atau bebas dalam bilik { x, y } (tanpa `wall`).
import { cross, dist, dot, inside, sub, unit } from './geometry.js';
import { wallGaps } from './items.js';
import { wallDir, wallLen } from './walls.js';
import { allFaces, rooms } from './rooms.js';

export const same = (a, b) => Math.abs(a[0] - b[0]) <= 1 && Math.abs(a[1] - b[1]) <= 1;
export const clampN = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
export const isFree = q => !q.wall;

/* ---------- graf muka dinding ---------- */
// Setiap dinding ada dua muka. Muka disambung di penjuru dengan cara sama seperti rooms(), jadi laluan menyusur dinding bilik.
let gm = {};
export function graph(p) {
  const key = JSON.stringify([p.walls, p.rooms]);
  if (gm.key === key && gm.walls === p.walls) return gm.val; // undo memberi objek dinding baharu
  const R = rooms(p);
  const H = p.walls.flatMap(w => {
    const d = wallDir(w),
      L = wallLen(w);
    return [1, -1].map(side => ({
      w,
      side,
      L,
      d,
      n: [-d[1] * side, d[0] * side],
      a: side > 0 ? w.a : w.b,
      b: side > 0 ? w.b : w.a,
      dir: [d[0] * side, d[1] * side],
    }));
  });
  const ang = v => Math.atan2(v[1], v[0]),
    map = new Map(H.map(h => [h.w.id + '|' + h.side, h]));
  for (const h of H) {
    const back = ang([-h.dir[0], -h.dir[1]]);
    let turn = 9;
    for (const c of H)
      if (same(c.a, h.b)) {
        let u = back - ang(c.dir);
        while (u <= 1e-6) u += 2 * Math.PI;
        if (u < turn) {
          turn = u;
          h.next = c;
        }
      }
  }
  for (const h of H) h.next.prev = h;
  for (const h of H) h.prev ||= H.find(c => c.w === h.w && c !== h);
  // kedudukan penjuru (mm dari w.a) apabila garis dianjak sejauh inset dari muka
  const cut = (h, q, inset, end) => {
    const k = cross(h.dir, q.dir),
      c = end ? h.b : h.a,
      base = end === h.side > 0 ? h.L : 0;
    if (Math.abs(k) < 0.05) return base;
    const o = g => [c[0] + g.n[0] * (g.w.t / 2 + inset), c[1] + g.n[1] * (g.w.t / 2 + inset)];
    return base + (cross(sub(o(q), o(h)), q.dir) / k) * h.side;
  };
  for (const h of H) {
    h.ends = inset => {
      const u = [cut(h, h.prev, inset, false), cut(h, h.next, inset, true)];
      return h.side > 0 ? u : u.reverse();
    };
    [h.lo, h.hi] = h.ends(0);
    if (h.lo > h.hi) h.lo = h.hi = (h.lo + h.hi) / 2;
    const soft = q => q.w !== h.w && Math.abs(cross(h.dir, q.dir)) < 0.05;
    [h.softLo, h.softHi] = h.side > 0 ? [soft(h.prev), soft(h.next)] : [soft(h.next), soft(h.prev)];
    const m = at(h, (h.lo + h.hi) / 2, 25);
    h.room = R.find(r => inside(m, r.poly)) || null;
  }
  const val = { H, R, of: q => map.get(q.wall + '|' + q.side), key: k => map.get(k) };
  gm = { key, walls: p.walls, val };
  return val;
}
export function at(h, pos, inset = 0) {
  const k = h.w.t / 2 + inset;
  return [h.w.a[0] + h.d[0] * pos + h.n[0] * k, h.w.a[1] + h.d[1] * pos + h.n[1] * k];
}

/* ---------- titik ---------- */
// freeH: tinggi titik bebas (siling atau lantai).
export function pointPos(p, q, freeH = p.height) {
  if (isFree(q)) return { x: q.x, y: q.y, h: freeH, n: [0, 0], wall: null };
  const h = graph(p).of(q);
  if (!h) return null;
  const [x, y] = at(h, q.pos);
  return { x, y, h: q.h, n: h.n, wall: h.w };
}
export function pointRoom(p, q) {
  const G = graph(p);
  return isFree(q) ? G.R.find(r => inside([q.x, q.y], r.poly)) || null : G.of(q)?.room || null;
}
// Titik dinding kekal di dalam dindingnya; di sambungan segaris plat boleh merentas, di penjuru tidak.
export function fitPoint(p, q, w, hh) {
  const h = graph(p).of(q),
    m = w / 2;
  q.pos = Math.round(clampN(q.pos, h.lo + (h.softLo ? 0 : m), h.hi - (h.softHi ? 0 : m)));
  q.h = Math.round(clampN(q.h, hh / 2, p.height - hh / 2));
}
// Titik selepas jarak s berpindah ke dinding baru apabila dinding dipecahkan.
export function splitPoints(points, oldId, newId, s) {
  for (const q of points)
    if (q.wall === oldId && q.pos > s) {
      q.wall = newId;
      q.pos = Math.round(q.pos - s);
    }
}
const r10 = v => Math.round(v / 10) * 10;
// Tempat bebas paling dekat dengan kursor, sejajar dengan tengah bilik dan titik bebas lain.
export function snapFree(p, x, y, others) {
  const o = [r10(x), r10(y)],
    r = graph(p).R.find(q => inside([x, y], q.inner)),
    S = [...(r ? [r.c] : []), ...others.map(q => [q.x, q.y])];
  [x, y].forEach((v, i) => {
    let near = 121;
    for (const s of S)
      if (Math.abs(s[i] - v) < near && dist(s, [x, y]) < 4000) {
        near = Math.abs(s[i] - v);
        o[i] = Math.round(s[i]);
      }
  });
  return { x: o[0], y: o[1] };
}
// Muka dinding paling dekat dengan kursor untuk plat w × hh.
export function snapWall(p, x, y, { w, hh, h: height }) {
  const G = graph(p);
  let best = null;
  for (const h of G.H) {
    const q = sub([x, y], h.w.a),
      pos = clampN(dot(q, h.d), h.lo, h.hi),
      out = !h.room && G.R.length; // muka luar rumah hanya kalau kursor jelas di luar
    const gap = dist(at(h, pos), [x, y]) + (dot(q, h.n) < 0 ? 60 : 0) + (out ? 150 : 0);
    if (!best || gap < best.gap) best = { h, pos, gap };
  }
  if (!best) return null;
  const { h } = best,
    m = w / 2;
  return {
    wall: h.w.id,
    side: h.side,
    pos: Math.round(clampN(r10(best.pos), h.lo + m, h.hi - m)),
    h: Math.round(Math.min(height, p.height - hh / 2)),
  };
}

// Jarak titik bebas ke dinding terdekat dan ke dinding terdekat yang serenjang dengannya: [{ f, gap }]
export function freeGaps(p, q) {
  const G = q.wall ? [] : wallGaps(p, { x: q.x, y: q.y, rot: 0, w: 0, d: 0 }).sort((a, b) => a.gap - b.gap);
  const other = G.find(z => Math.abs(dot(z.f.d, G[0].f.d)) < 0.7);
  return [G[0], other].filter(Boolean);
}
// Alih titik bebas supaya jaraknya ke dinding i dalam freeGaps() menjadi `gap`.
export function moveFree(p, q, i, gap) {
  const g = freeGaps(p, q)[i];
  if (!g) return;
  q.x = Math.round(q.x + g.f.n[0] * (gap - g.gap));
  q.y = Math.round(q.y + g.f.n[1] * (gap - g.gap));
}
// Alih titik dinding selebar w ke s mm dari kiri muka f.
export function moveOnFace(p, q, f, w, s) {
  Object.assign(q, placeOnFace(p, f, Math.max(w / 2, Math.min(f.len - w / 2, s))));
}

/* ---------- muka bilik ---------- */
export const onFace = (f, h) => !!h && f.walls.includes(h.w.id) && dot(f.n, h.n) > 0.5;
// Semua muka bilik, ditambah muka partition (atau dinding tanpa bilik) yang ada titik – supaya setiap titik ada pandangan dinding.
// prefix = huruf depan label muka tambahan itu.
export function pointFaces(p, points, prefix = 'P') {
  const F = allFaces(p).slice(),
    G = graph(p),
    has = new Set(points.filter(q => !isFree(q)).map(q => q.wall + '|' + q.side));
  let k = 0;
  for (const h of G.H)
    if (has.has(h.w.id + '|' + h.side) && !F.some(f => onFace(f, h))) {
      const a = at(h, h.lo),
        b = at(h, h.hi),
        [s, q] = h.side > 0 ? [a, b] : [b, a];
      F.push({
        p: s,
        q,
        d: h.dir,
        n: h.n,
        walls: [h.w.id],
        len: Math.round(dist(s, q)),
        label: prefix + ++k,
        room: h.room || { name: 'Luar bilik' },
        extra: true,
      });
    }
  return F;
}
export function faceOf(p, q, F) {
  if (isFree(q)) return null;
  const h = graph(p).of(q),
    f = F.find(g => onFace(g, h));
  return f ? { f, s: Math.round(dot(sub(at(h, q.pos), f.p), f.d)) } : null;
}
// Tempat s mm dari kiri muka f: { wall, side, pos }. Muka boleh terdiri daripada beberapa dinding segaris.
export function placeOnFace(p, f, s) {
  const xy = [f.p[0] + f.d[0] * s, f.p[1] + f.d[1] * s];
  for (const w of p.walls) {
    if (!f.walls.includes(w.id)) continue;
    const d = wallDir(w),
      pos = dot(sub(xy, w.a), d);
    if (pos >= -0.5 && pos <= wallLen(w) + 0.5)
      return { wall: w.id, side: dot([-d[1], d[0]], f.n) > 0 ? 1 : -1, pos: Math.round(pos) };
  }
  return null;
}

/* ---------- laluan ---------- */
const SIDE = 75; // jarak paip dari tepi bukaan apabila terpaksa turun di sebelah tingkap
const spans = (p, w) =>
  p.openings
    .filter(o => o.wall === w.id)
    .map(o => ({ o, s0: o.pos - o.w / 2, s1: o.pos + o.w / 2, z0: o.sill, z1: o.sill + o.h }));
// Cara paip turun ke titik: terus, di sebelah tingkap (low), atau tak boleh (stop) kerana titik berada dalam bukaan.
function dropOf(p, h, q, Z) {
  const O = spans(p, h.w),
    m = Math.min(q.h, Z),
    M = Math.max(q.h, Z),
    hit = u => O.find(o => u > o.s0 - 10 && u < o.s1 + 10 && o.z0 < M && o.z1 > m),
    b = hit(q.pos);
  if (!b) return { pos: q.pos, to: q.h };
  if (q.h < b.z0) {
    const c = [b.s0 - SIDE, b.s1 + SIDE]
      .filter(u => u >= h.lo + 10 && u <= h.hi - 10 && !hit(u))
      .sort((u, v) => Math.abs(u - q.pos) - Math.abs(v - q.pos));
    if (c.length) return { pos: c[0], to: q.h, low: q.pos };
  }
  return { pos: q.pos, to: Math.min(Z, b.z1), stop: true };
}
// kos: elak luar rumah, elak tembus dinding, elak lompat bukaan, suka kongsi laluan lain
const OUT = 5,
  THRU = 400,
  JUMP = 600,
  SHARE = 0.9,
  KEEP = 6;
const memo = new Map();
// net = { Z, H, points, runs: [{ id, roots, ends }], fixed, low }
//   Z = aras larian mendatar · H = aras sambungan ke titik bebas dan lompatan atas bukaan · points = semua titik rangkaian ini
//   roots, ends = id titik; setiap larian ialah pokok dari punca terdekat ke setiap hujung
//   fixed = paip tidak boleh naik semula (saliran): tiada lompatan atas bukaan dan tiada larian merentas bilik; low = aras terendah selepas jatuh
export function solveNet(p, net) {
  const key = JSON.stringify([p.walls, p.openings, p.height, p.rooms, net]),
    old = memo.get(key);
  if (old?.walls === p.walls) return old.val;
  const val = solve(p, net);
  memo.delete(key);
  memo.set(key, { walls: p.walls, val });
  if (memo.size > KEEP) memo.delete(memo.keys().next().value);
  return val;
}
function solve(p, { Z, H, points, runs, fixed = false, low = Z }) {
  const G = graph(p),
    climb = H - Z,
    N = [],
    W = p.walls,
    owners = new Map(
      points.map(q => [
        q.id,
        new Set(runs.filter(r => r.roots.includes(q.id) || r.ends.includes(q.id)).map(r => r.id)),
      ]),
    );
  // bukaan setinggi aras laluan (contoh pintu penuh ke siling): paip naik dan melintas atas siling
  const tall = new Map(
      W.map(w => [
        w,
        spans(p, w)
          .filter(o => o.z1 > low - 20 && o.z0 < Z + 20)
          .map(o => [o.s0 - SIDE, o.s1 + SIDE]),
      ]),
    ),
    inTall = (w, u) => tall.get(w).some(([a, b]) => u > a + 1 && u < b - 1);
  const S = new Map(G.H.map(h => [h, new Map()]));
  const st = (h, pos, end) => {
    pos = clampN(pos, h.lo, h.hi);
    const k = Math.round(pos),
      m = S.get(h);
    let n = m.get(k);
    if (!n) {
      n = { i: N.length, h, pos, adj: [] };
      N.push(n);
      m.set(k, n);
    }
    if (end) n.end ||= end;
    return n;
  };
  const link = (a, b, cost, len, x) => {
    const g = { a, b, cost, len, ...x, used: new Set() };
    a.adj.push(g);
    b.adj.push(g);
  };
  const clear = (a, b) =>
    !W.some(w => {
      const r = sub(b, a),
        s = sub(w.b, w.a),
        k = cross(r, s);
      if (Math.abs(k) < 1e-6) return false;
      const u = cross(sub(w.a, a), s) / k,
        v = cross(sub(w.a, a), r) / k;
      return u > 0 && u < 1 && v >= 0 && v <= 1;
    });
  const ray = (o, d, skip) => {
    let best = null;
    for (const h of G.H) {
      const k = dot(h.n, d);
      if (k > -0.2 || h.w === skip) continue;
      const len = dot(sub(at(h, 0), o), h.n) / k,
        u = dot(sub([o[0] + d[0] * len, o[1] + d[1] * len], h.w.a), h.d);
      if (len > 1 && u >= h.lo && u <= h.hi && (!best || len < best.len)) best = { h, pos: u, len };
    }
    return best;
  };
  for (const h of G.H) {
    st(h, h.lo, 'lo');
    st(h, h.hi, 'hi');
    for (const [a, b] of tall.get(h.w)) {
      st(h, a);
      st(h, b);
    }
  }
  const term = new Map();
  for (const q of points) {
    const h = !isFree(q) && G.of(q);
    if (!h) continue;
    const d = dropOf(p, h, q, Z);
    term.set(q.id, { q, d, n: st(h, d.pos) });
  }
  // titik bebas: larian serenjang dari dinding yang nampak titik itu; kalau tiada, sinar ikut arah dinding terdekat
  const C = points.filter(isFree),
    later = [];
  for (const q of C) {
    const c = [q.x, q.y],
      n = { i: N.length, c, own: owners.get(q.id), adj: [] },
      away = h => dist(at(h, clampN(dot(sub(c, h.w.a), h.d), h.lo, h.hi)), c);
    N.push(n);
    term.set(q.id, { q, n });
    let F = [];
    for (const h of G.H) {
      const r = sub(c, h.w.a),
        u = dot(r, h.d),
        k = dot(r, h.n) - h.w.t / 2;
      if (k > 0 && u > h.lo + 20 && u < h.hi - 20 && !inTall(h.w, u) && clear(c, at(h, u, 5)))
        F.push({ h, pos: u, len: k });
    }
    n.ax = G.H.reduce(
      (b, h) => {
        const v = away(h);
        return v < b[0] ? [v, h.d] : b;
      },
      [Infinity, [1, 0]],
    )[1];
    if (!F.length)
      F = [n.ax, [-n.ax[1], n.ax[0]]]
        .flatMap(d => [ray(c, d), ray(c, [-d[0], -d[1]])])
        .filter(f => f && !inTall(f.h.w, f.pos));
    for (const f of F) later.push([st(f.h, f.pos), n, f.len + climb, f.len]);
  }
  for (let i = 0; i < C.length; i++)
    for (let j = 0; j < i; j++) {
      const a = term.get(C[i].id).n,
        b = term.get(C[j].id).n;
      if (![...a.own].some(id => b.own.has(id)) || dist(a.c, b.c) > 8000) continue;
      const u = dot(sub(b.c, a.c), a.ax),
        bend = [
          [a.c[0] + a.ax[0] * u, a.c[1] + a.ax[1] * u],
          [b.c[0] - a.ax[0] * u, b.c[1] - a.ax[1] * u],
        ].find(m => clear(a.c, m) && clear(m, b.c));
      if (!bend) continue;
      const len = dist(a.c, bend) + dist(bend, b.c);
      link(a, b, len + 1, len, { k: 'cc', bend });
    }
  // kumpulan dinding yang tak bersentuh (partition berdiri sendiri): sambung melalui siling
  const grp = new Map(W.map(w => [w, w])),
    root = w => {
      while (grp.get(w) !== w) w = grp.get(w);
      return w;
    };
  for (const h of G.H) grp.set(root(h.w), root(h.next.w));
  if (new Set(W.map(root)).size > 1)
    for (const h of G.H)
      for (const [u, d] of [
        [(h.lo + h.hi) / 2, h.n],
        [h.lo, [-h.d[0], -h.d[1]]],
        [h.hi, h.d],
      ]) {
        const f = ray(at(h, u), d, h.w);
        if (f && root(f.h.w) !== root(h.w) && !inTall(h.w, u) && !inTall(f.h.w, f.pos))
          later.push([st(h, u), st(f.h, f.pos), f.len + 2 * climb + JUMP, f.len]);
      }
  if (!fixed) for (const [a, b, cost, len] of later) link(a, b, cost, len, { k: 'siling' });
  // tembus dinding: di stesen sedia ada, atau dekat penjuru
  for (const w of W) {
    const a = G.key(w.id + '|1'),
      b = G.key(w.id + '|-1'),
      lo = Math.max(a.lo, b.lo),
      hi = Math.min(a.hi, b.hi);
    if (hi - lo < 1) continue;
    const U = [
      ...(hi - lo > 300 ? [lo + 150, hi - 150] : [(lo + hi) / 2]),
      ...[...S.get(a).values(), ...S.get(b).values()].filter(n => !n.end).map(n => n.pos),
    ];
    for (const u of new Set(U.map(Math.round)))
      if (u >= lo && u <= hi && !inTall(w, u)) link(st(a, u), st(b, u), w.t + THRU, w.t, { k: 'tembus' });
  }
  const sorted = h => [...S.get(h).values()].sort((a, b) => a.pos - b.pos);
  for (const h of G.H) {
    const L = sorted(h),
      M = sorted(h.next),
      E = L.at(h.side > 0 ? -1 : 0),
      B = M.at(h.next.side > 0 ? 0 : -1);
    for (let i = 1; i < L.length; i++) {
      const len = L[i].pos - L[i - 1].pos,
        jump = inTall(h.w, (L[i].pos + L[i - 1].pos) / 2);
      if (jump && fixed) continue;
      link(L[i - 1], L[i], len * (!h.room && G.R.length ? OUT : 1) + (jump ? JUMP : 0), len, { k: 'dinding', h, jump });
    }
    const turn = dist(at(h, E.pos), at(h.next, B.pos));
    link(E, B, turn, turn, { k: 'bucu' });
    // simpang T: larian lurus menembusi hujung partition, tanpa membelok ke atas partition itu
    for (const g of G.H)
      if (g !== h.next && g.w !== h.w && same(g.a, h.b) && dot(g.dir, h.dir) > 0.999 && g.w.t === h.w.t) {
        const O = sorted(g).at(g.side > 0 ? 0 : -1),
          len = dist(at(h, E.pos), at(g, O.pos));
        if (dot(sub(at(g, O.pos), at(h, E.pos)), h.dir) > 1) link(E, O, len + THRU, len, { k: 'tembus', t: 1 });
      }
  }
  // setiap larian: pokok yang tumbuh dari punca, sentiasa ambil titik terdekat supaya titik berkongsi laluan utama
  const nodes = ids => ids.filter(id => term.has(id)).map(id => term.get(id).n),
    out = [];
  for (const c of runs) {
    const T = points.filter(q => c.ends.includes(q.id) && term.has(q.id));
    if (!T.length) continue;
    const start = nodes(c.roots),
      r = { id: c.id, T, G: new Set(), toward: new Map(), cut: [], used: [] };
    out.push(r);
    if (!start.length) {
      r.cut = T.map(q => q.id);
      continue;
    }
    const tree = new Set(start),
      left = new Set(T.map(q => term.get(q.id).n).filter(n => !tree.has(n)));
    while (left.size) {
      const { hit, from } = nearest(N, tree, left, c.id);
      if (!hit) break;
      for (let n = hit; !tree.has(n);) {
        const g = from[n.i];
        tree.add(n);
        left.delete(n);
        r.G.add(g);
        r.toward.set(n, g);
        n = g.a === n ? g.b : g.a;
      }
    }
    for (const g of r.G) g.used.add(c.id);
    r.cut = T.filter(q => left.has(term.get(q.id).n)).map(q => q.id);
    const live = new Set([...[...r.G].flatMap(g => [g.a, g.b]), ...T.map(q => term.get(q.id).n)]);
    r.used = c.roots.filter(id => term.has(id) && live.has(term.get(id).n));
  }
  lanesOf(out).forEach((k, i) => {
    out[i].lane = k;
  });
  return { out, term, Z, H };
}
// Dijkstra dari pokok sedia ada ke hujung terdekat yang belum bersambung.
function nearest(N, tree, left, id) {
  const D = new Float64Array(N.length).fill(Infinity),
    from = [],
    done = new Uint8Array(N.length),
    Q = heap();
  for (const n of tree) {
    D[n.i] = 0;
    Q.push(0, n);
  }
  for (let q; (q = Q.pop());) {
    const n = q[1];
    if (done[n.i]) continue;
    done[n.i] = 1;
    if (left.has(n)) return { hit: n, from };
    for (const g of n.adj) {
      const m = g.a === n ? g.b : g.a;
      if (done[m.i] || (m.own && !m.own.has(id))) continue;
      const v = D[n.i] + g.cost * (g.used.size ? SHARE : 1);
      if (v < D[m.i] - 1e-6) {
        D[m.i] = v;
        from[m.i] = g;
        Q.push(v, m);
      }
    }
  }
  return { hit: null, from };
}
// Lorong paparan setiap larian: dua larian yang berkongsi mana-mana muka dinding tak guna lorong sama.
export function lanesOf(out) {
  const faces = out.map(r => new Set([...r.G].filter(g => g.k === 'dinding').map(g => g.h))),
    lanes = [];
  faces.forEach((F, i) => {
    const bad = new Set(lanes.filter((_, j) => [...F].some(h => faces[j].has(h))));
    let k = 0;
    while (bad.has(k)) k++;
    lanes[i] = k;
  });
  return lanes;
}
function heap() {
  const h = [];
  return {
    push(k, v) {
      let i = h.push([k, v]) - 1;
      while (i) {
        const j = (i - 1) >> 1;
        if (h[j][0] <= h[i][0]) break;
        [h[i], h[j]] = [h[j], h[i]];
        i = j;
      }
    },
    pop() {
      const top = h[0],
        l = h.pop();
      if (h.length) {
        h[0] = l;
        for (let i = 0; ;) {
          let j = 2 * i + 1;
          if (j >= h.length) break;
          if (j + 1 < h.length && h[j + 1][0] < h[j][0]) j++;
          if (h[i][0] <= h[j][0]) break;
          [h[i], h[j]] = [h[j], h[i]];
          i = j;
        }
      }
      return top;
    },
  };
}

/* ---------- segmen ---------- */
// Kedudukan nod pada lorong paparan yang dianjak `inset` dari muka dinding.
function laneOf(p, inset) {
  const G = graph(p),
    lim = new Map(),
    ends = h => {
      if (!lim.has(h)) lim.set(h, h.ends(inset));
      return lim.get(h);
    };
  return n => {
    if (!inset) return n.pos;
    const a = ends(n.h);
    if (n.end) return a[n.end === 'lo' ? 0 : 1];
    const b = ends(G.key(n.h.w.id + '|' + -n.h.side));
    return clampN(n.pos, Math.max(a[0], b[0]), Math.min(a[1], b[1]));
  };
}
// Tukar pokok satu larian kepada segmen 3D { a, b: [x, y, tinggi], wall, side, kind }. inset dan rise hanya untuk paparan.
// kind: 'mendatar' | 'turun' (menegak) | 'siling' (merentas bilik) | 'tembus' (menembusi dinding pada aras).
export function emit(p, V, r, inset = 0, rise = 0) {
  const segs = [],
    Z = V.Z - rise,
    pos = laneOf(p, inset);
  const put = (a, b, kind, h, x) => {
    if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 0.5)
      segs.push({ a, b, wall: h?.w.id || null, side: h?.side || 0, kind, ...x });
  };
  const P = (n, z) => [...at(n.h, pos(n), inset), z],
    F = (n, z) => [...at(n.h, n.pos, inset), z],
    up = new Map();
  const reach = (n, z) => {
    const u = up.get(n) || [Z, Z];
    up.set(n, [Math.min(u[0], z), Math.max(u[1], z)]);
  };
  const run = new Map(),
    along = (h, a, b) => run.set(h, [...(run.get(h) || []), [Math.min(a, b), Math.max(a, b)]]);
  // dinding ke titik bebas atau ke dinding lain: garis lurus antara kedudukan sebenar, disambung ke lorong paparan
  const foot = n => {
    if (n.c) return [...n.c, V.H];
    reach(n, V.H);
    put(P(n, V.H), F(n, V.H), 'siling', n.h);
    const o = [...at(n.h, n.pos), V.H];
    put(F(n, V.H), o, 'siling', n.h);
    return o;
  };
  const DRAW = {
    dinding(g) {
      if (!g.jump) return along(g.h, pos(g.a), pos(g.b));
      reach(g.a, V.H);
      reach(g.b, V.H);
      put(P(g.a, V.H), P(g.b, V.H), 'siling', g.h);
    },
    bucu(g) {
      const a = P(g.a, Z),
        b = P(g.b, Z),
        n = g.a.h.n,
        k = dot(sub(b, a), n),
        m = [a[0] + n[0] * k, a[1] + n[1] * k, Z];
      put(a, m, 'mendatar', g.a.h); // tebal berbeza: langkah bersiku
      put(m, b, 'mendatar', g.a.h);
    },
    tembus(g) {
      const u = pos(g.a),
        w = pos(g.b),
        to = { wall: g.b.h.w.id, side: g.b.h.side };
      put(P(g.a, Z), g.t ? P(g.b, Z) : [...at(g.b.h, u, inset), Z], 'tembus', g.a.h, { to });
      if (!g.t && Math.abs(u - w) > 0.5) along(g.b.h, u, w);
    },
    cc(g) {
      const m = [...g.bend, V.H];
      put([...g.a.c, V.H], m, 'siling');
      put(m, [...g.b.c, V.H], 'siling');
    },
    siling: g => put(foot(g.a), foot(g.b), 'siling'),
  };
  for (const g of r.G) DRAW[g.k](g);
  for (const [h, L] of run) {
    L.sort((a, b) => a[0] - b[0]);
    let c = null;
    for (const q of [...L, null]) {
      if (c && q && q[0] <= c[1] + 0.5) {
        c[1] = Math.max(c[1], q[1]);
        continue;
      }
      if (c) put([...at(h, c[0], inset), Z], [...at(h, c[1], inset), Z], 'mendatar', h);
      c = q;
    }
  }
  if (r.cut.length < r.T.length)
    for (const id of [...r.used, ...r.T.map(q => q.id).filter(id => !r.cut.includes(id))]) {
      const { n, d } = V.term.get(id);
      if (!d) continue;
      reach(n, d.to);
      if (d.low !== undefined) put(P(n, d.to), [...at(n.h, d.low, inset), d.to], 'mendatar', n.h, { low: true });
    }
  for (const [n, [a, b]] of up) {
    if (a < Z) put(P(n, Z), P(n, a), 'turun', n.h);
    if (b > Z) put(P(n, Z), P(n, b), 'turun', n.h);
  }
  return segs;
}
// Arah aliran ke punca, untuk saliran: [{ at: [x, y], dir }] pada tengah setiap larian lurus. inset sama seperti emit().
export function flowOf(p, r, inset = 0) {
  const pos = laneOf(p, inset),
    P = n => (n.c ? n.c : at(n.h, pos(n), inset)),
    out = [];
  const pieces = [...r.toward].flatMap(([n, g]) => {
    const path = [P(n), ...(g.k === 'cc' ? [g.bend] : []), P(g.a === n ? g.b : g.a)];
    return path.slice(1).map((b, i) => ({ a: path[i], b }));
  });
  const live = pieces.filter(q => dist(q.a, q.b) > 1).map(q => ({ ...q, d: unit(sub(q.b, q.a)) })),
    follows = (q, k) => k !== q && same(q.b, k.a) && dot(q.d, k.d) > 0.999;
  for (const q of live) {
    if (live.some(k => follows(k, q))) continue; // bukan hulu larian lurus ini
    let end = q;
    for (let k; (k = live.find(k => follows(end, k))); ) end = k;
    const L = dist(q.a, end.b),
      n = Math.max(1, Math.round(L / 2500));
    if (L >= 250) for (let i = 0; i < n; i++) out.push({ at: q.a.map((v, j) => v + q.d[j] * L * ((i + 0.5) / n)), dir: q.d });
  }
  return out;
}
// Jarak mendatar dari titik ke punca sepanjang laluan, untuk mengira jatuh.
export function distanceTo(V, r, id) {
  let n = V.term.get(id).n,
    sum = 0;
  for (let g; (g = r.toward.get(n)); n = g.a === n ? g.b : g.a) sum += g.len;
  return sum;
}
export const lengthOf = segs =>
  segs.reduce((s, q) => s + Math.hypot(q.a[0] - q.b[0], q.a[1] - q.b[1], q.a[2] - q.b[2]), 0);

/* ---------- pandangan dinding ---------- */
// Segmen pada muka f: [{ run, kind, s0, h0, s1, h1 }], s dari kiri dan h dari lantai. runs = [{ segs, Z }] daripada emit().
// rise > 0 menganjak larian selari untuk paparan sahaja; order = susunan larian dalam anjakan itu.
export function runsOnFace(p, f, runs, { rise = 0, order = runs } = {}) {
  const G = graph(p),
    s = q => dot(sub(q, f.p), f.d);
  const here = q => q.wall && (onFace(f, G.key(q.wall + '|' + q.side)) || (q.to && onFace(f, G.of(q.to))));
  const C = runs.flatMap(run =>
    run.segs
      .filter(here)
      .map(q => ({ run, kind: q.kind, s0: s(q.a), h0: q.a[2], s1: s(q.b), h1: q.b[2], ...(q.low && { low: true }) })),
  );
  for (const q of C) if (q.kind === 'tembus') q.s0 = q.s1 = clampN(q.s0, 0, f.len); // satu tanda pada muka ini
  const turned = q => (q.s0 > q.s1 ? { ...q, s0: q.s1, s1: q.s0, h0: q.h1, h1: q.h0 } : q),
    out = [];
  // gabung larian segaris yang terpecah di sambungan dinding
  for (const q of C.map(turned).sort((a, b) => a.s0 - b.s0)) {
    const joins = c => c.kind === q.kind && c.run === q.run && Math.abs(c.h0 - q.h0) < 1 && q.s0 <= c.s1 + 1,
      m = q.kind === 'mendatar' && out.find(joins);
    if (m) m.s1 = Math.max(m.s1, q.s1);
    else out.push(q);
  }
  if (rise)
    spread(
      out,
      order.filter(r => out.some(q => q.run === r)),
      rise,
    );
  return out;
}
function spread(out, order, rise) {
  const V = out.filter(q => q.kind === 'turun'),
    seen = new Set(),
    move = [],
    level = (q, v) => Math.abs(v - q.run.Z) < 1;
  for (const v of V) {
    if (seen.has(v)) continue;
    const g = V.filter(q => !seen.has(q) && Math.abs(q.s0 - v.s0) < rise),
      cs = order.filter(r => g.some(q => q.run === r));
    for (const q of g) {
      seen.add(q);
      q.ds = (cs.indexOf(q.run) - (cs.length - 1) / 2) * rise;
      move.push([q.run, q.s0, q.ds]);
    }
  }
  for (const q of out) {
    const z = q.run.Z - order.indexOf(q.run) * rise;
    for (const k of ['h0', 'h1']) if (level(q, q[k])) q[k] = z;
    if (q.kind === 'turun') {
      q.s0 += q.ds;
      q.s1 = q.s0;
      delete q.ds;
    } else if (q.kind === 'mendatar') {
      const { s0, s1 } = q;
      for (const [r, u, ds] of move)
        if (r === q.run) {
          if (Math.abs(s0 - u) < 1) q.s0 = u + ds;
          if (Math.abs(s1 - u) < 1) q.s1 = u + ds;
        }
    }
  }
}
