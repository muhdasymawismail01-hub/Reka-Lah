// Kesan bilik tertutup daripada dinding. Tidak bergantung pada bahasa: nama bilik dalam BM, papar dengan nameOf().
import { sub, dot, cross, along, unit, dist, same, area, inside, centroid } from './geometry.js';

const ROOM_MIN = 1e5; // mm²
const nodeKey = q => q[0] + ',' + q[1];
const prev = (L, i) => L[(i + L.length - 1) % L.length];
const letter = i => (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);

// Buang dinding yang hujungnya tak bersambung, berulang kali.
function connected(walls) {
  for (;;) {
    const deg = {};
    walls.forEach(w => [w.a, w.b].forEach(q => { deg[nodeKey(q)] = (deg[nodeKey(q)] || 0) + 1; }));
    const kept = walls.filter(w => deg[nodeKey(w.a)] > 1 && deg[nodeKey(w.b)] > 1);
    if (kept.length === walls.length) return kept;
    walls = kept;
  }
}

// Setiap dinding dilalui dua kali, sekali setiap arah; di setiap bucu ambil selekoh paling rapat.
function loops(walls) {
  const H = walls.flatMap(w => [{ wall: w, a: w.a, b: w.b }, { wall: w, a: w.b, b: w.a }]), used = new Set(), out = [];
  const angle = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const next = h => {
    const back = angle(h.b, h.a);
    let best, turn = 9;
    for (const c of H) if (same(c.a, h.b)) {
      let t = back - angle(c.a, c.b);
      while (t <= 1e-6) t += 2 * Math.PI;
      if (t < turn) { turn = t; best = c; }
    }
    return best;
  };
  for (const start of H) {
    const loop = [];
    for (let h = start; !used.has(h); h = next(h)) { used.add(h); loop.push(h); }
    if (loop.length) out.push(loop);
  }
  return out;
}

// p dan q setiap sisi ialah bucu dalaman, iaitu persilangan muka dalam dinding bersebelahan.
function innerEdges(loop) {
  const E = loop.map(e => {
    const d = unit(sub(e.b, e.a)), n = [-d[1], d[0]];
    return { ...e, d, n, o: along(e.a, n, e.wall.t / 2) };
  });
  const corner = E.map((e, i) => {
    const q = prev(E, i), k = cross(q.d, e.d);
    return Math.abs(k) < 1e-3 ? e.o : along(q.o, q.d, cross(sub(e.o, q.o), e.d) / k);
  });
  E.forEach((e, i) => { e.p = corner[i]; e.q = corner[(i + 1) % corner.length]; });
  return E;
}

// Dinding segaris dengan tebal sama ialah satu muka bagi tukang.
function mergeFaces(E) {
  const continues = i => {
    const q = prev(E, i), e = E[i];
    return Math.abs(cross(q.d, e.d)) < 1e-3 && dot(q.d, e.d) > 0 && q.wall.t === e.wall.t;
  };
  const start = Math.max(0, E.findIndex((_, i) => !continues(i))), faces = [];
  for (let i = 0; i < E.length; i++) {
    const j = (start + i) % E.length, e = E[j];
    if (i && continues(j)) { const f = faces.at(-1); f.q = e.q; f.walls.push(e.wall.id); }
    else faces.push({ p: e.p, q: e.q, d: e.d, n: e.n, walls: [e.wall.id] });
  }
  faces.forEach(f => { f.len = Math.round(dist(f.p, f.q)); });
  return faces;
}

// Mula dari dinding paling atas supaya A sentiasa mudah dicari.
function topFirst(faces) {
  const y = f => f.p[1] + f.q[1], top = faces.reduce((b, f, i) => y(f) < y(faces[b]) - 1 ? i : b, 0);
  return [...faces.slice(top), ...faces.slice(0, top)];
}

// Setiap muka (face) berjalan kiri ke kanan seperti dilihat dari dalam bilik.
let memo = { key: '', walls: null, val: null };
export function rooms(p) {
  const key = JSON.stringify([p.walls, p.rooms]);
  if (memo.key === key && memo.walls === p.walls) return memo.val;
  const out = [];
  for (const loop of loops(connected(p.walls))) {
    const poly = loop.map(e => e.a);
    if (area(poly) < ROOM_MIN) continue;
    const edges = innerEdges(loop), inner = edges.map(e => e.p);
    out.push({ poly, inner, edges, faces: mergeFaces(edges), area: area(inner) });
  }
  out.sort((a, b) => b.area - a.area);
  let k = 0;
  out.forEach((r, i) => {
    const meta = p.rooms.find(m => inside([m.x, m.y], r.poly));
    r.name = meta?.name || 'Bilik ' + (i + 1);
    r.floor = meta?.floor || 'oak';
    r.tile = meta?.tile;
    r.ceil = meta?.ceil;
    r.c = centroid(r.inner);
    r.faces = topFirst(r.faces);
    r.faces.forEach(f => { f.label = letter(k++); f.room = r; });
  });
  memo = { key, walls: p.walls, val: out };
  return out;
}

export const allFaces = p => rooms(p).flatMap(r => r.faces);

export function setRoom(p, room, change) {
  let m = p.rooms.find(q => inside([q.x, q.y], room.poly));
  if (!m) {
    m = { x: Math.round(room.c[0]), y: Math.round(room.c[1]), name: room.name, floor: room.floor };
    p.rooms.push(m);
  }
  Object.assign(m, change);
}
