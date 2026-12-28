// Bina rumah: dinding dengan bukaan, tingkap, pintu, papan kaki, lantai dan siling. Unit mm.
import * as THREE from 'three';
import { ceilingOf, dot, floorTiles, rooms, sideOf, sub, wallDir, wallLen } from '../model.js';
import { doorStyle, lets, oneSided } from '../doors.js';
import { buildCeiling, coveLights, surface } from './ceiling.js';
import { dropTiles, floorMaterial, gridStart, tileLook, tileMaterial, wallPaint } from './materials.js';
import { aoStrips, free, helper, yardShadow } from './shadows.js';
import { mapUV } from './shapes.js';
import { buildSkin, skinDepth, showsSkirting } from './skins.js';

const TRIM = () => wallPaint('#f6f4ef', .5), STUB = () => wallPaint('#55504c'), HANDLE = () => wallPaint('#2a2a2c', .4);
const glass = new THREE.MeshStandardMaterial({ color: '#d7e8ee', roughness: .05, transparent: true, opacity: .12, depthWrite: false });
const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); // hanya menghasilkan bayang
const FRAME = 45, STUB_H = 90; // lebar bingkai bukaan; tinggi tunggul dinding yang disorok
function roof(m) { helper(m).castShadow = m.userData.roof = true; return m; }

// had kawasan dalam meter: dinding, atau barang kalau tiada dinding
export function bounds(p) {
  const pts = p.walls.length ? p.walls.flatMap(w => [w.a, w.b])
    : p.items.flatMap(i => [[i.x - i.w / 2, i.y - i.d / 2], [i.x + i.w / 2, i.y + i.d / 2]]);
  const X = pts.map(q => q[0] / 1000), Z = pts.map(q => q[1] / 1000);
  const [x0, x1, z0, z1] = pts.length ? [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)] : [-2, 2, -2, 2];
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.max(1, Math.hypot(x1 - x0, z1 - z0) / 2) };
}
function slab(g, m, x0, x1, y0, y1, z0, z1, cast = true) { // kotak dari had ke had
  if (x1 - x0 < 1 || y1 - y0 < 1) return null;
  const q = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m);
  q.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); q.castShadow = cast; q.receiveShadow = true; g.add(q);
  return q;
}

