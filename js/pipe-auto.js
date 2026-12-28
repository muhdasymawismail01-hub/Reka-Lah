// Cadangan automatik paip & aircond daripada barang yang sudah ada. Tulen: pulangkan p.pipe baru tanpa mengubah p.
// Titik permulaan sahaja; pereka, tukang paip dan kontraktor aircond ubah selepas itu.
import { dist, dot, inside, sub } from './geometry.js';
import { rooms, allFaces } from './rooms.js';
import { corners } from './items.js';
import { defOf } from './catalog.js';
import { HARD, clashes, faceInfo, inRoom, isCooled, isOuter, isWet, itemFace } from './wiring.js';
import { faceOf, graph, placeOnFace, pointFaces } from './wall-net.js';
import {
  LONG,
  PIPES,
  TYPICAL,
  above,
  blocksAir,
  cleanPipe,
  electricOn,
  hiddenBy,
  isMachine,
  newPipePoint,
  pipePos,
  size,
  tooNear,
  underLeaf,
  usualHeight,
} from './pipe.js';

const EDGE = 60, // jarak titik dari penjuru dinding
  SPACE = 40, // jarak antara titik
  STEP = 50;

export function autoPipe(p) {
  const points = [],
    tmp = { ...p, pipe: { ...TYPICAL, ...p.pipe, points } },
    G = graph(p),
    R = rooms(p),
    outside = G.H.filter(h => !h.room).map(h => ({ wall: h.w.id, side: h.side })),
    inner = allFaces(p),
    outer = pointFaces(p, outside).filter(f => f.extra),
    info = new Map([...inner, ...outer].map(f => [f, { X: faceInfo(p, f), E: electricOn(p, f), taken: [] }]));
  const C = { p, tmp, points, R, inner, outer, info, G };
  const rows = p.items.flatMap(it => {
    const room = R.find(r => inRoom(it, r)),
      a = room && itemFace(new Map(room.faces.map(f => [f, info.get(f).X])), it);
    return room ? [{ it, room, a }] : [];
  });
  for (const row of rows) placeFixture(C, row);
  const wetRooms = R.filter(r => points.some(q => inside([pipePos(tmp, q).x, pipePos(tmp, q).y], r.poly)));
  for (const r of R.filter(r => isWet(p, r) && rows.some(q => q.room === r && q.it.type === 'shower'))) placeTrap(C, r);
  for (const r of wetRooms) placeValve(C, r);
  placeSupply(C);
  placeStacks(C);
  for (const r of R) if (isCooled(p, r) && !isWet(p, r)) placeCooling(C, r);
  return cleanPipe(tmp);
}

/* ---------- letak satu titik ---------- */
// Tempat bebas terdekat dengan s pada muka f. x = { h, hot, dir, max, room (lebar kosong), ok(calon) }
function put({ p, points, info, G }, kind, f, s, x = {}) {
  const { X, E, taken } = info.get(f),
    { w, hh } = PIPES[kind],
    half = (x.room || w) / 2,
    max = x.max ?? 1500;
  const spot = u => {
    if (u - half < EDGE || u + half > f.len - EDGE) return null;
    const at = placeOnFace(p, f, u);
    if (!at) return null;
    const xy = [0, 1].map(i => f.p[i] + f.d[i] * u + f.n[i] * 150),
      q = { s: u, w, hh, h: Math.round(x.h ?? usualHeight(p, kind, xy)) },
      wide = { ...q, w: half * 2 + SPACE },
      h = G.of(at);
    const bad =
      at.pos < h.lo + w / 2 ||
      at.pos > h.hi - w / 2 ||
      clashes(
        X,
        wide,
        taken.map(r => ({ ...r, hh: r.hh + SPACE })),
      ).some(c => c.code !== 'bawah') ||
      (f.extra && X.O.some(({ o, s: c }) => Math.abs(c - u) < o.w / 2 + half)) || // di luar: bukan di bawah tingkap
      E.some(e => tooNear(q, e)) ||
      (kind !== 'dalam' && hiddenBy(X, kind, q)) ||
      (x.ok && !x.ok(q, X, E));
    return bad ? null : { at: { ...at, h: q.h }, q };
  };
  for (let d = 0; d <= max; d += STEP)
    for (const g of d ? [x.dir || 1, -(x.dir || 1)] : [1]) {
      const found = spot(Math.round(s + d * g));
      if (!found) continue;
      const q = newPipePoint(kind, found.at, x);
      points.push(q);
      taken.push(found.q);
      return q;
    }
  return null;
}
// Tempat pada muka luar rumah yang paling dekat dengan xy.
function putOutside(C, kind, xy, x) {
  const near = C.outer
    .map(f => {
      const s = Math.min(f.len, Math.max(0, dot(sub(xy, f.p), f.d)));
      return { f, s, gap: dist(xy, [f.p[0] + f.d[0] * s, f.p[1] + f.d[1] * s]) };
    })
    .sort((a, b) => a.gap - b.gap);
  for (const { f, s } of near) {
    const q = put(C, kind, f, s, { max: f.len, ...x });
    if (q) return q;
  }
  return null;
}
const floor = ({ points }, kind, x, y) => points.push(newPipePoint(kind, { x, y }));

