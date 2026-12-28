// Barang: kedudukan, lekapan pada dinding, amaran. (x, y) ialah pusat barang; menghadap +y apabila rot = 0.
import { uid, clone, sub, dot, along, sat, inside } from './geometry.js';
import { t, addEN } from './i18n.js';
import { defOf, legOf, nameOf } from './catalog.js';
import { gapSpans } from './cabinet.js';
import { doorName, isDoor } from './doors.js';
import { ceilingAt } from './surfaces.js';
import { rooms, allFaces } from './rooms.js';
import { wallLen, wallDir, wallById, openingCenter, openingsOnFace } from './walls.js';

addEN({
  '{0} lebih tinggi daripada siling': '{0} is taller than the ceiling', '{0} bertindih dengan {1}': '{0} overlaps {1}',
  '{0} dan {1} bertindih pada dinding yang sama': '{0} and {1} overlap on the same wall',
  '{0} terlalu tinggi untuk ruang dalam {1}': '{0} is too tall for the space in {1}',
  '{0} masuk ke dalam dinding': '{0} goes into the wall', '{0} menghalang pintu': '{0} blocks a door',
});

export function newItem(p, type, x, y) {
  const d = defOf(type), z = d.z === 'top' ? Math.max(0, p.height - d.h) : d.z || 0;
  const it = { id: uid(), type, name: d.name, x, y, rot: 0, z, w: d.w, d: d.d, h: d.h, color: d.color, note: '' };
  if (d.bays) Object.assign(it, { kick: d.kick || 0, top: d.top || 0, bays: clone(d.bays) }, d.leg && { leg: d.leg });
  if (it.z + it.h > p.height) it.h = Math.max(100, p.height - it.z);
  return it;
}

/* ---------- bentuk ---------- */
const rad = r => r * Math.PI / 180;
export function toWorld(it, x, y) {
  const c = Math.cos(rad(it.rot)), s = Math.sin(rad(it.rot));
  return [it.x + x * c - y * s, it.y + x * s + y * c];
}
const box = (it, x, y, w, d) => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]].map(q => toWorld(it, ...q));
export const corners = it => box(it, -it.w / 2, -it.d / 2, it.w, it.d);
function solids(it) {
  const { leg, b } = defOf(it.type), x = -it.w / 2, y = -it.d / 2;
  if (leg) return [box(it, x, y, it.w, legOf(it)), box(it, x, y, legOf(it), it.d)];
  if (it.bays) { // ruang kosong untuk mesin bukan sebahagian daripada kabinet
    const cuts = [0, ...gapSpans(it).flat(), it.w];
    return cuts.flatMap((a, i) => i % 2 || cuts[i + 1] - a < 1 ? [] : [box(it, x + a, y, cuts[i + 1] - a, it.d)]);
  }
  if (b !== 'sofaL') return [corners(it)];
  const s = Math.min(950, it.d), c = Math.min(950, it.w / 2);
  return [box(it, -it.w / 2, -it.d / 2, it.w, s), box(it, it.w / 2 - c, -it.d / 2, c, it.d)];
}
const gapBoxes = it => it.bays ? gapSpans(it).map(([a, b]) => box(it, a - it.w / 2, -it.d / 2, b - a, it.d)) : [];
const hits = (A, B) => A.some(a => B.some(b => sat(a, b)));
// Segi empat sepanjang w berpusat di c, separuh tebal half.
function strip(c, d, w, half) {
  const n = [-d[1], d[0]], h = w / 2;
  return [[-h, -half], [h, -half], [h, half], [-h, half]].map(([u, v]) => along(along(c, d, u), n, v));
}
// Jarak titik terdekat barang ke muka f; negatif = sudah masuk ke dalam dinding.
const gapTo = (it, f) => Math.min(...corners(it).map(q => dot(sub(q, f.p), f.n)));

/* ---------- amaran ---------- */
const overlap = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 3;
const tucks = (a, b) => defOf(a.type).tuck && (defOf(b.type).table || b.type === 'island');
const mayShare = (a, b) => defOf(a.type).flat || defOf(b.type).flat || tucks(a, b) || tucks(b, a);