/* ---------- dinding ---------- */
const line = (s, pts) => pts.forEach(q => s.lineTo(...q));
// dinding satu jejaring dengan lubang sebenar; null kalau bukaan bertindih atau terkeluar
function pierced({ e0, e1, H, h }, openings) {
  let at = e0;
  for (const o of openings) {
    if (o.pos - o.w / 2 <= at + .5 || o.sill + o.h >= H - .5) return null;
    at = o.pos + o.w / 2;
  }
  if (at >= e1 - .5) return null;
  const s = new THREE.Shape();
  s.moveTo(e0, 0);
  for (const o of openings) {
    const a = o.pos - o.w / 2, b = a + o.w, top = o.sill + o.h;
    if (o.sill < 1) { line(s, [[a, 0], [a, top], [b, top], [b, 0]]); continue; }
    const hole = new THREE.Path();
    hole.moveTo(a, o.sill); line(hole, [[a, top], [b, top], [b, o.sill]]); hole.closePath(); s.holes.push(hole);
  }
  line(s, [[e1, 0], [e1, H], [e0, H]]); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 2 * h, bevelEnabled: false }).translate(0, 0, -h);
}
function pieces(g, m, { e0, e1, H, h }, openings) { // cara sandaran: dinding daripada kepingan
  let at = e0;
  for (const o of openings) {
    const a = o.pos - o.w / 2, b = a + o.w;
    slab(g, m, at, a, 0, H, -h, h); slab(g, m, a, b, o.sill + o.h, H, -h, h);
    if (o.kind === 'window') slab(g, m, a, b, 0, o.sill, -h, h);
    at = b;
  }
  slab(g, m, at, e1, 0, H, -h, h);
}
function stubs(g, { e0, e1, h }, openings) { // tunggul rendah yang tinggal apabila dinding disorok; terbuka di pintu
  let at = e0;
  for (const o of openings) {
    const a = o.pos - o.w / 2, b = a + o.w;
    slab(g, STUB(), at, a, 0, STUB_H, -h, h);
    if (o.kind === 'window') slab(g, STUB(), a, b, 0, STUB_H, -h, h);
    at = b;
  }
  slab(g, STUB(), at, e1, 0, STUB_H, -h, h);
}
function openingFrame(g, o, a, b, top, z0, z1) {
  slab(g, TRIM(), a, a + FRAME, o.sill, top, z0, z1); slab(g, TRIM(), b - FRAME, b, o.sill, top, z0, z1);
  slab(g, TRIM(), a + FRAME, b - FRAME, top - FRAME, top, z0, z1);
}
function windowPane(g, o, a, b, top, z0, z1) {
  const n = Math.max(1, Math.round(o.w / 900));
  slab(g, TRIM(), a, b, o.sill, o.sill + 30, z0 - 25, z1 + 25);
  for (let i = 1; i < n; i++) { const x = a + o.w * i / n; slab(g, TRIM(), x - 22, x + 22, o.sill, top, -25, 25); }
  const pane = slab(g, glass, a + FRAME, b - FRAME, o.sill + 30, top - FRAME, -4, 4, false);
  if (pane) pane.userData.glass = true;
}
function doorLeaf(g, o, a, b, top, h) { // daun pintu terbuka 78 darjah
  const leaf = new THREE.Group(), side = o.swing ? -1 : 1, w = o.w - 2 * FRAME - 6, turn = 78 * Math.PI / 180;
  slab(leaf, wallPaint('#e9e4da', .5), 0, w, 8, top - FRAME - 4, -20, 20);
  for (const s of [-45, 45]) {
    slab(leaf, HANDLE(), w - 130, w - 40, 995, 1010, s - 7, s + 7);
    slab(leaf, HANDLE(), w - 60, w - 40, 990, 1015, Math.min(0, s), Math.max(0, s));
  }
  leaf.position.set(o.flip ? b - FRAME - 3 : a + FRAME + 3, 0, side * (h - 20));
  leaf.rotation.y = o.flip ? Math.PI + side * turn : -side * turn;
  g.add(leaf);
}
function slidingLeaf(g, x, w, top, z) { // satu daun kaca berbingkai nipis
  const F = 40, m = HANDLE();
  slab(g, m, x, x + F, 12, top, z - 14, z + 14); slab(g, m, x + w - F, x + w, 12, top, z - 14, z + 14);
  slab(g, m, x + F, x + w - F, 12, 12 + F, z - 14, z + 14); slab(g, m, x + F, x + w - F, top - F, top, z - 14, z + 14);
  const pane = slab(g, glass, x + F, x + w - F, 12 + F, top - F, z - 3, z + 3, false);
  if (pane) pane.userData.glass = true;
}
function slidingDoor(g, o, a, b, top) { // satu daun ditolak separuh jalan
  const w = (b - a - 2 * FRAME) / 2 + 20, x = a + FRAME;
  slab(g, HANDLE(), x, b - FRAME, 0, 12, -36, 36);
  slidingLeaf(g, x, w, top - FRAME, -18); slidingLeaf(g, x + w * .45, w, top - FRAME, 18);
}
function foldingDoor(g, o, a, b, top, h) { // panel berpasangan yang separuh terlipat
  const side = o.swing ? -1 : 1, half = oneSided(o), size = (b - a - 2 * FRAME) / (half ? 2 : 4), turn = Math.acos(.36);
  const pair = (from, k) => [0, 1].forEach(i => {
    const leaf = new THREE.Group();
    slab(leaf, wallPaint('#e9e4da', .5), 0, size, 10, top - FRAME - 4, -15, 15);
    leaf.position.set(from + k * i * size * .36, 0, side * (h - 15 + i * size * Math.sin(turn)));
    leaf.rotation.y = (k > 0 ? 0 : Math.PI) - k * side * turn * (i ? -1 : 1);
    g.add(leaf);
  });
  if (!half || !o.flip) pair(a + FRAME, 1);
  if (!half || o.flip) pair(b - FRAME, -1);
}
const FILL = { ayun: doorLeaf, gelangsar: slidingDoor, lipat: foldingDoor, terbuka() {} };
function skirting(g, w, d, h, edges, doors) {
  const along = q => (q[0] - w.a[0]) * d[0] + (q[1] - w.a[1]) * d[1];
  for (const e of edges) {
    const s = Math.sign(e.n[0] * -d[1] + e.n[1] * d[0]), z = s > 0 ? [h, h + 12] : [-h - 12, -h];
    const ends = [along(e.p), along(e.q)], end = Math.max(...ends);
    let at = Math.min(...ends);
    for (const o of doors) { slab(g, TRIM(), at, o.pos - o.w / 2, 0, 80, ...z, false); at = o.pos + o.w / 2; }
    slab(g, TRIM(), at, end, 0, 80, ...z, false);
  }
}
function buildWall(p, w, R) {
  const d = wallDir(w), L = wallLen(w), h = w.t / 2, H = p.height, g = new THREE.Group(), stub = new THREE.Group();
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 2;
  const joined = e => p.walls.some(v => v !== w && (near(v.a, e) || near(v.b, e)));
  const box = { e0: joined(w.a) ? 1 - h : 0, e1: L + (joined(w.b) ? h - 1 : 0), H, h };
  const openings = p.openings.filter(o => o.wall === w.id).sort((a, b) => a.pos - b.pos);
  const own = R.flatMap(r => r.edges.filter(e => e.wall === w).map(e => ({ r, e }))), edges = own.map(q => q.e), m = wallPaint(w.color || p.wallColor), whole = pierced(box, openings);
  for (const q of [g, stub]) { q.position.set(w.a[0], 0, w.a[1]); q.rotation.y = -Math.atan2(d[1], d[0]); }
  if (whole) { const q = new THREE.Mesh(whole, m); q.castShadow = q.receiveShadow = true; g.add(q); }
  else pieces(g, m, box, openings);
  stubs(stub, box, openings);
  const [z0, z1] = [-1, 1].map(s => s * (h + Math.max(8, ...edges.filter(e => sideOf(w, e) === s).map(e => skinDepth(e) + 3)))); // bingkai melepasi kemasan
  for (const o of openings) {
    const a = o.pos - o.w / 2, b = a + o.w, top = o.sill + o.h;
    openingFrame(g, o, a, b, top, z0, z1);
    o.kind === 'window' ? windowPane(g, o, a, b, top, z0, z1) : FILL[doorStyle(o)](g, o, a, b, top, h);
  }
  for (const { r, e } of own) { const q = buildSkin(p, r, e); if (q) g.add(q); }
  skirting(g, w, d, h, edges.filter(showsSkirting), openings.filter(o => o.kind === 'door'));
  const cap = roof(new THREE.Mesh(new THREE.BoxGeometry(L + w.t + 100, 60, w.t + 100), unseen)); // tutup celah cahaya di atas dinding
  cap.position.set(L / 2, H + 31, 0); g.add(cap);
  return { w, g, stub, sides: edges.map(e => e.n), a: w.a, d };
}