/* ---------- air ---------- */
function placeFixture(C, { it, a }) {
  const pair = (tap, waste, x) => {
    if (!a) return;
    const mid = (a.s0 + a.s1) / 2;
    put(C, tap, a.f, mid - 120, { dir: -1, max: 400, ...x });
    put(C, waste, a.f, mid + 100, { max: 400 });
  };
  if (it.type === 'sink') return pair('ksinki', 'bsinki');
  if (it.type === 'basin') return pair('kbasin', 'bbasin');
  if (isMachine(it)) return pair('kmesin', 'bmesin', { h: it.z + it.h + 150 });
  if (it.type === 'toilet') {
    if (a) put(C, 'kwc', a.f, a.s1 + 80, { max: 600 });
    return floor(C, 'bwc', it.x, it.y);
  }
  if (it.type !== 'shower') return;
  floor(C, 'bshower', it.x, it.y);
  if (!a) return;
  const mid = (a.s0 + a.s1) / 2,
    elec = C.p.elec?.points.find(q => q.kind === 'pemanas' && faceOf(C.p, q, [a.f])),
    heater = put(C, 'pemanas', a.f, elec ? faceOf(C.p, elec, [a.f]).s : mid, { max: 900 });
  put(C, 'kshower', a.f, heater ? faceOf(C.p, heater, [a.f]).s : mid, { max: 400, hot: !!heater });
}
// Perangkap lantai: tempat lantai bebas yang paling dekat dengan buangan shower.
function placeTrap(C, r) {
  const { p, points } = C,
    free = points.filter(q => !q.wall),
    from = free.find(q => q.kind === 'bshower' && inside([q.x, q.y], r.inner)),
    xs = r.inner.map(q => q[0]),
    ys = r.inner.map(q => q[1]);
  if (!from) return;
  const roomy = xy => [-200, 200].every(d => inside([xy[0] + d, xy[1]], r.inner) && inside([xy[0], xy[1] + d], r.inner)),
    open = xy => !p.items.some(it => (HARD(it) || ['toilet', 'shower'].includes(it.type)) && inside(xy, corners(it)));
  let best = null;
  for (let x = Math.min(...xs) + 200; x < Math.max(...xs); x += 100)
    for (let y = Math.min(...ys) + 200; y < Math.max(...ys); y += 100) {
      const xy = [x, y],
        gap = dist(xy, [from.x, from.y]);
      if ((!best || gap < best.gap) && roomy(xy) && open(xy) && free.every(q => dist(xy, [q.x, q.y]) > 250)) best = { x, y, gap };
    }
  if (best) floor(C, 'perangkap', best.x, best.y);
}
// Satu injap tutup bagi setiap bilik yang ada air, di tempat yang boleh dicapai.
function placeValve(C, r) {
  const taps = C.points
    .filter(q => PIPES[q.kind].tap && q.wall)
    .flatMap(q => {
      const a = faceOf(C.p, q, r.faces);
      return a ? [{ q, ...a }] : [];
    });
  if (!taps.length) return;
  const ok = (q, X) => !underLeaf(X, q) && !X.I.some(({ it, s0, s1 }) => it.type === 'shower' && q.s > s0 && q.s < s1);
  for (const { f, s } of taps) if (put(C, 'injap', f, s + 300, { max: 1500, ok })) return;
  for (const f of r.faces) if (put(C, 'injap', f, 300, { max: f.len, ok })) return;
  put(C, 'injap', taps[0].f, taps[0].s - 200, { h: taps[0].q.h, dir: -1 }); // bawah sinki, jika dinding penuh
}
// Meter di luar, sebelah pintu utama; tanpa pintu ke luar, dekat bilik basah pertama.
function placeSupply(C) {
  const { p, points, info, outer, tmp } = C,
    tap = points.find(q => PIPES[q.kind].tap);
  if (!tap) return;
  const doors = outer
    .flatMap(f =>
      info
        .get(f)
        .X.O.filter(q => q.o.kind === 'door')
        .map(q => ({ f, ...q })),
    )
    .sort((a, b) => b.o.w - a.o.w);
  const at = doors[0];
  if (at && put(C, 'meter', at.f, at.s + at.o.w / 2 + 300, { max: at.f.len })) return;
  const q = pipePos(tmp, tap);
  putOutside(C, 'meter', [q.x, q.y]);
}
// Paip buangan tegak di dinding luar dekat tandas; satu lagi dekat sinki dapur jika ia terlalu jauh.
function placeStacks(C) {
  const { points, tmp } = C,
    xy = q => {
      const a = pipePos(tmp, q);
      return [a.x, a.y];
    },
    waste = points.filter(q => PIPES[q.kind].sys === 'buang');
  for (const q of [...waste].sort((a, b) => (b.kind === 'bwc') - (a.kind === 'bwc'))) {
    const stacks = points.filter(s => s.kind === 'tegak');
    if (!stacks.some(s => dist(xy(s), xy(q)) < LONG.buang * 0.7)) putOutside(C, 'tegak', xy(q));
  }
}