// Siling paling rendah di atas barang (siling kapur keliling mungkin turun di tepi dinding).
const ceilingOver = (p, shapes) => Math.min(...shapes.flat().map(q => ceilingAt(p, q)), p.height);
const openingName = o => t(isDoor(o) ? doorName(o) : 'Tingkap');
function openingClashes(p) {
  const meet = (a, b) => a.wall === b.wall && overlap(a.pos - a.w / 2, a.pos + a.w / 2, b.pos - b.w / 2, b.pos + b.w / 2)
    && overlap(a.sill, a.sill + a.h, b.sill, b.sill + b.h);
  return p.openings.flatMap((a, i) => p.openings.slice(i + 1).filter(b => meet(a, b)).map(b => (
    { ids: [a.id, b.id], msg: t('{0} dan {1} bertindih pada dinding yang sama', openingName(a), openingName(b)) })));
}
// `only` = id barang: semak barang itu sahaja (lebih cepat semasa mencari tempat kosong).
export function issues(p, only) {
  const out = [], add = (ids, text, ...names) => out.push({ ids, msg: t(text, ...names.map(i => nameOf(i.name))) });
  const doors = p.openings.filter(isDoor);
  p.items.forEach((a, i) => {
    const mine = !only || a.id === only, A = solids(a);
    if (mine && a.z + a.h > ceilingOver(p, A) + 1) add([a.id], '{0} lebih tinggi daripada siling', a);
    if (defOf(a.type).flat) return;
    for (const b of p.items.slice(i + 1)) {
      if ((!mine && b.id !== only) || mayShare(a, b)) continue;
      if (overlap(a.z, a.z + a.h, b.z, b.z + b.h) && hits(A, solids(b))) add([a.id, b.id], '{0} bertindih dengan {1}', a, b);
      for (const [it, cab] of [[a, b], [b, a]]) { // di bawah kepak: mesin mesti muat
        const under = cab.z + cab.h - (cab.top || 0);
        if (it.z < under && it.z + it.h > under && hits(solids(it), gapBoxes(cab))) add([it.id, cab.id], '{0} terlalu tinggi untuk ruang dalam {1}', it, cab);
      }
    }
    if (!mine) return;
    if (p.walls.some(w => hits(A, [strip(along(w.a, sub(w.b, w.a), .5), wallDir(w), wallLen(w), w.t / 2)]))) {
      add([a.id], '{0} masuk ke dalam dinding', a);
    }
    for (const o of doors) if (overlap(a.z, a.z + a.h, 0, o.h)) {
      const w = wallById(p, o.wall);
      if (hits(A, [strip(openingCenter(p, o), wallDir(w), o.w, w.t / 2 + 500)])) add([a.id], '{0} menghalang pintu', a);
    }
  });
  return only ? out : out.concat(openingClashes(p));
}

/* ---------- lekapan ---------- */
const tens = v => Math.round(v / 10) * 10;
const facing = f => (Math.round(Math.atan2(-f.n[0], f.n[1]) * 180 / Math.PI * 100) / 100 + 360) % 360;