/* ---------- gelap lembut di sudut ---------- */
const turnsIn = (a, b) => a.d[0] * b.d[1] - a.d[1] * b.d[0] > .1; // sudut dalam, bukan sudut keluar
function edgeShade(p, r, i, floor, side) { // e.p → e.q ialah muka dalam dinding; H = siling di tepi dinding
  const { edges } = r, e = edges[i], w = e.wall, H = ceilingOf(p, r).low, deep = skinDepth(e), foot = showsSkirting(e) ? 80 : 0, L = Math.hypot(e.q[0] - e.p[0], e.q[1] - e.p[1]), W = Math.min(420, H / 3);
  if (L < 60) return;
  const n = [e.n[0], 0, e.n[1]], inward = n.map(q => q * W), along = l => [e.d[0] * l, 0, e.d[1] * l];
  const at = (s, y) => [0, 1, 2].map(k => k === 1 ? y : e.p[k / 2] + e.d[k / 2] * s + e.n[k / 2] * deep);
  floor.add(at(0, 0), along(L), inward, [0, 1, 0], .42); floor.add(at(0, H), along(L), inward, [0, -1, 0], .3);

  const wd = wallDir(w), same = Math.sign(e.d[0] * wd[0] + e.d[1] * wd[1]), s0 = (w.a[0] - e.p[0]) * e.d[0] + (w.a[1] - e.p[1]) * e.d[1];
  const O = p.openings.filter(o => o.wall === w.id).map(o => {
    const c = s0 + same * o.pos;
    return { a: c - o.w / 2, b: c + o.w / 2, sill: o.sill, top: o.sill + o.h };
  }).sort((a, b) => a.a - b.a);
  if (O.every(q => q.top < H - W)) side.add(at(0, H), along(L), [0, -W, 0], n, .26);
  let from = 0;
  for (const q of [...O.filter(q => q.sill < 380), { a: L, b: L }]) {
    if (q.a - from > 20) side.add(at(from, foot), along(q.a - from), [0, 300, 0], n, .16);
    from = q.b;
  }
  const start = Math.min(W, L / 2, ...O.map(q => q.a)), end = Math.min(W, L / 2, ...O.map(q => L - q.b)), k = edges.length;
  if (start > 40 && turnsIn(edges[(i + k - 1) % k], e)) side.add(at(0, 0), [0, H, 0], along(start), n, .26);
  if (end > 40 && turnsIn(e, edges[(i + 1) % k])) side.add(at(L, 0), [0, H, 0], along(-end), n, .26);
}
function cornerShade(p, R, walls, group) {
  const floor = aoStrips(), sides = new Map();
  for (const r of R) r.edges.forEach((e, i) => {
    if (!sides.has(e.wall)) sides.set(e.wall, aoStrips());
    edgeShade(p, r, i, floor, sides.get(e.wall));
  });
  if (R.length) group.add(floor.mesh());
  for (const q of walls) if (sides.has(q.w)) { q.ao = sides.get(q.w).mesh(); group.add(q.ao); }
}

