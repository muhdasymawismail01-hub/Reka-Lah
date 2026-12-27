// Model projek: data mm + geometri. Fail ini tiada DOM, jadi boleh diuji dengan node.
// Paksi pelan: x ke kanan, y ke bawah. Barang menghadap +y apabila rot = 0.
import { defOf, BAYS } from './catalog.js';

export const uid = () => Math.random().toString(36).slice(2, 9);
export const clone = o => JSON.parse(JSON.stringify(o));
export const T = 100; // tebal dinding biasa
const EPS = 1;
const same = (a, b) => Math.abs(a[0] - b[0]) <= EPS && Math.abs(a[1] - b[1]) <= EPS;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], dot = (a, b) => a[0] * b[0] + a[1] * b[1], cross = (a, b) => a[0] * b[1] - a[1] * b[0];
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const unit = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l]; };
const rnd = p => [Math.round(p[0]), Math.round(p[1])];
export const wallLen = w => dist(w.a, w.b);
export const wallDir = w => unit(sub(w.b, w.a));

/* ---------- projek ---------- */
export function emptyProject(name = 'Projek baru') {
  return { v: 1, id: uid(), name, client: '', height: 2700, wallColor: '#f4f1ea', light: 'siang', walls: [], openings: [], items: [], rooms: [], cams: [] };
}
export function rectProject(name, w, d, h) {
  const p = emptyProject(name); p.height = h;
  const o = T / 2, P = [[-o, -o], [w + o, -o], [w + o, d + o], [-o, d + o]];
  P.forEach((a, i) => addWall(p, a, P[(i + 1) % 4]));
  return p;
}
// Pastikan fail dari luar selamat dibaca. Baling ralat kalau bukan projek.
export function parseProject(text) {
  let o; try { o = JSON.parse(text); } catch { throw new Error('Fail ini bukan fail projek.'); }
  if (!o || o.v !== 1 || !Array.isArray(o.walls) || !Array.isArray(o.items)) throw new Error('Fail ini bukan fail projek.');
  const p = emptyProject(), num = (v, d, lo = -1e6, hi = 1e6) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d;
  const str = (v, d = '', n = 300) => typeof v === 'string' ? v.slice(0, n) : d;
  const col = (v, d) => /^(#[0-9a-f]{6}|[a-z]{2,12})$/i.test(v) ? v : d, hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
  const pt = a => [num(a?.[0], 0), num(a?.[1], 0)], id = v => /^[\w-]{1,40}$/.test(v) ? v : uid(), list = a => Array.isArray(a) ? a.filter(x => x && typeof x === 'object') : [];
  Object.assign(p, { id: id(o.id), name: str(o.name, 'Projek'), client: str(o.client), height: num(o.height, 2700, 1800, 6000), wallColor: hex(o.wallColor, '#f4f1ea'), light: o.light === 'malam' ? 'malam' : 'siang' });
  p.walls = list(o.walls).map(w => ({ id: id(w.id), a: pt(w.a), b: pt(w.b), t: num(w.t, T, 50, 500), ...(hex(w.color) && { color: w.color }) })).filter(w => wallLen(w) > 10);
  p.openings = list(o.openings).filter(q => p.walls.some(w => w.id === q.wall)).map(q => ({ id: id(q.id), wall: q.wall, kind: q.kind === 'door' ? 'door' : 'window', pos: num(q.pos, 0), w: num(q.w, 900, 200, 8000), h: num(q.h, 2100, 200, 6000), sill: num(q.sill, 0, 0, 5000), flip: !!q.flip, swing: !!q.swing }));
  p.items = list(o.items).filter(i => defOf(i.type)).map(i => ({
    id: id(i.id), type: i.type, name: str(i.name, defOf(i.type).name, 80), x: num(i.x, 0), y: num(i.y, 0), rot: num(i.rot, 0), z: num(i.z, 0, 0, 6000),
    w: num(i.w, 500, 10, 12000), d: num(i.d, 500, 10, 12000), h: num(i.h, 500, 5, 6000), color: col(i.color, 'putih'), note: str(i.note),
    ...(Array.isArray(i.bays) && i.bays.length && { kick: num(i.kick, 0, 0, 500), top: num(i.top, 0, 0, 200), bays: list(i.bays).slice(0, 20).map(b => ({ k: Object.hasOwn(BAYS, b.k) ? b.k : 'pintu', n: Math.round(num(b.n, 1, 0, 12)), m: Math.round(num(b.m, 0, 0, 12)), w: num(b.w, 0, 0, 6000) })) }),
  }));
  p.items.forEach(i => { if (defOf(i.type).b === 'cabinet' && !i.bays?.length) Object.assign(i, { kick: 0, top: 0, bays: clone(defOf(i.type).bays) }); });
  p.rooms = list(o.rooms).map(r => ({ x: num(r.x, 0), y: num(r.y, 0), name: str(r.name, '', 60), floor: col(r.floor, 'oak') }));
  p.cams = list(o.cams).map(c => ({ id: id(c.id), name: str(c.name, 'Sudut', 60), mode: c.mode === 'jalan' ? 'jalan' : 'orbit', pos: [0, 1, 2].map(k => num(c.pos?.[k], 1)), target: [0, 1, 2].map(k => num(c.target?.[k], 0)) }));
  p.openings.forEach(q => clampOpening(p, q));
  return p;
}

/* ---------- dinding ---------- */
function onSegment(pt, w) {
  const d = wallDir(w), r = sub(pt, w.a), s = dot(r, d);
  return Math.abs(cross(d, r)) <= EPS && s > EPS && s < wallLen(w) - EPS;
}
function splitWall(p, w, pt) {
  const s = dist(w.a, pt), nw = { ...w, id: uid(), a: rnd(pt), b: w.b };
  w.b = rnd(pt); p.walls.push(nw);
  p.openings.forEach(o => { if (o.wall === w.id && o.pos > s) { o.wall = nw.id; o.pos -= s; } });
  p.openings.forEach(o => { if (o.wall === w.id || o.wall === nw.id) clampOpening(p, o); });
}
function crossing(a, b, w) {
  const r = sub(b, a), s = sub(w.b, w.a), k = cross(r, s);
  if (Math.abs(k) < 1e-6) return null;
  const t = cross(sub(w.a, a), s) / k, u = cross(sub(w.a, a), r) / k;
  return t > 0 && t < 1 && u > 0 && u < 1 ? rnd([a[0] + r[0] * t, a[1] + r[1] * t]) : null;
}
// Tambah dinding; pecahkan dinding yang bersilang atau bersentuhan supaya bilik boleh dikesan.
export function addWall(p, a, b, t = T) {
  a = rnd(a); b = rnd(b); if (dist(a, b) < 50) return [];
  const cuts = [];
  for (const w of [...p.walls]) {
    const c = crossing(a, b, w);
    if (c && onSegment(c, w)) { splitWall(p, w, c); cuts.push(c); }
    for (const e of [a, b]) for (const v of [...p.walls]) if (onSegment(e, v)) splitWall(p, v, e);
  }
  const me = { a, b };
  for (const w of p.walls) for (const e of [w.a, w.b]) if (onSegment(e, me)) cuts.push(e);
  const pts = [a, ...cuts, b].sort((m, n) => dist(a, m) - dist(a, n)).filter((q, i, l) => !i || !same(q, l[i - 1]));
  const made = [];
  for (let i = 1; i < pts.length; i++) {
    const [m, n] = [pts[i - 1], pts[i]];
    if (p.walls.some(w => (same(w.a, m) && same(w.b, n)) || (same(w.a, n) && same(w.b, m)))) continue;
    const w = { id: uid(), a: m, b: n, t }; p.walls.push(w); made.push(w);
  }
  return made;
}
export function removeWall(p, id) { p.walls = p.walls.filter(w => w.id !== id); p.openings = p.openings.filter(o => o.wall !== id); }
export function clampOpening(p, o) {
  const w = p.walls.find(q => q.id === o.wall); if (!w) return;
  const L = wallLen(w), m = w.t / 2; o.w = Math.min(o.w, Math.max(100, Math.round(L - 2 * m)));
  o.pos = Math.round(Math.min(L - m - o.w / 2, Math.max(m + o.w / 2, o.pos)));
  o.h = Math.min(o.h, p.height - o.sill);
}
function shiftNodes(p, nodes, d) {
  const next = p.walls.map(w => ({ a: nodes.some(n => same(n, w.a)) ? rnd([w.a[0] + d[0], w.a[1] + d[1]]) : w.a, b: nodes.some(n => same(n, w.b)) ? rnd([w.b[0] + d[0], w.b[1] + d[1]]) : w.b }));
  if (next.some(w => dist(w.a, w.b) < 150)) return false;
  p.walls.forEach((w, i) => Object.assign(w, next[i])); p.openings.forEach(o => clampOpening(p, o)); return true;
}
export const moveNode = (p, from, to) => shiftNodes(p, [from], sub(to, from));
// Alih dinding serenjang; dinding yang bersambung mengikut.
export function moveWall(p, id, by) {
  const w = p.walls.find(q => q.id === id), d = wallDir(w), nodes = [w.a, w.b];
  for (let grew = true; grew;) { // bahagian yang segaris bergerak sekali
    grew = false;
    for (const v of p.walls) if (Math.abs(cross(d, wallDir(v))) < .01) for (const [m, n] of [[v.a, v.b], [v.b, v.a]]) if (nodes.some(q => same(q, m)) && !nodes.some(q => same(q, n))) { nodes.push(n); grew = true; }
  }
  return shiftNodes(p, nodes, [-d[1] * by, d[0] * by]);
}
// Panjang dalaman (muka ke muka) yang dilihat dalam bilik.
export function innerLen(p, w) {
  for (const r of rooms(p)) for (const e of r.edges) if (e.wall === w) return Math.round(dist(e.p, e.q));
  return Math.round(wallLen(w));
}
export function setWallLength(p, id, len) {
  const w = p.walls.find(q => q.id === id), d = wallDir(w), by = len - innerLen(p, w), nodes = [w.b];
  for (let i = 0; i < nodes.length; i++) for (const v of p.walls) if (v !== w && Math.abs(cross(d, wallDir(v))) > .1)
    for (const [m, n] of [[v.a, v.b], [v.b, v.a]]) if (same(m, nodes[i]) && !nodes.some(q => same(q, n))) nodes.push(n);
  if (nodes.some(n => same(n, w.a))) return shiftNodes(p, [w.b], [d[0] * by, d[1] * by]);
  return shiftNodes(p, nodes, [d[0] * by, d[1] * by]);
}

/* ---------- bilik ---------- */
const area = P => P.reduce((s, a, i) => s + cross(a, P[(i + 1) % P.length]), 0) / 2;
export function inside(pt, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > pt[1]) !== (P[j][1] > pt[1]) && pt[0] < (P[j][0] - P[i][0]) * (pt[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  return c;
}
export function centroid(P) {
  let x = 0, y = 0, a = 0;
  P.forEach((m, i) => { const n = P[(i + 1) % P.length], k = cross(m, n); a += k; x += (m[0] + n[0]) * k; y += (m[1] + n[1]) * k; });
  const c = [x / (3 * a), y / (3 * a)]; if (inside(c, P)) return c;
  // bentuk L: cari titik dalam yang paling jauh dari dinding
  const X = P.map(q => q[0]), Y = P.map(q => q[1]); let best = c, far = -1;
  for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) {
    const q = [Math.min(...X) + (Math.max(...X) - Math.min(...X)) * i / 16, Math.min(...Y) + (Math.max(...Y) - Math.min(...Y)) * j / 16];
    if (!inside(q, P)) continue;
    const m = Math.min(...P.map((a, k) => { const b = P[(k + 1) % P.length], d = unit(sub(b, a)), s = Math.max(0, Math.min(dist(a, b), dot(sub(q, a), d))); return dist(q, [a[0] + d[0] * s, a[1] + d[1] * s]); }));
    if (m > far) { far = m; best = q; }
  }
  return best;
}
const letter = i => (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);

// Kesan bilik tertutup. Setiap muka (face) berjalan kiri→kanan seperti dilihat dari dalam bilik.
let memo = { key: '', val: null };
export function rooms(p) {
  const key = JSON.stringify([p.walls, p.rooms]);
  if (memo.key === key && memo.walls === p.walls) return memo.val;
  let W = p.walls.slice(); const nk = q => q[0] + ',' + q[1];
  for (;;) { // buang dinding yang hujungnya tak bersambung
    const deg = {}; W.forEach(w => [w.a, w.b].forEach(q => deg[nk(q)] = (deg[nk(q)] || 0) + 1));
    const k = W.filter(w => deg[nk(w.a)] > 1 && deg[nk(w.b)] > 1); if (k.length === W.length) break; W = k;
  }
  const H = W.flatMap(w => [{ wall: w, a: w.a, b: w.b }, { wall: w, a: w.b, b: w.a }]), used = new Set(), out = [];
  const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  for (const h0 of H) {
    if (used.has(h0)) continue;
    const loop = []; let h = h0;
    while (!used.has(h)) {
      used.add(h); loop.push(h);
      const back = ang(h.b, h.a); let best, turn = 9;
      for (const c of H) if (same(c.a, h.b)) { let t = back - ang(c.a, c.b); while (t <= 1e-6) t += 2 * Math.PI; if (t < turn) { turn = t; best = c; } }
      h = best;
    }
    const poly = loop.map(e => e.a); if (area(poly) < 1e5) continue;
    const E = loop.map(e => { const d = unit(sub(e.b, e.a)), n = [-d[1], d[0]], k = e.wall.t / 2; return { ...e, d, n, o: [e.a[0] + n[0] * k, e.a[1] + n[1] * k] }; });
    const inner = E.map((e, i) => {
      const q = E[(i + E.length - 1) % E.length], k = cross(q.d, e.d); if (Math.abs(k) < 1e-3) return e.o;
      const t = cross(sub(e.o, q.o), e.d) / k; return [q.o[0] + q.d[0] * t, q.o[1] + q.d[1] * t];
    });
    E.forEach((e, i) => { e.p = inner[i]; e.q = inner[(i + 1) % inner.length]; });
    const cont = i => { const q = E[(i + E.length - 1) % E.length]; return Math.abs(cross(q.d, E[i].d)) < 1e-3 && dot(q.d, E[i].d) > 0 && q.wall.t === E[i].wall.t; };
    let s = E.findIndex((_, i) => !cont(i)); if (s < 0) s = 0;
    const faces = [];
    for (let i = 0; i < E.length; i++) { const j = (s + i) % E.length, e = E[j]; if (i && cont(j)) { const f = faces.at(-1); f.q = e.q; f.walls.push(e.wall.id); } else faces.push({ p: e.p, q: e.q, d: e.d, n: e.n, walls: [e.wall.id] }); }
    faces.forEach(f => f.len = Math.round(dist(f.p, f.q)));
    out.push({ poly, inner, edges: E, faces, area: area(inner) });
  }
  out.sort((a, b) => b.area - a.area);
  let k = 0;
  out.forEach((r, i) => {
    r.meta = p.rooms.find(m => inside([m.x, m.y], r.poly)); r.name = r.meta?.name || 'Bilik ' + (i + 1); r.floor = r.meta?.floor || 'oak'; r.c = centroid(r.inner);
    // mula dari dinding paling atas supaya A sentiasa mudah dicari
    const top = r.faces.reduce((b, f, j) => f.p[1] + f.q[1] < r.faces[b].p[1] + r.faces[b].q[1] - 1 ? j : b, 0);
    r.faces = [...r.faces.slice(top), ...r.faces.slice(0, top)];
    r.faces.forEach(f => { f.label = letter(k++); f.room = r; });
  });
  memo = { key, walls: p.walls, val: out };
  return out;
}
export function setRoom(p, room, change) {
  let m = p.rooms.find(q => inside([q.x, q.y], room.poly));
  if (!m) { m = { x: Math.round(room.c[0]), y: Math.round(room.c[1]), name: room.name, floor: room.floor }; p.rooms.push(m); }
  Object.assign(m, change);
}
export const allFaces = p => rooms(p).flatMap(r => r.faces);
export function openingCenter(p, o) { const w = p.walls.find(q => q.id === o.wall), d = wallDir(w); return [w.a[0] + d[0] * o.pos, w.a[1] + d[1] * o.pos]; }
export function openingsOnFace(p, f) {
  return p.openings.filter(o => f.walls.includes(o.wall)).map(o => ({ o, s: dot(sub(openingCenter(p, o), f.p), f.d) }));
}

/* ---------- barang ---------- */
export function newItem(p, type, x, y) {
  const d = defOf(type), it = { id: uid(), type, name: d.name, x, y, rot: 0, z: d.z === 'top' ? Math.max(0, p.height - d.h) : d.z || 0, w: d.w, d: d.d, h: d.h, color: d.color, note: '' };
  if (d.bays) Object.assign(it, { kick: d.kick || 0, top: d.top || 0, bays: clone(d.bays) });
  if (it.z + it.h > p.height) it.h = Math.max(100, p.height - it.z);
  return it;
}
const rad = r => r * Math.PI / 180;
export function toWorld(it, x, y) { const c = Math.cos(rad(it.rot)), s = Math.sin(rad(it.rot)); return [it.x + x * c - y * s, it.y + x * s + y * c]; }
const box = (it, x, y, w, d) => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]].map(q => toWorld(it, ...q));
export const corners = it => box(it, -it.w / 2, -it.d / 2, it.w, it.d);
function solids(it) {
  if (defOf(it.type).b !== 'sofaL') return [corners(it)];
  const s = Math.min(950, it.d), c = Math.min(950, it.w / 2);
  return [box(it, -it.w / 2, -it.d / 2, it.w, s), box(it, it.w / 2 - c, -it.d / 2, c, it.d)];
}
export function sat(A, B, eps = 3) {
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const d = unit(sub(P[(i + 1) % P.length], P[i])), n = [-d[1], d[0]], a = A.map(q => dot(q, n)), b = B.map(q => dot(q, n));
    if (Math.min(Math.max(...a), Math.max(...b)) - Math.max(Math.min(...a), Math.min(...b)) <= eps) return false;
  }
  return true;
}
const hits = (a, b) => solids(a).some(A => solids(b).some(B => sat(A, B)));
export function issues(p) {
  const out = [], I = p.items, zhit = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 3;
  const strip = (c, d, w, t) => { const n = [-d[1], d[0]], h = w / 2; return [[-h, -t], [h, -t], [h, t], [-h, t]].map(([u, v]) => [c[0] + d[0] * u + n[0] * v, c[1] + d[1] * u + n[1] * v]); };
  I.forEach((a, i) => {
    const da = defOf(a.type);
    if (a.z + a.h > p.height + 1) out.push({ ids: [a.id], msg: `${a.name} lebih tinggi daripada siling` });
    if (da.flat) return;
    for (const b of I.slice(i + 1)) {
      const db = defOf(b.type);
      if (db.flat || (da.tuck && db.table) || (db.tuck && da.table) || (da.tuck && b.type === 'island') || (db.tuck && a.type === 'island')) continue;
      if (zhit(a.z, a.z + a.h, b.z, b.z + b.h) && hits(a, b)) out.push({ ids: [a.id, b.id], msg: `${a.name} bertindih dengan ${b.name}` });
    }
    if (p.walls.some(w => solids(a).some(A => sat(A, strip([(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2], wallDir(w), wallLen(w), w.t / 2))))) out.push({ ids: [a.id], msg: `${a.name} masuk ke dalam dinding` });
    for (const o of p.openings) if (o.kind === 'door' && zhit(a.z, a.z + a.h, 0, o.h)) {
      const w = p.walls.find(q => q.id === o.wall);
      if (solids(a).some(A => sat(A, strip(openingCenter(p, o), wallDir(w), o.w, w.t / 2 + 500)))) out.push({ ids: [a.id], msg: `${a.name} menghalang pintu` });
    }
  });
  return out;
}
// Cadangkan kedudukan semasa menyeret: lekat pada dinding, sudut dan barang sebelah.
export function snapItem(p, it, x, y, free = false) {
  const res = { x: Math.round(x / 10) * 10, y: Math.round(y / 10) * 10, rot: it.rot, face: null };
  if (free) return res;
  const def = defOf(it.type), F = allFaces(p);
  if (def.wall) {
    let best = null;
    for (const f of F) {
      const r = sub([x, y], f.p), s = dot(r, f.d), k = dot(r, f.n);
      if (k < -250 || s < -150 || s > f.len + 150 || k - it.d / 2 > 250) continue;
      const gap = Math.abs(k - it.d / 2); if (!best || gap < best.gap) best = { f, s, gap };
    }
    if (!best) return res;
    const { f } = best; let s = Math.round(best.s / 10) * 10, near = 81;
    const rot = (Math.round(Math.atan2(-f.n[0], f.n[1]) * 180 / Math.PI * 100) / 100 + 360) % 360;
    const spots = [it.w / 2, f.len - it.w / 2];
    for (const { it: o, s0, s1 } of faceItems(p, f)) if (o.id !== it.id) spots.push(s0 - it.w / 2, s1 + it.w / 2, (s0 + s1) / 2);
    for (const q of openingsOnFace(p, f)) if (def.hang) spots.push(q.s);
    const want = best.s; for (const q of spots) if (Math.abs(q - want) < near) { near = Math.abs(q - want); s = q; }
    if (it.w <= f.len) s = Math.min(f.len - it.w / 2, Math.max(it.w / 2, s));
    return { x: Math.round(f.p[0] + f.d[0] * s + f.n[0] * it.d / 2), y: Math.round(f.p[1] + f.d[1] * s + f.n[1] * it.d / 2), rot, face: f };
  }
  for (const f of F) {
    const C = corners({ ...it, x: res.x, y: res.y }).map(q => sub(q, f.p)), k = Math.min(...C.map(q => dot(q, f.n))), s = dot(sub([res.x, res.y], f.p), f.d);
    if (Math.abs(k) < 80 && s > 0 && s < f.len) { res.x = Math.round(res.x - f.n[0] * k); res.y = Math.round(res.y - f.n[1] * k); }
  }
  return res;
}
// Barang yang rapat dengan sesuatu dinding, dengan julat s0..s1 dari kiri.
export function faceItems(p, f) {
  return p.items.filter(it => !['rug', 'rugR', 'downlight', 'pendant'].includes(defOf(it.type).b)).map(it => {
    const C = corners(it).map(q => sub(q, f.p)), S = C.map(q => dot(q, f.d)), K = C.map(q => dot(q, f.n));
    const front = Math.cos(rad(it.rot)) * f.n[1] - Math.sin(rad(it.rot)) * f.n[0] > .99;
    return { it, s0: Math.round(Math.min(...S)), s1: Math.round(Math.max(...S)), k: Math.min(...K), front };
  }).filter(q => q.k > -60 && q.k < 150 && q.s1 > 5 && q.s0 < f.len - 5).sort((a, b) => a.s0 - b.s0);
}
// Jarak setiap barang ke dinding bilik, untuk senarai tukang dan panel sifat.
export function wallGaps(p, it) {
  const r = rooms(p).find(q => inside([it.x, it.y], q.inner)); if (!r) return [];
  const C = corners(it);
  return r.faces.filter(f => { const s = dot(sub([it.x, it.y], f.p), f.d); return s >= 0 && s <= f.len; })
    .map(f => ({ f, gap: Math.round(Math.min(...C.map(q => dot(sub(q, f.p), f.n)))) }));
}

/* ---------- kabinet ---------- */
export const PANEL = 18;
export function bayWidths(it) {
  const fixed = it.bays.reduce((s, b) => s + (b.w || 0), 0), auto = it.bays.filter(b => !b.w).length;
  const ok = auto ? fixed + auto * 100 <= it.w : fixed > 0;
  const raw = it.bays.map(b => !ok ? it.w / it.bays.length : b.w ? (auto ? b.w : b.w * it.w / fixed) : (it.w - fixed) / auto);
  let at = 0, sum = 0; return raw.map(w => { sum += w; const e = Math.round(sum), r = e - at; at = e; return r; });
}
// Muka hadapan kabinet. x dari kiri, y dari lantai kabinet. Digunakan oleh 3D DAN lukisan.
export function cabinetParts(it) {
  const y0 = it.kick || 0, y1 = it.h - (it.top || 0), H = y1 - y0, fronts = []; let x = 0;
  const bays = bayWidths(it).map((w, i) => { const b = it.bays[i], r = { x, w, k: b.k, i }; x += w; return r; });
  const doors = (b, n, y, h, sh) => { n = Math.max(1, n); for (let i = 0; i < n; i++) fronts.push({ t: 'door', bay: b.i, x: b.x + b.w * i / n, y, w: b.w / n, h, hinge: n === 1 || i % 2 === 0 ? 'l' : 'r' }); shelves(b, sh, y, h, true); };
  const drawers = (b, n, y, h) => { for (let i = 0; i < n; i++) fronts.push({ t: 'drawer', bay: b.i, x: b.x, y: y + h * i / n, w: b.w, h: h / n }); };
  const shelves = (b, n, y, h, hidden) => { for (let i = 1; i <= n; i++) fronts.push({ t: 'shelf', bay: b.i, x: b.x + PANEL, y: y + h * i / (n + 1) - PANEL / 2, w: b.w - 2 * PANEL, h: PANEL, hidden: !!hidden }); };
  const open = (b, y, h) => fronts.push({ t: 'open', bay: b.i, x: b.x, y, w: b.w, h });
  for (const b of bays) {
    const { n, m } = it.bays[b.i];
    if (b.k === 'pintu') doors(b, n, y0, H, m);
    if (b.k === 'laci') drawers(b, Math.max(1, n), y0, H);
    if (b.k === 'rak') { open(b, y0, H); shelves(b, n, y0, H); }
    if (b.k === 'raklaci') { const h = m ? Math.min(H * .5, m * 220) : 0; drawers(b, m, y0, h); open(b, y0 + h, H - h); shelves(b, n, y0 + h, H - h); }
    if (b.k === 'lacipintu') { const h = m ? Math.min(H * .5, m * 180) : 0; doors(b, n, y0, H - h, 0); drawers(b, m, y1 - h, h); }
  }
  return { bays, fronts, y0, y1 };
}

/* ---------- contoh ---------- */
export function sampleProject() {
  const p = rectProject('Contoh: Apartmen Seri', 6000, 4500, 2700);
  p.client = 'Client contoh';
  addWall(p, [6050, -50], [9750, -50]); addWall(p, [9750, -50], [9750, 4550]); addWall(p, [9750, 4550], [6050, 4550]);
  p.rooms.push({ x: 3000, y: 2000, name: 'Ruang tamu', floor: 'oak' }, { x: 8000, y: 2000, name: 'Bilik tidur', floor: 'walnut' });
  const F = allFaces(p), at = (l, o) => { const f = F.find(q => q.label === l), w = p.walls.find(q => q.id === f.walls[0]), pt = [f.p[0] + f.d[0] * o.s, f.p[1] + f.d[1] * o.s]; const { s, ...r } = o; p.openings.push({ id: uid(), wall: w.id, sill: 0, flip: false, swing: false, pos: Math.round(dot(sub(pt, w.a), wallDir(w))), ...r }); };
  const put = (type, l, s, extra = {}) => { const f = F.find(q => q.label === l), it = Object.assign(newItem(p, type, 0, 0), extra); Object.assign(it, snapItem(p, it, f.p[0] + f.d[0] * s + f.n[0] * it.d / 2, f.p[1] + f.d[1] * s + f.n[1] * it.d / 2)); delete it.face; p.items.push(it); return it; };
  const free = (type, x, y, rot = 0, extra = {}) => p.items.push(Object.assign(newItem(p, type, x, y), { rot }, extra));
  // Ruang tamu: A atas, B kanan (dinding kongsi), C bawah, D kiri
  at('D', { kind: 'window', s: 2300, w: 2000, h: 1500, sill: 800 }); at('C', { kind: 'door', s: 900, w: 900, h: 2100 }); at('B', { kind: 'door', s: 3700, w: 900, h: 2100, swing: true });
  at('F', { kind: 'window', s: 2200, w: 1800, h: 1300, sill: 900 });
  put('tvcab', 'A', 1500, { w: 2400 }); put('tv', 'A', 1500);
  put('shelf', 'A', 3200, { w: 800, d: 400, color: 'walnut' });
  put('curtain', 'D', 2300, { w: 2500 });
  free('sofa3', 1500, 3250, 180, { color: 'sage' }); free('rug', 1500, 2350); free('coffeeR', 1500, 2100); free('armchair', 3200, 2350, 90);
  free('plant', 330, 4170); free('floorlamp', 2880, 3250);
  free('dining', 4700, 1500, 90, { w: 1400, d: 800 }); free('pendant', 4700, 1500);
  [[4150, 1200, 270], [4150, 1800, 270], [5250, 1200, 90], [5250, 1800, 90]].forEach(c => free('chair', ...c));
  put('art', 'C', 4500, { w: 1200, h: 800, z: 1250 });
  // Bilik tidur: E atas, F kanan, G bawah, H kiri
  put('wardrobe', 'E', 1800, { w: 3600, color: 'oak' });
  put('bedQ', 'G', 1700); put('night', 'G', 600); put('night', 'G', 2800); put('curtain', 'F', 2200, { w: 2200, color: 'putih' });
  free('downlight', 7900, 2300);
  p.cams = [
    { id: uid(), name: 'Keseluruhan', mode: 'orbit', pos: [4.7, 9.2, 9.8], target: [4.6, 0, 2.3] },
    { id: uid(), name: 'Dari pintu masuk', mode: 'jalan', pos: [5.3, 1.55, 4.1], target: [2.2, 1.05, 1] },
    { id: uid(), name: 'Bilik tidur', mode: 'jalan', pos: [9.4, 1.55, 4.1], target: [7.2, .95, .8] },
  ];
  return p;
}