function closestFace(faces, it, [x, y]) {
  let best = null;
  for (const f of faces) {
    const r = sub([x, y], f.p), s = dot(r, f.d), k = dot(r, f.n), gap = Math.abs(k - it.d / 2);
    if (k < -250 || s < -150 || s > f.len + 150 || k - it.d / 2 > 250) continue;
    if (!best || gap < best.gap) best = { f, s, gap };
  }
  return best;
}
// Barang panjang yang dipegang di hujungnya: guna dinding yang dekat dengan penunjuk, dan pusing titik pegangan ikut dinding itu.
function faceUnderPointer(faces, [x, y], [dx, dy, rot]) {
  let best = null;
  for (const f of faces) {
    const r = sub([x - dx, y - dy], f.p), s = dot(r, f.d), k = dot(r, f.n), gap = Math.abs(k);
    if (k < -150 || k > 350 || s < 0 || s > f.len || (best && gap >= best.gap)) continue;
    const grip = toWorld({ x: 0, y: 0, rot: facing(f) - rot }, dx, dy);
    best = { f, s: s + dot(grip, f.d), gap };
  }
  return best;
}
// Sudut bilik, tepi dan tengah barang sebelah, serta tengah pintu/tingkap bagi barang gantung.
function snapSpots(p, it, f) {
  const spots = [it.w / 2, f.len - it.w / 2];
  for (const { it: o, s0, s1 } of faceItems(p, f)) if (o.id !== it.id) spots.push(s0 - it.w / 2, s1 + it.w / 2, (s0 + s1) / 2);
  if (defOf(it.type).hang) for (const q of openingsOnFace(p, f)) spots.push(q.s);
  return spots;
}
// Bucu L kabinet sudut ada di kiri: di hujung kanan dinding, ia berpindah ke hujung kiri dinding sebelah.
function cornerFace(p, it, { f, s }) {
  if (s < it.w) return { f, s: it.w / 2 };
  const end = along(f.p, f.d, f.len), next = allFaces(p).find(g => g !== f && Math.hypot(...sub(g.p, end)) < 5 && dot(g.d, f.n) > .99);
  return next && s > f.len - it.w ? { f: next, s: it.w / 2 } : { f, s };
}
function snapToWall(p, it, hit) {
  const { f, s: want } = defOf(it.type).leg ? cornerFace(p, it, hit) : hit;
  let s = tens(want), near = 81;
  for (const q of snapSpots(p, it, f)) if (Math.abs(q - want) < near) { near = Math.abs(q - want); s = q; }
  if (it.w <= f.len) s = Math.min(f.len - it.w / 2, Math.max(it.w / 2, s));
  const [x, y] = along(along(f.p, f.d, s), f.n, it.d / 2);
  return { x: Math.round(x), y: Math.round(y), rot: facing(f) };
}
// Kedudukan semasa menyeret. free = tanpa lekapan. grab = [dx, dy, rot] jarak penunjuk ke pusat semasa mula diseret (pilihan).
export function snapItem(p, it, x, y, free = false, grab = null) {
  const res = { x: tens(x), y: tens(y), rot: it.rot };
  if (free) return res;
  const faces = allFaces(p);
  if (defOf(it.type).wall) {
    const hit = closestFace(faces, it, [x, y]) || (grab && faceUnderPointer(faces, [x, y], grab));
    return hit ? snapToWall(p, it, hit) : res;
  }
  for (const f of faces) {
    const k = gapTo({ ...it, x: res.x, y: res.y }, f), s = dot(sub([res.x, res.y], f.p), f.d);
    if (Math.abs(k) < 80 && s > 0 && s < f.len) { res.x = Math.round(res.x - f.n[0] * k); res.y = Math.round(res.y - f.n[1] * k); }
  }
  return res;
}

/* ---------- jarak ---------- */
// Barang yang rapat dengan sesuatu dinding, dengan julat s0..s1 dari kiri.
export function faceItems(p, f) {
  return p.items.filter(it => !['rug', 'rugR', 'downlight', 'pendant', 'fan'].includes(defOf(it.type).b)).map(it => {
    const S = corners(it).map(q => dot(sub(q, f.p), f.d));
    const front = Math.cos(rad(it.rot)) * f.n[1] - Math.sin(rad(it.rot)) * f.n[0] > .99;
    return { it, s0: Math.round(Math.min(...S)), s1: Math.round(Math.max(...S)), k: gapTo(it, f), front };
  }).filter(q => q.k > -60 && q.k < 150 && q.s1 > 5 && q.s0 < f.len - 5).sort((a, b) => a.s0 - b.s0);
}
// Jarak barang ke setiap dinding bilik, untuk senarai tukang dan panel sifat.
export function wallGaps(p, it) {
  const r = rooms(p).find(q => inside([it.x, it.y], q.inner)); if (!r) return [];
  const besides = f => { const s = dot(sub([it.x, it.y], f.p), f.d); return s >= 0 && s <= f.len; };
  return r.faces.filter(besides).map(f => ({ f, gap: Math.round(gapTo(it, f)) }));
}
// Selepas saiz atau pusingan berubah: tolak barang keluar dari dinding yang baru dilanggarnya, jika bilik cukup luas.
// before = wallGaps() sebelum perubahan.
export function keepIn(p, it, before) {
  for (const { f, gap } of before) {
    const k = gapTo(it, f); if (gap < -1 || k >= 0) continue;
    const moved = { ...it, x: Math.round(it.x - f.n[0] * k), y: Math.round(it.y - f.n[1] * k) };
    const noWorse = q => q.f === f || gapTo(moved, q.f) >= Math.min(0, gapTo(it, q.f)) - 1;
    if (before.every(noWorse)) { it.x = moved.x; it.y = moved.y; }
  }
}