/* ---------- lantai dan siling ---------- */
function floorOf(r) {
  const g = floorTiles(r); if (!g) return surface(r.poly, floorMaterial(r.floor), 0, true);
  const { w, t } = g.tile, { material, size } = tileMaterial({ ...tileLook(r.floor), w, t }), q = surface(r.poly, material, 0, true);
  const start = [gridStart(g.xs, w), gridStart(g.ys, t)];
  mapUV(q.geometry, (x, y) => [g.u, g.v].map((d, i) => (dot(sub([x * 1000, y * 1000], g.o), d) - start[i]) / size[i]));
  return q;
}
function buildRoom(p, r, group) {
  const floor = floorOf(r), { ceil, lid } = buildCeiling(p, r);
  floor.userData.floor = true; group.add(floor, ...ceil);
  if (lid) group.add(lid);
  if (r.ceil) group.add(roof(surface(r.poly, unseen, p.height, false))); // ruang di atas siling kapur tetap gelap
  return lid;
}
function tempFloor(x, z, r) { // tapak sementara sebelum ada bilik
  const q = new THREE.Mesh(new THREE.CircleGeometry(r * 1000 + 2500, 64), wallPaint('#d9d3c8'));
  q.rotation.x = -Math.PI / 2; q.position.set(x * 1000, 0, z * 1000); q.receiveShadow = true; q.userData.floor = true;
  return q;
}

export function createHouse() {
  const group = new THREE.Group(), yard = yardShadow();
  let key = '', castKey = '';
  const house = {
    group, rooms: [], walls: [], lids: [], // lids: bahagian tegak siling, hanya dilukis apabila kamera di bawah siling
    update(p) { // bina semula hanya apabila dinding, bukaan atau bilik berubah
      const R = rooms(p), B = bounds(p), open = !R.length, spot = [Math.round(B.x), Math.round(B.z), Math.ceil(B.r)];
      const now = JSON.stringify([p.walls, p.openings, p.rooms, p.height, p.wallColor, p.mats, open && spot]);
      if (now === key) return;
      key = now; free(group); group.clear();
      house.rooms = R; house.walls = p.walls.map(w => buildWall(p, w, R));
      for (const q of house.walls) group.add(q.g, q.stub);
      cornerShade(p, R, house.walls, group);
      group.add(open ? tempFloor(...spot) : yard(R, B));
      house.lids = R.map(r => buildRoom(p, r, group)).filter(Boolean); dropTiles();
    },
    // siling dan dinding menghalang cahaya di dalam rumah; pada siang mod luar, cahaya dibiarkan masuk
    setLight(walk, night) {
      group.traverse(o => {
        if (o.userData.ceil) o.castShadow = walk || night;
        if (o.userData.roof) o.visible = walk;
        if (o.userData.yard) o.visible = !walk;
      });
      const now = walk + '|' + night + key;
      if (now === castKey) return;
      castKey = now;
      for (const q of house.walls) q.g.traverse(m => {
        if (m.isMesh && !m.userData.glass && !m.userData.helper && !m.userData.skin) m.castShadow = walk || night;
      });
    },
    coves: p => coveLights(p, house.rooms),
    // tingkap yang membuka ke luar: normal menghala ke dalam bilik (meter)
    windows: p => p.openings.filter(lets).flatMap(o => {
      const q = house.walls.find(v => v.w.id === o.wall);
      if (q?.sides.length !== 1) return [];
      const [x, z] = [0, 1].map(i => (q.a[i] + q.d[i] * o.pos) / 1000), [nx, nz] = q.sides[0];
      return [{ center: [x, (o.sill + o.h / 2) / 1000, z], normal: [nx, 0, nz], w: o.w / 1000, h: o.h / 1000 }];
    }),
  };
  return house;
}
