// Dinding dan bukaan (pintu, tingkap). Dinding disimpan sebagai garis tengah a-b dengan tebal t.
import { uid, sub, dot, cross, along, unit, dist, same, round, onSegment } from './geometry.js';
import { rooms } from './rooms.js';

export const T = 100; // tebal dinding biasa
export const wallLen = w => dist(w.a, w.b);
export const wallDir = w => unit(sub(w.b, w.a));
export const wallById = (p, id) => p.walls.find(w => w.id === id);
const bothWays = w => [[w.a, w.b], [w.b, w.a]];
const hasNode = (nodes, q) => nodes.some(n => same(n, q));

/* ---------- bukaan ---------- */
export function clampOpening(p, o) {
  const w = wallById(p, o.wall); if (!w) return;
  const L = wallLen(w), m = w.t / 2;
  o.sill = Math.min(o.sill, p.height - 300);
  o.w = Math.min(o.w, Math.max(100, Math.round(L - 2 * m)));
  // bundar ke ½ mm supaya jarak tepi kekal tepat apabila lebar ganjil
  o.pos = Math.round(2 * Math.min(L - m - o.w / 2, Math.max(m + o.w / 2, o.pos))) / 2;
  o.h = Math.min(o.h, p.height - o.sill);
}
export function openingCenter(p, o) {
  const w = wallById(p, o.wall);
  return along(w.a, wallDir(w), o.pos);
}
export function openingsOnFace(p, f) {
  return p.openings.filter(o => f.walls.includes(o.wall)).map(o => ({ o, s: dot(sub(openingCenter(p, o), f.p), f.d) }));
}

/* ---------- tambah dan buang ---------- */
let splitHook = () => {};
// f(p, dinding lama, dinding baru, s): benda lain yang menumpang dinding perlu ikut berpindah.
export const onSplit = f => { splitHook = f; };
function splitWall(p, w, pt) {
  const s = dist(w.a, pt), rest = { ...w, id: uid(), a: round(pt), b: w.b };
  w.b = round(pt);
  p.walls.push(rest);
  for (const o of p.openings) if (o.wall === w.id) {
    if (o.pos > s) { o.wall = rest.id; o.pos -= s; }
    clampOpening(p, o);
  }
  splitHook(p, w.id, rest.id, s);
}
function crossing(a, b, w) {
  const r = sub(b, a), s = sub(w.b, w.a), k = cross(r, s);
  if (Math.abs(k) < 1e-6) return null;
  const t = cross(sub(w.a, a), s) / k, u = cross(sub(w.a, a), r) / k;
  return t > 0 && t < 1 && u > 0 && u < 1 ? round(along(a, r, t)) : null;
}
// Titik dalam 1 mm daripada bucu sedia ada menjadi bucu itu.
const joinNode = (p, q) => p.walls.flatMap(w => [w.a, w.b]).find(n => same(n, q))?.slice() || q;

// Tambah dinding; pecahkan dinding yang bersilang atau bersentuhan supaya bilik boleh dikesan.
export function addWall(p, a, b, t = T) {
  a = joinNode(p, round(a)); b = joinNode(p, round(b));
  if (dist(a, b) < 50) return;
  const cuts = [];
  for (const w of [...p.walls]) {
    const c = crossing(a, b, w);
    if (c && onSegment(c, w)) { splitWall(p, w, c); cuts.push(c); }
    for (const end of [a, b]) for (const v of [...p.walls]) if (onSegment(end, v)) splitWall(p, v, end);
  }
  for (const w of p.walls) for (const end of [w.a, w.b]) if (onSegment(end, { a, b })) cuts.push(end);
  const pts = [a, ...cuts, b].sort((m, n) => dist(a, m) - dist(a, n)).filter((q, i, l) => !i || !same(q, l[i - 1]));
  for (let i = 1; i < pts.length; i++) {
    const [m, n] = [pts[i - 1], pts[i]], exists = p.walls.some(w => bothWays(w).some(([u, v]) => same(u, m) && same(v, n)));
    if (!exists) p.walls.push({ id: uid(), a: m, b: n, t });
  }
}
export function removeWall(p, id) {
  p.walls = p.walls.filter(w => w.id !== id);
  p.openings = p.openings.filter(o => o.wall !== id);
}

/* ---------- alih dan ukur ---------- */
// Pulang false tanpa mengubah apa-apa kalau ada dinding menjadi terlalu pendek.
function shiftNodes(p, nodes, d) {
  const move = q => hasNode(nodes, q) ? round(along(q, d, 1)) : q, next = p.walls.map(w => ({ a: move(w.a), b: move(w.b) }));
  if (next.some(w => dist(w.a, w.b) < 150)) return false;
  p.walls.forEach((w, i) => Object.assign(w, next[i]));
  p.openings.forEach(o => clampOpening(p, o));
  return true;
}
export const moveNode = (p, from, to) => shiftNodes(p, [from], sub(to, from));

// Semua bucu yang bersambung dengan `nodes` melalui dinding yang memenuhi syarat.
function spread(p, nodes, joins) {
  const out = [...nodes];
  for (let i = 0; i < out.length; i++) for (const w of p.walls) if (joins(w))
    for (const [m, n] of bothWays(w)) if (same(m, out[i]) && !hasNode(out, n)) out.push(n);
  return out;
}
// Alih dinding serenjang; bahagian segaris bergerak sekali dan dinding yang bersambung mengikut.
export function moveWall(p, id, by) {
  const w = wallById(p, id), d = wallDir(w);
  return shiftNodes(p, spread(p, [w.a, w.b], v => Math.abs(cross(d, wallDir(v))) < .01), [-d[1] * by, d[0] * by]);
}
// Panjang dalaman (muka ke muka) yang dilihat dalam bilik.
export function innerLen(p, w) {
  for (const r of rooms(p)) for (const e of r.edges) if (e.wall === w) return Math.round(dist(e.p, e.q));
  return Math.round(wallLen(w));
}
export function setWallLength(p, id, len) {
  const w = wallById(p, id), d = wallDir(w), by = len - innerLen(p, w);
  const nodes = spread(p, [w.b], v => v !== w && Math.abs(cross(d, wallDir(v))) > .1);
  return shiftNodes(p, hasNode(nodes, w.a) ? [w.b] : nodes, [d[0] * by, d[1] * by]);
}
// Dinding paling hampir dengan q dalam jarak `reach`; u = jarak dari hujung a.
export function nearestWall(p, q, reach) {
  let best = null;
  for (const w of p.walls) {
    const d = wallDir(w), r = sub(q, w.a), k = Math.abs(cross(d, r)), u = dot(r, d);
    if (k < reach && u > 0 && u < wallLen(w) && (!best || k < best.k)) best = { w, k, u };
  }
  return best;
}