/* ---------- aircond ---------- */
function placeCooling(C, r) {
  const { p, info, tmp } = C,
    beds = f => info.get(f).X.I.filter(q => defOf(q.it.type).b === 'bed' && q.front),
    faces = [...r.faces].sort((a, b) => isOuter(p, b) - isOuter(p, a) || beds(a).length - beds(b).length || b.len - a.len);
  const ok = (q, X, E) =>
    !X.I.some(z => blocksAir(z, q)) &&
    !beds(X.f).some(b => above(q, { s: (b.s0 + b.s1) / 2, w: b.s1 - b.s0, h: 0 })) &&
    !E.some(e => e.pt.kind === 'db' && above(q, e)) &&
    !underLeaf(X, q);
  const units = p.items.filter(it => it.type === 'ac').flatMap(it => r.faces.flatMap(f => info.get(f).X.I.filter(q => q.it === it && q.front).map(q => ({ f, s: (q.s0 + q.s1) / 2 })))); // aircond dalam rekaan didahulukan
  const wired = (p.elec?.points || [])
    .filter(q => q.kind === 'aircond')
    .map(q => faceOf(p, q, r.faces))
    .filter(Boolean);
  wired.unshift(...units);
  let unit = null;
  const room = size({ kind: 'dalam' }).w + 200,
    clear = (q, X, E) => ok(q, X, E) && !X.O.some(({ o, s }) => Math.abs(s - q.s) < (o.w + q.w) / 2), // bukan atas pintu atau tingkap
    places = [...wired, ...faces.map(f => ({ f, s: f.len / 2 }))],
    tries = [...wired.map(q => [q, ok]), ...places.map(q => [q, clear]), ...places.map(q => [q, ok])];
  for (const [{ f, s }, test] of tries) if ((unit = put(C, 'dalam', f, s, { room, max: f.len / 2, ok: test }))) break;
  if (!unit) return;
  const a = pipePos(tmp, unit),
    out = putOutside(C, 'luar', [a.x, a.y]);
  if (!out) return;
  unit.out = out.id;
  const b = pipePos(tmp, out);
  putOutside(C, 'hujung', [b.x, b.y], { max: 1500 });
}
